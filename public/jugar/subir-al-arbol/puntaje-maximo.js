// Puntaje máximo creíble según los metros alcanzados (el `nivel` del ranking). Lo usa el Worker (src/worker.ts)
// para rechazar puntajes imposibles, además de verificar la partida.
//
//   máximo(metros) = metros + todas las plumas y estrellas que pueden haberse visto × sus plumas × 5 + todas las vidas × 10
//
// Las plumas van separadas al menos PLUMAS.separacion en altura y las estrellas (desde el espacio), al menos
// ESTRELLAS.separacion[0]; se ven hasta una pantalla (y un salto) más arriba de lo alcanzado.
import { METRO, MUNDO, PLUMAS, PUNTAJE, VIDAS, ESTRELLAS } from './config.js';
import { ALTURA_ESPACIO } from './reglas.js';

const SALTO_MAXIMO = 400; // unidades: más que el salto más alto (en el espacio)

export function puntajeMaximo(nivel) {
	const visto = nivel * METRO + SALTO_MAXIMO + MUNDO.alto;
	const plumas = Math.floor(visto / PLUMAS.separacion) + 1;
	const estrellas = visto < ALTURA_ESPACIO ? 0 : Math.floor((visto - ALTURA_ESPACIO) / ESTRELLAS.separacion[0]) + 1;
	return nivel + (plumas + estrellas * ESTRELLAS.plumas) * PUNTAJE.pluma + VIDAS.max * PUNTAJE.vida;
}
