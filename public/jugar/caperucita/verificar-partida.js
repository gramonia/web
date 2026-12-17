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
//     ['n', paso, x]   juntó la meta y empezó el nivel siguiente con Regina en `x` (después de la pluma:
//                      despegó con el Rocanón y empezó el vuelo, nivel 9)
//   `paso` cuenta los pasos de física desde que empezó la partida (120 por segundo; en pausa no avanza).
// - Acá se regenera el mundo y se repasa la lista con las mismas reglas que el juego (reglas.js: puntos,
//   vidas y bonus). Se rechaza si:
//     · un objeto no existe en ese mundo, o se agarra dos veces;
//     · Regina no pudo haber llegado a él a tiempo (no corre más rápido que DIFICULTAD[nivel].velocidad);
//     · se pasa de nivel sin haber juntado la meta (o sin la pluma, al vuelo), o hay eventos después de
//       quedarse sin corazones;
//     · la partida dice durar más que el tiempo real que pasó desde que el servidor la abrió.
// No verifica los saltos uno por uno: el puntaje más alto que se puede inventar es el de una partida perfecta,
// jugada en tiempo real.
// En el vuelo es más estricto: el Rocanón nunca se frena, así que su x en cada paso sale exacta (la misma cuenta
// que pasoVuelo() en principal.js) y cada objeto tiene que estar al alcance justo en el paso en que se agarró.
import { DIFICULTAD, META_TELA, META_FLORES, PODER, PERSONAJE, VUELO } from './config.js';
import { nuevoEstado, tomarObjeto, perderCorazon, pasarDeNivel, premiosPorPuntos, empezarVuelo, nivelAlcanzado, velocidadActualDeVuelo } from './reglas.js';
import { Mundo } from './mundo.js';

export const PASOS_POR_SEGUNDO = 120;
// El vuelo no termina: una partida muy larga anota decenas de miles de eventos (~20 bytes cada uno)
export const EVENTOS_MAX = 40000;
const ULTIMO_NIVEL = 8; // tramo final
// Distancia en x a la que se agarra un objeto (principal.js): corriendo y volando
const ALCANCE = PERSONAJE.caja.ancho / 2 + 16;
const ALCANCE_VUELO = VUELO.caja.ancho / 2 + 16;
const TOLERANCIA_X = 8;
// La flor de fuego dura PODER.duracion de juego, pero aguanta si termina sobre un pozo: el doble se acepta hasta este tiempo después de agarrarla, y solo si el juego lo anotó.
const PODER_PASOS = (PODER.duracion + 4.5) * PASOS_POR_SEGUNDO;

const meta = (nivel) => (nivel === 0 ? META_TELA : nivel === ULTIMO_NIVEL ? Infinity : META_FLORES);

// nivelInicial: nivel en que empezó la partida (0..8, o 9 = directo al vuelo). segundosReales: tiempo desde que el
// servidor la abrió. Devuelve { puntaje, nivel } (nivel 9 + días − 1 = volando, ver reglas.js) o { error: 'texto' }.
export function verificarPartida({ semilla, nivelInicial, eventos, segundosReales }) {
	if (!Number.isInteger(nivelInicial) || nivelInicial < 0 || nivelInicial > VUELO.nivel) return { error: 'nivel inicial inválido' };
	if (!Array.isArray(eventos) || eventos.length === 0 || eventos.length > EVENTOS_MAX) return { error: 'lista de eventos inválida' };

	// Objetos generados, por nivel: porNivel[n][k] es el objeto con id n · 1 000 000 + k
	const porNivel = [];
	const buscar = (id) => (Number.isInteger(id) && id >= 0 ? porNivel[Math.floor(id / 1e6)]?.[id % 1e6] : undefined);
	const tomados = new Set();
	const mundo = new Mundo({ nivel: nivelInicial, semilla });
	mundo.alCrear = (o) => ((porNivel[Math.floor(o.id / 1e6)] ??= [])[o.id % 1e6] = o);

	const e = nuevoEstado(nivelInicial);
	let poderDesde = -Infinity;
	// Regina arranca en x = 0; después de cada cambio de nivel, en la x del evento 'n'
	let xRef = 0, pasoRef = 0, xMinima = -Infinity, ultimoPaso = 0;
	let tramos = 0;
	// Vuelo: x del Rocanón en el paso `pv` (tv = segundos desde el despegue). Los eventos vienen en orden, así que
	// se avanza una sola vez. La velocidad cambia con el escenario, que solo cambia al agarrar algo: entre dos
	// eventos es fija y se avanza de un saque (la diferencia de redondeo con el juego es de milésimas). Mientras
	// toma velocidad al despegar, paso a paso, con la misma cuenta que el juego.
	let xv = 0, pv = 0, tv = 0;
	const DT = 1 / PASOS_POR_SEGUNDO;
	const xDeVuelo = (paso) => {
		const v = velocidadActualDeVuelo(e) * DT;
		for (; pv < paso && tv < VUELO.arranque; pv++) {
			tv += DT;
			xv += v * Math.min(1, tv / VUELO.arranque);
		}
		if (pv < paso) {
			xv += (paso - pv) * v;
			pv = paso;
		}
		return xv;
	};
	// Lo más lejos que pudo llegar en `paso` (corriendo se frena al perder un corazón; volando, nunca)
	const xMaxima = (paso) =>
		e.nivel === VUELO.nivel ? xDeVuelo(paso) + TOLERANCIA_X : xRef + (DIFICULTAD[e.nivel].velocidad * (paso - pasoRef)) / PASOS_POR_SEGUNDO + TOLERANCIA_X;
	const alcance = () => (e.nivel === VUELO.nivel ? ALCANCE_VUELO : ALCANCE);
	// Al cambiar de nivel, el mundo descarta lo generado desde `x`: esos objetos ya no se pueden agarrar
	const invalidarDesde = (x) => {
		for (const lista of porNivel) {
			if (!lista) continue;
			for (let k = 0; k < lista.length; k++) if (lista[k] && lista[k].x >= x && !tomados.has(lista[k].id)) lista[k] = undefined;
		}
	};

	for (let i = 0; i < eventos.length; i++) {
		const ev = eventos[i];
		if (!Array.isArray(ev) || typeof ev[0] !== 'string') return { error: `evento ${i} mal formado` };
		const [tipo, paso] = ev;
		if (!Number.isInteger(paso) || paso < ultimoPaso) return { error: `evento ${i}: paso fuera de orden` };
		ultimoPaso = paso;
		if (e.pluma && e.nivel !== VUELO.nivel && tipo !== 'n') return { error: 'eventos después de la pluma' };
		if (e.vidas <= 0) return { error: 'eventos después de quedarse sin corazones' };

		if (tipo === 'o') {
			const id = ev[2];
			if (!Number.isInteger(id) || tomados.has(id)) return { error: `evento ${i}: objeto inválido o repetido` };
			// Si es del nivel actual, generar el mundo hasta que aparezca (o hasta donde Regina pudo llegar)
			const hasta = xMaxima(paso) + alcance() + 600;
			if (!buscar(id) && Math.floor(id / 1e6) === e.nivel) {
				while (!buscar(id) && mundo.cursor < hasta) {
					mundo.tramo();
					// Lo que quedó atrás de Regina ya no hace falta para generar (los objetos siguen en el mapa)
					if (++tramos % 32 === 0) mundo.descartarAntes(Math.max(xRef, xMinima) - 1000);
				}
			}
			const o = buscar(id);
			if (!o) return { error: `evento ${i}: el objeto ${id} no existe` };
			if (o.x - alcance() > xMaxima(paso)) return { error: `evento ${i}: Regina no llegaba al objeto ${id} a tiempo` };
			if (e.nivel === VUELO.nivel && Math.abs(o.x - xDeVuelo(paso)) > alcance() + 2) return { error: `evento ${i}: el objeto ${id} no estaba al alcance` };
			tomados.add(id);
			xMinima = Math.max(xMinima, o.x - alcance());
			const doble = ev[3] === PODER.multiplicador;
			if (ev.length > 3 && !doble) return { error: `evento ${i}: multiplicador inválido` };
			if (doble && paso - poderDesde > PODER_PASOS) return { error: `evento ${i}: vale doble sin flor de fuego` };
			if (o.tipo === 'pluma' && e.nivel !== ULTIMO_NIVEL) return { error: 'pluma fuera del tramo final' };
			if (o.tipo === 'poder') poderDesde = paso;
			// Mismas reglas que tomar() en principal.js
			tomarObjeto(e, o, doble ? PODER.multiplicador : 1);
			// Con la pluma el juego ya no está 'jugando' (escena del final): los premios por puntos se cuentan sin darse
			premiosPorPuntos(e, o.tipo !== 'pluma');
		} else if (tipo === 'd') {
			perderCorazon(e);
		} else if (tipo === 'n') {
			const x = ev[2];
			if (typeof x !== 'number' || !Number.isFinite(x)) return { error: `evento ${i}: x inválida` };
			const alVuelo = e.nivel === ULTIMO_NIVEL;
			if (alVuelo ? !e.pluma : e.nivel > ULTIMO_NIVEL || e.contador < meta(e.nivel)) return { error: `evento ${i}: cambio de nivel sin completar la meta` };
			// Al despegar, el Rocanón ya se movió un poco a la derecha de donde estaba la pluma
			if (x > xMaxima(paso) + (alVuelo ? 400 : 0) || x < xMinima - TOLERANCIA_X) return { error: `evento ${i}: posición imposible al cambiar de nivel` };
			if (alVuelo) {
				// Lo mismo que despegar(): el vuelo arranca desde x y lo que había adelante desaparece
				mundo.generarHasta(x + 1500);
				empezarVuelo(e);
				mundo.setNivel(e.nivel);
				mundo.reiniciarDesde(x);
				invalidarDesde(x);
			} else {
				// Lo mismo que completarNivel(): sigue lo que ya estaba adelante y el nivel nuevo empieza en el corte
				pasarDeNivel(e);
				premiosPorPuntos(e, true);
				invalidarDesde(mundo.pasarANivel(e.nivel, x));
			}
			xRef = xv = x;
			pasoRef = pv = paso;
			tv = 0;
			xMinima = -Infinity;
		} else return { error: `evento ${i}: tipo desconocido` };
	}

	if (ultimoPaso / PASOS_POR_SEGUNDO > segundosReales + 3) return { error: 'la partida dura más que el tiempo real' };
	return { puntaje: e.puntos, nivel: nivelAlcanzado(e) };
}
