// Los sheets y sus cuadros los genera scripts/sprites-caperucita.mjs.
// `ancla` es el punto del cuadro (en fracción) que va pegado al piso: x = centro del cuerpo, y = pies.
export const PERSONAJE = {
	nombre: 'Regina',
	carpeta: '/img/personajes/regina/',
	cuadros: '/img/personajes/regina/cuadros.json',
	escala: 0.5, // píxeles del sheet → unidades del mundo (180 px de sheet = 90 de alto en pantalla)
	animaciones: {
		correr: { sheet: 'correr', ancla: [0.5, 0.985] },
		saltar: { sheet: 'correr', cuadros: [3, 10], ancla: [0.5, 0.985] }, // [subiendo, cayendo]
		quieta: { sheet: 'frente', ancla: [0.5, 0.99] },
		caminar: { sheet: 'caminar', ancla: [0.5, 0.985] },
		correrCaperuza: { sheet: 'correr_caperuza', ancla: [0.56, 0.985] },
		saltarCaperuza: { sheet: 'correr_caperuza', cuadros: [3, 10], ancla: [0.56, 0.985] },
		quietaCaperuza: { sheet: 'frente_caperuza', ancla: [0.5, 0.99] },
		// Triste (al perder un corazón) y llorando (game over). La imagen trae caperuza, que se tinta;
		// en el nivel 0 se ve con la caperuza blanca del dibujo.
		triste: { sheet: 'triste', ancla: [0.5, 0.99] },
		llorando: { sheet: 'llorando', ancla: [0.5, 0.99] }, // sin caperuza (nivel 0)
	},
	tristeza: 0.9, // segundos que se queda triste (frenada) al perder un corazón
	// Caja de choque, en unidades del mundo, relativa a los pies (centro abajo)
	caja: { ancho: 34, alto: 78 },
};

export const ROCANON = {
	cuadros: '/img/personajes/rocanon/cuadros.json',
	carpeta: '/img/personajes/rocanon/',
	escala: 0.9, // volando solo (llega a buscar a Regina)
	escalaMontada: 0.85, // con Regina arriba (se van volando)
	// Abrazo y subida: imágenes paradas en el piso. `ancla` = dónde están los pies de Regina en la imagen
	// (fracción del ancho y del alto), así ella queda donde estaba. La escala la deja del mismo tamaño que en el juego.
	escena: {
		escala: 0.73,
		ancla: { abrazo: [0.33, 0.845], subiendo: [0.325, 0.845] },
	},
	// Duración de cada parte del final, en segundos. `vuelo`: despegan juntos y, pasado ese tiempo, empieza el
	// vuelo (nivel 9, ver VUELO), que maneja quien juega
	tiempos: { baja: 2.6, abrazo: 2.4, subida: 1.6, vuelo: 0.9 },
};

export const OBJETOS = {
	cuadros: 'img/objetos.json',
	carpeta: 'img/',
};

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

// Unidades del mundo: el alto visible es siempre 360; el ancho depende de la pantalla.
export const MUNDO = {
	alto: 360,
	anchoMin: 560,
	anchoMinVertical: 430, // celular parado: un poco más de zoom (Regina más grande), a cambio de ver menos adelante
	anchoMax: 920,
	pisoY: 300, // altura de la superficie del piso
	// Las vigas (plataformas) son sólidas: si se chocan de abajo o de costado, Regina rebota.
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

export const VIDAS = { inicio: 3, max: 5 };
export const META_TELA = 10;
export const META_FLORES = 100;

// bonusCorazon: flores que suma un corazón si ya tiene todas las vidas (en el tramo final, puntos x10)
// vidaCada: cada tantos puntos se gana una vida; si ya tiene todas, suma bonusCorazon flores (como un corazón)
export const PUNTOS = { objetivo: 10, otraFlor: 5, tela: 10, corazon: 25, bonusCorazon: 20, pluma: 500, vidaCada: 2000 };

// Bonus (reglas.js):
//   cadaFlores/racha   cada 25 flores (o telas) seguidas sin perder un corazón: +50
//   nivelSinDano       pasar un nivel (o el tramo final) sin perder un corazón: +250
//   partidaPerfecta    empezar en el tutorial y llegar a la pluma sin perder ningún corazón: +1500
export const BONUS = { cadaFlores: 25, racha: 50, nivelSinDano: 250, partidaPerfecta: 1500 };

// Flor de fuego (multicolor): aparece pocas veces y da unos segundos de inmortalidad:
// no se pincha, no cae a los pozos, atraviesa las vigas y cada flor vale doble.
// Aparecen como máximo `porNivel` por nivel (repartidas a lo largo del recorrido que lleva juntar las flores).
// `ritmoMusica`: mientras dura, la música va así de rápido (1 = normal), más aguda, como un disco acelerado.
export const PODER = { duracion: 8, porNivel: 3, multiplicador: 2, ritmoMusica: 1.3 };

// Flor base de los siete colores (acuarela amarilla). Se cambia el tono de los pétalos y de su halo;
// el centro naranja queda igual. `luzBase` es la luz típica de los pétalos.
export const FLOR = { imagen: 'flor_acuarela', matizMin: 34, matizMax: 68, luzBase: 0.76, centro: { matizMax: 42, luzMax: 0.6 } };

// Caperuza violeta de las imágenes del final (Regina montada en el Rocanón y "¡Lo lograste!"):
// rango de tono que se pinta de arcoíris cuando agarra la pluma
export const VIOLETA_FINAL = { matizMin: 262, matizMax: 332 };

// Fondos en acuarela por nivel (día, tarde, noche). `paralaje`: qué tan lento se mueven respecto del piso.
export const FONDOS = {
	json: 'img/fondos.json',
	carpeta: 'img/',
	// tutorial, rojo, naranja, amarillo, verde, celeste, azul, violeta, tramo final
	porNivel: ['fondo_dia', 'fondo_dia', 'fondo_dia', 'fondo_dia', 'fondo_tarde', 'fondo_tarde', 'fondo_noche', 'fondo_noche', 'fondo_noche'],
	paralaje: 0.3,
	transicion: 1.5, // segundos del fundido al cambiar de fondo
};

// Tramo final (nivel 8): después del violeta hay que correr esta distancia, difícil y con trampas,
// hasta que aparece la pluma del Rocanón (~45 s a la velocidad del tramo).
export const TRAMO_FINAL = { distancia: 19000 };

// Después de la pluma, Regina sigue volando abrazada al Rocanón. No termina: solo se acaba sin corazones.
// Cada tantas flores cambia el cielo (día → tarde → noche) y al amanecer suma un día. Las flores de cada momento
// del día: `flores.primerDia` el día 1 y `flores.porDia` más cada día siguiente (150, 175, 200…).
// Cada `diasPorEscenario` días cambia el escenario, en el orden de `escenarios`; después del último vuelve al
// primero. Para sumar un escenario: sus tres fondos en img/fondos.json (scripts/sprites-caperucita.mjs) y una
// entrada en `escenarios`, en el lugar de la fila que le toque.
//  velocidad, porEscenario, maxima   empieza en `velocidad` y sube `porEscenario` con cada escenario nuevo, hasta
//                  `maxima`: cada escenario se juega más rápido que el anterior, también al volver a empezar la ronda
//  subida          velocidad vertical (unidades/s) al tocar arriba o abajo; `aceleracion`, qué tan rápido llega a ella
//  escala          tamaño del dibujo (el del final es ROCANON.escalaMontada); `ancla`: centro del cuerpo en el cuadro
//  caja            caja de choque, centrada en el cuerpo (más chica que el dibujo: perdona las alas y la cola)
//  arranque        segundos que tarda en tomar velocidad al despegar
//  cadaPoder       distancia entre flores de fuego
//  vigasMoviles    desde el día `desdeDia`, las vigas suben y bajan `amplitud` (ida y vuelta) y oscilan más rápido
//                  cada día: `velocidad` + `aumento` por día (radianes/s), hasta `maxima`. Tarda `entrada` s en arrancar.
//                  El pasillo de las flores deja lugar para todo el recorrido de la viga, y la viga nunca se mueve
//                  más rápido que el Rocanón (amplitud · maxima < subida): siempre se puede esquivar.
export const VUELO = {
	nivel: 9,
	velocidad: 400, porEscenario: 100, maxima: 1200,
	subida: 300, aceleracion: 2400,
	escala: 0.42, ancla: [0.6, 0.5],
	caja: { ancho: 62, alto: 42 },
	arranque: 1.2,
	cadaPoder: 9000,
	vigasMoviles: { desdeDia: 2, amplitud: 32, velocidad: 1.5, aumento: 0.35, maxima: 4.5, entrada: 1.5 },
	flores: { primerDia: 150, porDia: 25 },
	fases: [
		{ icono: '☀️', aviso: '¡Amaneció!' },
		{ icono: '🌇', aviso: '¡Cae la tarde!' },
		{ icono: '🌙', aviso: '¡Llegó la noche!' },
	],
	diasPorEscenario: 2,
	// fondos: día, tarde y noche
	escenarios: [
		{ aviso: '¡Llegaron al desierto!', fondos: ['desierto_dia', 'desierto_tarde', 'desierto_noche'] },
		{ aviso: '¡Llegaron a las montañas!', fondos: ['montania_dia', 'montania_tarde', 'montania_noche'] },
		{ aviso: '¡Llegaron a la playa!', fondos: ['playa_dia', 'playa_tarde', 'playa_noche'] },
		{ aviso: '¡De vuelta a la pradera!', fondos: ['fondo_dia', 'fondo_tarde', 'fondo_noche'] },
	],
};

export const velocidadDeVigas = (dia) => {
	const m = VUELO.vigasMoviles;
	return dia < m.desdeDia ? 0 : Math.min(m.maxima, m.velocidad + m.aumento * (dia - m.desdeDia));
};

// Flores que hay que juntar en cada momento (mañana, tarde o noche) del día `dia` del vuelo
export const floresPorFase = (dia) => VUELO.flores.primerDia + VUELO.flores.porDia * (dia - 1);
// Flores que hacen falta para terminar `dias` días enteros
export const floresHastaElDia = (dias) =>
	VUELO.fases.length * (dias * VUELO.flores.primerDia + (VUELO.flores.porDia * dias * (dias - 1)) / 2);
// Día del vuelo en el que se está con `flores` contadas desde el despegue
export const diaConFlores = (flores) => {
	let dia = 1;
	while (floresHastaElDia(dia) <= flores) dia++;
	return dia;
};

export const velocidadDeVuelo = (escenariosRecorridos) => Math.min(VUELO.maxima, VUELO.velocidad + VUELO.porEscenario * escenariosRecorridos);

// 0 = tutorial (tela blanca), 1..7 = rojo..violeta.
//  velocidad      unidades/s del scroll
//  pinchos        probabilidad de que un tramo sea de pinchos
//  pozos          probabilidad de que un tramo sea un pozo
//  plataformas    probabilidad de que un tramo tenga plataformas
//  separacion     0..1: qué tanto del alcance máximo del salto usan los huecos entre plataformas y los pozos
//  corazon        probabilidad de que aparezca un corazón en un tramo
//  objetivo       proporción de flores del color objetivo (el resto, de otros colores)
//  flores         flores por cada 1000 unidades recorridas (aprox.)
// pinchosEnVigas: probabilidad de que una viga tenga pinchos arriba (solo en el tramo final)
export const DIFICULTAD = [
	{ velocidad: 190, pinchos: 0.14, pozos: 0.0, plataformas: 0.35, separacion: 0.35, corazon: 0.04, objetivo: 1, flores: 2.4, pinchosEnVigas: 0 },
	{ velocidad: 230, pinchos: 0.24, pozos: 0.08, plataformas: 0.38, separacion: 0.45, corazon: 0.07, objetivo: 0.7, flores: 10, pinchosEnVigas: 0 },
	{ velocidad: 250, pinchos: 0.28, pozos: 0.11, plataformas: 0.38, separacion: 0.5, corazon: 0.06, objetivo: 0.68, flores: 10, pinchosEnVigas: 0 },
	{ velocidad: 270, pinchos: 0.31, pozos: 0.14, plataformas: 0.38, separacion: 0.55, corazon: 0.055, objetivo: 0.66, flores: 10, pinchosEnVigas: 0 },
	{ velocidad: 290, pinchos: 0.34, pozos: 0.17, plataformas: 0.38, separacion: 0.6, corazon: 0.05, objetivo: 0.64, flores: 10.5, pinchosEnVigas: 0 },
	// Desde el celeste, bastante más rápido (y con la música "rápida")
	{ velocidad: 360, pinchos: 0.36, pozos: 0.19, plataformas: 0.36, separacion: 0.62, corazon: 0.05, objetivo: 0.62, flores: 11, pinchosEnVigas: 0 },
	{ velocidad: 390, pinchos: 0.39, pozos: 0.21, plataformas: 0.34, separacion: 0.66, corazon: 0.045, objetivo: 0.6, flores: 11.5, pinchosEnVigas: 0 },
	// Violeta: aparecen pinchos arriba de las vigas
	{ velocidad: 420, pinchos: 0.42, pozos: 0.23, plataformas: 0.34, separacion: 0.7, corazon: 0.04, objetivo: 0.58, flores: 12, pinchosEnVigas: 0 },
	// 8 = tramo final hasta la pluma: el más difícil, con trampas por todos lados. Las flores solo dan puntos.
	{ velocidad: 430, pinchos: 0.46, pozos: 0.27, plataformas: 0.33, separacion: 0.74, corazon: 0.035, objetivo: 0, flores: 8, pinchosEnVigas: 0.55 },
	// 9 = vuelo con el Rocanón (ver VUELO): la velocidad es la inicial (después crece). Todas las flores cuentan.
	//  vigas: probabilidad de que un tramo tenga vigas con pinchos; suelo: de pinchos en el piso;
	//  pinchosArriba: de que una viga tenga pinchos también arriba
	{ velocidad: 400, pinchos: 0, pozos: 0, plataformas: 0, separacion: 0.7, corazon: 0.05, objetivo: 1, flores: 8, pinchosEnVigas: 0, vigas: 0.5, suelo: 0.18, pinchosArriba: 0.3 },
];

// Temas de arte_general/musica, comprimidos a 64 kbps. `rapido` suena desde el nivel `desdeNivel` (celeste).
export const MUSICA = {
	carpeta: 'musica/',
	juego: 'juego.mp3',
	rapido: 'rapido.mp3',
	final: 'final.mp3',
	desdeNivel: 5,
	volumen: 0.45,
};

// API del Worker (src/worker.ts) y Cloudflare Turnstile. La sitekey es pública; el secreto vive solo en
// Cloudflare. Solo en desarrollo local (localhost, IPs privadas del devcontainer, *.local) se usa la sitekey
// de prueba de Turnstile, que siempre aprueba sin mostrar nada (va con el secreto de prueba de .dev.vars).
// En cualquier otro dominio (gramonia.com.ar, workers.dev) va la real: ese dominio tiene que estar en los
// hostnames del widget.
export const RANKING = {
	api: '/api/puntajes',
	apiPartidas: '/api/partidas',
	juego: 'caperucita',
	sitekey: '0x4AAAAAAGylioSbWdcwkxyk', // widget "Gramonia ranking" (README → "Ranking" → paso 3)
	sitekeyPrueba: '1x00000000000000000000BB',
	espera: 15, // segundos máximos esperando a la red o a Turnstile antes de rendirse
};
