// Apodos del ranking. Los usan el juego (para avisar mientras se escribe y sugerir) y el Worker
// (src/worker.ts), que es el que decide.
// El apodo se escribe libre, con estas reglas (validarApodo):
// - de 3 a 16 caracteres; solo letras (con acentos y ñ), números y espacios;
// - como mucho 3 números (nada de teléfonos, documentos ni años de nacimiento);
// - sin palabras feas ni datos de contacto (palabras-prohibidas.js).
// Las listas de abajo sirven para el botón 🎲, que sugiere un apodo como "Dragón Veloz 42".
// Los adjetivos son invariables (sirven igual para "el Dragón" y para "la Tortuga") y todos amables.
import { tienePalabraFea } from './palabras-prohibidas.js';

export const PERSONAJES = [
	// De Gramonia
	'Candela', 'Rocanón', 'Kiribiki', 'Hada', 'Dragón', 'Sirenhada', 'Lobo', 'Hormiga',
	// Animales
	'Zorro', 'Búho', 'Tortuga', 'Conejo', 'Gato', 'Panda', 'Pingüino', 'Delfín',
	'Ardilla', 'Mariposa', 'Colibrí', 'Koala', 'Jirafa', 'Ballena', 'Erizo', 'Carpincho',
];

export const ADJETIVOS = [
	'Veloz', 'Valiente', 'Feliz', 'Alegre', 'Brillante', 'Gigante', 'Audaz', 'Amable',
	'Dulce', 'Genial', 'Estelar', 'Fuerte', 'Sonriente', 'Elegante', 'Gentil', 'Ágil',
];

export const NUMERO = { min: 10, max: 99 };

export const armarApodo = (personaje, adjetivo, numero) => `${personaje} ${adjetivo} ${numero}`;

export const APODO = { min: 3, max: 16, numerosMax: 3 }; // con 3 números no entra un año (de nacimiento)

// Espacios de más afuera y Unicode en su forma normal (NFC)
export const limpiarApodo = (texto) => (typeof texto === 'string' ? texto.normalize('NFC').replace(/\s+/g, ' ').trim() : '');

// Devuelve { apodo } (ya limpio) o { error: 'mensaje para chicos' }
export function validarApodo(texto) {
	const apodo = limpiarApodo(texto);
	if (apodo.length < APODO.min) return { error: `El apodo tiene que tener al menos ${APODO.min} letras.` };
	if (apodo.length > APODO.max) return { error: `El apodo puede tener hasta ${APODO.max} letras.` };
	if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ]+$/.test(apodo)) return { error: 'Usá solo letras, números y espacios.' };
	if ((apodo.match(/[0-9]/g) || []).length > APODO.numerosMax) return { error: `Usá como mucho ${APODO.numerosMax} números.` };
	if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(apodo)) return { error: 'El apodo tiene que tener alguna letra.' };
	if (tienePalabraFea(apodo)) return { error: 'Ese apodo no se puede usar. ¡Probá con otro!' };
	return { apodo };
}

export const esApodoValido = (texto) => !('error' in validarApodo(texto));

// Separa un apodo armado con las listas en sus tres partes, o devuelve null si no salió de ellas.
export function leerApodo(apodo) {
	if (typeof apodo !== 'string' || apodo.length > 40) return null;
	const texto = apodo.normalize('NFC');
	const m = /^(\S+) (\S+) (\d{2})$/.exec(texto);
	if (!m) return null;
	const [, personaje, adjetivo, cifras] = m;
	const numero = Number(cifras);
	if (!PERSONAJES.includes(personaje) || !ADJETIVOS.includes(adjetivo)) return null;
	if (numero < NUMERO.min || numero > NUMERO.max) return null;
	return { personaje, adjetivo, numero };
}


export function apodoAlAzar() {
	const al = (lista) => lista[Math.floor(Math.random() * lista.length)];
	return { personaje: al(PERSONAJES), adjetivo: al(ADJETIVOS), numero: numeroAlAzar() };
}

export const numeroAlAzar = () => NUMERO.min + Math.floor(Math.random() * (NUMERO.max - NUMERO.min + 1));
