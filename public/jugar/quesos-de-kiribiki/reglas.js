// Modelo de Los quesos de Kiribiki: atrapar con el bolso los quesos que tira la máquina, sin atrapar lo sucio.
// Sin DOM: lo usan el juego, los tests y (con ranking) el Worker. Avanza de a un PASO fijo: con la misma semilla y
// los mismos xObjetivo en los mismos pasos sale siempre la misma partida. Sin Math.sin/cos (pueden variar entre
// motores de JS y la partida se verifica en otro).
import { MUNDO, PASO, KIRIBIKI, BOLSO, MAQUINA, QUESOS, SUCIOS, NIVEL, IMAN, VIDAS, JUSTICIA } from './config.js';
import { generadorDeSemilla } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas } from '../comun/vidas.js';

const PASOS_POR_NIVEL = Math.round(NIVEL.cadaSegundos / PASO);
export const BOLSO_MIN = BOLSO.ancho / 2;
export const BOLSO_MAX = MUNDO.ancho - BOLSO.ancho / 2;

export const esQueso = (c) => c.tipo in QUESOS;
export const esSucio = (c) => c.tipo in SUCIOS;
const ficha = (tipo) => QUESOS[tipo] ?? SUCIOS[tipo];
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const subir = ({ inicial, porNivel, max, min }, nivel) => limitar(inicial + porNivel * nivel, min ?? -Infinity, max ?? Infinity);

export const velocidadCaida = (nivel) => subir(NIVEL.caida, nivel);
export const cadaCuanto = (nivel) => subir(NIVEL.cada, nivel);
export const probSucio = (nivel) => subir(NIVEL.probSucio, nivel);
export const probDoble = (nivel) => (nivel < NIVEL.dobleDesde ? 0 : subir(NIVEL.probDoble, nivel - NIVEL.dobleDesde));
const velocidadMaquina = (nivel) => Math.min(MAQUINA.velocidadMax, MAQUINA.velocidad + MAQUINA.velocidadPorNivel * nivel);

// 12400 → "12,4"
export const kilos = (gramos) => (Math.round(gramos / 100) / 10).toFixed(1).replace('.', ',');

function elegirPesado(rng, tabla) {
	const tipos = Object.keys(tabla);
	let r = rng() * tipos.reduce((s, t) => s + tabla[t].frecuencia, 0);
	for (const t of tipos) if ((r -= tabla[t].frecuencia) < 0) return t;
	return tipos.at(-1);
}

// Onda suave en [-1, 1] con período 1, con polinomios (parecida a un seno)
function onda(fase) {
	const u = fase - Math.floor(fase);
	const w = (u % 0.5) * 2;
	return (u < 0.5 ? 1 : -1) * 4 * w * (1 - w);
}

export function nuevoEstado({ semilla }) {
	const e = {
		rng: generadorDeSemilla(semilla),
		pasos: 0,
		x: MUNDO.ancho / 2,
		v: 0,
		objetivo: MUNDO.ancho / 2,
		maquina: { x: MUNDO.ancho / 2, dir: 1 },
		cola: [], // las próximas sueltas: { tipos, fase, lado }. La primera es `proxima`, con su `falta`
		proxima: null,
		cosas: [],
		ids: 0,
		gramos: 0,
		nivel: 0,
		pasosNivel: 0,
		gramosNivel: 0,
		iman: 0,
		invulnerable: 0,
		manchado: 0,
		vidas: nuevasVidas({ inicio: VIDAS.inicio, max: VIDAS.inicio }),
		terminado: false,
	};
	while (e.cola.length < MAQUINA.cola) e.cola.push(planear(e));
	siguiente(e, MAQUINA.espera);
	return e;
}

export const tiempo = (e) => e.pasos * PASO;

// El dedo (o el mouse, o las flechas) marca adónde ir; Kiribiki va con velocidad máxima e inercia.
// Se redondea a enteros: así el ranking anota pocos eventos y la partida se repite exacta.
export function controlar(e, xObjetivo) {
	e.objetivo = limitar(Math.round(xObjetivo), BOLSO_MIN, BOLSO_MAX);
}

// La máquina hace un gesto antes de soltar algo grande
export const avisando = (e) => e.proxima.falta <= MAQUINA.aviso && e.proxima.tipos.some((t) => ficha(t).grande);

// Las sueltas se planean MAQUINA.cola por adelantado (con el nivel de ese momento), así el estante muestra lo que viene
function planear(e) {
	const { rng, nivel } = e;
	let tipos;
	if (rng() < probDoble(nivel)) tipos = [elegirPesado(rng, QUESOS), elegirPesado(rng, SUCIOS)];
	else tipos = [rng() < probSucio(nivel) ? elegirPesado(rng, SUCIOS) : elegirPesado(rng, QUESOS)];
	return { tipos, fase: rng(), lado: rng() < 0.5 ? -1 : 1 };
}

// La primera de la cola pasa a ser la próxima, con su tiempo de espera
function siguiente(e, falta) {
	e.proxima = { ...e.cola[0], falta, avisado: false };
}

// Los quesos que vienen, en orden (para el estante)
export const quesosQueVienen = (e) => e.cola.flatMap((p) => p.tipos.filter((t) => t in QUESOS));

const hamaca = (c) => ficha(c.tipo).hamaca ?? 0;

// Con el bolso centrado en el queso, la cosa sucia no entra; o llegan al bolso con tiempo de por medio
export function esJusta(a, b) {
	if (esQueso(a) === esQueso(b)) return true;
	const [q, s] = esQueso(a) ? [a, b] : [b, a];
	const deCostado = Math.abs(q.x0 - s.x0) - hamaca(s) >= separacion(s);
	const aDestiempo = Math.abs(q.llegada - s.llegada) >= JUSTICIA.tiempo;
	return deCostado || aDestiempo;
}

const separacion = (s) => BOLSO.ancho / 2 + ficha(s.tipo).radio / 2 + JUSTICIA.margen;

function crear(e, tipo, x0) {
	const f = ficha(tipo);
	const v = velocidadCaida(e.nivel) * f.velocidad;
	const y = MAQUINA.y;
	return {
		id: ++e.ids,
		tipo,
		x0,
		x: x0,
		y,
		v,
		r: f.radioInicial ?? f.radio,
		edad: 0,
		fase: e.proxima.fase,
		llegada: tiempo(e) + (BOLSO.y - y) / v,
	};
}

// Lo que va a soltar ahora (todavía sin agregarlo): en una suelta doble, la cosa sucia sale al costado del queso
function preparar(e) {
	const { tipos, lado } = e.proxima;
	const xm = e.maquina.x;
	const nuevas = [crear(e, tipos[0], xm)];
	if (tipos.length === 2) {
		const s = { tipo: tipos[1] };
		const d = separacion(s) + hamaca(s) + 1;
		let x = xm + lado * d;
		if (x < MAQUINA.min || x > MAQUINA.max) x = xm - lado * d;
		nuevas.push(crear(e, tipos[1], x));
	}
	for (const c of nuevas) {
		const h = hamaca(c);
		c.x0 = c.x = limitar(c.x0, MAQUINA.min + h, MAQUINA.max - h);
	}
	return nuevas;
}

function moverKiribiki(e) {
	const deseada = limitar((e.objetivo - e.x) * KIRIBIKI.seguimiento, -KIRIBIKI.velocidadMax, KIRIBIKI.velocidadMax);
	const dv = KIRIBIKI.aceleracion * PASO;
	e.v += limitar(deseada - e.v, -dv, dv);
	e.x += e.v * PASO;
	if (e.x < BOLSO_MIN || e.x > BOLSO_MAX) {
		e.x = limitar(e.x, BOLSO_MIN, BOLSO_MAX);
		e.v = 0;
	}
}

function moverMaquina(e) {
	const m = e.maquina;
	m.x += m.dir * velocidadMaquina(e.nivel) * PASO;
	if (m.x <= MAQUINA.min || m.x >= MAQUINA.max) {
		m.x = limitar(m.x, MAQUINA.min, MAQUINA.max);
		m.dir = -m.dir;
	}
}

function moverCosa(e, c) {
	const f = ficha(c.tipo);
	c.edad += PASO;
	c.y += c.v * PASO;
	if (f.radioInicial) c.r = f.radioInicial + (f.radio - f.radioInicial) * Math.min(1, c.edad / f.abre);
	if (f.hamaca) c.x = c.x0 + f.hamaca * onda(c.edad / f.ciclo + c.fase);
	else if (e.iman > 0 && esQueso(c) && c.y < BOLSO.y && Math.abs(c.x0 - e.x) < IMAN.alcance) {
		const tira = IMAN.fuerza * PASO;
		c.x0 += limitar(e.x - c.x0, -tira, tira);
		c.x = c.x0;
	}
}

// Avanza un PASO. Devuelve lo que pasó, para el dibujo y el sonido.
export function avanzar(e) {
	const pasa = { soltadas: [], atrapados: [], sucio: null, aplastados: [], nivel: false, iman: false, aviso: false, fin: false };
	if (e.terminado) return pasa;
	e.pasos++;
	e.pasosNivel++;
	e.iman = Math.max(0, e.iman - PASO);
	e.invulnerable = Math.max(0, e.invulnerable - PASO);
	e.manchado = Math.max(0, e.manchado - PASO);

	moverKiribiki(e);
	moverMaquina(e);

	const quedan = [];
	for (const c of e.cosas) {
		const antes = c.y;
		moverCosa(e, c);
		const cruzaBoca = antes < BOLSO.y && c.y >= BOLSO.y && Math.abs(c.x - e.x) < BOLSO.ancho / 2 + c.r / 2;
		if (cruzaBoca && esQueso(c)) {
			const f = QUESOS[c.tipo];
			e.gramos += f.gramos;
			e.gramosNivel += f.gramos;
			pasa.atrapados.push(c);
			if (f.iman) {
				e.iman = IMAN.duracion;
				pasa.iman = true;
			}
		} else if (cruzaBoca && e.invulnerable <= 0) {
			perderVida(e.vidas);
			e.invulnerable = VIDAS.invulnerable;
			e.manchado = VIDAS.manchado;
			pasa.sucio = c;
		} else if (c.y + c.r >= MUNDO.piso) {
			if (esQueso(c)) pasa.aplastados.push(c);
		} else quedan.push(c);
	}
	e.cosas = quedan;

	// Después de mover lo que ya cae: lo que sale aparece justo donde se revisó la regla de justicia
	e.proxima.falta -= PASO;
	if (e.proxima.falta <= 0) {
		const nuevas = preparar(e);
		// Si alguna quedaría injusta con lo que ya cae, la máquina sigue andando y prueba en el paso siguiente
		if (nuevas.every((n) => nuevas.every((o) => esJusta(n, o)) && e.cosas.every((c) => esJusta(n, c)))) {
			e.cosas.push(...nuevas);
			pasa.soltadas.push(...nuevas);
			e.cola.shift();
			e.cola.push(planear(e));
			siguiente(e, cadaCuanto(e.nivel));
			if (e.rng() < MAQUINA.probGiro) e.maquina.dir = -e.maquina.dir;
		}
	}
	if (!e.proxima.avisado && avisando(e)) pasa.aviso = e.proxima.avisado = true;

	if (e.pasosNivel >= PASOS_POR_NIVEL || e.gramosNivel >= NIVEL.cadaGramos) {
		e.nivel++;
		e.pasosNivel = 0;
		e.gramosNivel = 0;
		pasa.nivel = true;
	}

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	return pasa;
}
