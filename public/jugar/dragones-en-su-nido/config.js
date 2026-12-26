// Todo lo ajustable de Cada dragón en su nido: niveles y colores de los nidos.

export const NIVELES = [5, 5, 6, 6, 7, 7, 8, 8]; // lado del tablero de cada nivel

// Los tramos del menú: niveles de `desde` a `hasta` (sin incluirlo) y el lado de un tablero al azar
export const TRAMOS = [
	{ nombre: '5 dragones', desde: 0, hasta: 2, azar: 5 },
	{ nombre: '6 dragones', desde: 2, hasta: 4, azar: 6 },
	{ nombre: '7 dragones', desde: 4, hasta: 6, azar: 7 },
	{ nombre: '8 dragones', desde: 6, hasta: 8, azar: 8 },
];

// Colores del dibujo (acuarela clara); los nidos se separan además con una línea gruesa
export const NIDOS = ['#f4b1ac', '#fbe39a', '#b5d9a8', '#b3d0ee', '#d3b8e8', '#f7c79b', '#bfe3df', '#ddcdb8'];
