// Los modos de Las gemas de los dragones: qué tablero toca en cada uno y qué se guarda del día. Sin DOM (lo prueban
// los tests). 'subida': un tablero tras otro, cada vez más difícil. 'dia': uno solo por día, igual para todos.
// 'niveles': los de config.js y los al azar de cada tramo.
import { TRAMOS } from './config.js';
import { armar, armarNivel } from './reglas.js';
import { semillaDelDia, fechaCorta } from '../comun/dia.js';

// Dificultad de la subida: desde qué tablero (el primero es el 0), de cuántas gemas y con cuántas ya puestas
export const SUBIDA = [
	{ desde: 0, n: 4, pistas: 10 },
	{ desde: 1, n: 4, pistas: 8 },
	{ desde: 2, n: 4, pistas: 6 },
	{ desde: 3, n: 4, pistas: 5 },
	{ desde: 4, n: 6, pistas: 24 },
	{ desde: 6, n: 6, pistas: 20 },
	{ desde: 8, n: 6, pistas: 16 },
	{ desde: 10, n: 6, pistas: 12 },
	{ desde: 12, n: 9, pistas: 50 },
	{ desde: 15, n: 9, pistas: 44 },
	{ desde: 18, n: 9, pistas: 38 },
	{ desde: 22, n: 9, pistas: 34 },
	{ desde: 27, n: 9, pistas: 30 },
	{ desde: 33, n: 9, pistas: 28 },
	{ desde: 40, n: 9, pistas: 26 },
];

// El del día: las 9 islas, de dificultad media, para que lo pueda terminar cualquiera con alguna pista
export const DIA = { n: 9, pistas: 38 };

export const dificultad = (paso) => SUBIDA.findLast((f) => paso >= f.desde);

/** El tablero de una partida: `{ modo, paso, semilla }`, `{ modo, fecha }` o `{ modo, nivel | tramo, semilla }`. */
export function armarPartida({ modo, paso, fecha, nivel, tramo, semilla }) {
	if (modo === 'dia') return armar(DIA.n, DIA.pistas, semillaDelDia('gemas-del-dia', fecha));
	if (modo === 'subida') return armar(dificultad(paso).n, dificultad(paso).pistas, semilla);
	if (nivel != null) return armarNivel(nivel);
	return armar(TRAMOS[tramo].azar.n, TRAMOS[tramo].azar.pistas, semilla);
}

/** Lo que pasó hoy: { fecha, ayudas } si ya lo resolvió, o null. */
export const resueltoHoy = (guardado, fecha) => (guardado?.fecha === fecha ? guardado : null);

/** Vale la primera vez que se resuelve: volver a jugar el mismo tablero no la cambia. */
export const anotarDia = (guardado, fecha, ayudas) => resueltoHoy(guardado, fecha) ?? { fecha, ayudas };

export const conAyudas = (ayudas) => (ayudas === 0 ? '¡sin pistas!' : `con ${ayudas} ${ayudas === 1 ? 'pista' : 'pistas'}`);

/** Textos para compartir (sin el link): nada de quien juega. */
export const textoDelDia = ({ fecha, ayudas }) => `💎 Las gemas de los dragones · ${fechaCorta(fecha)}\nEngarcé las 9 islas ${conAyudas(ayudas)}\n¿Te animás al de hoy?`;
export const textoDeSubida = (hechos) => `🐉 Las gemas de los dragones\nSubiendo la Montaña Dragón: ya resolví ${hechos} ${hechos === 1 ? 'tablero' : 'tableros'}.\n¿Hasta dónde llegás?`;
