// Todo lo ajustable de Batalla de Caperucitas. Unidades del mundo: 360 × 640 fijos (el modelo no depende de la
// pantalla). La y crece hacia abajo.
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 360 };

export const BARCO = { y: 570, ancho: 64, alto: 34, velocidad: 520 };

// Globos de agua: los nuestros suben, los de las rivales bajan
export const GLOBOS = { radio: 8, velocidad: 520, cada: 0.32, velocidadRival: 230 };

// Rivales: barcos arriba que van y vienen. Nadie se hunde: la que llega a 100 de mojada se va a secarse
export const RIVALES = {
	yMin: 90,
	yMax: 230,
	ancho: 58,
	alto: 30,
	velocidadMin: 40,
	velocidadMax: 110,
	cadaMin: 1.6, // segundos entre globo y globo de cada rival
	cadaMax: 3.4,
	mojaGlobo: 25,
	seVa: 1.2, // segundos que tarda en irse remando
};

export const RONDAS = { primera: 2, masPorRonda: 1, maximo: 6, apuraPorRonda: 0.12 };

export const JUGADORA = { mojaGlobo: 20, secaPorRonda: 30 };

export const PASO = 1 / 120;
