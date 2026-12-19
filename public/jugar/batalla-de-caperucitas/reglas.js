// Modelo de Batalla de Caperucitas: batalla naval sin hundir. Se tiran globos de agua; la que queda empapada se va.
// Sin DOM: lo usan el juego y los tests (Node). Con la misma semilla y los mismos movimientos sale lo mismo.
import { MUNDO, BARCO, GLOBOS, RIVALES, RONDAS, JUGADORA } from './config.js';
import { generadorDeSemilla, entre } from '../comun/azar.js';

const apuro = (e) => 1 + (e.ronda - 1) * RONDAS.apuraPorRonda;

function armarRonda(e) {
	const cuantas = Math.min(RONDAS.maximo, RONDAS.primera + (e.ronda - 1) * RONDAS.masPorRonda);
	const franja = (RIVALES.yMax - RIVALES.yMin) / Math.max(1, cuantas - 1);
	e.rivales = Array.from({ length: cuantas }, (_, i) => ({
		x: entre(e.rng, RIVALES.ancho / 2, MUNDO.ancho - RIVALES.ancho / 2),
		y: RIVALES.yMin + franja * i,
		vx: entre(e.rng, RIVALES.velocidadMin, RIVALES.velocidadMax) * apuro(e) * (e.rng() < 0.5 ? -1 : 1),
		mojado: 0,
		yendose: 0, // > 0: se está yendo; al llegar a seVa, sale del juego
		proximo: entre(e.rng, RIVALES.cadaMin, RIVALES.cadaMax),
	}));
}

export function nuevoEstado({ semilla }) {
	const e = {
		rng: generadorDeSemilla(semilla),
		t: 0,
		x: MUNDO.ancho / 2,
		objetivo: MUNDO.ancho / 2,
		tirando: false,
		recarga: 0,
		mojado: 0,
		ronda: 1,
		empapadas: 0,
		globos: [], // { x, y, vy, nuestro }
		rivales: [],
		terminado: false,
	};
	armarRonda(e);
	return e;
}

export function apuntar(e, x) {
	e.objetivo = Math.max(BARCO.ancho / 2, Math.min(MUNDO.ancho - BARCO.ancho / 2, x));
}

/** Mientras está en true, tira un globo cada GLOBOS.cada segundos. */
export function tirar(e, si) {
	e.tirando = si;
}

const choca = (g, x, y, ancho, alto) => Math.abs(g.x - x) < ancho / 2 + GLOBOS.radio && Math.abs(g.y - y) < alto / 2 + GLOBOS.radio;

// Avanza dt segundos. Devuelve lo que pasó: { tiro, acierto, empapada, mojada, ronda, fin }
export function avanzar(e, dt) {
	const pasa = { tiro: false, acierto: false, empapada: false, mojada: false, ronda: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;

	const paso = BARCO.velocidad * dt;
	e.x += Math.max(-paso, Math.min(paso, e.objetivo - e.x));

	e.recarga = Math.max(0, e.recarga - dt);
	if (e.tirando && e.recarga === 0) {
		e.globos.push({ x: e.x, y: BARCO.y - BARCO.alto / 2, vy: -GLOBOS.velocidad, nuestro: true });
		e.recarga = GLOBOS.cada;
		pasa.tiro = true;
	}

	for (const r of e.rivales) {
		if (r.yendose > 0) {
			r.yendose += dt;
			continue;
		}
		r.x += r.vx * dt;
		if (r.x < RIVALES.ancho / 2 || r.x > MUNDO.ancho - RIVALES.ancho / 2) {
			r.vx *= -1;
			r.x = Math.max(RIVALES.ancho / 2, Math.min(MUNDO.ancho - RIVALES.ancho / 2, r.x));
		}
		r.proximo -= dt;
		if (r.proximo <= 0) {
			e.globos.push({ x: r.x, y: r.y + RIVALES.alto / 2, vy: GLOBOS.velocidadRival * apuro(e), nuestro: false });
			r.proximo = entre(e.rng, RIVALES.cadaMin, RIVALES.cadaMax) / apuro(e);
		}
	}

	const quedan = [];
	for (const g of e.globos) {
		g.y += g.vy * dt;
		if (g.nuestro) {
			const r = e.rivales.find((r) => r.yendose === 0 && choca(g, r.x, r.y, RIVALES.ancho, RIVALES.alto));
			if (r) {
				r.mojado = Math.min(100, r.mojado + RIVALES.mojaGlobo);
				pasa.acierto = true;
				if (r.mojado >= 100) {
					r.yendose = dt;
					e.empapadas++;
					pasa.empapada = true;
				}
				continue;
			}
		} else if (choca(g, e.x, BARCO.y, BARCO.ancho, BARCO.alto)) {
			e.mojado = Math.min(100, e.mojado + JUGADORA.mojaGlobo);
			pasa.mojada = true;
			continue;
		}
		if (g.y > -GLOBOS.radio && g.y < MUNDO.alto + GLOBOS.radio) quedan.push(g);
	}
	e.globos = quedan;
	e.rivales = e.rivales.filter((r) => r.yendose < RIVALES.seVa);

	if (e.mojado >= 100) {
		e.terminado = true;
		pasa.fin = true;
	} else if (!e.rivales.length) {
		e.ronda++;
		e.mojado = Math.max(0, e.mojado - JUGADORA.secaPorRonda);
		e.globos = [];
		armarRonda(e);
		pasa.ronda = true;
	}
	return pasa;
}
