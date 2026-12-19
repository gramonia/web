// Vidas: modelo puro (sin DOM), para usar dentro de las reglas de un juego.
// `extraCada`: cada cuántos puntos se gana una vida (0 = nunca).
export function nuevasVidas({ inicio = 3, max = 5, extraCada = 0 } = {}) {
	return { quedan: inicio, max, extraCada, proximaExtra: extraCada || Infinity };
}

export const sinVidas = (v) => v.quedan <= 0;

export function perderVida(v) {
	v.quedan = Math.max(0, v.quedan - 1);
	return v.quedan;
}

export function ganarVida(v) {
	if (v.quedan >= v.max) return false;
	v.quedan++;
	return true;
}

// Llamar cada vez que cambian los puntos: devuelve cuántas vidas se ganaron
export function vidasPorPuntos(v, puntos) {
	let ganadas = 0;
	while (puntos >= v.proximaExtra) {
		v.proximaExtra += v.extraCada;
		if (ganarVida(v)) ganadas++;
	}
	return ganadas;
}
