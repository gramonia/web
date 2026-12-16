// Jugadores simulados: generan las mismas listas de eventos que anota el juego (principal.js → anotar()).
import { Mundo, VUELO_Y_MIN, VUELO_Y_MAX, ALTO_PINCHO, GROSOR_PLATAFORMA } from '../public/jugar/caperucita/mundo.js';
import { DIFICULTAD, META_TELA, META_FLORES, PERSONAJE, PODER, VUELO, velocidadDeVigas } from '../public/jugar/caperucita/config.js';
import { PASOS_POR_SEGUNDO } from '../public/jugar/caperucita/verificar-partida.js';
import { nuevoEstado, empezarVuelo, tomarObjeto, premiosPorPuntos, perderCorazon, velocidadActualDeVuelo, diaDeVuelo } from '../public/jugar/caperucita/reglas.js';

const DT = 1 / PASOS_POR_SEGUNDO;
const FESTEJO = Math.round(3.2 * PASOS_POR_SEGUNDO);

// Corre sin saltar ni perder corazones y agarra todo lo que pasa a su alcance en x, hasta la pluma.
export function correr(semilla, { nivelInicial = 0, ancho = 800, hastaNivel = 8 } = {}) {
	const m = new Mundo({ nivel: nivelInicial, semilla });
	const alcance = PERSONAJE.caja.ancho / 2 + 16;
	const meta = (n) => (n === 0 ? META_TELA : n === 8 ? Infinity : META_FLORES);
	const eventos = [];
	let nivel = nivelInicial, x = 0, paso = 0, contador = 0, festejo = 0, poder = 0;
	while (paso < PASOS_POR_SEGUNDO * 3600) {
		paso++;
		if (festejo > 0) {
			if (--festejo === 0) {
				eventos.push(['n', paso, x]);
				nivel++;
				contador = 0;
				m.setNivel(nivel);
				m.reiniciarDesde(x);
				if (nivel > hastaNivel) break;
			}
		} else {
			x += DIFICULTAD[nivel].velocidad * DT;
			if (poder > 0) poder--;
			for (const o of m.objetos) {
				if (o.tomado || Math.abs(o.x - x) >= alcance - 1) continue;
				o.tomado = true;
				o.borrar = true;
				eventos.push(poder > 0 ? ['o', paso, o.id, PODER.multiplicador] : ['o', paso, o.id]);
				if (o.tipo === 'poder') poder = PODER.duracion * PASOS_POR_SEGUNDO;
				if (o.tipo === 'pluma') return { eventos, paso, pluma: true };
				if (o.tipo === 'tela' || (o.tipo === 'flor' && o.color === nivel - 1)) contador++;
			}
			if (contador >= meta(nivel)) festejo = FESTEJO;
		}
		m.generarHasta(x + ancho + 600);
		if (paso % 50 === 0) m.descartarAntes(x - ancho * 0.24 - 300);
	}
	return { eventos, paso, pluma: false };
}

// Vuela con la física del juego (pasoVuelo) siguiendo la próxima flor que tiene adelante. Anota choques y objetos.
// `excesos`: pasos en los que vuela más rápido que la velocidad con la que el generador armó ese pedazo de mundo.
export function volar(semilla, { distancia = 60000 } = {}) {
	const m = new Mundo({ nivel: VUELO.nivel, semilla });
	const planes = [];
	m.tramo = function () {
		planes.push({ desde: this.cursor, velocidad: this.velocidadPrevista() });
		return Mundo.prototype.tramo.call(this);
	};
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	let velocidadMaxima = 0, excesos = 0, plan = 0, anguloVigas = 0, fuerzaVigas = 0;
	const h = VUELO.caja.alto / 2, w = VUELO.caja.ancho / 2;
	const eventos = [];
	let x = 0, tv = 0, y = (VUELO_Y_MIN + VUELO_Y_MAX) / 2, vy = 0, paso = 0, choques = 0, invul = 0;
	while (x < distancia) {
		paso++;
		tv += DT;
		const v = velocidadActualDeVuelo(e);
		velocidadMaxima = Math.max(velocidadMaxima, v);
		x += v * Math.min(1, tv / VUELO.arranque) * DT;
		m.generarHasta(x + 1200);
		const vaiven = velocidadDeVigas(diaDeVuelo(e));
		fuerzaVigas = vaiven ? Math.min(1, fuerzaVigas + DT / VUELO.vigasMoviles.entrada) : 0;
		anguloVigas += vaiven * DT;
		m.moverVigas(anguloVigas, fuerzaVigas);
		while (plan + 1 < planes.length && planes[plan + 1].desde <= x + VUELO.caja.ancho) plan++;
		if (planes.length && v > planes[plan].velocidad) excesos++;
		if (paso % PASOS_POR_SEGUNDO === 0) m.descartarAntes(x - 400);

		let meta = null;
		for (const o of m.objetos) if (!o.tomado && o.x > x - w && o.x < x + 260 && (!meta || o.x < meta.x)) meta = o;
		const dir = meta ? (meta.y < y - 4 ? -1 : meta.y > y + 4 ? 1 : 0) : 0;
		const objetivo = dir * VUELO.subida, dv = VUELO.aceleracion * DT;
		vy = vy < objetivo ? Math.min(objetivo, vy + dv) : Math.max(objetivo, vy - dv);
		const antes = y;
		y = Math.min(VUELO_Y_MAX, Math.max(VUELO_Y_MIN, y + vy * DT));

		invul -= DT;
		const caja = { x0: x - w, x1: x + w, y0: y - h, y1: y + h };
		let golpe = false;
		for (const p of m.plataformas) {
			if (caja.x1 < p.x || caja.x0 > p.x + p.ancho || caja.y1 < p.y - 2 || caja.y0 > p.y + GROSOR_PLATAFORMA) continue;
			if (antes + h <= p.y + 1) {
				y = p.y - 2 - h;
				vy = Math.min(0, vy);
			} else golpe = true;
		}
		for (const p of m.pinchos) {
			const y0 = p.abajo ? p.y : p.y - ALTO_PINCHO + 6, y1 = p.abajo ? p.y + ALTO_PINCHO - 6 : p.y;
			if (caja.x1 > p.x + 4 && caja.x0 < p.x + p.ancho - 4 && caja.y1 > y0 && caja.y0 < y1) golpe = true;
		}
		if (golpe && invul <= 0) {
			choques++;
			invul = 2;
			eventos.push(['d', paso]);
			perderCorazon(e);
		}
		for (const o of m.objetos) {
			if (o.tomado || Math.abs(o.x - x) > w + 16 || Math.abs(o.y - y) >= h + 18) continue;
			o.tomado = true;
			o.borrar = true;
			eventos.push(['o', paso, o.id]);
			tomarObjeto(e, o);
			premiosPorPuntos(e, true);
		}
	}
	return { eventos, paso, choques, errores: m.errores, velocidadMaxima, excesos, estado: e };
}

export const segundos = (paso) => paso / PASOS_POR_SEGUNDO;
