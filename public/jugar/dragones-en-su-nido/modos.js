// Los modos de Cada dragón en su nido: qué tablero toca en cada uno. Sin DOM (lo prueban los tests). 'subida': un
// tablero tras otro, cada vez más difícil. 'dia': uno solo por día, igual para todos. 'niveles': los de config.js y los
// al azar de cada tramo.
import { TRAMOS } from './config.js';
import { armar, armarNivel, deducir } from './reglas.js';
import { mezclar } from '../comun/azar.js';
import { semillaDelDia, fechaCorta, conAyudas } from '../comun/dia.js';

// Dificultad de la subida: desde qué tablero (el primero es el 0), de cuántos dragones y entre cuántos se elige el que
// más hay que pensar (a igual tamaño, un tablero puede salir muy fácil o muy difícil)
export const SUBIDA = [
	{ desde: 0, n: 5, entre: 1 },
	{ desde: 2, n: 5, entre: 4 },
	{ desde: 4, n: 6, entre: 1 },
	{ desde: 6, n: 6, entre: 5 },
	{ desde: 9, n: 7, entre: 1 },
	{ desde: 12, n: 7, entre: 5 },
	{ desde: 16, n: 8, entre: 1 },
	{ desde: 20, n: 8, entre: 4 },
	{ desde: 26, n: 8, entre: 8 },
	{ desde: 34, n: 8, entre: 16 },
];

export const DIA = { n: 7 };

export const dificultad = (paso) => SUBIDA.findLast((f) => paso >= f.desde);

/** Cuántas casillas hay que descartar pensando para resolverlo: 0 si alcanza con mirar dónde queda un solo lugar. */
export function descartes(p) {
	const dragones = [], fuera = new Set();
	for (let d; (d = deducir(p, dragones, fuera)); ) d.poner ? dragones.push(d.i) : fuera.add(d.i);
	return fuera.size;
}

function masDificil(n, entre, semilla) {
	let mejor = null, cuanto = -1;
	for (let k = 0; k < entre; k++) {
		const p = armar(n, k ? Math.floor(mezclar(semilla + k) * 0x100000000) : semilla);
		const d = descartes(p);
		if (d > cuanto) [mejor, cuanto] = [p, d];
	}
	return mejor;
}

/** El tablero de una partida: `{ modo, paso, semilla }`, `{ modo, fecha }` o `{ modo, nivel | tramo, semilla }`. */
export function armarPartida({ modo, paso, fecha, nivel, tramo, semilla }) {
	if (modo === 'dia') return armar(DIA.n, semillaDelDia('nido-del-dia', fecha));
	if (modo === 'subida') return masDificil(dificultad(paso).n, dificultad(paso).entre, semilla);
	if (nivel != null) return armarNivel(nivel);
	return armar(TRAMOS[tramo].azar, semilla);
}

/** Textos para compartir (sin el link): nada de quien juega. */
export const textoDelDia = ({ fecha, ayudas }) => `🐲 Cada dragón en su nido · ${fechaCorta(fecha)}\nAcosté a los ${DIA.n} dragones ${conAyudas(ayudas)}\n¿Te animás al de hoy?`;
export const textoDeSubida = (hechos) => `🐲 Cada dragón en su nido\nSubiendo la Montaña Dragón: ya resolví ${hechos} ${hechos === 1 ? 'tablero' : 'tableros'}.\n¿Hasta dónde llegás?`;
