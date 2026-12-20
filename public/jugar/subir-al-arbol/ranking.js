// Ranking de Subir al Árbol: el formulario y la tabla son los comunes (../comun/ranking.js), con su propio slug,
// así que no se mezcla con el de los otros juegos. El nivel son los metros alcanzados (COPA = llegó a la copa).
import { COPA } from './config.js';
import { crearRanking } from '../comun/ranking.js';
import { crearAlmacen } from '../comun/guardado.js';

const almacen = crearAlmacen('gramonia-subir-al-arbol');

function celdaNivel(celda, nivel) {
	celda.textContent = nivel >= COPA ? '🌳 Copa' : `${nivel} m`;
}

export const { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } = crearRanking({
	juego: 'subir-al-arbol',
	apodo: { leer: () => almacen.leer().apodo ?? null, guardar: (apodo) => almacen.escribir({ apodo }) },
	celdaNivel,
});
