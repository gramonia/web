// Clientes y objetos del taller. Las coordenadas de piezas y manchas son del lienzo de cada objeto
// (`ancho` × `alto`), el mismo de sus dibujos: `img/objetos/<dibujos>_<pieza>.webp` y `..._mugre.webp` (`dibujos` es
// el prefijo de los archivos; si no está, el `id` del objeto). Objeto: `soloLimpias` (una pieza encastra recién limpia
// y seca, como en el escurridor), `final` (lo que pasa al quedar reluciente) y `avisoTela` (lo que dice el cliente
// si se usa algo que no sirve sobre su tela).
//
// Pieza: `forma`, `color`, `estilo` (detalles del dibujo provisorio), `quitable`, `debajoDe` (otra pieza que la tapa:
// no se ve ni se alcanza hasta sacar esa) y `manchas`. Otros nombres de dibujo: `imagen` y `imagenMugre` (del lienzo
// entero) o `dibujo` (solo la pieza, estirada por el medio). Las piezas con el mismo `grupo` son intercambiables.
// `sonido`: el que hace al encastrar y al apretarla con el dedo (si no, `clic` al encastrar); `sonidoPoner`, si al
// encastrar suena otro. Objeto: `sonidoSacar`, el de sacar una pieza (si no, `pop`). `empiezaSuelta`: arranca
// en la bandeja (la pila de platos, la bailarina despegada). `tela`: el tipo de tela (ver TELAS en config.js).
// `etiqueta`: el nombre que se escribe sobre la figura provisoria mientras no hay dibujo.
// Pieza rota: `rota: true` y sus `arreglos` (ver arreglos.js): { id, tipo, herramienta, repuesto, vueltas, segundos,
// largo, zona }. Su dibujo roto es `<dibujos>_<pieza>_rota.webp`.
// Mancha: `mugre` (ver MUGRES en config.js), `forma` y, si hace falta, `capas`, `debajoDe`, `alFinal` (aparece cuando
// el resto de la pieza está limpio: lo opaco de la vajilla) e `intensidad` (de 0 a 1: qué tan tapada se ve la pieza con la mugre entera).
//
// `dibujo` y `dibujoMugre` (solo la pieza, recortada) con `dibujoEntero` se dibujan enteros en la caja de la pieza.
// `sobre`: la pieza va encima de otra (el disco sobre la carcasa): entra después y sale antes que esa.
// `dibujoSuelta` y `cajaSuelta`: cómo se ve fuera del objeto (en la bandeja y de cerca), si no es igual que armada.
// Objeto: `entero` (un dibujo del objeto armado, y `<entero>_rota`: se ve ese mientras están todas las piezas puestas),
// `limpiarAntes` (se desarma recién limpio), `armarArreglado` (cada pieza vuelve a su lugar recién arreglada) y
// `avisos` (los textos de la vajilla: ver platos).
//
// Formas: { tipo: 'rect', x, y, ancho, alto, radio }, { tipo: 'elipse', x, y, rx, ry } (x, y = centro),
// { tipo: 'marco', x, y, ancho, alto, radio, borde } (un rectángulo con hueco) y { tipo: 'puntos', puntos: [[x, y, r]…] }.

import { MIGAS_TECLADO } from './teclado-migas.js';
import { VAJILLA } from './vajilla-manchas.js';
import { TELEFONO_ANTIGUO } from './telefono-antiguo.js';
import { caja, centro } from './formas.js';

export const CLIENTES = {
	kiribiki: { nombre: 'Kiribiki', imagen: '/img/personajes/kiribiki.webp', color: '#f6c90e' },
	papa: { nombre: 'Papá', imagen: '/img/personajes/papa.webp', color: '#4fb8ec' },
	anita: { nombre: 'Anita', imagen: '/img/personajes/anita.webp', color: '#f49ac1' },
	lobo: { nombre: 'el Lobo', imagen: '/img/personajes/lobo.webp', color: '#8d8f99' },
	dragones: { nombre: 'los dragones', imagen: '/img/personajes/dragones.webp', color: '#3fae4a', plural: true },
	sirenhadas: { nombre: 'las SirenHadas', imagen: '/img/personajes/sirenhadas.webp', color: '#4fb8ec', plural: true },
	hadas: { nombre: 'las Hadas', color: '#f3a6ff', plural: true },
	cleo: { nombre: 'Cleo', imagen: '/img/personajes/cleo.webp', color: '#f3842a' },
	leon: { nombre: 'León', color: '#e0a339' },
	hadaMadrina: { nombre: 'el Hada Madrina', imagen: '/img/personajes/hada_madrina.webp', color: '#a347c9' },
	gobi: { nombre: 'Gobi', imagen: '/img/personajes/gobi.webp', color: '#8a6a45' },
	// `manos`: dónde llevan la vajilla, en fracciones del dibujo desde el centro de los pies (la jirafa, en el medio)
	pasteleros: { nombre: 'el Oso, la Jirafa y el Alce', color: '#c98b5a', plural: true, manos: { x: 0.02, y: 0.42 } },
};

const rect = (x, y, ancho, alto, radio = 0) => ({ tipo: 'rect', x, y, ancho, alto, radio });
const elipse = (x, y, rx, ry) => ({ tipo: 'elipse', x, y, rx, ry });
const puntos = (...lista) => ({ tipo: 'puntos', puntos: lista });

// Teclas del teclado de Kiribiki, alineadas a mano con los huecos de img/objetos/teclado.webp. Por fila: la altura
// del centro de los huecos, el tipo de cada casilla (una letra de TIPOS_DE_TECLA) y el centro x de cada una.
// Las teclas del mismo tipo son intercambiables: cualquiera entra en cualquier hueco de su tipo.
// `sonido`: el clic de cada tipo al apretarla con el dedo
const TIPOS_DE_TECLA = {
	b: { dibujo: 'tecla_chica_blanca', ancho: 16, color: '#f7ecd6', sonido: 'tecla_chica' },
	c: { dibujo: 'tecla_chica_color', ancho: 16, color: '#ec9f7e', sonido: 'tecla_chica' },
	m: { dibujo: 'tecla_chica_morada', ancho: 16, color: '#a9bfcf', sonido: 'tecla_chica' },
	a: { dibujo: 'tecla_chica_amarilla', ancho: 16, color: '#f3d27a', sonido: 'tecla_chica' },
	M: { dibujo: 'tecla_media', ancho: 32, color: '#f7ecd6', sonido: 'tecla_media_blanca' },
	R: { dibujo: 'tecla_media_rosada', ancho: 32, color: '#eeaaa0', sonido: 'tecla_media_rosa' },
	L: { dibujo: 'tecla_larga', ancho: 98, color: '#f7ecd6', sonido: 'tecla_grande' },
};
// La rosada larga de la cuarta fila es el Enter: su lugar suena distinto (aunque se le ponga la otra rosada)
const ENTER = 'tecla4_13';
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
			sonido: `tecla${fila + 1}_${i + 1}` === ENTER ? 'tecla_enter' : tipo.sonido,
			sonidoPoner: 'poner_tecla',
			quitable: true,
			manchas: n % TIERRA_CADA === 3 ? [{ id: 'tierra', mugre: 'tierra', forma, intensidad: 0.45 }] : [],
		};
	}),
);

const teclado = {
	id: 'teclado',
	nombre: 'Teclado',
	sonidoSacar: 'sacar_pieza',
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

const tornillo = (n, x, y) => ({
	id: `tornillo${n}`,
	nombre: 'Tornillo',
	forma: elipse(x, y, 6, 6),
	color: '#c9ccd4',
	estilo: 'tornillo',
	rota: true,
	arreglos: [{ id: 'tornillosFlojos', tipo: 'atornillar', herramienta: 'destornillador', vueltas: 3 }],
	manchas: [],
});

const telefono = {
	id: 'telefono',
	dibujos: 'celular',
	nombre: 'Celular',
	cliente: 'papa',
	pedido: 'Keimy, el celular quedó pegajoso de mermelada de frutillas. ¡Y se me cayó! Tiene la pantalla rajada y los tornillos flojos.',
	etapa: 1,
	jugable: true,
	ancho: 180,
	alto: 300,
	final: { sonido: 'pantalla_pling', efecto: 'pantalla', pieza: 'pantalla' },
	piezas: [
		{
			id: 'tapa',
			nombre: 'Tapa de atrás',
			forma: rect(10, 8, 160, 284, 26),
			color: '#4a5568',
			manchas: [
				{ id: 'tierraArriba', mugre: 'tierra', debajoDe: 'funda', forma: rect(12, 10, 156, 14, 8) },
				{ id: 'tierraAbajo', mugre: 'tierra', debajoDe: 'funda', forma: rect(12, 276, 156, 14, 8) },
				{ id: 'mermeladaTapa', mugre: 'pegajosa', forma: elipse(90, 272, 30, 9) },
			],
		},
		tornillo(1, 30, 25),
		tornillo(2, 150, 25),
		tornillo(3, 30, 272),
		tornillo(4, 150, 272),
		{
			id: 'pantalla',
			nombre: 'Pantalla',
			forma: rect(26, 34, 128, 226, 10),
			color: '#1b2a3a',
			estilo: 'pantalla',
			quitable: true,
			sonido: 'pieza_encastra',
			rota: true,
			arreglos: [{ id: 'pantallaRajada', tipo: 'reemplazar', repuesto: 'pantallaRepuesto' }],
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

// La llave de cuerda de la cajita: ahí se pone la cuerda nueva y se gira
const LLAVE = elipse(190, 108, 14, 14);

const cajita = {
	id: 'cajita',
	nombre: 'Cajita de música',
	cliente: 'anita',
	pedido: 'La bailarina se despegó y la cuerda se cortó. ¡Y está llena de cera de velas y telarañas!',
	etapa: 1,
	jugable: true,
	ancho: 260,
	alto: 220,
	final: { sonido: 'cajita_melodia', efecto: 'cajita' },
	piezas: [
		{
			id: 'mecanismo',
			nombre: 'Mecanismo',
			forma: rect(22, 70, 216, 146, 12),
			color: '#c98b5a',
			estilo: 'cajita',
			rota: true,
			arreglos: [{ id: 'cuerdaCortada', tipo: 'dar_cuerda', repuesto: 'cuerdaRepuesto', vueltas: 3, zona: LLAVE }],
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
			empiezaSuelta: true,
			debajoDe: 'tapa',
			sonido: 'pieza_encastra',
			rota: true,
			arreglos: [{ id: 'bailarinaDespegada', tipo: 'pegar', herramienta: 'pegamento', largo: 36, segundos: 1, zona: rect(104, 72, 52, 12, 4) }],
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

// La vajilla vieja del Oso, la Jirafa y el Alce: un plato gastado y cinco cubiertos oxidados. Llega en una pila (la
// dibuja el juego con las piezas) y se toma de a una pieza, siempre la de arriba (`pila.orden`). El óxido sale solo
// con el saca brillo; debajo queda opaco (aparece al terminar el óxido) y se lustra con el trapo. Cada pieza
// reluciente va a la pila limpia, en cualquier orden: el juego la arma (`apilado`). Al final se la llevan en la
// bandeja (`entero`, img/objetos/platos_bandeja).
// Los dibujos y dónde está el óxido de cada pieza salen de los maestros con scripts/sprites-keimy.mjs.
const CENTRO_LIMPIA = { x: 240, y: 118 };
// Un punto de mugre de vajilla-manchas.js (en fracciones de la pieza) en unidades del objeto. El radio mínimo asegura
// que caiga al menos una celda de la grilla (CELDA = 10)
const enCaja = (forma, [u, v, r]) => {
	const c = caja(forma);
	return [c.x + u * c.ancho, c.y + v * c.alto, Math.max(6, r * c.ancho)];
};
// `ancho` en unidades del objeto; el alto sale del dibujo
function vajilla(id, etiqueta, { ancho, forma: tipo }) {
	const datos = VAJILLA[id];
	const alto = ancho * datos.aspecto;
	const forma = tipo === 'elipse' ? elipse(CENTRO_LIMPIA.x, CENTRO_LIMPIA.y, ancho / 2, alto / 2) : rect(CENTRO_LIMPIA.x - ancho / 2, CENTRO_LIMPIA.y - alto / 2, ancho, alto, Math.min(10, ancho / 3));
	return {
		id,
		nombre: etiqueta,
		etiqueta,
		forma,
		color: tipo === 'elipse' ? '#fbf3e4' : '#d9dbe0',
		dibujo: `objetos/platos_${id}`,
		dibujoMugre: `objetos/platos_${id}_mugre`,
		dibujoEntero: true,
		empiezaSuelta: true,
		sonido: 'loza_clinc',
		manchas: [
			{ id: 'oxido', mugre: 'oxido', forma: { tipo: 'puntos', puntos: [...datos.grandes, ...datos.chicas].map((pt) => enCaja(forma, pt)) } },
			{ id: 'opaco', mugre: 'opaco', alFinal: true, forma },
		],
	};
}

const platos = {
	id: 'platos',
	nombre: 'Vajilla vieja',
	cliente: 'pasteleros',
	pedido: 'Encontramos la vajilla de la abuela Osa en el sótano: el plato está gastado y los cubiertos, todos oxidados. ¿Nos la dejás brillante?',
	etapa: 1,
	jugable: true,
	ancho: 320,
	alto: 200,
	soloLimpias: true,
	entero: 'objetos/platos_bandeja',
	// Lo que dice el juego en cada paso de una pieza: al tomarla, cuando aparece lo de `alFinal`, y si se la quiere
	// poner en la pila limpia sin terminar
	avisos: {
		tomar: 'Frotá el óxido con el saca brillo, lustrala con el trapo y ponela en la pila limpia.',
		alFinal: '¡Sin óxido! Ahora lustrala con el trapo.',
		sucia: 'Primero sacale el óxido con el saca brillo y lustrala con el trapo.',
		lista: '¡Reluciente! Volvé y ponela en la pila limpia.',
	},
	pila: { orden: ['cucharita', 'cucharon', 'cuchara', 'cuchillo', 'tenedor', 'plato'], zona: rect(8, 50, 150, 130) },
	apilado: { x: CENTRO_LIMPIA.x, y: 150, ancho: 130 },
	piezas: [
		vajilla('plato', 'Plato', { ancho: 124, forma: 'elipse' }),
		vajilla('tenedor', 'Tenedor', { ancho: 22, forma: 'rect' }),
		vajilla('cuchillo', 'Cuchillo', { ancho: 17, forma: 'rect' }),
		vajilla('cuchara', 'Cuchara', { ancho: 28, forma: 'rect' }),
		vajilla('cucharon', 'Cucharón', { ancho: 44, forma: 'rect' }),
		vajilla('cucharita', 'Cucharita', { ancho: 34, forma: 'rect' }),
	],
};

// Una caperuza vieja de la colección de Gobi, el más chiquito de los Lobos guardianes: roja con lunares, encontrada
// en el bosque. Tela delicada: solo el dedo, el trapo y los dos productos especiales de los enanitos.
const caperuza = {
	id: 'caperuza',
	nombre: 'Caperuza vieja',
	cliente: 'gobi',
	pedido: 'Es de mi colección: la encontré en el bosque. En Gramonia nadie toca una caperuza ajena sin permiso… ¡pero yo te doy permiso!',
	etapa: 1,
	jugable: true,
	ancho: 240,
	alto: 260,
	avisoTela: '¡Con cuidado, que es una caperuza!',
	piezas: [
		{
			id: 'caperuza',
			nombre: 'Caperuza',
			forma: rect(20, 16, 200, 236, 70),
			color: '#d63a3a',
			estilo: 'caperuza',
			tela: 'delicada',
			manchas: [
				{ id: 'destenido', mugre: 'destenido', forma: elipse(124, 120, 74, 62), intensidad: 0.85 },
				{ id: 'barro', mugre: 'barro', forma: puntos([70, 206, 26], [150, 216, 24], [112, 184, 18]) },
				{ id: 'hojas', mugre: 'hojas', forma: puntos([62, 82, 14], [172, 100, 16], [130, 54, 12]) },
			],
		},
	],
};

// El teléfono antiguo de Papá: llega sucio y roto. Primero se limpia entero; después se desarma (el cable, el
// auricular, el disco y al final la carcasa), cada pieza se arregla aparte con la pinza de depilar y se vuelve a armar.
// Dónde va cada pieza, la mugre, los pedacitos y su hueco salen de los maestros (telefono-antiguo.js).
const T = TELEFONO_ANTIGUO.piezas;
// Ancho del dibujo suelto de cada pieza, en unidades del teléfono (el alto sale del dibujo)
const ANCHO_SUELTA = { carcasa: 200, disco: 140, auricular: 170, cable: 150 };

function cajaSuelta(id) {
	const c = centro(T[id].forma);
	const ancho = ANCHO_SUELTA[id], alto = ancho * T[id].aspecto;
	return rect(c.x - ancho / 2, c.y - alto / 2, ancho, alto);
}

const enLaCaja = (c, [u, v]) => ({ x: c.x + u * c.ancho, y: c.y + v * c.alto });

// Los pedacitos de la pieza rota van al hueco con la pinza; el cable se arregla juntando sus dos puntas
function arregloConPinza(id, ayuda) {
	const c = cajaSuelta(id);
	const pedazos = T[id].puntas
		? [{ desde: enLaCaja(c, T[id].puntas.desde), hasta: enLaCaja(c, T[id].puntas.hasta) }]
		: T[id].pedazos.map(([u, v, ancho, alto], n) => ({
				dibujo: `objetos/telefonoAntiguo_${id}_pedazo_${n + 1}`,
				desde: enLaCaja(c, [u, v]),
				hasta: enLaCaja(c, T[id].hueco),
				ancho: ancho * c.ancho,
				alto: alto * c.alto,
			}));
	return { id: `${id}Rota`, tipo: 'pinza', herramienta: 'pinza', pedazos, ayuda };
}

function piezaDelTelefono(id, nombre, color, { sobre, ayuda } = {}) {
	return {
		id,
		nombre,
		forma: T[id].forma,
		color,
		quitable: true,
		...(sobre ? { sobre } : {}),
		sonido: 'pieza_encastra',
		dibujoSuelta: `objetos/telefonoAntiguo_${id}_suelta`,
		cajaSuelta: cajaSuelta(id),
		imagenMugre: 'objetos/telefonoAntiguo_mugre',
		rota: true,
		arreglos: [arregloConPinza(id, ayuda)],
		manchas: Object.entries(T[id].manchas).map(([mugre, lista]) => ({ id: mugre, mugre, forma: { tipo: 'puntos', puntos: lista } })),
	};
}

const telefonoAntiguo = {
	id: 'telefonoAntiguo',
	nombre: 'Teléfono antiguo',
	cliente: 'papa',
	pedido: 'Encontré el teléfono de la abuela en el altillo: lleno de polvo y telarañas, con el cable cortado y todo rajado. ¿Lo podés salvar?',
	etapa: 1,
	jugable: true,
	ancho: TELEFONO_ANTIGUO.ancho,
	alto: TELEFONO_ANTIGUO.alto,
	entero: 'objetos/telefonoAntiguo',
	sonidoSacar: 'sacar_pieza',
	limpiarAntes: true,
	armarArreglado: true,
	final: { sonido: 'telefono_ring', efecto: 'ring' },
	piezas: [
		piezaDelTelefono('carcasa', 'Carcasa', '#c9b3dc', { ayuda: 'Con la pinza, llevá cada pedacito al agujero de la carcasa.' }),
		piezaDelTelefono('disco', 'Disco', '#f4e6c4', { sobre: 'carcasa', ayuda: 'Con la pinza, llevá cada pedacito a la rajadura del disco.' }),
		piezaDelTelefono('auricular', 'Auricular', '#c9b3dc', { sobre: 'carcasa', ayuda: 'Con la pinza, llevá el pedacito a la quebradura del auricular.' }),
		piezaDelTelefono('cable', 'Cable', '#e9cfa8', { sobre: 'auricular', ayuda: 'Con la pinza, llevá una punta del cable hasta la otra.' }),
	],
};

// Cargados como datos: todavía no se juegan
const proximamente = (id, nombre, cliente, etapa, piezas) => ({ id, nombre, cliente, etapa, jugable: false, piezasPrevistas: piezas });

export const OBJETOS = [
	teclado,
	telefono,
	cajita,
	platos,
	caperuza,
	telefonoAntiguo,
	proximamente('anteojos', 'Anteojos', 'lobo', 1, ['marco', 'lentes']),
	proximamente('gema', 'Gema', 'dragones', 1, []),
	proximamente('caracola', 'Caracola', 'sirenhadas', 1, []),
	proximamente('nectar', 'Frasco de néctar', 'hadas', 1, ['frasco', 'tapa']),
	proximamente('campanita', 'Campanita', 'cleo', 1, ['campana', 'badajo']),
	proximamente('alfombra', 'Alfombra', 'leon', 2, []),
	proximamente('cuadroArbol', 'Cuadro del Árbol Mágico', 'hadaMadrina', 2, ['marco', 'vidrio', 'lamina']),
	// Dueños de los vehículos todavía sin definir (salvo el auto de Papá)
	proximamente('auto', 'Auto', 'papa', 3, ['carroceria', 'ruedas', 'espejos']),
	proximamente('carritoHelados', 'Carrito de helados', null, 3, ['carroceria', 'ruedas']),
	proximamente('vagon', 'Vagón de tren', null, 3, ['carroceria', 'ruedas']),
	proximamente('barquito', 'Barquito del Muelle', null, 3, []),
];

export const objetoPorId = (id) => OBJETOS.find((o) => o.id === id) ?? null;
