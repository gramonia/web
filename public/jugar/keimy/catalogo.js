// Clientes y objetos del taller. Las coordenadas de piezas y manchas son del lienzo de cada objeto
// (`ancho` × `alto`), el mismo de sus dibujos: `img/objetos/<objeto>_<pieza>.webp` y `..._mugre.webp`.
//
// Pieza: `forma`, `color`, `estilo` (detalles del dibujo provisorio), `quitable`, `debajoDe` (otra pieza que la tapa:
// no se ve ni se alcanza hasta sacar esa) y `manchas`. Otros nombres de dibujo: `imagen` y `imagenMugre` (del lienzo
// entero) o `dibujo` (solo la pieza, estirada por el medio). Las piezas con el mismo `grupo` son intercambiables.
// `sonido`: el que hace al encastrar y al apretarla con el dedo (si no, `clic` al encastrar).
// Para los arreglos (segunda etapa de desarrollo) una pieza puede traer `rota: true` y
// `arreglos: ['tornilloFlojo', 'teclaFaltante', 'rayon', 'lenteRayado']`.
// Mancha: `mugre` (ver MUGRES en config.js), `forma` y, si hace falta, `capas`, `debajoDe` e `intensidad` (de 0 a 1:
// qué tan tapada se ve la pieza con la mugre entera).
//
// Formas: { tipo: 'rect', x, y, ancho, alto, radio }, { tipo: 'elipse', x, y, rx, ry } (x, y = centro),
// { tipo: 'marco', x, y, ancho, alto, radio, borde } (un rectángulo con hueco) y { tipo: 'puntos', puntos: [[x, y, r]…] }.

import { MIGAS_TECLADO } from './teclado-migas.js';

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

// Teclas del teclado de Kiribiki, alineadas a mano con los huecos de img/objetos/teclado.webp. Por fila: la altura
// del centro de los huecos, el tipo de cada casilla (una letra de TIPOS_DE_TECLA) y el centro x de cada una.
// Las teclas del mismo tipo son intercambiables: cualquiera entra en cualquier hueco de su tipo.
const TIPOS_DE_TECLA = {
	b: { dibujo: 'tecla_chica_blanca', ancho: 16, color: '#f7ecd6' },
	c: { dibujo: 'tecla_chica_color', ancho: 16, color: '#ec9f7e' },
	m: { dibujo: 'tecla_chica_morada', ancho: 16, color: '#a9bfcf' },
	a: { dibujo: 'tecla_chica_amarilla', ancho: 16, color: '#f3d27a' },
	M: { dibujo: 'tecla_media', ancho: 32, color: '#f7ecd6' },
	R: { dibujo: 'tecla_media_rosada', ancho: 32, color: '#eeaaa0' },
	L: { dibujo: 'tecla_larga', ancho: 98, color: '#f7ecd6' },
};
const ALTO_TECLA = 16;
// La tecla es un poco más grande que su hueco y su borde de abajo cae más abajo (se ve el costado)
const CORRIMIENTO_TECLA = { x: 0, y: 0.6 };
const FILAS_DE_TECLAS = [
	[59.8, 'ccccmbaabccbbbb', [21.1, 43.2, 60.4, 77.6, 95.0, 117.1, 134.3, 151.4, 168.7, 190.8, 208.0, 224.9, 242.2, 262.5, 279.7]],
	[79.6, 'bcbbccccmbbbaRc', [20.5, 37.5, 54.8, 71.8, 88.9, 105.9, 123.0, 140.1, 157.2, 174.2, 191.3, 208.3, 225.4, 251.2, 279.7]],
	[95.9, 'bcbccmaabbcbbbc', [24.5, 46.2, 63.4, 80.6, 97.6, 114.8, 132.2, 149.1, 166.4, 183.3, 200.3, 217.5, 234.6, 256.3, 279.6]],
	[112.2, 'bbcbabcmccbbRc', [26.8, 50.5, 67.6, 85.1, 102.2, 119.4, 136.6, 153.7, 170.9, 188.0, 205.2, 222.4, 249.6, 279.6]],
	[128.7, 'Mbcbcccmaccmc', [29.7, 59.1, 76.3, 93.8, 110.9, 128.2, 145.4, 162.6, 179.9, 197.0, 214.5, 237.2, 261.9]],
	[145.4, 'cabLbcbcb', [22.9, 44.8, 66.3, 129.6, 194.7, 216.6, 244.0, 261.3, 278.7]],
];
// Una de cada TIERRA_CADA teclas trae tierra encima (además de las migas que esconde)
const TIERRA_CADA = 7;

const teclas = FILAS_DE_TECLAS.flatMap(([y, tipos, xs], fila) =>
	xs.map((x, i) => {
		const tipo = TIPOS_DE_TECLA[tipos[i]];
		const forma = rect(x - tipo.ancho / 2 + CORRIMIENTO_TECLA.x, y - ALTO_TECLA / 2 + CORRIMIENTO_TECLA.y, tipo.ancho, ALTO_TECLA, 3);
		const n = fila * 16 + i;
		return {
			id: `tecla${fila + 1}_${i + 1}`,
			nombre: 'Tecla',
			forma,
			color: tipo.color,
			estilo: 'tecla',
			dibujo: `objetos/${tipo.dibujo}`,
			grupo: tipo.dibujo,
			sonido: 'tecla',
			quitable: true,
			manchas: n % TIERRA_CADA === 3 ? [{ id: 'tierra', mugre: 'tierra', forma, intensidad: 0.45 }] : [],
		};
	}),
);

const teclado = {
	id: 'teclado',
	nombre: 'Teclado',
	cliente: 'kiribiki',
	pedido: '¿Me limpiás el teclado? Se me cayó queso adentro…',
	etapa: 1,
	jugable: true,
	ancho: 300,
	alto: 170,
	piezas: [
		{
			id: 'carcasa',
			nombre: 'Carcasa',
			forma: rect(1.8, 41.2, 296.2, 127.4, 8),
			color: '#f3e6cc',
			estilo: 'carcasaTeclado',
			imagen: 'objetos/teclado',
			imagenMugre: 'objetos/teclado_mugre',
			huecos: teclas.map((t) => t.forma),
			// Las migas que quedan abajo de una tecla no se alcanzan hasta sacarla
			manchas: [{ id: 'migas', mugre: 'migas', forma: { tipo: 'puntos', puntos: MIGAS_TECLADO } }],
		},
		...teclas,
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
