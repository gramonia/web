// Los modos de Cada dragón en su nido: qué tablero toca en cada uno. Sin DOM (lo prueban los tests). 'subida': un
// tablero tras otro, cada vez más difícil. 'dia': uno solo por día, igual para todos. 'niveles': los de config.js y los
// al azar de cada tramo.
import { TRAMOS } from './config.js';
import { armar, armarNivel, deducir } from './reglas.js';
import { mezclar } from '../comun/azar.js';
import { semillaDelDia, fechaCorta, conAyudas } from '../comun/dia.js';

// Dificultad de la subida: desde qué tablero (el primero es el 0), de cuántos dragones y cuánto hay que pensar
// (`descartes`, de mínimo a máximo). A igual tamaño un tablero sale muy fácil o muy difícil: por eso se pide un rango,
// siempre más alto que el anterior, también cuando crece el tablero.
export const SUBIDA = [
	{ desde: 0, n: 5, piensa: [1, 3] },
	{ desde: 2, n: 5, piensa: [4, 6] },
	{ desde: 4, n: 6, piensa: [7, 9] },
	{ desde: 6, n: 6, piensa: [10, 12] },
	{ desde: 9, n: 7, piensa: [13, 15] },
	{ desde: 12, n: 7, piensa: [16, 18] },
	{ desde: 16, n: 8, piensa: [19, 21] },
	{ desde: 20, n: 8, piensa: [22, 24] },
	{ desde: 26, n: 8, piensa: [25, 28] },
	{ desde: 34, n: 8, piensa: [29, 64] },
];
// Tope de tableros que se prueban, para que no tarde en un celu viejo: si ninguno entra en el rango, va el más cercano
const INTENTOS = 60;

export const DIA = { n: 7 };

export const dificultad = (paso) => SUBIDA.findLast((f) => paso >= f.desde);

/** Cuántas casillas hay que descartar pensando para resolverlo: 0 si alcanza con mirar dónde queda un solo lugar. */
export function descartes(p) {
	const dragones = [], fuera = new Set();
	for (let d; (d = deducir(p, dragones, fuera)); ) d.poner ? dragones.push(d.i) : fuera.add(d.i);
	return fuera.size;
}

function conDificultad({ n, piensa: [min, max] }, semilla) {
	let mejor = null, lejos = Infinity;
	for (let k = 0; k < INTENTOS && lejos > 0; k++) {
		const p = armar(n, k ? Math.floor(mezclar(semilla + k) * 0x100000000) : semilla);
		const d = descartes(p);
		const falta = Math.max(min - d, d - max, 0);
		if (falta < lejos) [mejor, lejos] = [p, falta];
	}
	return mejor;
}

/** El tablero de una partida: `{ modo, paso, semilla }`, `{ modo, fecha }` o `{ modo, nivel | tramo, semilla }`. */
export function armarPartida({ modo, paso, fecha, nivel, tramo, semilla }) {
	if (modo === 'dia') return armar(DIA.n, semillaDelDia('nido-del-dia', fecha));
	if (modo === 'subida') return conDificultad(dificultad(paso), semilla);
	if (nivel != null) return armarNivel(nivel);
	return armar(TRAMOS[tramo].azar, semilla);
}

/** Textos para compartir (sin el link): nada de quien juega. */
export const textoDelDia = ({ fecha, ayudas }) => `🐲 Cada dragón en su nido · ${fechaCorta(fecha)}\nAcosté a los ${DIA.n} dragones ${conAyudas(ayudas)}\n¿Te animás al de hoy?`;
export const textoDeSubida = (hechos) => `🐲 Cada dragón en su nido\nSubiendo la Montaña Dragón: ya resolví ${hechos} ${hechos === 1 ? 'tablero' : 'tableros'}.\n¿Hasta dónde llegás?`;
