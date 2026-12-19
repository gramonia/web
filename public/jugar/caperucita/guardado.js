// Progreso guardado en localStorage. Si el navegador no deja guardar (modo privado, etc.), el juego sigue igual.
import { crearAlmacen } from '../comun/guardado.js';

const almacen = crearAlmacen('gramonia-caperucita');
const leer = almacen.leer;
const escribir = almacen.escribir;

// nivel: 0 = tutorial, 1..7 = color que se está buscando (rojo..violeta), 8 = tramo final hasta la pluma
export const leerProgreso = () => {
	const d = leer();
	return { nivel: Math.min(8, Math.max(0, d.nivel | 0)), record: d.record | 0, completo: !!d.completo };
};
export const guardarNivel = (nivel) => escribir({ nivel });
export const guardarRecord = (puntos) => almacen.guardarRecord(puntos);
export const guardarCompleto = () => escribir({ completo: true, nivel: 0 });
export const leerSilencio = () => !!leer().silencio;
export const guardarSilencio = (silencio) => escribir({ silencio });
// Último apodo elegido para el ranking
export const leerUltimoApodo = () => (typeof leer().apodo === 'string' ? leer().apodo : null);
export const guardarUltimoApodo = (apodo) => escribir({ apodo });
