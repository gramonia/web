// Ranking de Los quesos de Kiribiki: el formulario y la tabla son los comunes (../comun/ranking.js), con su propio
// slug, así que no se mezcla con el de los otros juegos. Solo cuenta cuánto queso juntó: el puntaje va en gramos y
// se muestra en kilos, sin nivel.
import { crearRanking } from '../comun/ranking.js';
import { kilos } from './reglas.js';
import { crearAlmacen } from '../comun/guardado.js';

const almacen = crearAlmacen('gramonia-quesos-de-kiribiki');

export const { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } = crearRanking({
	juego: 'quesos-de-kiribiki',
	apodo: { leer: () => almacen.leer().apodo ?? null, guardar: (apodo) => almacen.escribir({ apodo }) },
	conNivel: false,
	textoPuntaje: (gramos) => `${kilos(gramos)} kg`,
});
