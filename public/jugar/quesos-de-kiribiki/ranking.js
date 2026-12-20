// Ranking de Los quesos de Kiribiki: el formulario y la tabla son los comunes (../comun/ranking.js), con su propio
// slug, así que no se mezcla con el de los otros juegos. El puntaje va en gramos y se muestra en kilos; el nivel es
// el de la máquina al terminar.
import { crearRanking } from '../comun/ranking.js';
import { kilos } from './reglas.js';
import { crearAlmacen } from '../comun/guardado.js';

const almacen = crearAlmacen('gramonia-quesos-de-kiribiki');

function celdaNivel(celda, nivel) {
	celda.textContent = `Nivel ${nivel + 1}`;
}

export const { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } = crearRanking({
	juego: 'quesos-de-kiribiki',
	apodo: { leer: () => almacen.leer().apodo ?? null, guardar: (apodo) => almacen.escribir({ apodo }) },
	celdaNivel,
	textoPuntaje: (gramos) => `${kilos(gramos)} kg`,
});
