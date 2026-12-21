// Los dos rankings de Tomás y el Laberinto del Bosque, con el formulario y la tabla comunes (../comun/ranking.js):
// el infinito (más laberintos; desempata el que tardó menos) y el del día (menos tiempo, solo el de hoy).
import { crearRanking } from '../comun/ranking.js';
import { crearAlmacen } from '../comun/guardado.js';
import { tiempo } from './dia.js';
import { PASOS_POR_SEGUNDO } from './config.js';

const almacen = crearAlmacen('gramonia-laberinto-de-hormigas');
const apodo = { leer: () => almacen.leer().apodo ?? null, guardar: (a) => almacen.escribir({ apodo: a }) };

export const rankingInfinito = crearRanking({
	juego: 'laberinto-de-hormigas',
	apodo,
	nombrePuntaje: 'Laberintos',
	puntajeConUnidad: (n) => `${n} ${n === 1 ? 'laberinto' : 'laberintos'}`,
	celdaNivel: (celda, segundos) => (celda.textContent = tiempo(segundos * PASOS_POR_SEGUNDO)),
});

export const rankingDia = crearRanking({
	juego: 'laberinto-de-hormigas-dia',
	apodo,
	nombrePuntaje: 'Tu tiempo',
	textoPuntaje: tiempo,
	celdaNivel: (celda, atrapadas) => (celda.textContent = atrapadas),
});
