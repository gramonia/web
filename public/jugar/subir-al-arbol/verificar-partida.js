// Verificación de una partida de Subir al Árbol para el ranking. La corre el Worker (src/worker.ts): el puntaje que
// se guarda es el que calcula esto, no el que dice el navegador.
//
// Cómo funciona:
// - El servidor da la `semilla` al empezar. Con ella, reglas.js genera exactamente el mismo árbol en el navegador
//   y acá (arbolCompleto). Cada rama y cada pluma tiene su `id`, en el orden en que se genera.
// - El juego anota (principal.js → anotar()):
//     ['a', paso, id]      se apoyó en la rama `id` (al caer sobre ella o al pasar caminando a la de al lado)
//     ['r', paso]          se apoyó otra vez en la rama de rescate (no sale de la semilla: no tiene id)
//     ['p', paso, id]      agarró la pluma `id` (cada 3, una vida más)
//     ['e', paso, id]      tocó la estrella fugaz `id` (2 plumas más, que no cuentan para las vidas)
//     ['v', paso]          perdió una vida (se cayó del árbol) y quedó en la rama de rescate
//     ['f', paso, metros]  terminó la partida (llegó a la copa o se quedó sin vidas) con esos metros
//   `paso` cuenta los pasos de física desde que empezó (120 por segundo; en pausa no avanza).
// - Acá se repasa la lista. Se rechaza si:
//     · una rama, una pluma o una estrella no existe en ese árbol, o se agarra dos veces o antes de que pudiera verse;
//     · se sube más de lo que da un salto, o en menos tiempo del que tarda el salto en subir y volver a bajar hasta ahí;
//     · hay eventos después de la copa o de quedarse sin vidas, o la partida no termina (las vidas de más se cuentan
//       con lo más alto que pudo llegar, así que puede creer que quedan vidas: terminar antes no da ventaja);
//     · los metros no coinciden con la rama más alta pisada (más, como mucho, un salto);
//     · la partida dice durar más que el tiempo real que pasó desde que el servidor la abrió.
// No repite la física paso a paso (sería caro para el Worker): lo más alto que se puede inventar es una partida
// perfecta, saltando de rama en rama sin perder tiempo, jugada en tiempo real.
import { METRO, COPA, FISICA, VIDAS, PASO, MUNDO, PLUMAS, ESTRELLAS } from './config.js';
import { arbolCompleto, alturaDeSalto, gravedadEn, puntaje, vidaPorPluma } from './reglas.js';
import { nuevasVidas, perderVida, sinVidas } from '../comun/vidas.js';

export const PASOS_POR_SEGUNDO = 120;
// Un apoyo cada medio segundo durante una hora, de sobra
export const EVENTOS_MAX = 20000;
export const NIVEL_INICIAL_MAX = 0; // siempre se empieza desde el piso
const TOLERANCIA = 2; // unidades de altura
const PASOS_DE_MARGEN = 2;

// Lo más rápido que se cae sobre algo `dy` más arriba, en pasos. Se simulan todos los saltos posibles (soltando el
// botón en cada paso, que corta la subida) con la misma cuenta que avanzar(), y para cada altura queda el que cae
// antes. Con la gravedad del punto de partida, que es la mayor (en el espacio baja). Hay una tabla por gravedad.
const tablas = new Map();

function tablaDePasos(g) {
	if (tablas.has(g)) return tablas.get(g);
	const alto = Math.ceil((FISICA.salto * FISICA.salto) / (2 * g)) + 2;
	const minimos = new Array(alto + 1).fill(Infinity);
	const subiendo = Math.ceil(FISICA.salto / (g * PASO)) + 1; // soltar después de lo más alto ya no cambia nada
	for (let suelta = 1; suelta <= subiendo; suelta++) {
		let y = 0, vy = FISICA.salto, cortado = false;
		for (let n = 1; n < 400; n++) {
			if (!cortado && n > suelta && vy > 0) {
				vy *= FISICA.corte;
				cortado = true;
			}
			const antes = y;
			vy -= g * PASO;
			y += vy * PASO;
			if (vy > 0) continue;
			if (antes < 0) break;
			// Se apoya en este paso sobre lo que quede entre la altura de antes y la de ahora
			for (let i = Math.max(0, Math.floor(y)); i <= Math.min(alto, Math.floor(antes)); i++) minimos[i] = Math.min(minimos[i], n);
		}
	}
	// Para cada altura, lo más rápido para esa o una mayor: la de partida puede ser una cota (en el rescate) y la
	// subida real, más grande. Caer en lo más alto del salto es más rápido que volver a bajar hasta una rama baja.
	for (let i = alto - 1; i >= 0; i--) minimos[i] = Math.min(minimos[i], minimos[i + 1]);
	tablas.set(g, minimos);
	return minimos;
}

// Más alto que lo que da un salto con esa gravedad solo se llega entrando al espacio a mitad de camino: ahí vale lo
// que tarda en llegar a lo más alto de la tabla
function pasosMinimos(y, dy) {
	const t = tablaDePasos(gravedadEn(y));
	let i = Math.min(t.length - 1, Math.floor(dy));
	while (i > 0 && t[i] === Infinity) i--;
	return t[i];
}

// Lo más alto que sube un salto (si entra al espacio a mitad de camino, más)
const saltoMaximo = (y) => Math.max(alturaDeSalto(y), alturaDeSalto(y + alturaDeSalto(y)));

// nivelInicial: siempre 0. segundosReales: tiempo desde que el servidor abrió la partida.
// Devuelve { puntaje, nivel } (nivel = metros alcanzados) o { error: 'texto' }.
export function verificarPartida({ semilla, nivelInicial, eventos, segundosReales }) {
	if (nivelInicial !== 0) return { error: 'nivel inicial inválido' };
	if (!Array.isArray(eventos) || eventos.length === 0 || eventos.length > EVENTOS_MAX) return { error: 'lista de eventos inválida' };

	const arbol = arbolCompleto(semilla);
	const ramas = new Map(arbol.ramas.map((r) => [r.id, r]));
	const plumas = new Map(arbol.plumas.map((p) => [p.id, p]));
	const agarradas = new Set();
	const estrellas = new Map(arbol.estrellas.map((s) => [s.id, s]));
	const tocadas = new Set();
	const vidas = nuevasVidas({ inicio: VIDAS.inicio, max: VIDAS.max });
	let actual = ramas.get(0); // el piso
	// masAlta: la rama más alta pisada. techo: lo más alto que pudo llegar (eso más un salto, o un salto desde el rescate)
	let pasoAnterior = 0, ultimoPaso = 0, masAlta = 0, techo = saltoMaximo(0);
	let rescate = null, copa = null, final = null;

	for (let i = 0; i < eventos.length; i++) {
		const ev = eventos[i];
		if (!Array.isArray(ev) || typeof ev[0] !== 'string') return { error: `evento ${i} mal formado` };
		const [tipo, paso] = ev;
		if (!Number.isInteger(paso) || paso < ultimoPaso) return { error: `evento ${i}: paso fuera de orden` };
		ultimoPaso = paso;
		if (final) return { error: 'eventos después del final' };
		if ((copa || sinVidas(vidas)) && tipo !== 'f') return { error: 'eventos después de terminar' };

		if (tipo === 'a' || tipo === 'r') {
			const r = tipo === 'a' ? ramas.get(ev[2]) : rescate;
			if (!r) return { error: `evento ${i}: ${tipo === 'a' ? `la rama ${ev[2]} no existe` : 'no hay rama de rescate'}` };
			const dy = r.y - actual.y;
			// La altura de la rama de rescate es una cota (la real puede ser menor): volver a ella no se controla
			if (tipo === 'a' && dy > TOLERANCIA) {
				if (dy > saltoMaximo(actual.y) + TOLERANCIA) return { error: `evento ${i}: la rama queda más alta que un salto` };
				if (paso - pasoAnterior + PASOS_DE_MARGEN < pasosMinimos(actual.y, dy)) return { error: `evento ${i}: llegó a la rama demasiado rápido` };
			}
			actual = r;
			pasoAnterior = paso;
			if (tipo === 'a') masAlta = Math.max(masAlta, r.y);
			techo = Math.max(techo, r.y + saltoMaximo(r.y));
			if (r.tipo === 'copa') copa = paso;
		} else if (tipo === 'p') {
			const p = plumas.get(ev[2]);
			if (!p || agarradas.has(p.id)) return { error: `evento ${i}: la pluma ${ev[2]} no existe o ya se agarró` };
			// Empieza a caer al entrar en la pantalla, que nunca está más arriba que lo más alto que pudo llegar
			if (p.y0 > techo + MUNDO.alto + PLUMAS.radio * 2) return { error: `evento ${i}: la pluma todavía no se veía` };
			agarradas.add(p.id);
			vidaPorPluma(vidas, agarradas.size);
		} else if (tipo === 'e') {
			const s = estrellas.get(ev[2]);
			if (!s || tocadas.has(s.id)) return { error: `evento ${i}: la estrella ${ev[2]} no existe o ya se tocó` };
			// Arranca al entrar en la pantalla, como las plumas
			if (s.y0 > techo + MUNDO.alto) return { error: `evento ${i}: la estrella todavía no se veía` };
			tocadas.add(s.id);
		} else if (tipo === 'v') {
			perderVida(vidas);
			// La rama de rescate aparece un poco arriba del borde de abajo de la pantalla, que nunca pasa la altura
			// máxima menos lo que la cámara deja debajo de Sofía
			rescate = { y: techo - 80 };
			techo = Math.max(techo, rescate.y + saltoMaximo(rescate.y));
			actual = rescate;
			pasoAnterior = paso;
		} else if (tipo === 'f') {
			const m = ev[2];
			if (!Number.isInteger(m)) return { error: `evento ${i}: metros inválidos` };
			const desde = copa !== null ? COPA : Math.floor(masAlta / METRO);
			const hasta = Math.min(COPA, Math.floor((techo + TOLERANCIA) / METRO));
			if (m < desde || m > hasta) return { error: `evento ${i}: los metros no coinciden con las ramas pisadas` };
			final = m;
		} else return { error: `evento ${i}: tipo desconocido` };
	}

	if (final === null) return { error: 'la partida no terminó' };
	if (ultimoPaso / PASOS_POR_SEGUNDO > segundosReales + 3) return { error: 'la partida dura más que el tiempo real' };
	return { puntaje: puntaje({ maxima: final * METRO, plumas: agarradas.size + tocadas.size * ESTRELLAS.plumas, vidas }), nivel: final };
}
