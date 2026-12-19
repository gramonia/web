// Modelo de __NOMBRE__: el estado de la partida y sus reglas. Sin DOM: lo usan el juego y los tests (Node).
// Con la misma semilla y las mismas acciones, sale siempre lo mismo.
import { MUNDO, PERSONAJE, FISICA, OBSTACULOS, VIDAS, INVULNERABLE } from './config.js';
import { generadorDeSemilla, entre } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, vidasPorPuntos } from '../comun/vidas.js';

export function nuevoEstado({ semilla }) {
	const rng = generadorDeSemilla(semilla);
	return {
		rng,
		t: 0,
		altura: 0, // del personaje sobre el piso
		vy: 0,
		enPiso: true,
		obstaculos: [], // { x, pasado }
		proximo: entre(rng, OBSTACULOS.separacionMin, OBSTACULOS.separacionMax),
		puntos: 0,
		vidas: nuevasVidas(VIDAS),
		invulnerable: 0,
		terminado: false,
	};
}

export const velocidad = (e) => OBSTACULOS.velocidad + OBSTACULOS.aceleracion * e.t;

export function saltar(e) {
	if (!e.enPiso || e.terminado) return false;
	e.vy = FISICA.salto;
	e.enPiso = false;
	return true;
}

function choca(e, o) {
	const cerca = Math.abs(o.x - PERSONAJE.x) < OBSTACULOS.ancho / 2 + PERSONAJE.radio * 0.8;
	return cerca && e.altura < OBSTACULOS.alto;
}

// Avanza dt segundos. Devuelve lo que pasó, para que el juego suene y dibuje: { golpe, punto, vidaExtra, fin }
export function avanzar(e, dt) {
	const pasa = { golpe: false, punto: false, vidaExtra: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.invulnerable = Math.max(0, e.invulnerable - dt);

	if (!e.enPiso) {
		e.vy -= FISICA.gravedad * dt;
		e.altura += e.vy * dt;
		if (e.altura <= 0) Object.assign(e, { altura: 0, vy: 0, enPiso: true });
	}

	e.proximo -= dt;
	if (e.proximo <= 0) {
		e.obstaculos.push({ x: OBSTACULOS.aparecen, pasado: false });
		e.proximo = entre(e.rng, OBSTACULOS.separacionMin, OBSTACULOS.separacionMax);
	}

	const v = velocidad(e);
	for (const o of e.obstaculos) {
		o.x -= v * dt;
		if (!o.pasado && o.x < PERSONAJE.x - OBSTACULOS.ancho) {
			o.pasado = true;
			e.puntos++;
			pasa.punto = true;
			if (vidasPorPuntos(e.vidas, e.puntos) > 0) pasa.vidaExtra = true;
		}
		if (!o.pasado && e.invulnerable <= 0 && choca(e, o)) {
			perderVida(e.vidas);
			e.invulnerable = INVULNERABLE;
			o.pasado = true;
			pasa.golpe = true;
		}
	}
	e.obstaculos = e.obstaculos.filter((o) => o.x > -OBSTACULOS.ancho);

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	return pasa;
}

export { MUNDO };
