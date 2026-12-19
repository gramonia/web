// Modelo de Los quesos de Kiribiki: atrapar los quesos que caen sin atrapar la mugre. Sin DOM: lo usan el juego y
// los tests (Node). Con la misma semilla y los mismos movimientos sale siempre lo mismo.
import { MUNDO, CANASTA, CAIDA, SUCIO, VIDAS } from './config.js';
import { generadorDeSemilla, entre, elegir } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, vidasPorPuntos } from '../comun/vidas.js';

export function nuevoEstado({ semilla }) {
	return {
		rng: generadorDeSemilla(semilla),
		t: 0,
		x: MUNDO.ancho / 2,
		objetivo: MUNDO.ancho / 2,
		cosas: [], // { tipo: 'queso' | 'barro' | …, x, y }
		proxima: 0.6,
		quesos: 0,
		perdidos: 0,
		sucio: 0,
		vidas: nuevasVidas(VIDAS),
		terminado: false,
	};
}

export const esMugre = (cosa) => cosa.tipo !== 'queso';
export const velocidad = (e) => Math.min(CAIDA.velocidadMax, CAIDA.velocidadInicial + CAIDA.acelera * e.t);
const cadaCuanto = (e) => Math.max(CAIDA.cadaMin, CAIDA.cadaInicial - e.t * 0.006);
const probMugre = (e) => Math.min(CAIDA.probMugreMax, CAIDA.probMugreInicial + e.t * 0.002);

export function apuntar(e, x) {
	e.objetivo = Math.max(CANASTA.ancho / 2, Math.min(MUNDO.ancho - CANASTA.ancho / 2, x));
}

function soltar(e) {
	const tipo = e.rng() < probMugre(e) ? elegir(e.rng, CAIDA.tiposDeMugre) : 'queso';
	e.cosas.push({ tipo, x: entre(e.rng, CAIDA.radio, MUNDO.ancho - CAIDA.radio), y: -CAIDA.radio });
}

const enLaCanasta = (e, c) =>
	Math.abs(c.x - e.x) < CANASTA.ancho / 2 + CAIDA.radio * 0.4 && c.y + CAIDA.radio >= CANASTA.y && c.y - CAIDA.radio <= CANASTA.y + CANASTA.alto;

// Avanza dt segundos. Devuelve lo que pasó: { queso, mugre, perdido, vidaExtra, fin }
export function avanzar(e, dt) {
	const pasa = { queso: false, mugre: false, perdido: false, vidaExtra: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.sucio = Math.max(0, e.sucio - dt);

	const paso = CANASTA.velocidad * dt;
	e.x += Math.max(-paso, Math.min(paso, e.objetivo - e.x));

	e.proxima -= dt;
	if (e.proxima <= 0) {
		soltar(e);
		e.proxima = cadaCuanto(e);
	}

	const v = velocidad(e);
	const quedan = [];
	for (const c of e.cosas) {
		c.y += v * dt;
		if (enLaCanasta(e, c)) {
			if (esMugre(c)) {
				perderVida(e.vidas);
				e.sucio = SUCIO;
				pasa.mugre = true;
			} else {
				e.quesos++;
				pasa.queso = true;
				if (vidasPorPuntos(e.vidas, e.quesos) > 0) pasa.vidaExtra = true;
			}
		} else if (c.y - CAIDA.radio > MUNDO.piso) {
			if (!esMugre(c)) {
				e.perdidos++;
				pasa.perdido = true;
			}
		} else quedan.push(c);
	}
	e.cosas = quedan;

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	return pasa;
}

export { MUNDO };
