// Verificación de una partida de Los quesos de Kiribiki para el ranking. La corre el Worker (src/worker.ts): el
// puntaje que se guarda es el que calcula esto, no el que dice el navegador.
//
// Cómo funciona:
// - El servidor da la `semilla` al empezar. Con ella, reglas.js arma la misma máquina, las mismas sueltas y los
//   mismos niveles en el navegador y acá. Todo eso se calcula sin repetir los pasos de en medio: acá se salta de un
//   momento en que pasa algo al siguiente (saltarA), así cuesta poco aunque la partida sea larga.
// - De Kiribiki solo importa dónde está cuando algo cruza la boca del bolso. El juego anota (principal.js → anotar()):
//     ['a', ancho]       el ancho de la partida (el primero, una sola vez)
//     ['c', paso, x]     en ese paso algo cruzó la boca del bolso y Kiribiki estaba en x
//     ['f', paso]        terminó (sin vidas) en ese paso
//   `paso` cuenta los pasos del modelo desde que empezó (120 por segundo; en pausa no avanza).
// - Se rechaza si:
//     · un cruce no está donde el modelo dice que algo cruza, o falta uno;
//     · Kiribiki se mueve entre dos cruces más rápido que su velocidad máxima, o sale del tambo;
//     · hay eventos después del final, o la partida no termina donde dice;
//     · la partida dice durar más que el tiempo real que pasó desde que el servidor la abrió.
// Lo más alto que se puede inventar es una partida perfecta, con Kiribiki siempre a velocidad máxima, jugada en
// tiempo real.
import { KIRIBIKI, PASO } from './config.js';
import { nuevoEstado, saltarA, cruzaAlgo, anchoValido, BOLSO_MIN, bolsoMax } from './reglas.js';

export const PASOS_POR_SEGUNDO = Math.round(1 / PASO);
// Unos tres cruces por segundo durante una hora, de sobra
export const EVENTOS_MAX = 12000;
export const NIVEL_INICIAL_MAX = 0; // siempre se empieza desde el principio
// Una partida no dura más de una hora (con la velocidad que sube, nadie llega): así la verificación tiene un tope
const PASOS_MAX = 3600 * PASOS_POR_SEGUNDO;
const TOLERANCIA = 1e-6;

const esEntero = (n) => Number.isInteger(n);
const esNumero = (n) => typeof n === 'number' && Number.isFinite(n);

// nivelInicial: siempre 0. segundosReales: tiempo desde que el servidor abrió la partida.
// Devuelve { puntaje, nivel } (puntaje en gramos, nivel = el de la máquina al terminar) o { error: 'texto' }.
export function verificarPartida({ semilla, nivelInicial, eventos, segundosReales }) {
	if (nivelInicial !== 0) return { error: 'nivel inicial inválido' };
	if (!Array.isArray(eventos) || eventos.length < 2 || eventos.length > EVENTOS_MAX) return { error: 'lista de eventos inválida' };

	const [primero] = eventos;
	if (!Array.isArray(primero) || primero[0] !== 'a' || !esEntero(primero[1]) || anchoValido(primero[1]) !== primero[1])
		return { error: 'falta el ancho de la partida o no es válido' };
	const final = eventos.at(-1);
	if (!Array.isArray(final) || final[0] !== 'f' || !esEntero(final[1])) return { error: 'la partida no terminó' };
	if (final[1] / PASOS_POR_SEGUNDO > segundosReales + 3) return { error: 'la partida dura más que el tiempo real' };

	const e = nuevoEstado({ semilla, ancho: primero[1] });
	let x = e.x;
	let pasoAnterior = 0;
	let i = 1;
	while (!e.terminado) {
		const k = e.proximoMomento;
		if (k > PASOS_MAX || k > final[1]) return { error: 'la partida no termina donde dice' };
		if (cruzaAlgo(e, k)) {
			const ev = eventos[i];
			if (!Array.isArray(ev) || ev[0] !== 'c' || !esEntero(ev[1]) || !esNumero(ev[2])) return { error: `evento ${i}: falta el cruce del paso ${k}` };
			if (ev[1] !== k) return { error: `evento ${i}: en el paso ${ev[1]} no cruza nada` };
			if (ev[2] < BOLSO_MIN - TOLERANCIA || ev[2] > bolsoMax(e) + TOLERANCIA) return { error: `evento ${i}: Kiribiki fuera del tambo` };
			if (Math.abs(ev[2] - x) > KIRIBIKI.velocidadMax * (k - pasoAnterior) * PASO + TOLERANCIA)
				return { error: `evento ${i}: Kiribiki llegó demasiado rápido` };
			x = ev[2];
			pasoAnterior = k;
			i++;
		}
		saltarA(e, x);
	}
	if (i !== eventos.length - 1) return { error: 'eventos después del final' };
	if (e.pasos !== final[1]) return { error: 'la partida no termina donde dice' };
	return { puntaje: e.gramos, nivel: e.nivel };
}
