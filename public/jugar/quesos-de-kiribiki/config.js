// Todo lo ajustable de Los quesos de Kiribiki. Unidades del mundo: 360 × 640 fijos (el modelo no depende de la
// pantalla). La y crece hacia abajo.
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 360, piso: 600 };

export const CANASTA = { y: 560, ancho: 76, alto: 30, velocidad: 700 };

// Lo que cae: quesos (suman) y mugre (barro, hojas podridas: ensucia el queso y cuesta una vida)
export const CAIDA = {
	radio: 16,
	velocidadInicial: 170,
	velocidadMax: 430,
	acelera: 4, // unidades/s más por segundo de partida
	cadaInicial: 1.0, // segundos entre una cosa y la otra
	cadaMin: 0.38,
	probMugreInicial: 0.2,
	probMugreMax: 0.42,
	tiposDeMugre: ['barro', 'hoja', 'charco'],
};

export const SUCIO = 1.4; // segundos que el queso queda sucio después de atrapar mugre

export const VIDAS = { inicio: 3, max: 5, extraCada: 25 };

export const PASO = 1 / 120;
