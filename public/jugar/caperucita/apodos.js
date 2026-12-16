// Apodos del ranking. Los usan el juego (para avisar mientras se escribe y sugerir) y el Worker
// (src/worker.ts), que es el que decide.
// El apodo se escribe libre, con estas reglas (validarApodo):
// - de 3 a 20 caracteres; solo letras (con acentos y ñ) y espacios;
// - sin números: así no se confunde con el puntaje (que lo calcula el servidor) ni entran teléfonos o años;
// - sin palabras feas ni datos de contacto (palabras-prohibidas.js).
// Las listas de abajo sirven para el botón 🎲, que sugiere un apodo como "Dragón Veloz".
// Los adjetivos son invariables (sirven igual para "el Dragón" y para "la Tortuga") y todos amables.
import { tienePalabraFea } from './palabras-prohibidas.js';

export const PERSONAJES = [
	// De Gramonia
	'Regina', 'Rocanón', 'Kiribiki', 'Hada', 'Dragón', 'Sirenhada', 'Lobo', 'Hormiga',
	// Animales
	'Zorro', 'Búho', 'Tortuga', 'Conejo', 'Gato', 'Panda', 'Pingüino', 'Delfín',
	'Ardilla', 'Mariposa', 'Colibrí', 'Koala', 'Jirafa', 'Ballena', 'Erizo', 'Carpincho',
];

export const ADJETIVOS = [
	'Veloz', 'Valiente', 'Feliz', 'Alegre', 'Brillante', 'Gigante', 'Audaz', 'Amable',
	'Dulce', 'Genial', 'Estelar', 'Fuerte', 'Sonriente', 'Elegante', 'Gentil', 'Ágil',
];

export const APODO = { min: 3, max: 20 };

// Espacios de más afuera y Unicode en su forma normal (NFC)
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

export const esApodoValido = (texto) => !('error' in validarApodo(texto));

// Sugerencia para el botón 🎲: personaje + adjetivo (todas entran en APODO.max)
export function apodoAlAzar() {
	const al = (lista) => lista[Math.floor(Math.random() * lista.length)];
	return `${al(PERSONAJES)} ${al(ADJETIVOS)}`;
}
