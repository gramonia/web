// El laberinto del día fuera del modelo: lo que se guarda en el celu (intentos y tiempos de hoy) y el texto para
// compartir. Sin DOM (lo prueban los tests); principal.js lo guarda con crearAlmacen.
import { PASOS_POR_SEGUNDO } from './config.js';

// Intentos por día que van al ranking. Después se puede seguir jugando, sin ranking.
export const INTENTOS_DEL_DIA = 2;

/** Lo guardado del día `fecha` (o vacío, si lo guardado es de otro día). */
export function delDia(guardado, fecha) {
	if (guardado?.fecha === fecha) return guardado;
	return { fecha, intentos: 0, jugadas: [] };
}

/** Empieza una partida: si quedan intentos, gasta uno y va al ranking. Devuelve { dia, conRanking, intento }. */
export function empezarIntento(guardado, fecha) {
	const dia = delDia(guardado, fecha);
	if (dia.intentos >= INTENTOS_DEL_DIA) return { dia, conRanking: false, intento: null };
	const nuevo = { ...dia, intentos: dia.intentos + 1 };
	return { dia: nuevo, conRanking: true, intento: nuevo.intentos };
}

/** Anota una partida terminada (pasos de física y atrapadas). */
export function anotarJugada(guardado, fecha, { pasos, atrapadas, conRanking }) {
	const dia = delDia(guardado, fecha);
	return { ...dia, jugadas: [...dia.jugadas, { pasos, atrapadas, conRanking }] };
}

/** La mejor partida del día (menos tiempo), o null. Con `soloRanking`, solo las que fueron al ranking. */
export function mejorDelDia(dia, soloRanking = false) {
	const jugadas = dia.jugadas.filter((j) => !soloRanking || j.conRanking);
	return jugadas.reduce((m, j) => (!m || j.pasos < m.pasos ? j : m), null);
}

export const segundosDe = (pasos) => pasos / PASOS_POR_SEGUNDO;
export const tiempo = (pasos) => {
	const s = Math.floor(segundosDe(pasos));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** '2026-12-21' → '21/12' */
export const fechaCorta = (fecha) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

export function atrapadoTexto(atrapadas) {
	if (atrapadas === 0) return '¡sin que me atrapen!';
	return `atrapado ${atrapadas} ${atrapadas === 1 ? 'vez' : 'veces'}`;
}

/** El texto para compartir (sin el link): sin datos de quien juega, solo la fecha, el tiempo y las atrapadas. */
export function textoParaCompartir({ fecha, pasos, atrapadas }) {
	return [`🐜 Tomás y el Laberinto del Bosque · ${fechaCorta(fecha)}`, `⏱️ ${tiempo(pasos)} · ${atrapadoTexto(atrapadas)}`, '¿Lo podés pasar más rápido?'].join('\n');
}
