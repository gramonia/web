// Modelo de Subir al Árbol: trepar el Árbol Mágico saltando de rama en rama hasta la copa. Las ramas salen del
// tronco, a la izquierda o a la derecha, y se pisan desde arriba. Sin DOM: lo usan el juego, los tests y (con el
// ranking) el Worker. Con la misma semilla y los mismos controles sale siempre lo mismo.
import { MUNDO, METRO, COPA, TRONCO, PERSONAJE, FISICA, TIPOS, CAIDA, GOLPE, CAMINO, DIFICULTAD, FRAGILES, DESCANSO, ETAPAS, VIDAS, INVULNERABLE, RESCATE, PLUMAS, CASCO, ESTRELLAS, PUNTAJE } from './config.js';
import { generadorDeSemilla, entre } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, ganarVida } from '../comun/vidas.js';

export const ALTURA_COPA = COPA * METRO;
export const PIES = PERSONAJE.ancho / 2; // hace falta apoyar al menos medio cuerpo
const GENERAR_ARRIBA = 1400; // más que lo que entra en cualquier pantalla
export const BORDE_TRONCO = { [-1]: (MUNDO.ancho - TRONCO.ancho) / 2, [1]: (MUNDO.ancho + TRONCO.ancho) / 2 };
const ESPACIO_AL_COSTADO = (MUNDO.ancho - TRONCO.ancho) / 2 - CAMINO.bordePantalla;

export const etapaDe = (m) => ETAPAS.findLast((et) => m >= et.desde);
export const ALTURA_ESPACIO = ETAPAS.find((et) => et.id === 'espacio').desde * METRO;
export const metros = (e) => Math.min(COPA, Math.floor(e.maxima / METRO));

export const puntaje = (e) => metros(e) + e.plumas * PUNTAJE.pluma + e.vidas.quedan * PUNTAJE.vida;

/** Cada `VIDAS.porPlumas` plumas de las que caen (no las de las estrellas), una vida más (hasta el máximo). Lo usan el modelo y la verificación del ranking. */
export const vidaPorPluma = (vidas, plumas) => plumas % VIDAS.porPlumas === 0 && ganarVida(vidas);

export const gravedadEn = (y) => FISICA.gravedad * (y >= etapaDe(1e9).desde * METRO ? FISICA.gravedadEspacio : 1);

/** Cuánto sube el salto más alto desde esa altura. */
export function alturaDeSalto(y) {
	return (FISICA.salto * FISICA.salto) / (2 * gravedadEn(y));
}

/** Cuánto se llega de costado saltando desde la altura `y` hasta caer sobre algo `dy` más arriba. */
export function alcanceDeCostado(y, dy, velocidad = PERSONAJE.velocidad) {
	const v = FISICA.salto;
	const g = gravedadEn(y);
	return (velocidad * (v + Math.sqrt(Math.max(0, v * v - 2 * g * dy)))) / g;
}

// Para cruzar al otro lado: desde el borde de una rama hasta el de la otra, por delante del tronco
export const DISTANCIA_CRUCE = TRONCO.ancho - PIES;

// Depende solo de la gravedad (dos valores): se calcula una vez por cada una
const cruces = new Map();
export function maximoParaCruzar(y) {
	const g = gravedadEn(y);
	if (cruces.has(g)) return cruces.get(g);
	let dy = alturaDeSalto(y) * CAMINO.margenSalto;
	while (dy > 0 && alcanceDeCostado(y, dy) * CAMINO.margenCostado < DISTANCIA_CRUCE) dy -= 2;
	cruces.set(g, dy);
	return dy;
}

export function dificultad(m) {
	const i = DIFICULTAD.findLastIndex((d) => m >= d.desde);
	const d = DIFICULTAD[i];
	const sig = DIFICULTAD[i + 1];
	if (!sig) return d;
	const f = (m - d.desde) / (sig.desde - d.desde);
	const mezcla = ([a, b], [c, e]) => [a + (c - a) * f, b + (e - b) * f];
	return { ...d, sep: mezcla(d.sep, sig.sep), largo: mezcla(d.largo, sig.largo) };
}

function elegirPorPeso(rng, pesos) {
	const tipos = Object.keys(pesos);
	let r = rng() * tipos.reduce((s, t) => s + pesos[t], 0);
	for (const t of tipos) if ((r -= pesos[t]) < 0) return t;
	return tipos.at(-1);
}

// `lado`: -1 izquierda, 1 derecha (0: atraviesa todo, como el piso o la copa). `desde`: de dónde sale (el borde
// del tronco). La rama va de `desde` hacia afuera, `largo` unidades.
function nuevaRama(lado, desde, largo, y, tipo, extra = {}) {
	const x = desde + ((lado || 1) * largo) / 2;
	return { lado, x, ancho: largo, y, tipo, cae: false, vy: 0, giro: 0, golpe: 0, pisada: undefined, ...extra };
}

// Cada rama que sale de la semilla lleva un número fijo (`id`, en el orden en que se genera): es lo que anota el
// ranking al apoyarse. La de rescate no tiene: no sale de la semilla.
function agregar(e, rama) {
	rama.id = e.creadas++;
	e.ramas.push(rama);
}

const deTronco = (lado, largo, y, tipo, extra) => nuevaRama(lado, BORDE_TRONCO[lado], Math.min(largo, ESPACIO_AL_COSTADO), y, tipo, extra);
const enDescanso = (m) => m >= DESCANSO.desde && m < DESCANSO.hasta && m % DESCANSO.cada < DESCANSO.largo;

export const esFragil = (r) => r.tipo === 'seca' || r.tipo === 'nube';

// Seca, nube o (el resto) la común que se pase, según FRAGILES
function conFragiles(e, m, comun) {
	const f = FRAGILES.findLast((f) => m >= f.desde);
	const r = e.rngRamas();
	return r < f.seca ? 'seca' : r < f.seca + f.nube ? 'nube' : comun;
}

// Una pluma sobre la rama del camino, a veces. Con su propio azar, así el árbol es el mismo que sin plumas.
// Como el ranking, cada pluma lleva un número fijo (`id`).
function ponerPluma(e, rama) {
	if (e.rngPlumas() >= PLUMAS.probabilidad) return;
	const y = rama.y + entre(e.rngPlumas, PLUMAS.alto[0], PLUMAS.alto[1]);
	const x = entre(e.rngPlumas, PLUMAS.margen, MUNDO.ancho - PLUMAS.margen);
	const fase = e.rngPlumas() * Math.PI * 2;
	if (y - e.ultimaPluma < PLUMAS.separacion || y >= ALTURA_COPA) return;
	e.ultimaPluma = y;
	e.plumasEnElAire.push({ id: e.plumasCreadas++, x0: x, y0: y, x, y, fase, cayendo: 0 });
}

// Una rama más del camino: siempre al alcance de un salto desde la anterior (regla de oro)
function siguienteDelCamino(e) {
	const u = e.cadena;
	const alto = alturaDeSalto(u.y) * CAMINO.margenSalto;
	if (ALTURA_COPA - u.y <= alto) {
		agregar(e, nuevaRama(0, 30, MUNDO.ancho - 60, ALTURA_COPA, 'copa', { camino: true }));
		e.copaPuesta = true;
		return;
	}
	const m = u.y / METRO;
	const d = dificultad(m);
	const descanso = enDescanso(m);
	// Desde una seca o una nube no se cruza al otro lado: no da el tiempo de ir hasta el tronco
	const cruza = u.lado !== 0 && !descanso && !esFragil(u) && e.rngRamas() < d.cruce;
	const lado = u.lado === 0 ? (e.rngRamas() < 0.5 ? -1 : 1) : cruza ? -u.lado : u.lado;
	const tope = cruza ? Math.min(alto, maximoParaCruzar(u.y)) : alto;
	const dy = Math.max(40, Math.min(tope, descanso ? DESCANSO.sep : entre(e.rngRamas, d.sep[0], d.sep[1])));
	const largo = descanso ? DESCANSO.largoRama : entre(e.rngRamas, d.largo[0], d.largo[1]);
	const tipo = descanso ? 'gruesa' : conFragiles(e, (u.y + dy) / METRO, elegirPorPeso(e.rngRamas, d.camino));
	const rama = deTronco(lado, largo, u.y + dy, tipo, { camino: true });
	agregar(e, rama);
	ponerPluma(e, rama);
	// Rama de más entre esta y la anterior: si se cae sobre ella, desde ahí también se sigue
	if (!descanso && dy > 90 && e.rngRamas() < d.extras) {
		const lado = e.rngRamas() < 0.5 ? -1 : 1;
		const largoExtra = entre(e.rngRamas, d.largo[0], d.largo[1]);
		const y = u.y + entre(e.rngRamas, 45, dy - 45);
		agregar(e, deTronco(lado, largoExtra, y, conFragiles(e, y / METRO, e.rngRamas() < 0.5 ? 'gruesa' : 'fina')));
	}
	if (!e.casco && rama.y >= ALTURA_ESPACIO && !esFragil(rama)) e.casco = { x: rama.x, y: rama.y + CASCO.radio, vuela: false, puesto: false };
	e.cadena = rama;
}

// Las estrellas fugaces de todo el espacio, de abajo hacia arriba. `dir`: hacia dónde va (1, a la derecha); sale de
// afuera de la pantalla por ese costado.
function crearEstrellas(semilla) {
	const rng = generadorDeSemilla((semilla ^ 0x27d4eb2d) >>> 0 || 1);
	const estrellas = [];
	for (let y = ALTURA_ESPACIO + entre(rng, ...ESTRELLAS.separacion); y < ALTURA_COPA - MUNDO.alto / 2; y += entre(rng, ...ESTRELLAS.separacion)) {
		const grande = rng() < ESTRELLAS.grandes;
		const tam = grande ? ESTRELLAS.grande : ESTRELLAS.chica;
		const dir = rng() < 0.5 ? -1 : 1;
		const v = entre(rng, ...tam.velocidad);
		const x0 = dir > 0 ? -tam.radio * 3 : MUNDO.ancho + tam.radio * 3;
		estrellas.push({ id: estrellas.length, y0: y, x0, x: x0, y, dir, v, grande, radio: tam.radio, vuela: undefined });
	}
	return estrellas;
}

function crecer(e) {
	while (!e.copaPuesta && e.cadena.y < e.camara + GENERAR_ARRIBA) siguienteDelCamino(e);
}

export function nuevoEstado({ semilla }) {
	const piso = nuevaRama(0, 0, MUNDO.ancho, 0, 'gruesa', { piso: true, camino: true, id: 0 });
	const e = {
		rngRamas: generadorDeSemilla(semilla),
		rngPlumas: generadorDeSemilla((semilla ^ 0x5bd1e995) >>> 0 || 1),
		t: 0,
		x: MUNDO.ancho / 2,
		vx: 0,
		y: 0, // altura de los pies
		vy: 0,
		izquierda: false,
		derecha: false,
		saltar: false,
		saltarAntes: false,
		anticipado: 0,
		coyote: 0,
		subiendo: false,
		apoyo: piso, // la rama donde está parada (null en el aire)
		maxima: 0,
		camara: -PERSONAJE.abajo, // altura del borde de abajo de la pantalla: al empezar, el pasto se ve
		ramas: [piso],
		cadena: piso,
		creadas: 1,
		copaPuesta: false,
		plumasEnElAire: [],
		plumasCreadas: 0,
		plumasQueCaen: 0, // las agarradas de las que caen: las que cuentan para las vidas
		estrellas: crearEstrellas(semilla),
		casco: null,
		ultimaPluma: -Infinity,
		vidas: nuevasVidas({ inicio: VIDAS.inicio, max: VIDAS.max }),
		plumas: 0,
		invulnerable: 0,
		triste: 0,
		ganado: false,
		terminado: false,
	};
	crecer(e);
	return e;
}

/** Lo que aprieta quien juega (y lo que anota el ranking): izquierda, derecha y saltar. */
export function controlar(e, izquierda, derecha, saltar) {
	e.izquierda = izquierda;
	e.derecha = derecha;
	e.saltar = saltar;
}

export const pisa = (x, r) => Math.abs(x - r.x) <= r.ancho / 2 + PIES / 2;

// Herida (al perder una vida) no se mueve ni salta hasta que se levanta
function moverDeCostado(e, dt) {
	const dir = e.triste > 0 ? 0 : (e.derecha ? 1 : 0) - (e.izquierda ? 1 : 0);
	const meta = dir * PERSONAJE.velocidad;
	const fuerza = !e.apoyo ? PERSONAJE.aceleracionAire : dir === 0 || Math.sign(meta) !== Math.sign(e.vx) ? PERSONAJE.frenado : PERSONAJE.aceleracion;
	e.vx += Math.max(-fuerza * dt, Math.min(fuerza * dt, meta - e.vx));
	e.x += e.vx * dt;
}

function quebrar(r, pasa) {
	if (r.cae) return;
	r.cae = true;
	if (r.tipo === 'seca') {
		r.quebrada = r.y; // para el dibujo: ahí queda el pedazo pegado al tronco
		pasa.quiebre = true;
	}
	if (r.tipo === 'nube') pasa.desaparece = true;
}

function moverRamas(e, dt, pasa) {
	for (const r of e.ramas) {
		r.golpe = Math.max(0, r.golpe - dt / GOLPE.dura);
		if (r.cae && r.tipo === 'nube') continue;
		if (r.cae) {
			r.vy += CAIDA * dt;
			r.y -= r.vy * dt;
			r.giro += dt * 6;
			continue;
		}
		if (r.pisada === undefined) continue;
		const pasado = e.t - r.pisada;
		if (r.tipo === 'seca' && pasado >= TIPOS.seca.quiebre) quebrar(r, pasa);
		if (r.tipo === 'nube') {
			if (pasado >= TIPOS.nube.desaparece) quebrar(r, pasa);
			else r.y -= TIPOS.nube.hundimiento * dt;
		}
	}
}

function marcarPisada(e, r, pasa) {
	if (r.pisada !== undefined) return;
	r.pisada = e.t;
	r.golpe = 1;
	pasa.rama = r;
}

function pisar(e, r, pasa) {
	e.apoyo = r;
	pasa.apoyo = r;
	e.y = r.y;
	e.vy = 0;
	e.subiendo = false;
	marcarPisada(e, r, pasa);
	if (r.tipo === 'copa') {
		e.ganado = true;
		e.terminado = true;
		pasa.copa = true;
		pasa.fin = true;
	}
}

// La superficie más alta entre `abajo` y `arriba` que queda bajo los pies (sin contar lo que se cae)
function superficie(e, abajo, arriba) {
	let mejor = null;
	for (const r of e.ramas) {
		if (r.cae || r.y > arriba || r.y < abajo || !pisa(e.x, r)) continue;
		if (!mejor || r.y > mejor.y) mejor = r;
	}
	return mejor;
}

// Parada: si se sale de la rama, pasa a otra a la misma altura (si hay) o queda en el aire con tiempo de coyote
function seguirApoyada(e, pasa) {
	const r = e.apoyo;
	if (!r.cae && pisa(e.x, r)) {
		e.y = r.y;
		return;
	}
	const otra = superficie(e, r.y - 2, r.y + 2);
	if (otra) {
		e.apoyo = otra;
		pasa.apoyo = otra;
		e.y = otra.y;
		marcarPisada(e, otra, pasa);
		return;
	}
	e.apoyo = null;
	e.coyote = r.cae ? 0 : FISICA.coyote;
	if (r.cae) e.vy = -r.vy;
}

function saltar(e, pasa) {
	const desde = e.apoyo;
	if (desde?.tipo === 'seca') quebrar(desde, pasa);
	e.apoyo = null;
	e.vy = FISICA.salto;
	e.subiendo = true;
	e.coyote = 0;
	e.anticipado = 0;
	pasa.salto = true;
}

export function rescatar(e) {
	const lado = e.x < MUNDO.ancho / 2 ? -1 : 1;
	const rama = deTronco(lado, RESCATE.largo, e.camara + RESCATE.altura, 'gruesa', { rescate: true });
	e.ramas.push(rama);
	Object.assign(e, { x: rama.x, vx: 0, apoyo: rama, y: rama.y, vy: 0, subiendo: false, coyote: 0 });
	e.invulnerable = INVULNERABLE;
	e.triste = INVULNERABLE;
}

// Las plumas empiezan a caer al entrar en la pantalla, meciéndose, y se agarran tocándolas
function moverPlumas(e, dt, pasa) {
	const arriba = e.camara + MUNDO.alto + PLUMAS.radio * 2;
	for (const p of e.plumasEnElAire) {
		if (!p.cayendo && p.y0 > arriba) continue;
		p.cayendo += dt;
		p.y = p.y0 - PLUMAS.caida * p.cayendo;
		p.x = p.x0 + Math.sin(p.cayendo * 1.6 + p.fase) * PLUMAS.vaiven;
		if (!toca(e, p.x, p.y, PLUMAS.radio) || e.terminado) continue;
		p.agarrada = true;
		e.plumas++;
		e.plumasQueCaen++;
		pasa.pluma = p;
		if (vidaPorPluma(e.vidas, e.plumasQueCaen)) pasa.vidaExtra = true;
	}
	e.plumasEnElAire = e.plumasEnElAire.filter((p) => !p.agarrada && p.y > e.camara - PLUMAS.radio * 4);
}

const toca = (e, x, y, radio) => Math.abs(x - e.x) <= PERSONAJE.ancho / 2 + radio && y >= e.y - radio && y <= e.y + PERSONAJE.alto + radio;

// Las estrellas arrancan al entrar en la pantalla y la cruzan de costado; tocar una da plumas
function moverEstrellas(e, dt, pasa) {
	if (!e.estrellas.length || e.estrellas[0].y0 > e.camara + MUNDO.alto) return;
	const arriba = e.camara + MUNDO.alto - ESTRELLAS.entra;
	for (const s of e.estrellas) {
		if (s.vuela === undefined) {
			if (s.y0 > arriba) break;
			s.vuela = 0;
		}
		s.vuela += dt;
		s.x = s.x0 + s.dir * s.v * s.vuela;
		s.y = s.y0 + ESTRELLAS.subida * s.v * s.vuela;
		if (e.terminado || !toca(e, s.x, s.y, s.radio)) continue;
		s.agarrada = true;
		e.plumas += ESTRELLAS.plumas;
		pasa.estrella = s;
	}
	const margen = MUNDO.ancho / 2 + 120;
	e.estrellas = e.estrellas.filter((s) => s.vuela === undefined || (!s.agarrada && Math.abs(s.x - MUNDO.ancho / 2) < margen && s.y > e.camara - 60));
}

// El casco espera en su rama; si Sofía lo deja atrás, vuela hasta ella
function moverCasco(e, dt, pasa) {
	const c = e.casco;
	if (!c || c.puesto || e.terminado) return;
	if (!c.vuela) {
		if (toca(e, c.x, c.y, CASCO.radio)) return ponerCasco(c, pasa);
		if (e.y > c.y + CASCO.dejado || c.y < e.camara + CASCO.radio) c.vuela = true;
		else return;
	}
	const hx = e.x - c.x, hy = e.y + PERSONAJE.alto * 0.8 - c.y;
	const d = Math.hypot(hx, hy), avance = CASCO.vuelo * dt;
	if (d <= avance) return ponerCasco(c, pasa);
	c.x += (hx / d) * avance;
	c.y += (hy / d) * avance;
}

function ponerCasco(c, pasa) {
	c.puesto = true;
	pasa.casco = true;
}

// Avanza dt segundos. Devuelve lo que pasó: { rama (la primera vez que se pisa), apoyo (cada vez que se apoya), salto, quiebre, desaparece, pluma, estrella, casco, caida, vidaExtra, etapa, copa, fin }
export function avanzar(e, dt) {
	const pasa = { rama: null, apoyo: null, salto: false, quiebre: false, desaparece: false, pluma: null, estrella: null, casco: false, caida: false, vidaExtra: false, etapa: null, copa: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.invulnerable = Math.max(0, e.invulnerable - dt);
	e.triste = Math.max(0, e.triste - dt);
	e.anticipado = e.saltar && !e.saltarAntes && e.triste <= 0 ? FISICA.anticipado : Math.max(0, e.anticipado - dt);
	e.saltarAntes = e.saltar;

	moverRamas(e, dt, pasa);
	moverDeCostado(e, dt);
	if (e.apoyo) seguirApoyada(e, pasa);
	if (e.anticipado > 0 && (e.apoyo || e.coyote > 0)) saltar(e, pasa);
	if (!e.apoyo) {
		e.coyote = Math.max(0, e.coyote - dt);
		if (e.subiendo && !e.saltar && e.vy > 0) {
			e.vy *= FISICA.corte;
			e.subiendo = false;
		}
		const antes = e.y;
		e.vy -= gravedadEn(e.y) * dt;
		e.y += e.vy * dt;
		if (e.vy <= 0) {
			const r = superficie(e, e.y, antes);
			if (r) {
				pisar(e, r, pasa);
				if (e.anticipado > 0 && !e.terminado) saltar(e, pasa);
			}
		}
	}

	const metrosAntes = metros(e);
	e.maxima = Math.max(e.maxima, e.y);
	e.camara = Math.max(e.camara, e.y - PERSONAJE.abajo);
	const m = metros(e);
	if (m > metrosAntes && etapaDe(m) !== etapaDe(metrosAntes)) pasa.etapa = etapaDe(m);

	e.ramas = e.ramas.filter((r) => r.y > e.camara - 150 || r === e.apoyo);
	crecer(e);
	moverPlumas(e, dt, pasa);
	moverEstrellas(e, dt, pasa);
	moverCasco(e, dt, pasa);

	// Caerse por abajo o salirse por un costado es caerse del árbol
	const afuera = e.x < 0 || e.x > MUNDO.ancho;
	if (!e.terminado && (e.y < e.camara - PERSONAJE.alto || afuera)) {
		perderVida(e.vidas);
		pasa.caida = true;
		if (sinVidas(e.vidas)) {
			e.terminado = true;
			pasa.fin = true;
		} else rescatar(e);
	}
	return pasa;
}

/** Todas las ramas, las plumas y las estrellas que salen de la semilla, hasta la copa (para verificar una partida sin jugarla). */
export function arbolCompleto(semilla) {
	const e = nuevoEstado({ semilla });
	const ramas = [...e.ramas];
	while (!e.copaPuesta) {
		e.camara = e.cadena.y;
		const antes = e.ramas.length;
		crecer(e);
		ramas.push(...e.ramas.slice(antes));
	}
	return { ramas, plumas: e.plumasEnElAire, estrellas: crearEstrellas(semilla) };
}

export { MUNDO };
