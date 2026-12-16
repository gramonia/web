// Verificación de una partida para el ranking. La corre el Worker (src/worker.ts): el puntaje que se guarda es
// el que calcula esto, no el que dice el navegador.
//
// Cómo funciona:
// - El servidor da la `semilla` al empezar la partida. Con ella, mundo.js genera exactamente el mismo mundo
//   en el navegador y acá.
// - El juego anota lo que pasa (principal.js → anotar()):
//     ['o', paso, id]     agarró el objeto `id` (flor, tela, corazón, flor de fuego o pluma)
//     ['o', paso, id, 2]  lo mismo, con la flor de fuego activa (vale doble)
//     ['d', paso]      perdió un corazón (pincho o pozo)
//     ['n', paso, x]   terminó el festejo y empezó el nivel siguiente con Candela en `x`
//   `paso` cuenta los pasos de física desde que empezó la partida (120 por segundo; en pausa no avanza).
// - Acá se regenera el mundo y se repasa la lista con las mismas reglas que principal.js (tomar(),
//   perderVida(), vidaPorPuntos(), terminarFestejo()). Se rechaza si:
//     · un objeto no existe en ese mundo, o se agarra dos veces;
//     · Candela no pudo haber llegado a él a tiempo (no corre más rápido que DIFICULTAD[nivel].velocidad);
//     · se pasa de nivel sin haber juntado la meta, o hay eventos después de quedarse sin corazones;
//     · la partida dice durar más que el tiempo real que pasó desde que el servidor la abrió.
// No verifica los saltos uno por uno: el puntaje más alto que se puede inventar es el de una partida perfecta,
// jugada en tiempo real.
import { DIFICULTAD, VIDAS, META_TELA, META_FLORES, PUNTOS, PODER, PERSONAJE } from './config.js';
import { Mundo } from './mundo.js';

export const PASOS_POR_SEGUNDO = 120;
export const EVENTOS_MAX = 20000;
const ULTIMO_NIVEL = 8; // tramo final
const ALCANCE = PERSONAJE.caja.ancho / 2 + 16; // distancia en x a la que se agarra un objeto (principal.js)
const TOLERANCIA_X = 8;
// La flor de fuego dura PODER.duracion de juego, pero el reloj se frena durante el festejo (3,2 s) y aguanta si
// termina sobre un pozo: el doble se acepta hasta este tiempo después de agarrarla, y solo si el juego lo anotó.
const PODER_PASOS = (PODER.duracion + 4.5) * PASOS_POR_SEGUNDO;

const meta = (nivel) => (nivel === 0 ? META_TELA : nivel === ULTIMO_NIVEL ? Infinity : META_FLORES);

// nivelInicial: nivel en que empezó la partida (0..8). segundosReales: tiempo desde que el servidor la abrió.
// Devuelve { puntaje, nivel } (nivel 9 = terminado) o { error: 'texto' }.
export function verificarPartida({ semilla, nivelInicial, eventos, segundosReales }) {
	if (!Number.isInteger(nivelInicial) || nivelInicial < 0 || nivelInicial > ULTIMO_NIVEL) return { error: 'nivel inicial inválido' };
	if (!Array.isArray(eventos) || eventos.length === 0 || eventos.length > EVENTOS_MAX) return { error: 'lista de eventos inválida' };

	// Objetos generados, por nivel: porNivel[n][k] es el objeto con id n · 1 000 000 + k
	const porNivel = [];
	const buscar = (id) => (Number.isInteger(id) && id >= 0 ? porNivel[Math.floor(id / 1e6)]?.[id % 1e6] : undefined);
	const tomados = new Set();
	const mundo = new Mundo({ nivel: nivelInicial, semilla });
	mundo.alCrear = (o) => ((porNivel[Math.floor(o.id / 1e6)] ??= [])[o.id % 1e6] = o);

	let nivel = nivelInicial;
	let puntos = 0, contador = 0, vidas = VIDAS.inicio, vidasPorPuntos = 0;
	let poderDesde = -Infinity;
	let terminado = false;
	// Candela arranca en x = 0; después de cada cambio de nivel, en la x del evento 'n'
	let xRef = 0, pasoRef = 0, xMinima = -Infinity, ultimoPaso = 0;
	let tramos = 0;
	const xMaxima = (paso) => xRef + (DIFICULTAD[nivel].velocidad * (paso - pasoRef)) / PASOS_POR_SEGUNDO + TOLERANCIA_X;

	const vidaPorPuntos = () => {
		const tramos = Math.floor(puntos / PUNTOS.vidaCada);
		if (tramos <= vidasPorPuntos) return;
		vidasPorPuntos = tramos;
		if (vidas < VIDAS.max) vidas++;
	};

	for (let i = 0; i < eventos.length; i++) {
		const ev = eventos[i];
		if (!Array.isArray(ev) || typeof ev[0] !== 'string') return { error: `evento ${i} mal formado` };
		const [tipo, paso] = ev;
		if (!Number.isInteger(paso) || paso < ultimoPaso) return { error: `evento ${i}: paso fuera de orden` };
		ultimoPaso = paso;
		if (terminado) return { error: 'eventos después de la pluma' };
		if (vidas <= 0) return { error: 'eventos después de quedarse sin corazones' };

		if (tipo === 'o') {
			const id = ev[2];
			if (!Number.isInteger(id) || tomados.has(id)) return { error: `evento ${i}: objeto inválido o repetido` };
			// Si es del nivel actual, generar el mundo hasta que aparezca (o hasta donde Candela pudo llegar)
			const hasta = xMaxima(paso) + ALCANCE + 600;
			if (!buscar(id) && Math.floor(id / 1e6) === nivel) {
				while (!buscar(id) && mundo.cursor < hasta) {
					mundo.tramo();
					// Lo que quedó atrás de Candela ya no hace falta para generar (los objetos siguen en el mapa)
					if (++tramos % 32 === 0) mundo.descartarAntes(Math.max(xRef, xMinima) - 1000);
				}
			}
			const o = buscar(id);
			if (!o) return { error: `evento ${i}: el objeto ${id} no existe` };
			if (o.x - ALCANCE > xMaxima(paso)) return { error: `evento ${i}: Candela no llegaba al objeto ${id} a tiempo` };
			tomados.add(id);
			xMinima = Math.max(xMinima, o.x - ALCANCE);
			// Mismas reglas que tomar() en principal.js
			const doble = ev[3] === PODER.multiplicador;
			if (ev.length > 3 && !doble) return { error: `evento ${i}: multiplicador inválido` };
			if (doble && paso - poderDesde > PODER_PASOS) return { error: `evento ${i}: vale doble sin flor de fuego` };
			const x = doble ? PODER.multiplicador : 1;
			if (o.tipo === 'tela') {
				contador += x;
				puntos += PUNTOS.tela * x;
			} else if (o.tipo === 'flor') {
				if (o.color === nivel - 1) {
					contador += x;
					puntos += PUNTOS.objetivo * x;
				} else puntos += PUNTOS.otraFlor * x;
			} else if (o.tipo === 'corazon') {
				puntos += PUNTOS.corazon;
				if (vidas < VIDAS.max) vidas++;
				else if (nivel === ULTIMO_NIVEL) puntos += PUNTOS.bonusCorazon * 10;
				else contador += PUNTOS.bonusCorazon;
			} else if (o.tipo === 'poder') {
				poderDesde = paso;
			} else if (o.tipo === 'pluma') {
				if (nivel !== ULTIMO_NIVEL) return { error: 'pluma fuera del tramo final' };
				puntos += PUNTOS.pluma;
				terminado = true;
				continue;
			}
			vidaPorPuntos();
		} else if (tipo === 'd') {
			vidas--;
		} else if (tipo === 'n') {
			const x = ev[2];
			if (typeof x !== 'number' || !Number.isFinite(x)) return { error: `evento ${i}: x inválida` };
			if (nivel >= ULTIMO_NIVEL || contador < meta(nivel)) return { error: `evento ${i}: cambio de nivel sin completar la meta` };
			if (x > xMaxima(paso) || x < xMinima - TOLERANCIA_X) return { error: `evento ${i}: posición imposible al cambiar de nivel` };
			// Lo mismo que terminarFestejo(): mundo del nivel siguiente desde x
			mundo.generarHasta(x + 1500);
			nivel++;
			contador = 0;
			mundo.setNivel(nivel);
			mundo.reiniciarDesde(x);
			// Los objetos del nivel anterior que estaban adelante de x desaparecen (como en reiniciarDesde)
			const anteriores = porNivel[nivel - 1] ?? [];
			for (let k = 0; k < anteriores.length; k++) if (anteriores[k] && anteriores[k].x >= x && !tomados.has(anteriores[k].id)) anteriores[k] = undefined;
			xRef = x;
			pasoRef = paso;
			xMinima = -Infinity;
		} else return { error: `evento ${i}: tipo desconocido` };
	}

	if (ultimoPaso / PASOS_POR_SEGUNDO > segundosReales + 3) return { error: 'la partida dura más que el tiempo real' };
	return { puntaje: puntos, nivel: terminado ? ULTIMO_NIVEL + 1 : nivel };
}
