// Verificación de una partida para el ranking. La corre el Worker (src/worker.ts): el puntaje que se guarda es el
// que calcula esto, no el que dice el navegador.
//
// Cómo funciona:
// - El servidor da la semilla al abrir la partida (en el del día, la del día en que la abrió). Con ella sale el mismo
//   laberinto acá y en el navegador.
// - El juego anota (principal.js), con `paso` = pasos del modelo desde que empezó la partida (120 por segundo):
//     ['c', paso, casilla]  Tomás llegó a esa casilla (llegar a la salida pasa al laberinto siguiente o termina el del día)
//     ['a', paso]           lo atrapó una hormiga (vuelve a la entrada después de ATRAPADA.pasos)
// - Acá se arman solo las paredes, la entrada y la salida de cada laberinto (`armarGrilla`: repetir las hormigas paso
//   a paso no entra en el tiempo de CPU del Worker gratis) y se rechaza si Tomás atraviesa una pared, salta casillas,
//   camina más rápido que TOMAS.velocidad, no vuelve a la entrada después de una atrapada, o si la partida dice durar
//   más que el tiempo real desde que el servidor la abrió.
// No se puede comprobar que las hormigas no lo vieron: lo más que se puede inventar es un recorrido que las ignora,
// jugado en tiempo real (en el del día, el tiempo no baja del camino más corto).
import { CASILLA, TOMAS, ATRAPADA, ATRAPADAS, PASOS_POR_SEGUNDO, NIVEL_DEL_DIA } from './config.js';
import { armarGrilla, semillaDeNivel, direccionEntre } from './laberinto.js';

// Una partida larga del infinito anota una casilla cada cuarto de segundo: 20 000 son más de 80 minutos
export const EVENTOS_MAX = 20000;
export const NIVEL_INICIAL_MAX = 0;
const CRUCE = Math.ceil(CASILLA / TOMAS.velocidad); // pasos para cruzar una casilla
const TOLERANCIA = 5; // segundos de más contra el reloj del servidor

// `b` está al lado de `a`, sin pared en el medio
function alLado(lab, a, b) {
	if (!Number.isInteger(b) || b < 0 || b >= lab.ancho * lab.alto) return false;
	return direccionEntre(lab, a, b) != null;
}

// Repasa los eventos. Devuelve { pasados, atrapadas, pasos (el del último evento), terminoEnLaSalida } o { error }.
function repasar({ modo, semilla, eventos, segundosReales }) {
	if (!Array.isArray(eventos) || eventos.length === 0 || eventos.length > EVENTOS_MAX) return { error: 'lista de eventos inválida' };
	let nivel = modo === 'dia' ? NIVEL_DEL_DIA : 0;
	const grilla = () => armarGrilla(modo === 'dia' ? semilla : semillaDeNivel(semilla, nivel), nivel).lab;
	let lab = grilla();
	let celda = lab.entrada, desde = 0, ultimo = 0;
	let pasados = 0, atrapadas = 0, termino = false;
	for (const ev of eventos) {
		if (termino) return { error: 'eventos después del final' };
		if (!Array.isArray(ev) || !Number.isInteger(ev[1]) || ev[1] < ultimo) return { error: 'evento inválido' };
		const paso = ev[1];
		ultimo = paso;
		if (ev[0] === 'c' && ev.length === 3) {
			const nueva = ev[2];
			if (nueva !== celda) {
				if (!alLado(lab, celda, nueva)) return { error: 'atraviesa una pared' };
				if (paso - desde < CRUCE) return { error: 'demasiado rápido' };
			} else if (paso <= desde) return { error: 'demasiado rápido' };
			celda = nueva;
			desde = paso;
			if (celda === lab.salida) {
				pasados++;
				if (modo === 'dia') termino = true;
				else {
					nivel++;
					lab = grilla();
					celda = lab.entrada;
				}
			}
		} else if (ev[0] === 'a' && ev.length === 2) {
			if (paso < desde) return { error: 'atrapado antes de tiempo' };
			atrapadas++;
			celda = lab.entrada;
			desde = paso + ATRAPADA.pasos;
			if (modo === 'infinito' && atrapadas >= ATRAPADAS) termino = true;
		} else return { error: 'evento desconocido' };
	}
	if (!termino) return { error: 'la partida no terminó' };
	if (ultimo / PASOS_POR_SEGUNDO > segundosReales + TOLERANCIA) return { error: 'dura más que el tiempo real' };
	return { pasados, atrapadas, pasos: ultimo };
}

/** Infinito: puntaje = laberintos pasados; nivel = segundos que duró la partida (desempata: menos es mejor). */
export function verificarInfinito({ semilla, nivelInicial, eventos, segundosReales }) {
	if (nivelInicial !== 0) return { error: 'nivel inicial inválido' };
	const r = repasar({ modo: 'infinito', semilla, eventos, segundosReales });
	if ('error' in r) return r;
	return { puntaje: r.pasados, nivel: Math.floor(r.pasos / PASOS_POR_SEGUNDO) };
}

/** Del día: puntaje = pasos hasta salir (menos es mejor); nivel = veces que lo atraparon. */
export function verificarDia({ semilla, nivelInicial, eventos, segundosReales }) {
	if (nivelInicial !== 0) return { error: 'nivel inicial inválido' };
	const r = repasar({ modo: 'dia', semilla, eventos, segundosReales });
	if ('error' in r) return r;
	return { puntaje: r.pasos, nivel: r.atrapadas };
}

/** Lo máximo creíble del infinito: cada laberinto lleva al menos un segundo (de la entrada a la salida hay 4 casillas o más). */
export const laberintosMaximos = (segundos) => segundos + 1;
