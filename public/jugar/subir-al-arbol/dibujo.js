// Dibujo de Subir al Árbol en pixel art, en el lienzo chico (pixeles.js) y siempre en píxeles enteros.
// Una unidad del mundo es medio píxel. La altura del modelo crece hacia arriba; en pantalla, hacia abajo.
// Ramas, hojas y tronco salen de img/ramas.webp (scripts/sprites-arbol.mjs); Regina sigue con formas.
import { MUNDO, PERSONAJE, PIEZAS, TIPOS, GOLPE } from './config.js';
import { etapaDe, metros, PIES } from './reglas.js';
import { ANCHO_COLUMNA } from './pixeles.js';
import { paleta } from '../comun/estetica.js';

const U = MUNDO.ancho / ANCHO_COLUMNA; // unidades por píxel
const { contorno, arcoirisRojo, oro } = paleta();

// Colores del escenario, propios de este juego (la paleta por etapa se define en la fase 3)
const CIELOS = {
	manana: ['#9fd3ec', '#e6f5fb'],
	tarde: ['#f4a46a', '#fde2c4'],
	noche: ['#2b2350', '#5b4a8a'],
	nubes: ['#c9b3e6', '#ffffff'],
	espacio: ['#0d0b1e', '#2b2350'],
};
const FOLLAJE = '#3e7a35';
const PIEL = '#f6d7b8';
const LAGRIMA = '#4fb8ec';
const BRILLO = '#fff6c8';

const px = (u) => Math.round(u / U);

/** Carga img/ramas.webp y su ramas.json. */
export async function cargarSprites() {
	const [cuadros, imagen] = await Promise.all([
		fetch(new URL('./img/ramas.json', import.meta.url)).then((r) => r.json()),
		new Promise((listo, error) => {
			const img = new Image();
			img.onload = () => listo(img);
			img.onerror = error;
			img.src = new URL('./img/ramas.webp', import.meta.url).href;
		}),
	]);
	return { cuadros, imagen };
}

function pieza(ctx, s, nombre, x, y, espejo = false) {
	const c = s.cuadros[nombre];
	if (!espejo) return ctx.drawImage(s.imagen, c.x, c.y, c.w, c.h, x, y, c.w, c.h);
	ctx.save();
	ctx.translate(x + c.w, y);
	ctx.scale(-1, 1);
	ctx.drawImage(s.imagen, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
	ctx.restore();
}

// Una parte de un cuadro, girada sobre su centro (sin suavizar: los píxeles quedan duros)
function girada(ctx, s, nombre, recorte, cx, cy, angulo) {
	const c = s.cuadros[nombre];
	ctx.save();
	ctx.translate(cx, cy);
	ctx.rotate(Math.round(angulo * 8) / 8);
	ctx.drawImage(s.imagen, c.x + recorte.x, c.y, recorte.w, c.h, -Math.floor(recorte.w / 2), -Math.floor(c.h / 2), recorte.w, c.h);
	ctx.restore();
}

function cielo(ctx, v, e) {
	const [arriba, abajo] = CIELOS[etapaDe(e ? metros(e) : 0).id];
	const g = ctx.createLinearGradient(0, 0, 0, v.alto);
	g.addColorStop(0, arriba);
	g.addColorStop(1, abajo);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, v.ancho, v.alto);
	return arriba;
}

// Los costados de la copa marcan hasta dónde se puede ir; con la pantalla acostada, más allá sigue el cielo
function costados(ctx, v, camara) {
	const salto = Math.round(camara / U / 2) % 8;
	for (const x of [v.columna - 4, v.columna + ANCHO_COLUMNA]) {
		ctx.fillStyle = FOLLAJE;
		ctx.fillRect(x, 0, 4, v.alto);
		for (let y = -8 + salto; y < v.alto; y += 8) ctx.fillRect(x + (x < v.columna ? -2 : 2), y, 4, 4);
	}
}

function tronco(ctx, v, s, camara) {
	const { w, h } = s.cuadros.tronco;
	const x = v.columna + ANCHO_COLUMNA / 2 - w / 2;
	for (let y = v.alto + (Math.round(camara / U) % h) - h; y > -h; y -= h) pieza(ctx, s, 'tronco', x, y);
}

// Base, centros y punta. Del lado izquierdo del tronco se dibuja en espejo, para que la base quede contra él.
function estirada(ctx, s, r, x, ySup) {
	const fina = r.tipo === 'fina' || r.tipo === 'mece';
	const nombres = fina
		? [['ramaFinaPunta', true], ...Array(r.tramos).fill(['ramaFinaCentro', false]), ['ramaFinaPunta', false]]
		: [['ramaGruesaBase', false], ...Array(r.tramos).fill(['ramaGruesaCentro', false]), ['ramaGruesaPunta', false]];
	const espejo = r.x < MUNDO.ancho / 2;
	const lista = espejo ? nombres.map(([n, f]) => [n, !f]).reverse() : nombres;
	const sup = s.cuadros[nombres[1][0]].superficie;
	lista.forEach(([nombre, voltear], i) => {
		let dy = 0;
		if (fina) dy = Math.round(GOLPE.curvaturaFina * r.golpe * Math.sin((Math.PI * (i + 0.5)) / lista.length));
		else if (r.golpe > 0) dy = GOLPE.hundimientoGruesa;
		pieza(ctx, s, nombre, x + i * PIEZAS.tramo, ySup - sup + dy, voltear);
	});
	if (r.tipo === 'luz' || r.tipo === 'copa') {
		const ancho = lista.length * PIEZAS.tramo;
		const t = Math.floor(performance.now() / 120);
		ctx.fillStyle = r.tipo === 'copa' ? oro : BRILLO;
		for (let i = 0; i < 3; i++) ctx.fillRect(x + ((t * 3 + i * 23) % (ancho - 4)) + 2, ySup + 1 + ((t + i) % 3), 1, 1);
		if (r.tipo === 'copa') ctx.fillRect(x + ancho / 2 - 3, ySup - 7, 6, 6);
	}
	if (r.piso) {
		ctx.fillStyle = contorno;
		ctx.fillRect(x, ySup + 12, lista.length * PIEZAS.tramo, 400);
	}
}

function fija(ctx, s, r, e, xCentro, ySup) {
	const p = PIEZAS[r.tipo];
	const x = xCentro - Math.round((p.pisableDesde + p.pisableHasta) / 2);
	if (r.tipo === 'ramita') {
		const sup = s.cuadros.ramita1.superficie;
		const partida = r.cae ? e.t - r.quebrada : -1;
		if (partida < 0) return pieza(ctx, s, 'ramita1', x, ySup - sup);
		if (partida < TIPOS.ramita.quiebre / 2) return pieza(ctx, s, 'ramita2', x, ySup - sup);
		if (partida < TIPOS.ramita.quiebre) return pieza(ctx, s, 'ramita3', x, ySup - sup);
		const abre = Math.round((partida - TIPOS.ramita.quiebre) * 24);
		const mitad = p.ancho / 2;
		girada(ctx, s, 'ramita3', { x: 0, w: mitad }, x + mitad / 2 - abre, ySup, -r.giro);
		girada(ctx, s, 'ramita3', { x: mitad, w: mitad }, x + mitad * 1.5 + abre, ySup + 1, r.giro);
		return;
	}
	const sup = s.cuadros.hoja1.superficie;
	if (!r.cae) return pieza(ctx, s, r.pisada === undefined ? 'hoja1' : 'hoja2', x, ySup - sup);
	if (r.giro < 0.5) return pieza(ctx, s, 'hoja3', x, ySup - sup);
	girada(ctx, s, 'hoja3', { x: 0, w: p.ancho }, x + p.ancho / 2, ySup + 3, Math.sin(r.giro * 2) * 0.6);
}

function ramas(ctx, v, s, e, abajo) {
	for (const r of e.ramas) {
		const ySup = abajo - px(r.y - e.camara);
		if (ySup < -30 || ySup > v.alto + 30) continue;
		const xCentro = v.columna + px(r.x);
		if (PIEZAS[r.tipo]) fija(ctx, s, r, e, xCentro, ySup);
		else estirada(ctx, s, r, xCentro - ((r.tramos + 2) * PIEZAS.tramo) / 2, ySup);
	}
}

function caja(ctx, x, y, ancho, alto, color) {
	ctx.fillStyle = contorno;
	ctx.fillRect(x, y, ancho, alto);
	ctx.fillStyle = color;
	ctx.fillRect(x + 1, y + 1, ancho - 2, alto - 2);
}

function personaje(ctx, v, e, abajo) {
	if (e.invulnerable > 0 && Math.floor(e.t * 12) % 2 === 0) return;
	const ancho = px(PERSONAJE.ancho);
	const alto = px(PERSONAJE.alto);
	const x = v.columna + px(e.x) - Math.floor(ancho / 2);
	const y = abajo - px(e.y - e.camara) - alto;
	// Estirada al subir, achatada al caer
	const estira = e.vy > 300 ? 1 : e.vy < -300 ? -1 : 0;
	caja(ctx, x, y - estira, ancho, alto + estira, arcoirisRojo);
	caja(ctx, x + 3, y + 4 - estira, ancho - 6, 9, PIEL);
	ctx.fillStyle = contorno;
	const ojos = y + 7 - estira + (e.triste > 0 ? 2 : 0);
	ctx.fillRect(x + 6, ojos, 1, 2);
	ctx.fillRect(x + ancho - 7, ojos, 1, 2);
	if (e.triste > 0) {
		ctx.fillStyle = LAGRIMA;
		ctx.fillRect(x + 6, ojos + 3 + (Math.floor(e.t * 6) % 3), 1, 2);
	}
	const mira = Math.sign(e.vx);
	if (mira) {
		ctx.fillStyle = PIEL;
		ctx.fillRect(mira > 0 ? x + ancho - 1 : x - 2, y + 15, 3, 3);
	}
}

// ?debug=1 y C: en rojo la superficie que se pisa, en rosa la tolerancia de los pies, en celeste el dibujo
function cajas(ctx, v, e, abajo) {
	for (const r of e.ramas) {
		const y = abajo - px(r.y - e.camara);
		const x = v.columna + px(r.x);
		const visual = px(r.visual);
		ctx.fillStyle = 'rgba(80, 200, 255, .35)';
		ctx.fillRect(x - visual / 2, y - 4, visual, 1);
		ctx.fillStyle = r.cae ? 'rgba(255, 80, 80, .35)' : '#ff3030';
		ctx.fillRect(x - px(r.ancho / 2), y, px(r.ancho), 1);
		ctx.fillStyle = '#ff9ad5';
		ctx.fillRect(x - px(r.ancho / 2 + PIES / 2), y, px(PIES / 2), 1);
		ctx.fillRect(x + px(r.ancho / 2), y, px(PIES / 2), 1);
	}
	const x = v.columna + px(e.x);
	const y = abajo - px(e.y - e.camara);
	ctx.strokeStyle = '#30ff60';
	ctx.lineWidth = 1;
	ctx.strokeRect(x - px(PERSONAJE.ancho) / 2 + 0.5, y - px(PERSONAJE.alto) + 0.5, px(PERSONAJE.ancho) - 1, px(PERSONAJE.alto) - 1);
	ctx.fillStyle = '#ffe600';
	ctx.fillRect(x, y - 1, 1, 3);
}

/** Dibuja la partida (o solo el fondo, sin partida) y devuelve el color para el borde de afuera. */
export function dibujar(ctx, v, s, e, { verCajas = false } = {}) {
	const relleno = cielo(ctx, v, e);
	const camara = e ? e.camara : 0;
	costados(ctx, v, camara);
	tronco(ctx, v, s, camara);
	const abajo = v.alto;
	if (!e) {
		estirada(ctx, s, { tipo: 'gruesa', tramos: PIEZAS.tramosMax, x: MUNDO.ancho / 2, golpe: 0, piso: true }, v.columna + (ANCHO_COLUMNA - (PIEZAS.tramosMax + 2) * PIEZAS.tramo) / 2, abajo - 10);
		return relleno;
	}
	ramas(ctx, v, s, e, abajo);
	personaje(ctx, v, e, abajo);
	if (verCajas) cajas(ctx, v, e, abajo);
	return relleno;
}
