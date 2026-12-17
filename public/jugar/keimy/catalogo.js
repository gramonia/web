// Clientes y objetos del taller. Las coordenadas de piezas y manchas son del lienzo de cada objeto
// (`ancho` × `alto`), el mismo de sus dibujos: `img/objetos/<objeto>_<pieza>.png` y `..._mugre.png`.
//
// Pieza: `forma`, `color`, `estilo` (detalles del dibujo provisorio), `quitable`, `debajoDe` (otra pieza que la tapa:
// no se ve ni se alcanza hasta sacar esa) y `manchas`. Para los arreglos (segunda etapa de desarrollo) una pieza
// puede traer `rota: true` y `arreglos: ['tornilloFlojo', 'teclaFaltante', 'rayon', 'lenteRayado']`.
// Mancha: `mugre` (ver MUGRES en config.js), `forma` y, si hace falta, `capas` y `debajoDe`.
//
// Formas: { tipo: 'rect', x, y, ancho, alto, radio }, { tipo: 'elipse', x, y, rx, ry } (x, y = centro),
// { tipo: 'marco', x, y, ancho, alto, radio, borde } (un rectángulo con hueco) y { tipo: 'puntos', puntos: [[x, y, r]…] }.

export const CLIENTES = {
	kiribiki: { nombre: 'Kiribiki', imagen: '/img/personajes/kiribiki.webp', color: '#f6c90e' },
	papa: { nombre: 'Papá', imagen: '/img/personajes/papa.webp', color: '#4fb8ec' },
	anita: { nombre: 'Anita', imagen: '/img/personajes/anita.webp', color: '#f49ac1' },
	lobo: { nombre: 'el Lobo', imagen: '/img/personajes/lobo.webp', color: '#8d8f99' },
	dragones: { nombre: 'los dragones', imagen: '/img/personajes/dragones.webp', color: '#3fae4a' },
	sirenhadas: { nombre: 'las SirenHadas', imagen: '/img/personajes/sirenhadas.webp', color: '#4fb8ec' },
	hadas: { nombre: 'las Hadas', color: '#f3a6ff' },
	cleo: { nombre: 'Cleo', imagen: '/img/personajes/cleo.webp', color: '#f3842a' },
	leon: { nombre: 'León', color: '#e0a339' },
	hadaMadrina: { nombre: 'el Hada Madrina', imagen: '/img/personajes/hada_madrina.webp', color: '#a347c9' },
	gobi: { nombre: 'Gobi', imagen: '/img/personajes/gobi.webp', color: '#8a6a45' },
};

const rect = (x, y, ancho, alto, radio = 0) => ({ tipo: 'rect', x, y, ancho, alto, radio });
const elipse = (x, y, rx, ry) => ({ tipo: 'elipse', x, y, rx, ry });
const puntos = (...lista) => ({ tipo: 'puntos', puntos: lista });

const filaDeTeclas = (n, y) => ({
	id: `teclas${n}`,
	nombre: `Teclas (fila ${n})`,
	forma: rect(16, y, 268, 30, 6),
	color: '#fffaf0',
	estilo: 'teclas',
	quitable: true,
	manchas: [{ id: 'tierra', mugre: 'tierra', forma: elipse(60 + n * 55, y + 15, 46, 13) }],
});

const migasDebajo = (n, y) => ({
	id: `migas${n}`,
	mugre: 'migas',
	debajoDe: `teclas${n}`,
	forma: puntos([40, y + 10, 9], [78, y + 20, 8], [120, y + 12, 10], [170, y + 18, 9], [212, y + 9, 8], [252, y + 19, 9]),
});

const teclado = {
	id: 'teclado',
	nombre: 'Teclado',
	cliente: 'kiribiki',
	pedido: '¿Me limpiás el teclado? Se me cayó queso adentro…',
	etapa: 1,
	jugable: true,
	ancho: 300,
	alto: 136,
	piezas: [
		{
			id: 'carcasa',
			nombre: 'Carcasa',
			forma: rect(0, 0, 300, 136, 16),
			color: '#cfc8bd',
			manchas: [
				{ id: 'tierraBorde', mugre: 'tierra', forma: rect(8, 118, 284, 14, 6) },
				migasDebajo(1, 16),
				migasDebajo(2, 52),
				migasDebajo(3, 88),
			],
		},
		filaDeTeclas(1, 16),
		filaDeTeclas(2, 52),
		filaDeTeclas(3, 88),
	],
};

const telefono = {
	id: 'telefono',
	nombre: 'Teléfono',
	cliente: 'papa',
	pedido: 'Keimy, el teléfono quedó todo pegajoso de mermelada de frutillas.',
	etapa: 1,
	jugable: true,
	ancho: 180,
	alto: 300,
	piezas: [
		{
			id: 'tapa',
			nombre: 'Tapa',
			forma: rect(10, 8, 160, 284, 26),
			color: '#4a5568',
			manchas: [
				{ id: 'tierraArriba', mugre: 'tierra', debajoDe: 'funda', forma: rect(12, 10, 156, 14, 8) },
				{ id: 'tierraAbajo', mugre: 'tierra', debajoDe: 'funda', forma: rect(12, 276, 156, 14, 8) },
			],
		},
		{
			id: 'pantalla',
			nombre: 'Pantalla',
			forma: rect(26, 34, 128, 226, 10),
			color: '#1b2a3a',
			estilo: 'pantalla',
			manchas: [
				{ id: 'mermelada', mugre: 'pegajosa', forma: elipse(70, 110, 36, 28) },
				{ id: 'mermelada2', mugre: 'pegajosa', forma: elipse(118, 200, 26, 34) },
				{ id: 'huellas', mugre: 'tierra', forma: puntos([60, 190, 13], [112, 72, 12], [88, 238, 12], [124, 140, 11]) },
			],
		},
		{
			id: 'funda',
			nombre: 'Funda',
			forma: { tipo: 'marco', x: 0, y: 0, ancho: 180, alto: 300, radio: 32, borde: 16 },
			color: '#e5383b',
			quitable: true,
			manchas: [
				{ id: 'mermeladaFunda', mugre: 'pegajosa', forma: elipse(16, 60, 22, 34) },
				{ id: 'tierraFunda', mugre: 'tierra', forma: elipse(160, 250, 24, 40) },
			],
		},
	],
};

const cajita = {
	id: 'cajita',
	nombre: 'Cajita de música',
	cliente: 'anita',
	pedido: 'La bailarina no se ve de tanta cera de velas. ¡Y hay telarañas!',
	etapa: 1,
	jugable: true,
	ancho: 260,
	alto: 220,
	piezas: [
		{
			id: 'mecanismo',
			nombre: 'Mecanismo',
			forma: rect(22, 70, 216, 146, 12),
			color: '#c98b5a',
			estilo: 'cajita',
			manchas: [
				{ id: 'ceraFrente', mugre: 'cera', forma: puntos([70, 150, 16], [96, 176, 12], [180, 160, 18], [200, 190, 11]) },
				{ id: 'telaranaRincon', mugre: 'telarana', forma: elipse(40, 196, 20, 18) },
				{ id: 'telaranaAdentro', mugre: 'telarana', debajoDe: 'tapa', forma: rect(40, 74, 180, 18, 4) },
			],
		},
		{
			id: 'bailarina',
			nombre: 'Bailarina',
			forma: elipse(130, 44, 22, 36),
			color: '#f7b2cf',
			estilo: 'bailarina',
			quitable: true,
			debajoDe: 'tapa',
			manchas: [{ id: 'ceraBailarina', mugre: 'cera', forma: elipse(130, 50, 16, 18) }],
		},
		{
			id: 'tapa',
			nombre: 'Tapa',
			forma: rect(14, 54, 232, 40, 14),
			color: '#a8643a',
			estilo: 'tapa',
			quitable: true,
			manchas: [
				{ id: 'ceraTapa', mugre: 'cera', forma: elipse(80, 70, 34, 12) },
				{ id: 'telaranaTapa', mugre: 'telarana', forma: elipse(206, 66, 30, 14) },
			],
		},
	],
};

// Cargados como datos: todavía no se juegan
const proximamente = (id, nombre, cliente, etapa, piezas) => ({ id, nombre, cliente, etapa, jugable: false, piezasPrevistas: piezas });

export const OBJETOS = [
	teclado,
	telefono,
	cajita,
	proximamente('anteojos', 'Anteojos', 'lobo', 1, ['marco', 'lentes']),
	proximamente('gema', 'Gema', 'dragones', 1, []),
	proximamente('caracola', 'Caracola', 'sirenhadas', 1, []),
	proximamente('nectar', 'Frasco de néctar', 'hadas', 1, ['frasco', 'tapa']),
	proximamente('campanita', 'Campanita', 'cleo', 1, ['campana', 'badajo']),
	proximamente('alfombra', 'Alfombra', 'leon', 2, []),
	proximamente('cuadroArbol', 'Cuadro del Árbol Mágico', 'hadaMadrina', 2, ['marco', 'vidrio', 'lamina']),
	proximamente('caperuza', 'Caperuza vieja', 'gobi', 2, []),
	// Dueños de los vehículos todavía sin definir (salvo el auto de Papá)
	proximamente('auto', 'Auto', 'papa', 3, ['carroceria', 'ruedas', 'espejos']),
	proximamente('carritoHelados', 'Carrito de helados', null, 3, ['carroceria', 'ruedas']),
	proximamente('vagon', 'Vagón de tren', null, 3, ['carroceria', 'ruedas']),
	proximamente('barquito', 'Barquito del Muelle', null, 3, []),
];

export const objetoPorId = (id) => OBJETOS.find((o) => o.id === id) ?? null;
