// Modelo de Los quesos de Kiribiki: atrapar con el bolso los quesos que tira la máquina, sin atrapar lo sucio.
// Sin DOM: lo usan el juego, los tests y el Worker (ranking). Avanza de a un PASO fijo y con la misma semilla y los
// mismos movimientos sale siempre la misma partida. Sin Math.sin/cos (pueden variar entre motores de JS y la partida
// se verifica en otro).
//
// El Worker (plan gratis: 10 ms de CPU) no puede repetir la partida paso a paso. Por eso todo lo que no es Kiribiki
// se calcula para cualquier paso sin pasar por los anteriores: la máquina es una cuenta desde su último cambio, y
// al soltar algo ya se sabe en qué paso cruza la boca del bolso y en cuál toca el piso. Del movimiento de Kiribiki
// solo importa dónde está cuando algo cruza la boca. Así hay pocos "momentos" por segundo (`e.proximoMomento`):
// el juego los atiende al pasar por ellos (avanzar) y el Worker salta de uno a otro (saltarA) con las x anotadas.
import { MUNDO, PASO, KIRIBIKI, BOLSO, MAQUINA, QUESOS, SUCIOS, NIVEL, IMAN, VIDAS, JUSTICIA } from './config.js';
import { generadorDeSemilla } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas } from '../comun/vidas.js';

const pasos = (segundos) => Math.round(segundos / PASO);
const PASOS_POR_NIVEL = pasos(NIVEL.cadaSegundos);
// Si soltar ahora no sería justo, la máquina sigue andando y prueba un poco después
const REINTENTO = 12;

export const BOLSO_MIN = BOLSO.ancho / 2;
export const bolsoMax = (e) => e.ancho - BOLSO.ancho / 2;
const maquinaMin = () => MAQUINA.margen;
const maquinaMax = (e) => e.ancho - MAQUINA.margen;

export const esQueso = (c) => c.queso ?? c.tipo in QUESOS;
export const esSucio = (c) => !esQueso(c);
const ficha = (tipo) => QUESOS[tipo] ?? SUCIOS[tipo];
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const subir = ({ inicial, porNivel, max, min }, nivel) => limitar(inicial + porNivel * nivel, min ?? -Infinity, max ?? Infinity);

export const velocidadCaida = (nivel) => subir(NIVEL.caida, nivel);
export const cadaCuanto = (nivel) => subir(NIVEL.cada, nivel);
export const probSucio = (nivel) => subir(NIVEL.probSucio, nivel);
export const probDoble = (nivel) => (nivel < NIVEL.dobleDesde ? 0 : subir(NIVEL.probDoble, nivel - NIVEL.dobleDesde));
const velocidadMaquina = (e) =>
	(Math.min(MAQUINA.velocidadMax, MAQUINA.velocidad + MAQUINA.velocidadPorNivel * e.nivel) * e.ancho) / MUNDO.ancho;

// 12400 → "12,4"
export const kilos = (gramos) => (Math.round(gramos / 100) / 10).toFixed(1).replace('.', ',');

const pesos = (tabla) => {
	const tipos = Object.keys(tabla);
	return { tipos, frecuencias: tipos.map((t) => tabla[t].frecuencia), total: tipos.reduce((s, t) => s + tabla[t].frecuencia, 0) };
};
const PESOS_QUESOS = pesos(QUESOS);
const PESOS_SUCIOS = pesos(SUCIOS);

function elegirPesado(rng, { tipos, frecuencias, total }) {
	let r = rng() * total;
	for (let i = 0; i < tipos.length; i++) if ((r -= frecuencias[i]) < 0) return tipos[i];
	return tipos.at(-1);
}

// Onda suave en [-1, 1] con período 1, con polinomios (parecida a un seno)
function onda(fase) {
	const u = fase - Math.floor(fase);
	const w = (u % 0.5) * 2;
	return (u < 0.5 ? 1 : -1) * 4 * w * (1 - w);
}

// El ancho de la partida, entero y dentro de lo permitido
export const anchoValido = (ancho) => limitar(Math.round(ancho), MUNDO.anchoMin, MUNDO.anchoMax);

export function nuevoEstado({ semilla, ancho = MUNDO.ancho }) {
	ancho = anchoValido(ancho);
	const e = {
		rng: generadorDeSemilla(semilla),
		ancho,
		pasos: 0,
		x: ancho / 2,
		v: 0,
		objetivo: ancho / 2,
		// La máquina va y viene desde (paso, x0, dir) a la velocidad del nivel; `x` es la de ahora (para dibujar)
		maquina: { paso: 0, x0: ancho / 2, dir: 1, x: ancho / 2 },
		cola: [], // las próximas sueltas: { tipos, gramos (del queso), fase, lado }. La primera es `proxima`, con el `paso` en que sale
		proxima: null,
		cosas: [], // lo que todavía no llegó a la boca del bolso
		pasaron: [], // lo que pasó la boca sin entrar y sigue hasta el piso (solo para dibujar: ya no cambia nada)
		ids: 0,
		gramos: 0,
		nivel: 0,
		nivelDesde: 0, // paso en que empezó el nivel
		gramosNivel: 0,
		imanHasta: 0,
		invulnerableHasta: 0,
		manchadoHasta: 0,
		// Lo que queda de cada efecto, en segundos (para dibujar; lo actualiza ubicar)
		iman: 0,
		invulnerable: 0,
		manchado: 0,
		vidas: nuevasVidas({ inicio: VIDAS.inicio, max: VIDAS.inicio }),
		terminado: false,
		proximoMomento: 0,
	};
	while (e.cola.length < MAQUINA.cola) e.cola.push(planear(e));
	siguiente(e, pasos(MAQUINA.espera));
	calcularProximoMomento(e);
	return e;
}

export const tiempo = (e) => e.pasos * PASO;

// El dedo (o el mouse, o las flechas) marca adónde ir; Kiribiki va con velocidad máxima e inercia
export function controlar(e, xObjetivo) {
	e.objetivo = limitar(Math.round(xObjetivo), BOLSO_MIN, bolsoMax(e));
}

// La máquina hace un gesto antes de soltar algo grande
export const avisando = (e) => e.proxima.grande && (e.proxima.paso - e.pasos) * PASO <= MAQUINA.aviso;

// Las sueltas se planean MAQUINA.cola por adelantado (con el nivel de ese momento), así el estante muestra lo que viene
function planear(e) {
	const { rng, nivel } = e;
	let tipos;
	if (rng() < probDoble(nivel)) tipos = [elegirPesado(rng, PESOS_QUESOS), elegirPesado(rng, PESOS_SUCIOS)];
	else tipos = [rng() < probSucio(nivel) ? elegirPesado(rng, PESOS_SUCIOS) : elegirPesado(rng, PESOS_QUESOS)];
	const gramos = tipos[0] in QUESOS ? pesar(rng, tipos[0]) : 0;
	return { tipos, gramos, fase: rng(), lado: rng() < 0.5 ? -1 : 1 };
}

// Un peso al azar dentro del de ese queso, de a 10 g
function pesar(rng, tipo) {
	const [min, max] = QUESOS[tipo].gramos;
	return min + Math.floor(rng() * ((max - min) / 10 + 1)) * 10;
}

// La primera de la cola pasa a ser la próxima, dentro de `espera` pasos
function siguiente(e, espera) {
	const p = e.cola[0];
	e.proxima = { ...p, paso: e.pasos + espera, avisado: false, grande: p.tipos.some((t) => ficha(t).grande) };
}

// Los quesos que vienen, en orden (para el estante)
export const quesosQueVienen = (e) => e.cola.flatMap((p) => p.tipos.filter((t) => t in QUESOS));

// --- La máquina: va y viene entre los bordes, como un rebote, a la velocidad del nivel

function maquinaEn(e, k) {
	const m = e.maquina;
	const min = maquinaMin();
	const max = maquinaMax(e);
	const largo = max - min;
	const desde = m.dir > 0 ? m.x0 - min : max - m.x0;
	const u = (desde + (k - m.paso) * PASO * velocidadMaquina(e)) % (2 * largo);
	const ida = u <= largo;
	const d = ida ? u : 2 * largo - u;
	return { x: m.dir > 0 ? min + d : max - d, dir: ida ? m.dir : -m.dir };
}

// Desde el paso k la máquina sigue desde donde está (cambia la velocidad o la dirección)
function rearrancarMaquina(e, k, girar) {
	const { x, dir } = maquinaEn(e, k);
	e.maquina = { paso: k, x0: x, dir: girar ? -dir : dir, x };
}

// --- Lo que cae

const hamaca = (c) => (c.f ?? ficha(c.tipo)).hamaca ?? 0;
const separacion = (s) => BOLSO.ancho / 2 + ficha(s.tipo).radio / 2 + JUSTICIA.margen;

// Con el bolso centrado en el queso, la cosa sucia no entra; o llegan al bolso con tiempo de por medio
export function esJusta(a, b) {
	if (esQueso(a) === esQueso(b)) return true;
	const [q, s] = esQueso(a) ? [a, b] : [b, a];
	const deCostado = Math.abs(q.x0 - s.x0) - hamaca(s) >= separacion(s);
	const aDestiempo = Math.abs(q.llegada - s.llegada) >= JUSTICIA.tiempo;
	return deCostado || aDestiempo;
}

// Una cosa que cae desde `y0` en el paso `salida` con velocidad `v`. `cruce`: el paso en que cruza la boca del bolso;
// `suelo`, en el que toca el piso (se calcula al cruzar, si no entró). `llegada`: el cruce, en segundos (para la
// regla de justicia).
function nuevaCosa(e, tipo, x0, y0, v, fase, salida, gramos = 0) {
	const f = ficha(tipo);
	const c = { id: ++e.ids, tipo, f, queso: tipo in QUESOS, gramos, x0, y0, v, fase, salida, x: x0, y: y0, r: f.radioInicial ?? f.radio, edad: 0, cruce: 0, suelo: 0, llegada: 0 };
	c.cruce = pasoEnQue(c, BOLSO.y, (k) => alturaEn(c, k) >= BOLSO.y);
	c.suelo = Infinity;
	c.llegada = c.cruce * PASO;
	return c;
}

const crear = (e, tipo, x0, gramos) =>
	nuevaCosa(e, tipo, x0, MAQUINA.y, velocidadCaida(e.nivel) * ficha(tipo).velocidad, e.proxima.fase, e.pasos, gramos);

// Para pruebas: una cosa que en este paso está en (x, y) y baja a `v`
export function colocar(e, tipo, x, y, v = 200, fase = 0, gramos = QUESOS[tipo]?.gramos[1] ?? 0) {
	const c = nuevaCosa(e, tipo, x, y, v, fase, e.pasos, gramos);
	e.cosas.push(c);
	calcularProximoMomento(e);
	return c;
}

const edadEn = (c, k) => (k - c.salida) * PASO;
const alturaEn = (c, k) => c.y0 + c.v * edadEn(c, k);
function radioEn(c, k) {
	const f = c.f;
	return f.radioInicial ? f.radioInicial + (f.radio - f.radioInicial) * Math.min(1, edadEn(c, k) / f.abre) : f.radio;
}
const xEn = (c, k) => (c.f.hamaca ? c.x0 + c.f.hamaca * onda(edadEn(c, k) / c.f.ciclo + c.fase) : c.x0);

// El primer paso después de la salida en que se cumple `condicion` (que una vez cumplida sigue cumpliéndose).
// Se arranca de la cuenta aproximada (cuando llega a la altura `y`) y se corrige con la condición exacta.
function pasoEnQue(c, y, condicion) {
	let k = Math.max(c.salida + 1, Math.ceil(c.salida + (y - c.y0) / (c.v * PASO)));
	while (k > c.salida + 1 && condicion(k - 1)) k--;
	while (!condicion(k)) k++;
	return k;
}

function ubicarCosa(c, k) {
	c.edad = edadEn(c, k);
	c.y = alturaEn(c, k);
	c.r = radioEn(c, k);
	c.x = xEn(c, k);
}

// Lo que va a soltar ahora (todavía sin agregarlo): en una suelta doble, la cosa sucia sale al costado del queso
function preparar(e, xm) {
	const { tipos, lado, gramos } = e.proxima;
	const nuevas = [crear(e, tipos[0], xm, gramos)];
	if (tipos.length === 2) {
		const s = { tipo: tipos[1] };
		const d = separacion(s) + hamaca(s) + 1;
		let x = xm + lado * d;
		if (x < maquinaMin() || x > maquinaMax(e)) x = xm - lado * d;
		nuevas.push(crear(e, tipos[1], x));
	}
	for (const c of nuevas) {
		const h = hamaca(c);
		c.x0 = c.x = limitar(c.x0, maquinaMin() + h, maquinaMax(e) - h);
	}
	return nuevas;
}

// ¿Algo cruza la boca del bolso en el paso k? (ahí importa dónde está Kiribiki)
export const cruzaAlgo = (e, k) => e.cosas.some((c) => c.cruce === k);

function calcularProximoMomento(e) {
	let k = Math.min(e.proxima.paso, e.nivelDesde + PASOS_POR_NIVEL);
	for (const c of e.cosas) k = Math.min(k, c.cruce);
	e.proximoMomento = Math.max(k, e.pasos + 1);
}

// --- Kiribiki (solo en el juego: el Worker recibe sus x en los cruces)

function moverKiribiki(e) {
	const deseada = limitar((e.objetivo - e.x) * KIRIBIKI.seguimiento, -KIRIBIKI.velocidadMax, KIRIBIKI.velocidadMax);
	const dv = KIRIBIKI.aceleracion * PASO;
	e.v += limitar(deseada - e.v, -dv, dv);
	e.x += e.v * PASO;
	if (e.x < BOLSO_MIN || e.x > bolsoMax(e)) {
		e.x = limitar(e.x, BOLSO_MIN, bolsoMax(e));
		e.v = 0;
	}
}

// --- Lo que pasa en un momento (con Kiribiki en e.x)

const NADA = Object.freeze([]);
function sumar(pasa, lista, ...cosas) {
	if (pasa[lista] === NADA) pasa[lista] = [];
	pasa[lista].push(...cosas);
}
const nadaPaso = () => ({ soltadas: NADA, atrapados: NADA, sucio: null, aplastados: NADA, nivel: false, iman: false, aviso: false, fin: false, cruce: false });

// Con el imán prendido, entran los quesos que cruzan cerca del bolso (el dibujo los muestra yendo hacia él)
function alcance(e, c, k) {
	if (c.queso && k < e.imanHasta) return IMAN.alcance;
	return BOLSO.ancho / 2 + c.r / 2;
}

function momento(e, pasa) {
	const k = e.pasos;
	// Lo que cruza la boca o toca el piso
	let quedan = 0;
	for (const c of e.cosas) {
		if (c.cruce === k) {
			ubicarCosa(c, k);
			const adentro = Math.abs(c.x - e.x) < alcance(e, c, k);
			if (adentro && c.queso) {
				e.gramos += c.gramos;
				e.gramosNivel += c.gramos;
				sumar(pasa, 'atrapados', c);
				if (c.f.iman) {
					e.imanHasta = k + pasos(IMAN.duracion);
					pasa.iman = true;
				}
				continue;
			}
			if (adentro && !c.queso && k >= e.invulnerableHasta) {
				perderVida(e.vidas);
				e.invulnerableHasta = k + pasos(VIDAS.invulnerable);
				e.manchadoHasta = k + pasos(VIDAS.manchado);
				pasa.sucio = c;
				continue;
			}
		}
		if (c.cruce === k) {
			c.suelo = pasoEnQue(c, MUNDO.piso - c.f.radio, (j) => alturaEn(c, j) + radioEn(c, j) >= MUNDO.piso);
			e.pasaron.push(c);
		} else e.cosas[quedan++] = c;
	}
	e.cosas.length = quedan;

	// Soltar lo próximo (después de lo que ya cae: lo nuevo aparece justo donde se revisó la regla de justicia)
	if (k >= e.proxima.paso) {
		const nuevas = preparar(e, maquinaEn(e, k).x);
		if (nuevas.every((n) => nuevas.every((o) => esJusta(n, o)) && e.cosas.every((c) => esJusta(n, c)))) {
			e.cosas.push(...nuevas);
			sumar(pasa, 'soltadas', ...nuevas);
			e.cola.shift();
			e.cola.push(planear(e));
			siguiente(e, pasos(cadaCuanto(e.nivel)));
			rearrancarMaquina(e, k, e.rng() < MAQUINA.probGiro);
		} else e.proxima.paso = k + REINTENTO;
	}

	if (k >= e.nivelDesde + PASOS_POR_NIVEL || e.gramosNivel >= NIVEL.cadaGramos) {
		rearrancarMaquina(e, k, false);
		e.nivel++;
		e.nivelDesde = k;
		e.gramosNivel = 0;
		pasa.nivel = true;
	}

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	calcularProximoMomento(e);
}

// Avanza un PASO en el juego. Devuelve lo que pasó, para el dibujo y el sonido; `cruce`: algo cruzó la boca del
// bolso (el juego anota ahí dónde estaba Kiribiki, para el ranking).
export function avanzar(e) {
	const pasa = nadaPaso();
	if (e.terminado) return pasa;
	e.pasos++;
	moverKiribiki(e);
	if (e.pasos >= e.proximoMomento) {
		pasa.cruce = cruzaAlgo(e, e.pasos);
		momento(e, pasa);
	}
	if (e.pasaron.length) aplastar(e, pasa);
	if (!e.proxima.avisado && avisando(e)) pasa.aviso = e.proxima.avisado = true;
	return pasa;
}

// Lo que pasó la boca y llega al piso (en el juego; ya no cambia la partida)
function aplastar(e, pasa) {
	let quedan = 0;
	for (const c of e.pasaron) {
		if (c.suelo <= e.pasos) {
			ubicarCosa(c, e.pasos);
			if (c.queso) sumar(pasa, 'aplastados', c);
		} else e.pasaron[quedan++] = c;
	}
	e.pasaron.length = quedan;
}

// Para el Worker: salta al próximo momento, con Kiribiki en x (lo que importa solo si algo cruza la boca ahí)
export function saltarA(e, x) {
	e.pasos = e.proximoMomento;
	e.x = x;
	momento(e, nadaPaso());
	e.pasaron.length = 0;
}

// Dónde está cada cosa (y la máquina, y cuánto queda de cada efecto) en este paso, para dibujar
export function ubicar(e) {
	const k = e.pasos;
	for (const c of e.cosas) ubicarCosa(c, k);
	for (const c of e.pasaron) ubicarCosa(c, k);
	e.maquina.x = maquinaEn(e, k).x;
	e.iman = Math.max(0, (e.imanHasta - k) * PASO);
	e.invulnerable = Math.max(0, (e.invulnerableHasta - k) * PASO);
	e.manchado = Math.max(0, (e.manchadoHasta - k) * PASO);
}
