// Puntaje máximo creíble según los metros alcanzados (el `nivel` del ranking). Lo usa el Worker (src/worker.ts)
// para rechazar puntajes imposibles, además de verificar la partida.
//
//   máximo(metros) = metros + bonusCopa si llegó a la copa (el bonus baja con el tiempo: este es el de tiempo 0)
//
// Cuando haya plumas (fase 4), sumar las que entran en esos metros.
import { COPA, PUNTAJE } from './config.js';

export function puntajeMaximo(nivel) {
	return nivel + (nivel >= COPA ? PUNTAJE.bonusCopa : 0);
}
