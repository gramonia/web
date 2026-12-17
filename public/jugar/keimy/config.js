export const LIENZO = { ancho: 360 };

// Tamaño de cada celda de mugre y espera para que una celda vuelva a contar si el dedo se queda quieto en ella.
// Se ajustan probando en el celular: celdas más chicas y espera más larga hacen la limpieza más lenta.
export const CELDA = 10;
export const REINGRESO_MS = 150;

// Distancia (en unidades del lienzo) a la que una pieza suelta encastra sola en su lugar
export const IMAN = 46;

const COLUMNAS = ['dedo', 'trapo', 'plumero', 'aguaJabon', 'detergente', 'quitamanchas'];

// Capas que saca cada pasada de las herramientas de la tienda chica (0 = no sirve)
const TABLA = {
	tierra: { nombre: 'Tierra', capas: 5, saca: [1, 2, 0, 0, 0, 0] },
	telarana: { nombre: 'Telaraña', capas: 3, saca: [0, 1, 2, 0, 0, 0] },
	barro: { nombre: 'Barro', capas: 10, saca: [0, 0, 0, 1, 2, 3] },
	migas: { nombre: 'Migas', capas: 3, saca: [1, 1, 2, 0, 0, 0] },
	pegajosa: { nombre: 'Mancha pegajosa', capas: 6, saca: [0, 0, 0, 1, 2, 3] },
	hollin: { nombre: 'Hollín', capas: 6, saca: [0, 1, 0, 1, 2, 2] },
	cera: { nombre: 'Cera', capas: 4, saca: [0, 0, 0, 0, 1, 2] },
	arenaAlgas: { nombre: 'Arena y algas', capas: 4, saca: [1, 1, 0, 2, 2, 2] },
	harinaChocolate: { nombre: 'Harina y chocolate', capas: 5, saca: [0, 1, 0, 2, 2, 3] },
};

export const MUGRES = Object.fromEntries(Object.entries(TABLA).map(([id, m]) => [id, { id, nombre: m.nombre, capas: m.capas }]));

const sacaDeLaTabla = (columna) =>
	Object.fromEntries(Object.entries(TABLA).map(([mugre, m]) => [mugre, m.saca[COLUMNAS.indexOf(columna)]]).filter(([, n]) => n > 0));

// `radio`: el ancho de la pasada, en unidades del lienzo. `etapa`: en qué tienda se vende.
export const HERRAMIENTAS = {
	dedo: { nombre: 'Dedo', etapa: 1, precio: 0, radio: 12, saca: sacaDeLaTabla('dedo') },
	trapo: { nombre: 'Trapo', etapa: 1, precio: 0, radio: 20, saca: sacaDeLaTabla('trapo') },
	plumero: { nombre: 'Plumero', etapa: 1, precio: 5, radio: 24, saca: sacaDeLaTabla('plumero') },
	aguaJabon: { nombre: 'Agua y jabón', etapa: 1, precio: 8, radio: 20, saca: sacaDeLaTabla('aguaJabon') },
	detergente: { nombre: 'Detergente', etapa: 1, precio: 15, radio: 18, saca: sacaDeLaTabla('detergente') },
	quitamanchas: { nombre: 'Quitamanchas', etapa: 1, precio: 25, radio: 14, saca: sacaDeLaTabla('quitamanchas') },
	aspiradora: { nombre: 'Aspiradora de mano', etapa: 2, precio: 30, radio: 22, saca: { tierra: 3, migas: 3 } },
	cepilloAlfombras: { nombre: 'Cepillo de alfombras', etapa: 2, precio: 25, radio: 26, saca: { tierra: 2, migas: 2, arenaAlgas: 2, harinaChocolate: 1 } },
	pincel: { nombre: 'Pincel', etapa: 2, precio: 20, radio: 10, saca: { tierra: 2, telarana: 2, migas: 1 } },
	gamuza: { nombre: 'Gamuza', etapa: 2, precio: 20, radio: 20, saca: { tierra: 2, hollin: 2, cera: 1, pegajosa: 1 } },
	manguera: { nombre: 'Manguera', etapa: 3, precio: 50, radio: 30, saca: { ...sacaDeLaTabla('aguaJabon'), barro: 3 } },
	canonEspuma: { nombre: 'Cañón de espuma', etapa: 3, precio: 70, radio: 34, saca: { barro: 3, pegajosa: 3, hollin: 2, cera: 1, arenaAlgas: 2, harinaChocolate: 3 } },
	secadorGoma: { nombre: 'Secador de goma', etapa: 3, precio: 40, radio: 30, saca: { tierra: 1, arenaAlgas: 2, barro: 1 } },
	ceraLustradora: { nombre: 'Cera y lustradora', etapa: 3, precio: 60, radio: 28, saca: { cera: 3, hollin: 1 } },
};

export const HERRAMIENTAS_INICIALES = ['dedo', 'trapo'];

// Todo lo que vende el Lobo. `etapa`: en qué tienda aparece. Las ampliaciones desbloquean la etapa `abre`.
// Las de arreglo están cargadas pero ocultas hasta que existan los arreglos.
export const PRODUCTOS = [
	{ id: 'plumero', tipo: 'herramienta', etapa: 1, precio: 5 },
	{ id: 'aguaJabon', tipo: 'herramienta', etapa: 1, precio: 8 },
	{ id: 'perfume', tipo: 'perfume', nombre: 'Perfume', etapa: 1, precio: 10 },
	{ id: 'detergente', tipo: 'herramienta', etapa: 1, precio: 15 },
	{ id: 'quitamanchas', tipo: 'herramienta', etapa: 1, precio: 25 },
	{ id: 'etapa2', tipo: 'ampliacion', nombre: 'Ampliar la tienda', etapa: 1, precio: 60, abre: 2 },
	{ id: 'aspiradora', tipo: 'herramienta', etapa: 2, precio: 30 },
	{ id: 'cepilloAlfombras', tipo: 'herramienta', etapa: 2, precio: 25 },
	{ id: 'pincel', tipo: 'herramienta', etapa: 2, precio: 20 },
	{ id: 'gamuza', tipo: 'herramienta', etapa: 2, precio: 20 },
	{ id: 'lavadero', tipo: 'ampliacion', nombre: 'Lavadero', etapa: 2, precio: 150, abre: 3 },
	{ id: 'manguera', tipo: 'herramienta', etapa: 3, precio: 50 },
	{ id: 'canonEspuma', tipo: 'herramienta', etapa: 3, precio: 70 },
	{ id: 'secadorGoma', tipo: 'herramienta', etapa: 3, precio: 40 },
	{ id: 'ceraLustradora', tipo: 'herramienta', etapa: 3, precio: 60 },
	{ id: 'destornillador', tipo: 'arreglo', nombre: 'Destornillador', etapa: 1, precio: 20, oculto: true },
	{ id: 'pegamento', tipo: 'arreglo', nombre: 'Pegamento', etapa: 1, precio: 15, oculto: true },
	{ id: 'lijaPinturas', tipo: 'arreglo', nombre: 'Lija y pinturas', etapa: 1, precio: 25, oculto: true },
	{ id: 'repuestos', tipo: 'arreglo', nombre: 'Repuestos', etapa: 1, precio: 5, oculto: true },
];

export const ETAPAS = {
	1: { nombre: 'Tienda chica', pago: [3, 6] },
	2: { nombre: 'Tienda ampliada', pago: [8, 12] },
	3: { nombre: 'Lavadero', pago: [15, 25] },
};

// El perfume es un toque final opcional: suma una piedra más al pago
export const PIEDRA_PERFUME = 1;

export const PIEDRAS = [
	{ id: 'rojo', nombre: 'Roja', css: '#e5383b' },
	{ id: 'naranja', nombre: 'Naranja', css: '#f3842a' },
	{ id: 'amarillo', nombre: 'Amarilla', css: '#f6c90e' },
	{ id: 'verde', nombre: 'Verde', css: '#3fae4a' },
	{ id: 'celeste', nombre: 'Celeste', css: '#4fb8ec' },
	{ id: 'azul', nombre: 'Azul', css: '#2d5bd0' },
	{ id: 'violeta', nombre: 'Violeta', css: '#a347c9' },
];

export const COLORES_MUGRE = {
	tierra: { base: '#8a6a45', grano: '#5e4428' },
	telarana: { base: '#e9e6ef', grano: '#b9b4c4' },
	barro: { base: '#6b4a2b', grano: '#45301b' },
	migas: { base: '#f2c94c', grano: '#d49a1e' },
	pegajosa: { base: '#c8283f', grano: '#8f1328' },
	hollin: { base: '#3a3532', grano: '#1d1a19' },
	cera: { base: '#f4ecd2', grano: '#dccb98' },
	arenaAlgas: { base: '#e2c98f', grano: '#5f8a3c' },
	harinaChocolate: { base: '#f4efe6', grano: '#5a3520' },
};

// Partículas que suelta cada mugre al limpiarse y el tope de partículas en pantalla
export const PARTICULAS = {
	tope: 140,
	topeMovimientoReducido: 30,
	porMugre: {
		tierra: 'polvo', telarana: 'hilos', barro: 'gotas', migas: 'migas', pegajosa: 'gotas',
		hollin: 'polvo', cera: 'escamas', arenaAlgas: 'polvo', harinaChocolate: 'polvo',
	},
	// Migas sueltas dibujadas: img/efectos/miga_1.webp … miga_N.webp
	dibujosDeMiga: 8,
	porHerramienta: { aguaJabon: 'burbujas', detergente: 'burbujas', quitamanchas: 'burbujas', manguera: 'gotas', canonEspuma: 'burbujas' },
};

// Las garras en primera persona (img/personajes/garras_01.webp…): cuadros por segundo mientras se frota, el punto
// del dibujo que sigue al dedo (entre las dos garras, en fracción del ancho y del alto), qué tan rápido lo alcanza,
// el ancho en pantalla (en fracción del lienzo) y desde qué altura del dibujo se estira el brazo
export const GARRAS = { porSegundo: 10, ancla: { x: 0.47, y: 0.42 }, seguimiento: 18, ancho: 1.3, brazo: 0.72 };

export const MUSICA = 'sonidos/musica_taller.mp3';
