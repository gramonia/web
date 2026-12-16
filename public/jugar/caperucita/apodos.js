// Apodos del ranking. Los usan el juego (para el selector) y el Worker (src/worker.ts, para validar).
// No hay texto libre: un apodo es "<personaje> <adjetivo> <número de 2 cifras>", por ejemplo "Dragón Veloz 42".
// Los adjetivos son invariables (sirven igual para "el Dragón" y para "la Tortuga") y todos amables.
// Si se cambia una lista, los apodos que ya están en el ranking quedan como están.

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

// Separa un apodo en sus tres partes, o devuelve null si no sale de las listas.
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

export const esApodoValido = (apodo) => leerApodo(apodo) !== null;

export function apodoAlAzar() {
	const al = (lista) => lista[Math.floor(Math.random() * lista.length)];
	return { personaje: al(PERSONAJES), adjetivo: al(ADJETIVOS), numero: numeroAlAzar() };
}

export const numeroAlAzar = () => NUMERO.min + Math.floor(Math.random() * (NUMERO.max - NUMERO.min + 1));
