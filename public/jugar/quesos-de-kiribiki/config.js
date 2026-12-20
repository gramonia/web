// Todo lo ajustable de Los quesos de Kiribiki. Unidades del mundo: 640 de alto; el ancho de la partida va de
// anchoMin (celular parado) a anchoMax (pantallas anchas) y queda fijo al empezar: es parte de la partida del ranking.
// La y crece hacia abajo. Tiempos en segundos, velocidades en unidades/s.
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 600, piso: 600 };

// Paso fijo del bucle: obligatorio para repetir la partida exacta en el Worker (ranking)
export const PASO = 1 / 120;

// Kiribiki camina por el piso con el bolso arriba de la cabeza; atrapa lo que cruza la boca del bolso
export const KIRIBIKI = {
	velocidadMax: 430,
	aceleracion: 2600, // la inercia: no cambia de golpe de dirección
	seguimiento: 9, // qué tan rápido quiere llegar al dedo (velocidad deseada = distancia × seguimiento)
};
// La boca del bolso: Kiribiki lo lleva a la altura del pecho (img/kiribiki-queso.webp)
export const BOLSO = { y: 518, ancho: 48 };

// La máquina va y viene colgada de la viga del tambo; lo que suelta sale de su boca
export const MAQUINA = {
	y: 146, // la boca
	margen: 24, // lo más cerca de los bordes que suelta algo (el sardo, el más ancho, entra justo)
	velocidad: 90, // en una partida de 360 de ancho; en una más ancha, proporcionalmente más rápida
	velocidadPorNivel: 12,
	velocidadMax: 200,
	probGiro: 0.3, // al soltar algo, a veces cambia de dirección
	aviso: 0.6, // antes de soltar un sardo o un queso con chocolate, hace un gesto durante este tiempo
	espera: 1.2, // al empezar, tarda esto en soltar lo primero
	cola: 4, // cuántas sueltas se planean por adelantado (los quesos de la cola se ven en el estante de arriba)
};

// Quesos: el puntaje es el peso. `frecuencia` es relativa entre quesos; `velocidad` multiplica la del nivel.
// `gramos`: [mínimo, máximo]; cada queso sale con un peso al azar entre esos dos, de a 10 g
export const QUESOS = {
	roquefort: { gramos: [150, 400], radio: 14, velocidad: 0.75, frecuencia: 40 },
	mardelplata: { gramos: [1200, 2100], radio: 17, velocidad: 1, frecuencia: 30 },
	gruyere: { gramos: [100, 250], radio: 17, velocidad: 1.15, frecuencia: 16 }, // la porción
	sardo: { gramos: [1800, 2500], radio: 24, velocidad: 1.3, frecuencia: 5, grande: true },
	chocolate: { gramos: [2500, 3500], radio: 20, velocidad: 1.5, frecuencia: 1.2, grande: true, iman: true }, // el del cuento: prende el imán
};

// Cosas sucias: si entran al bolso, se pierde una vida. `radio` es el ancho que llega a ocupar.
export const SUCIOS = {
	mugre: { radio: 16, velocidad: 1, frecuencia: 40 },
	migas: { radio: 28, radioInicial: 10, abre: 0.6, velocidad: 0.9, frecuencia: 30 }, // se abren en el aire
	telarana: { radio: 18, velocidad: 0.55, frecuencia: 30, hamaca: 32, ciclo: 1.6 }, // se hamaca de costado
};

// Dificultad: se sube un nivel cada `cadaSegundos` o cada `cadaGramos` atrapados, lo que pase primero.
// Cada valor crece por nivel hasta su tope.
export const NIVEL = {
	cadaSegundos: 20,
	cadaGramos: 5000,
	caida: { inicial: 150, porNivel: 18, max: 360 },
	cada: { inicial: 1.1, porNivel: -0.07, min: 0.42 }, // segundos entre una suelta y la otra
	probSucio: { inicial: 0.18, porNivel: 0.03, max: 0.4 },
	dobleDesde: 3, // desde este nivel (el primero es 0), a veces suelta un queso y una cosa sucia juntos
	probDoble: { inicial: 0.25, porNivel: 0.05, max: 0.5 },
};

// Queso con chocolate: atrae los quesos cercanos al bolso (la mugre no)
export const IMAN = { duracion: 5, alcance: 150, fuerza: 220 };

export const VIDAS = { inicio: 3, invulnerable: 1, manchado: 1.5 };

// Regla de justicia entre un queso y una cosa sucia: o se separan de costado (con el bolso centrado en el queso,
// la cosa sucia no entra, con este margen) o llegan al bolso con esta diferencia de tiempo.
export const JUSTICIA = { margen: 8, tiempo: 0.4 };
