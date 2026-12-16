// Física de Candela. La usan el juego y el generador del mundo (para saber hasta dónde llega un salto).
import { FISICA } from './config.js';

// Avanza la velocidad vertical un paso. `c` tiene vy (negativa = sube) y tSosten (tiempo que lleva sostenido).
export function pasoVertical(c, sosteniendo, dt) {
	let g;
	if (c.vy < 0 && sosteniendo && c.tSosten < FISICA.sostenMax) {
		g = FISICA.gravedadSosteniendo;
		c.tSosten += dt;
	} else {
		g = c.vy < 0 ? FISICA.gravedad : FISICA.gravedadCaida;
	}
	c.vy += g * dt;
	return c.vy * dt;
}

// Al soltar el botón en plena subida, el salto se corta.
export function cortarSalto(c) {
	if (c.vy < -FISICA.corte) c.vy = -FISICA.corte;
}

// Simula el salto más alto posible (botón sostenido) a una velocidad horizontal dada.
// Devuelve la altura máxima y una función alcance(dy): distancia horizontal recorrida
// cuando, ya bajando, la jugadora pasa por la altura dy (positivo = más arriba que donde saltó).
const cache = new Map();
export function salto(velocidad) {
	const clave = Math.round(velocidad);
	if (cache.has(clave)) return cache.get(clave);
	const dt = 1 / 240;
	const c = { vy: -FISICA.impulso, tSosten: 0 };
	let x = 0, y = 0, altura = 0;
	const bajada = []; // [altura, x] mientras baja
	const subidaPts = []; // [altura, x] mientras sube
	// Sigue hasta 250 por debajo del punto de salto (sirve para bajar de una plataforma a otra)
	while (y > -250) {
		y -= pasoVertical(c, true, dt); // y positivo = arriba
		x += velocidad * dt;
		altura = Math.max(altura, y);
		if (c.vy > 0) bajada.push([y, x]);
		else subidaPts.push([y, x]);
	}
	// Arreglos planos para buscar rápido (el generador llama a esto miles de veces; el Worker también)
	const bajH = Float64Array.from(bajada, (p) => p[0]); // decreciente
	const bajX = Float64Array.from(bajada, (p) => p[1]);
	const subH = Float64Array.from(subidaPts, (p) => p[0]); // creciente
	const subX = Float64Array.from(subidaPts, (p) => p[1]);
	const res = {
		altura,
		tiempoAire: x / velocidad,
		alcance(dy) {
			if (dy > altura) return -Infinity;
			// primer punto de la bajada con altura <= dy
			let lo = 0, hi = bajH.length;
			while (lo < hi) {
				const m = (lo + hi) >> 1;
				if (bajH[m] <= dy) hi = m;
				else lo = m + 1;
			}
			return lo < bajH.length ? bajX[lo] : x;
		},
		// Distancia horizontal recorrida cuando, subiendo, los pies pasan por la altura dy.
		// Para subirse a una viga sólida hay que despegar al menos esto antes del borde.
		subida(dy) {
			if (dy <= 0) return 0;
			// primer punto de la subida con altura >= dy
			let lo = 0, hi = subH.length;
			while (lo < hi) {
				const m = (lo + hi) >> 1;
				if (subH[m] >= dy) hi = m;
				else lo = m + 1;
			}
			return lo < subH.length ? subX[lo] : Infinity;
		},
	};
	cache.set(clave, res);
	return res;
}
