// Apodos del ranking. Los usan el juego (para avisar mientras se escribe) y el Worker
// (src/worker.ts), que es el que decide.
// El apodo se escribe libre, con estas reglas (validarApodo):
// - de 3 a 20 caracteres; solo letras (con acentos y ñ) y espacios;
// - sin números: así no se confunde con el puntaje (que lo calcula el servidor) ni entran teléfonos o años;
// - sin palabras feas ni datos de contacto (palabras-prohibidas.js).
import { tienePalabraFea } from './palabras-prohibidas.js';

export const APODO = { min: 3, max: 20 };

export const limpiarApodo = (texto) => (typeof texto === 'string' ? texto.normalize('NFC').replace(/\s+/g, ' ').trim() : '');

// Devuelve { apodo } (ya limpio) o { error: 'mensaje para chicos' }
export function validarApodo(texto) {
	const apodo = limpiarApodo(texto);
	if (apodo.length < APODO.min) return { error: `El apodo tiene que tener al menos ${APODO.min} letras.` };
	if (apodo.length > APODO.max) return { error: `El apodo puede tener hasta ${APODO.max} letras.` };
	if (/[0-9]/.test(apodo)) return { error: 'El apodo va sin números: los puntos se cuentan solos.' };
	if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/.test(apodo)) return { error: 'Usá solo letras y espacios.' };
	if (tienePalabraFea(apodo)) return { error: 'Ese apodo no se puede usar. ¡Probá con otro!' };
	return { apodo };
}
