// Puntaje máximo creíble según los metros alcanzados (el `nivel` del ranking). Lo usa el Worker (src/worker.ts)
// para rechazar puntajes imposibles, además de verificar la partida.
//
//   máximo(metros) = metros + todas las plumas que pueden haberse visto × 5 + todas las vidas × 10
//
// Las plumas van separadas al menos PLUMAS.separacion en altura y se ven hasta una pantalla (y un salto) más
// arriba de lo alcanzado.
import { METRO, MUNDO, PLUMAS, PUNTAJE, VIDAS } from './config.js';

const SALTO_MAXIMO = 400; // unidades: más que el salto más alto (en el espacio)

export function puntajeMaximo(nivel) {
	const plumas = Math.floor((nivel * METRO + SALTO_MAXIMO + MUNDO.alto) / PLUMAS.separacion) + 1;
	return nivel + plumas * PUNTAJE.pluma + VIDAS.max * PUNTAJE.vida;
}
