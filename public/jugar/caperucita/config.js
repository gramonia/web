// Configuración del juego: personaje, colores, física y dificultad.
// Todo lo que se quiera ajustar sin tocar la lógica está acá.

// ---------- Personaje ----------
// Los sheets y sus cuadros los genera scripts/sprites-caperucita.mjs.
// `ancla` es el punto del cuadro (en fracción) que va pegado al piso: x = centro del cuerpo, y = pies.
export const PERSONAJE = {
	nombre: 'Candela',
	carpeta: '/img/personajes/candela/',
	cuadros: '/img/personajes/candela/cuadros.json',
	escala: 0.5, // píxeles del sheet → unidades del mundo (180 px de sheet = 90 de alto en pantalla)
	animaciones: {
		// sin caperuza (nivel 0)
		correr: { sheet: 'correr', ancla: [0.5, 0.985] },
		saltar: { sheet: 'correr', cuadros: [3, 10], ancla: [0.5, 0.985] }, // [subiendo, cayendo]
		quieta: { sheet: 'frente', ancla: [0.5, 0.99] },
		caminar: { sheet: 'caminar', ancla: [0.5, 0.985] },
		// con caperuza (se tinta con la máscara)
		correrCaperuza: { sheet: 'correr_caperuza', ancla: [0.56, 0.985] },
		saltarCaperuza: { sheet: 'correr_caperuza', cuadros: [3, 10], ancla: [0.56, 0.985] },
		quietaCaperuza: { sheet: 'frente_caperuza', ancla: [0.5, 0.99] },
		// Triste (al perder un corazón) y llorando (game over). La imagen trae caperuza, que se tinta;
		// en el nivel 0 se ve con la caperuza blanca del dibujo.
		triste: { sheet: 'triste', ancla: [0.5, 0.99] },
	},
	tristeza: 0.9, // segundos que se queda triste (frenada) al perder un corazón
	// Caja de choque, en unidades del mundo, relativa a los pies (centro abajo)
	caja: { ancho: 34, alto: 78 },
};

export const ROCANON = {
	cuadros: '/img/personajes/rocanon/cuadros.json',
	carpeta: '/img/personajes/rocanon/',
	escala: 0.55,
};

export const OBJETOS = {
	cuadros: 'img/objetos.json',
	carpeta: 'img/',
};

// ---------- Colores ----------
// `nombre` y `plural` concuerdan con "caperuza"/"flores" (femenino).
// `matiz` (0–360) es el que se aplica a los pétalos de la flor base (lila) y a la caperuza.
export const COLORES = [
	{ id: 'rojo', nombre: 'roja', plural: 'rojas', titulo: 'Rojo', css: '#e5383b', matiz: 358, sat: 0.82, luz: 0.5 },
	{ id: 'naranja', nombre: 'naranja', plural: 'naranjas', titulo: 'Naranja', css: '#f3842a', matiz: 26, sat: 0.9, luz: 0.54 },
	{ id: 'amarillo', nombre: 'amarilla', plural: 'amarillas', titulo: 'Amarillo', css: '#f6c90e', matiz: 48, sat: 0.95, luz: 0.52 },
	{ id: 'verde', nombre: 'verde', plural: 'verdes', titulo: 'Verde', css: '#3fae4a', matiz: 125, sat: 0.6, luz: 0.45 },
	{ id: 'celeste', nombre: 'celeste', plural: 'celestes', titulo: 'Celeste', css: '#4fb8ec', matiz: 198, sat: 0.8, luz: 0.6 },
	{ id: 'azul', nombre: 'azul', plural: 'azules', titulo: 'Azul', css: '#2d5bd0', matiz: 224, sat: 0.72, luz: 0.47 },
	{ id: 'violeta', nombre: 'violeta', plural: 'violetas', titulo: 'Violeta', css: '#a347c9', matiz: 285, sat: 0.65, luz: 0.52 },
];

// ---------- Mundo y física ----------
// Unidades del mundo: el alto visible es siempre 360; el ancho depende de la pantalla.
export const MUNDO = {
	alto: 360,
	anchoMin: 560,
	anchoMinVertical: 430, // celular parado: un poco más de zoom (Candela más grande), a cambio de ver menos adelante
	anchoMax: 920,
	pisoY: 300, // altura de la superficie del piso
	// Las vigas (plataformas) son sólidas: si se chocan de abajo o de costado, Candela rebota.
	// Por eso siempre quedan altas, con lugar para pasar corriendo por debajo.
	libreDebajo: 98, // espacio libre entre el piso y la parte de abajo de una viga
	rebote: 220, // velocidad hacia abajo al chocar una viga con la cabeza
	empujon: 10, // cuánto la empuja para atrás un choque de costado
	posJugadora: 0.24, // la jugadora va a este porcentaje del ancho visible
	posJugadoraVertical: 0.14, // en vertical, más a la izquierda para ver venir los obstáculos
};

export const FISICA = {
	impulso: 660, // velocidad inicial del salto (unidades/s, hacia arriba). Salto máximo: ~181 de alto
	gravedad: 2000,
	gravedadCaida: 2300, // cae un poco más rápido de lo que sube: se siente más firme
	gravedadSosteniendo: 900, // mientras se mantiene apretado, al principio del salto
	sostenMax: 0.24, // segundos que se puede "estirar" el salto
	corte: 260, // al soltar antes, la subida se corta a esta velocidad
	coyote: 0.09, // se puede saltar un ratito después de dejar el borde
	memoria: 0.12, // si se aprieta justo antes de tocar el piso, salta al aterrizar
	invulnerable: 1.5,
};

// ---------- Vidas y metas ----------
export const VIDAS = { inicio: 3, max: 5 };
export const META_TELA = 10;
export const META_FLORES = 100;

export const PUNTOS = { objetivo: 10, otraFlor: 5, tela: 10, corazon: 25, bonusCorazon: 5, pluma: 500 };

// ---------- Dificultad por nivel ----------
// 0 = tutorial (tela blanca), 1..7 = rojo..violeta.
//  velocidad      unidades/s del scroll
//  pinchos        probabilidad de que un tramo sea de pinchos
//  pozos          probabilidad de que un tramo sea un pozo
//  plataformas    probabilidad de que un tramo tenga plataformas
//  separacion     0..1: qué tanto del alcance máximo del salto usan los huecos entre plataformas y los pozos
//  corazon        probabilidad de que aparezca un corazón en un tramo
//  objetivo       proporción de flores del color objetivo (el resto, de otros colores)
//  flores         flores por cada 1000 unidades recorridas (aprox.)
export const DIFICULTAD = [
	{ velocidad: 190, pinchos: 0.14, pozos: 0.0, plataformas: 0.35, separacion: 0.35, corazon: 0.04, objetivo: 1, flores: 2.4 },
	{ velocidad: 230, pinchos: 0.24, pozos: 0.08, plataformas: 0.38, separacion: 0.45, corazon: 0.07, objetivo: 0.7, flores: 10 },
	{ velocidad: 250, pinchos: 0.28, pozos: 0.11, plataformas: 0.38, separacion: 0.5, corazon: 0.06, objetivo: 0.68, flores: 10 },
	{ velocidad: 270, pinchos: 0.31, pozos: 0.14, plataformas: 0.38, separacion: 0.55, corazon: 0.055, objetivo: 0.66, flores: 10 },
	{ velocidad: 290, pinchos: 0.34, pozos: 0.17, plataformas: 0.38, separacion: 0.6, corazon: 0.05, objetivo: 0.64, flores: 10.5 },
	// Desde el celeste, bastante más rápido (y con la música "rápida")
	{ velocidad: 360, pinchos: 0.36, pozos: 0.19, plataformas: 0.36, separacion: 0.62, corazon: 0.05, objetivo: 0.62, flores: 11 },
	{ velocidad: 390, pinchos: 0.39, pozos: 0.21, plataformas: 0.34, separacion: 0.66, corazon: 0.045, objetivo: 0.6, flores: 11.5 },
	{ velocidad: 420, pinchos: 0.42, pozos: 0.23, plataformas: 0.31, separacion: 0.7, corazon: 0.04, objetivo: 0.58, flores: 12 },
];

// ---------- Música ----------
// Temas de arte_general/musica, comprimidos a 64 kbps. `rapido` suena desde el nivel `desdeNivel` (celeste).
export const MUSICA = {
	carpeta: 'musica/',
	juego: 'juego.mp3', // campo_de_flores
	rapido: 'rapido.mp3', // paso_valiente
	final: 'final.mp3', // Walking_for_Gramonia
	desdeNivel: 5,
	volumen: 0.45,
};
