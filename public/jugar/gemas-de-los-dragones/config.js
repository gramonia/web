// Todo lo ajustable de Las gemas de los dragones: niveles y gemas.

// Lado del tablero: [filas, columnas] de cada bloque
export const FORMAS = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };

// pistas = gemas que ya vienen engarzadas. Cambiarlas cambia los tableros de esos niveles.
export const NIVELES = [
	{ n: 4, pistas: 11 }, { n: 4, pistas: 9 }, { n: 4, pistas: 7 }, { n: 4, pistas: 5 },
	{ n: 6, pistas: 24 }, { n: 6, pistas: 20 }, { n: 6, pistas: 16 }, { n: 6, pistas: 12 },
	{ n: 9, pistas: 50 }, { n: 9, pistas: 43 }, { n: 9, pistas: 36 }, { n: 9, pistas: 30 },
];

// Los tramos del menú: niveles de `desde` a `hasta` (sin incluirlo) y cómo es un tablero al azar
export const TRAMOS = [
	{ nombre: '4 gemas', desde: 0, hasta: 4, azar: { n: 4, pistas: 6 } },
	{ nombre: '6 gemas', desde: 4, hasta: 8, azar: { n: 6, pistas: 15 } },
	{ nombre: 'Las 9 islas', desde: 8, hasta: 12, azar: { n: 9, pistas: 34 } },
];

// Una por isla: las siete del arcoíris, Gramonia (la pluma) y la Isla Negra (la luna). La 1 es img/gema-1.webp, y así.
export const GEMAS = [
	'la gema roja', 'la gema amarilla', 'la gema verde', 'la gema azul', 'la gema violeta',
	'la gema naranja', 'la gema celeste', 'la pluma de Gramonia', 'la luna de la Isla Negra',
];
