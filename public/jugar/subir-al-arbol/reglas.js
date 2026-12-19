// Modelo de Subir al Árbol: subir rebotando de rama en rama. Sin DOM: lo usan el juego y los tests (Node).
// Con la misma semilla y las mismas acciones sale siempre lo mismo (candidato a ranking).
import { MUNDO, METRO, PERSONAJE, FISICA, RAMAS, BICHOS, ETAPAS, VIDAS, INVULNERABLE } from './config.js';
import { generadorDeSemilla, entre, elegir } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, vidasPorPuntos } from '../comun/vidas.js';

export const etapaDe = (metros) => ETAPAS.findLast((et) => metros >= et.desde);
export const metros = (e) => Math.floor(e.maxima / METRO);

function anchoDeRama(y) {
	return Math.max(RAMAS.anchoMin, RAMAS.anchoInicial - Math.floor(y / RAMAS.afinarCada) * 10);
}

function nuevaRama(e, y) {
	const ancho = anchoDeRama(y);
	const m = y / METRO;
	const probHoja = m < RAMAS.hojaDesde ? 0 : Math.min(RAMAS.probHojaMax, (m - RAMAS.hojaDesde) / 600);
	const tipo = e.rng() < probHoja ? 'hoja' : 'rama';
	return { x: entre(e.rng, ancho / 2, MUNDO.ancho - ancho / 2), y, ancho, tipo, cae: false, vy: 0 };
}

function crecer(e) {
	while (e.ultimaRama < e.camara + MUNDO.alto + 200) {
		const extra = Math.min(RAMAS.separacionExtra, e.ultimaRama / 400);
		e.ultimaRama += entre(e.rng, RAMAS.separacionMin, RAMAS.separacionMax) + extra;
		e.ramas.push(nuevaRama(e, e.ultimaRama));
	}
}

export function nuevoEstado({ semilla }) {
	const e = {
		rng: generadorDeSemilla(semilla),
		t: 0,
		x: MUNDO.ancho / 2,
		objetivo: MUNDO.ancho / 2,
		y: 0, // altura de los pies
		vy: FISICA.rebote,
		maxima: 0,
		camara: 0, // altura del borde de abajo de la pantalla
		ramas: [{ x: MUNDO.ancho / 2, y: 0, ancho: MUNDO.ancho, tipo: 'piso', cae: false, vy: 0 }],
		ultimaRama: 0,
		bichos: [],
		proximoBicho: BICHOS.cadaMax,
		vidas: nuevasVidas(VIDAS),
		invulnerable: 0,
		terminado: false,
	};
	crecer(e);
	return e;
}

/** Adónde ir de costado (unidades del mundo). Lo marca el dedo o las flechas. */
export function apuntar(e, x) {
	e.objetivo = Math.max(PERSONAJE.radio, Math.min(MUNDO.ancho - PERSONAJE.radio, x));
}

function aterrizar(e, antes) {
	if (e.vy > 0) return null;
	for (const r of e.ramas) {
		if (r.cae || antes < r.y || e.y > r.y) continue;
		if (Math.abs(e.x - r.x) > r.ancho / 2 + PERSONAJE.radio * 0.5) continue;
		e.y = r.y;
		e.vy = FISICA.rebote;
		if (r.tipo === 'hoja') r.cae = true;
		return r;
	}
	return null;
}

function rescatar(e) {
	const y = e.camara + 140;
	e.ramas.push({ x: e.x, y, ancho: RAMAS.anchoInicial, tipo: 'rama', cae: false, vy: 0, rescate: true });
	e.y = y;
	e.vy = FISICA.rebote;
	e.invulnerable = INVULNERABLE;
}

function soltarBicho(e) {
	const etapa = etapaDe(metros(e));
	const deIzquierda = e.rng() < 0.5;
	const v = entre(e.rng, BICHOS.velocidadMin, BICHOS.velocidadMax);
	e.bichos.push({
		tipo: elegir(e.rng, etapa.bichos),
		x: deIzquierda ? -BICHOS.radio * 2 : MUNDO.ancho + BICHOS.radio * 2,
		y: e.camara + entre(e.rng, MUNDO.alto * 0.45, MUNDO.alto * 0.9),
		vx: deIzquierda ? v : -v,
	});
}

// Avanza dt segundos. Devuelve lo que pasó: { rebote, hoja, golpe, caida, vidaExtra, etapa, fin }
export function avanzar(e, dt) {
	const pasa = { rebote: false, hoja: false, golpe: false, caida: false, vidaExtra: false, etapa: null, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.invulnerable = Math.max(0, e.invulnerable - dt);

	const paso = PERSONAJE.velocidad * dt;
	e.x += Math.max(-paso, Math.min(paso, e.objetivo - e.x));

	const antes = e.y;
	e.vy -= FISICA.gravedad * dt;
	e.y += e.vy * dt;
	const rama = aterrizar(e, antes);
	if (rama) {
		pasa.rebote = true;
		pasa.hoja = rama.tipo === 'hoja';
	}

	const metrosAntes = metros(e);
	e.maxima = Math.max(e.maxima, e.y);
	e.camara = Math.max(e.camara, e.y - PERSONAJE.abajo);
	const m = metros(e);
	if (m > metrosAntes) {
		if (vidasPorPuntos(e.vidas, m) > 0) pasa.vidaExtra = true;
		if (etapaDe(m) !== etapaDe(metrosAntes)) pasa.etapa = etapaDe(m);
	}

	for (const r of e.ramas) {
		if (!r.cae) continue;
		r.vy += RAMAS.caidaHoja * dt;
		r.y -= r.vy * dt;
	}
	e.ramas = e.ramas.filter((r) => r.y > e.camara - 80);
	crecer(e);

	if (m >= BICHOS.desde) {
		e.proximoBicho -= dt;
		if (e.proximoBicho <= 0) {
			soltarBicho(e);
			e.proximoBicho = entre(e.rng, BICHOS.cadaMin, BICHOS.cadaMax);
		}
	}
	for (const b of e.bichos) {
		b.x += b.vx * dt;
		const toca = Math.hypot(b.x - e.x, b.y - (e.y + PERSONAJE.radio)) < BICHOS.radio + PERSONAJE.radio * 0.8;
		if (toca && e.invulnerable <= 0) {
			perderVida(e.vidas);
			e.invulnerable = INVULNERABLE;
			pasa.golpe = true;
		}
	}
	e.bichos = e.bichos.filter((b) => b.x > -BICHOS.radio * 3 && b.x < MUNDO.ancho + BICHOS.radio * 3 && b.y > e.camara - 80);

	if (e.y < e.camara - PERSONAJE.radio * 3) {
		perderVida(e.vidas);
		pasa.caida = true;
		if (!sinVidas(e.vidas)) rescatar(e);
	}

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	return pasa;
}

export { MUNDO };
