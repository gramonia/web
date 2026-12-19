// Modelo de Subir al Árbol: subir rebotando de rama en rama hasta la copa. Sin DOM: lo usan el juego, los tests
// y (con el ranking) el Worker. Con la misma semilla y los mismos controles sale siempre lo mismo.
import { MUNDO, METRO, UNIDADES_POR_PIXEL, COPA, PERSONAJE, FISICA, TIPOS, CAIDA, PIEZAS, GOLPE, CAMINO, DIFICULTAD, DESCANSO, ETAPAS, VIDAS, INVULNERABLE, RESCATE, PUNTAJE } from './config.js';
import { generadorDeSemilla, entre } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, vidasPorPuntos } from '../comun/vidas.js';

const ALTURA_COPA = COPA * METRO;
export const PIES = PERSONAJE.ancho / 2; // ancho con el que se pisa: hace falta apoyar al menos medio cuerpo
const GENERAR_ARRIBA = 1400; // más que lo que entra en cualquier pantalla

export const etapaDe = (m) => ETAPAS.findLast((et) => m >= et.desde);
export const metros = (e) => Math.min(COPA, Math.floor(e.maxima / METRO));

export function puntaje(e) {
	const bonus = e.ganado ? Math.max(0, PUNTAJE.bonusCopa - Math.floor(e.t) * PUNTAJE.bonusMenosPorSegundo) : 0;
	return metros(e) + e.plumas * PUNTAJE.pluma + bonus;
}

export const gravedadEn = (y) => FISICA.gravedad * (y >= etapaDe(1e9).desde * METRO ? FISICA.gravedadEspacio : 1);

/** Cuánto sube un rebote desde una rama de ese tipo y esa altura. */
export function alturaDeSalto(tipo, y) {
	const v = FISICA.rebote * TIPOS[tipo].rebote;
	return (v * v) / (2 * gravedadEn(y));
}

/** Cuánto se llega de costado rebotando desde (tipo, y) hasta caer sobre algo `dy` más arriba, a la velocidad dada. */
export function alcanceDeCostado(tipo, y, dy, velocidad = PERSONAJE.velocidad) {
	const v = FISICA.rebote * TIPOS[tipo].rebote;
	const g = gravedadEn(y);
	const t = (v + Math.sqrt(Math.max(0, v * v - 2 * g * dy))) / g;
	return velocidad * t;
}

export function dificultad(m) {
	const i = DIFICULTAD.findLastIndex((d) => m >= d.desde);
	const d = DIFICULTAD[i];
	const sig = DIFICULTAD[i + 1];
	const f = sig ? (m - d.desde) / (sig.desde - d.desde) : 0;
	const mezcla = ([a, b], [c, e]) => [a + (c - a) * f, b + (e - b) * f];
	return { ...d, sep: sig ? mezcla(d.sep, sig.sep) : d.sep, ancho: sig ? mezcla(d.ancho, sig.ancho) : d.ancho };
}

function elegirPorPeso(rng, pesos) {
	const tipos = Object.keys(pesos);
	let r = rng() * tipos.reduce((s, t) => s + pesos[t], 0);
	for (const t of tipos) if ((r -= pesos[t]) < 0) return t;
	return tipos.at(-1);
}

/** Medidas de una rama según el arte: `ancho` pisable y `visual` en unidades, y cuántos centros lleva. */
export function medidas(tipo, deseado) {
	const px = UNIDADES_POR_PIXEL;
	const fija = PIEZAS[tipo];
	if (fija) return { ancho: (fija.pisableHasta - fija.pisableDesde) * px, visual: fija.ancho * px, tramos: 0 };
	const { tramo, sinPisarEnPunta, tramosMin, tramosMax } = PIEZAS;
	const tramos = Math.max(tramosMin, Math.min(tramosMax, Math.round((deseado / px + 2 * sinPisarEnPunta) / tramo - 2)));
	const visual = (tramos + 2) * tramo;
	return { ancho: (visual - 2 * sinPisarEnPunta) * px, visual: visual * px, tramos };
}

function nuevaRama(x, y, deseado, tipo, extra = {}) {
	const m = medidas(tipo, deseado);
	return { x: dentro(x, m.visual), y, ...m, tipo, cae: false, vy: 0, giro: 0, golpe: 0, fase: 0, ...extra, base: dentro(x, m.visual) };
}
const dentro = (x, ancho) => Math.max(ancho / 2 + CAMINO.borde, Math.min(MUNDO.ancho - ancho / 2 - CAMINO.borde, x));
const enDescanso = (m) => m >= DESCANSO.desde && m < DESCANSO.hasta && m % DESCANSO.cada < DESCANSO.largo;

// Las ramas que no son del camino no pueden quedar arriba de la rama del camino de abajo: taparían la caída sobre ella
function ponerExtras(e, u, y) {
	const d = dificultad(u.y / METRO);
	if (e.rngRamas() >= d.extras) return;
	const tipo = elegirPorPeso(e.rngRamas, d.tiposExtra);
	const deseado = entre(e.rngRamas, d.ancho[0], d.ancho[1]);
	const { ancho, visual } = medidas(tipo, deseado);
	const vaiven = tipo === 'mece' ? TIPOS.mece.amplitud : 0;
	const alto = entre(e.rngRamas, u.y + 30, y - 10);
	for (let intento = 0; intento < 4; intento++) {
		const x = dentro(entre(e.rngRamas, 0, MUNDO.ancho), visual + vaiven * 2);
		if (Math.abs(x - u.x) < ancho / 2 + vaiven + u.ancho / 2 + PERSONAJE.ancho) continue;
		e.ramas.push(nuevaRama(x, alto, deseado, tipo, { fase: e.rngRamas() * Math.PI * 2 }));
		return;
	}
}

// Una rama más del camino: siempre al alcance de un rebote desde la anterior (regla de oro)
function siguienteDelCamino(e) {
	const u = e.cadena;
	const alto = alturaDeSalto(u.tipo, u.y) * CAMINO.margenSalto;
	if (ALTURA_COPA - u.y <= alto) {
		e.ramas.push(nuevaRama(MUNDO.ancho / 2, ALTURA_COPA, MUNDO.ancho - 60, 'copa', { camino: true }));
		e.copaPuesta = true;
		return;
	}
	const m = u.y / METRO;
	const d = dificultad(m);
	const descanso = enDescanso(m);
	const dy = Math.min(alto, descanso ? DESCANSO.sep : entre(e.rngRamas, d.sep[0], d.sep[1]));
	const tipo = descanso ? 'gruesa' : elegirPorPeso(e.rngRamas, d.camino);
	const ancho = descanso ? DESCANSO.ancho : entre(e.rngRamas, d.ancho[0], d.ancho[1]);
	const costado = alcanceDeCostado(u.tipo, u.y, dy) * CAMINO.margenCostado;
	const rama = nuevaRama(u.x + entre(e.rngRamas, -costado, costado), u.y + dy, ancho, tipo, { camino: true });
	if (!descanso) ponerExtras(e, u, rama.y);
	e.ramas.push(rama);
	e.cadena = rama;
}

function crecer(e) {
	while (!e.copaPuesta && e.cadena.y < e.camara + GENERAR_ARRIBA) siguienteDelCamino(e);
}

export function nuevoEstado({ semilla }) {
	const piso = nuevaRama(MUNDO.ancho / 2, 0, MUNDO.ancho, 'gruesa', { piso: true, camino: true });
	const e = {
		rngRamas: generadorDeSemilla(semilla),
		t: 0,
		x: MUNDO.ancho / 2,
		vx: 0,
		izquierda: false,
		derecha: false,
		y: 0, // altura de los pies
		vy: FISICA.rebote,
		apoyo: null, // la hoja sobre la que está parada
		maxima: 0,
		camara: 0, // altura del borde de abajo de la pantalla
		ramas: [piso],
		cadena: piso,
		copaPuesta: false,
		vidas: nuevasVidas(VIDAS),
		plumas: 0,
		invulnerable: 0,
		triste: 0,
		ganado: false,
		terminado: false,
	};
	crecer(e);
	return e;
}

/** Qué lados están apretados. Lo único que decide quien juega (y lo que anota el ranking). */
export function controlar(e, izquierda, derecha) {
	e.izquierda = izquierda;
	e.derecha = derecha;
}

function moverDeCostado(e, dt) {
	const dir = (e.derecha ? 1 : 0) - (e.izquierda ? 1 : 0);
	const meta = dir * PERSONAJE.velocidad;
	const cambio = (dir === 0 || Math.sign(meta) !== Math.sign(e.vx) ? PERSONAJE.frenado : PERSONAJE.aceleracion) * dt;
	e.vx += Math.max(-cambio, Math.min(cambio, meta - e.vx));
	e.x += e.vx * dt;
	const borde = PERSONAJE.ancho / 2;
	if (e.x < borde || e.x > MUNDO.ancho - borde) {
		e.x = Math.max(borde, Math.min(MUNDO.ancho - borde, e.x));
		e.vx = 0;
	}
}

function moverRamas(e, dt) {
	for (const r of e.ramas) {
		r.golpe = Math.max(0, r.golpe - dt / GOLPE.dura);
		if (r.tipo === 'mece' && !r.cae) r.x = r.base + Math.sin(r.fase + e.t * TIPOS.mece.velocidad) * TIPOS.mece.amplitud;
		if (!r.cae || e.t - (r.quebrada ?? -Infinity) < TIPOS.ramita.quiebre) continue;
		r.vy += CAIDA * dt;
		r.y -= r.vy * dt;
		r.giro += dt * (r.tipo === 'hoja' ? 3 : 6);
	}
}

const pisa = (e, r) => Math.abs(e.x - r.x) <= r.ancho / 2 + PIES / 2;

function aterrizar(e, antes, pasa) {
	if (e.vy > 0) return;
	let rama = null;
	for (const r of e.ramas) {
		if (r.cae || r === e.soltada || antes < r.y || e.y > r.y || !pisa(e, r)) continue;
		if (!rama || r.y > rama.y) rama = r;
	}
	if (!rama) return;
	const tipo = TIPOS[rama.tipo];
	e.y = rama.y;
	pasa.rama = rama;
	if (tipo.rebote === 0) {
		e.vy = 0;
		e.apoyo = rama;
		rama.pisada = 0;
		pasa.hoja = true;
		return;
	}
	e.vy = FISICA.rebote * tipo.rebote;
	pasa.rebote = true;
	rama.golpe = 1;
	if (tipo.quiebra) {
		rama.cae = true;
		rama.quebrada = e.t;
		pasa.quiebre = true;
	}
	if (rama.tipo === 'copa') {
		e.ganado = true;
		e.terminado = true;
		pasa.copa = true;
		pasa.fin = true;
	}
}

// En la hoja: se hunde un poco y a los `aguante` segundos se suelta y cae (con ella encima, si sigue ahí)
function sobreHoja(e, dt) {
	const h = e.apoyo;
	h.pisada += dt;
	if (h.pisada < TIPOS.hoja.aguante && pisa(e, h)) {
		h.y -= TIPOS.hoja.hundimiento * dt;
		e.y = h.y;
		e.vy = 0;
		return;
	}
	h.cae = true;
	e.soltada = h;
	e.apoyo = null;
}

function rescatar(e) {
	const y = e.camara + RESCATE.altura;
	e.ramas.push(nuevaRama(e.x, y, RESCATE.ancho, 'gruesa', { rescate: true }));
	e.y = y;
	e.vy = FISICA.rebote;
	e.vx = 0;
	e.apoyo = null;
	e.invulnerable = INVULNERABLE;
	e.triste = INVULNERABLE;
}

// Avanza dt segundos. Devuelve lo que pasó: { rama, rebote, hoja, quiebre, caida, vidaExtra, etapa, copa, fin }
export function avanzar(e, dt) {
	const pasa = { rama: null, rebote: false, hoja: false, quiebre: false, caida: false, vidaExtra: false, etapa: null, copa: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.invulnerable = Math.max(0, e.invulnerable - dt);
	e.triste = Math.max(0, e.triste - dt);

	moverDeCostado(e, dt);
	moverRamas(e, dt);
	if (e.apoyo) sobreHoja(e, dt);
	if (!e.apoyo) {
		const antes = e.y;
		e.vy -= gravedadEn(e.y) * dt;
		e.y += e.vy * dt;
		aterrizar(e, antes, pasa);
		if (e.vy > 0) e.soltada = null;
	}

	const metrosAntes = metros(e);
	e.maxima = Math.max(e.maxima, e.y);
	e.camara = Math.max(e.camara, e.y - PERSONAJE.abajo);
	const m = metros(e);
	if (m > metrosAntes) {
		if (vidasPorPuntos(e.vidas, m) > 0) pasa.vidaExtra = true;
		if (etapaDe(m) !== etapaDe(metrosAntes)) pasa.etapa = etapaDe(m);
	}

	e.ramas = e.ramas.filter((r) => r.y > e.camara - 100);
	crecer(e);

	if (!e.terminado && e.y < e.camara - PERSONAJE.alto) {
		perderVida(e.vidas);
		pasa.caida = true;
		if (sinVidas(e.vidas)) {
			e.terminado = true;
			pasa.fin = true;
		} else rescatar(e);
	}
	return pasa;
}

export { MUNDO };
