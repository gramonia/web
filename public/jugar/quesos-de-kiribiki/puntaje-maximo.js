// Puntaje máximo creíble (en gramos) según el nivel en que terminó la partida (el `nivel` del ranking). Lo usa el
// Worker (src/worker.ts) para rechazar puntajes imposibles, además de verificar la partida.
//
// Se sube de nivel apenas se juntan NIVEL.cadaGramos en el nivel, así que en cada nivel terminado se juntó menos que
// eso más el queso más pesado (el que hizo subir), y en el último, menos que NIVEL.cadaGramos:
//
//   máximo(nivel) = nivel · (cadaGramos + el queso más pesado que puede salir) + cadaGramos
import { NIVEL, QUESOS } from './config.js';

const MAS_PESADO = Math.max(...Object.values(QUESOS).map((q) => q.gramos[1]));

export function puntajeMaximo(nivel) {
	return nivel * (NIVEL.cadaGramos + MAS_PESADO) + NIVEL.cadaGramos;
}
