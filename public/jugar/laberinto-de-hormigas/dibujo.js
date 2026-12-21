// Dibujo de El laberinto de las hormigas, en unidades del mundo (ver PANTALLA). Provisorio: formas en código hasta
// tener los dibujos (bosque, arbustos, hormigas y Tomás).
//
// La cámara (`camara`: { cx, cy, celda }) dice qué punto del laberinto (en casillas) va al centro de la zona de juego
// y cuánto mide cada casilla. La calcula `camaraPara` y la suaviza principal.js.
import { PANTALLA } from './config.js';
import { posicion, escondido, vistaDe, celdaDe } from './reglas.js';
import { esconde, N, E, S, O } from './laberinto.js';
import { paleta, letra } from '../comun/estetica.js';

const { contorno, fuego, oro, lila, tarjeta } = paleta();
// Colores del escenario y de los personajes provisorios (propios de este juego)
const BOSQUE = '#2f4a2b';
const PISO = '#e9d3a4';
const ENTRADA = '#f3e4bf';
const SETO = '#4f8a3c';
const ARBUSTO = '#5fa646';
const ARBUSTO_CLARO = '#7cc25a';
const HORMIGA = '#8a3b2a';
const PIEL = '#f2c9a0';
const PELO = '#6b4423';
const REMERA = '#4fb8ec';
const PANTALON = '#3d5a8a';

const ANGULO = { arriba: 0, derecha: Math.PI / 2, abajo: Math.PI, izquierda: -Math.PI / 2 };

// La zona de juego: debajo del HUD
const zona = (vista) => ({ x: 0, y: PANTALLA.arriba, ancho: vista.ancho, alto: PANTALLA.alto - PANTALLA.arriba });

/** La casilla con la que entra el laberinto entero en la pantalla (con tope `celdaMax`). */
function celdaEntera(vista, lab) {
	const z = zona(vista);
	return Math.min(PANTALLA.celdaMax, (z.ancho - PANTALLA.margen * 2) / lab.ancho, (z.alto - PANTALLA.margen * 2) / lab.alto);
}

/**
 * Adónde mira la cámara: el laberinto entero si entra con casillas de al menos `celdaMin` (o si `entero`, para la vista
 * previa); si no, sigue a Tomás sin mostrar más allá de los bordes.
 */
export function camaraPara(vista, e, entero = false) {
	const { lab } = e;
	const justa = celdaEntera(vista, lab);
	if (entero || justa >= PANTALLA.celdaMin) return { cx: lab.ancho / 2, cy: lab.alto / 2, celda: justa };
	const celda = PANTALLA.celdaMin;
	const z = zona(vista);
	const p = posicion(lab, e.tomas);
	const eje = (centro, casillas, lado) => {
		const medio = (lado / 2 - PANTALLA.margen) / celda;
		if (casillas * celda <= lado - PANTALLA.margen * 2) return casillas / 2;
		return Math.min(casillas - medio, Math.max(medio, centro + 0.5));
	};
	return { cx: eje(p.x, lab.ancho, z.ancho), cy: eje(p.y, lab.alto, z.alto), celda };
}

// De casillas del laberinto a unidades del mundo
function proyector(vista, camara) {
	const z = zona(vista);
	const ox = z.x + z.ancho / 2 - camara.cx * camara.celda;
	const oy = z.y + z.alto / 2 - camara.cy * camara.celda;
	return { c: camara.celda, x: (u) => ox + u * camara.celda, y: (v) => oy + v * camara.celda };
}

function paredes(ctx, lab, p) {
	const { ancho, alto } = lab;
	ctx.beginPath();
	for (let y = 0; y < alto; y++) {
		for (let x = 0; x < ancho; x++) {
			const i = y * ancho + x;
			const pa = lab.paredes[i];
			const x0 = p.x(x), y0 = p.y(y), x1 = p.x(x + 1), y1 = p.y(y + 1);
			if (pa & N && i !== lab.salida) (ctx.moveTo(x0, y0), ctx.lineTo(x1, y0));
			if (pa & O) (ctx.moveTo(x0, y0), ctx.lineTo(x0, y1));
			if (x === ancho - 1 && pa & E) (ctx.moveTo(x1, y0), ctx.lineTo(x1, y1));
			if (y === alto - 1 && pa & S && i !== lab.entrada) (ctx.moveTo(x0, y1), ctx.lineTo(x1, y1));
		}
	}
	// Un seto: borde marrón y verde encima
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.strokeStyle = contorno;
	ctx.lineWidth = p.c * 0.3;
	ctx.stroke();
	ctx.strokeStyle = SETO;
	ctx.lineWidth = p.c * 0.18;
	ctx.stroke();
}

// La salida: un hueco luminoso en el borde de arriba del bosque
function salida(ctx, lab, p, t) {
	const x = p.x((lab.salida % lab.ancho) + 0.5), y = p.y(0);
	const r = p.c * (1.1 + Math.sin(t * 3) * 0.08);
	const brillo = ctx.createRadialGradient(x, y, 0, x, y, r);
	brillo.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
	brillo.addColorStop(0.5, 'rgba(246, 183, 60, 0.55)');
	brillo.addColorStop(1, 'rgba(246, 183, 60, 0)');
	ctx.fillStyle = brillo;
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
	// Flechita hacia afuera
	const s = p.c * 0.16, sube = Math.sin(t * 4) * p.c * 0.06;
	ctx.fillStyle = oro;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(1.5, p.c * 0.05);
	ctx.beginPath();
	ctx.moveTo(x, y - p.c * 0.55 - s + sube);
	ctx.lineTo(x + s, y - p.c * 0.55 + sube);
	ctx.lineTo(x - s, y - p.c * 0.55 + sube);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
}

// Lo que ven las hormigas, sombreado en el piso: más fuerte cerca y rojo si lo persiguen
function vistas(ctx, e, p) {
	for (const h of e.hormigas) {
		if (h.estado === 'alerta') continue;
		const celdas = vistaDe(e, h);
		const color = h.estado === 'persigue' ? '229, 56, 59' : '232, 87, 42';
		celdas.forEach((i, k) => {
			const x = i % e.lab.ancho, y = Math.floor(i / e.lab.ancho);
			ctx.fillStyle = `rgba(${color}, ${0.38 - (k / (celdas.length + 1)) * 0.2})`;
			ctx.fillRect(p.x(x) + 1, p.y(y) + 1, p.c - 2, p.c - 2);
		});
	}
}

function arbusto(ctx, x, y, r, { alfa = 1, sacude = 0 } = {}) {
	ctx.save();
	ctx.globalAlpha = alfa;
	ctx.translate(x + sacude, y);
	ctx.fillStyle = ARBUSTO;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(1.5, r * 0.1);
	const bolas = [[-0.45, 0.15, 0.55], [0.45, 0.15, 0.55], [0, -0.25, 0.62], [0, 0.35, 0.5]];
	for (const [dx, dy, rr] of bolas) {
		ctx.beginPath();
		ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
	ctx.fillStyle = ARBUSTO;
	for (const [dx, dy, rr] of bolas) {
		ctx.beginPath();
		ctx.arc(dx * r, dy * r, rr * r - ctx.lineWidth / 2, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = ARBUSTO_CLARO;
	for (const [dx, dy] of [[-0.3, -0.35], [0.25, -0.1], [-0.05, 0.3]]) {
		ctx.beginPath();
		ctx.arc(dx * r, dy * r, r * 0.12, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Los ojitos de Tomás asomando del arbusto
function ojitos(ctx, x, y, r, t) {
	const mira = Math.sin(t * 1.3) * r * 0.06;
	for (const lado of [-1, 1]) {
		ctx.fillStyle = tarjeta;
		ctx.beginPath();
		ctx.ellipse(x + lado * r * 0.2, y, r * 0.13, r * 0.16, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = contorno;
		ctx.beginPath();
		ctx.arc(x + lado * r * 0.2 + mira, y + r * 0.03, r * 0.07, 0, Math.PI * 2);
		ctx.fill();
	}
}

function hormiga(ctx, x, y, r, mira, t, anda) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(ANGULO[mira] ?? 0);
	const pata = anda ? Math.sin(t * 18) * r * 0.25 : 0;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(1.5, r * 0.14);
	ctx.lineCap = 'round';
	for (const lado of [-1, 1]) {
		for (const dy of [-0.35, 0.05, 0.45]) {
			ctx.beginPath();
			ctx.moveTo(0, dy * r);
			ctx.lineTo(lado * r * 0.95, dy * r + (dy === 0.05 ? pata : -pata) * lado);
			ctx.stroke();
		}
		// Antenas
		ctx.beginPath();
		ctx.moveTo(lado * r * 0.12, -r * 0.85);
		ctx.quadraticCurveTo(lado * r * 0.35, -r * 1.25, lado * r * 0.45, -r * 1.2);
		ctx.stroke();
	}
	ctx.fillStyle = HORMIGA;
	for (const [dy, rr] of [[0.55, 0.42], [0, 0.28], [-0.62, 0.34]]) {
		ctx.beginPath();
		ctx.arc(0, dy * r, rr * r, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
	// Ojos en la cabeza
	ctx.fillStyle = tarjeta;
	for (const lado of [-1, 1]) {
		ctx.beginPath();
		ctx.arc(lado * r * 0.14, -r * 0.72, r * 0.09, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Tomás provisorio, visto un poco desde arriba: mirando para abajo se le ve la cara; para arriba, la nuca; de
// costado, un ojo y el pelo atrás
function tomas(ctx, x, y, r, mira, t, anda) {
	const salto = anda ? Math.abs(Math.sin(t * 14)) * r * 0.12 : 0;
	const piernas = anda ? Math.sin(t * 14) * r * 0.18 : 0;
	ctx.save();
	ctx.translate(x, y - salto);
	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(1.5, r * 0.11);
	ctx.lineJoin = 'round';
	// Piernas
	ctx.fillStyle = PANTALON;
	for (const lado of [-1, 1]) {
		ctx.beginPath();
		ctx.roundRect(lado * r * 0.28 - r * 0.15, r * 0.45 + lado * piernas * 0.5, r * 0.3, r * 0.5, r * 0.12);
		ctx.fill();
		ctx.stroke();
	}
	// Cuerpo
	ctx.fillStyle = REMERA;
	ctx.beginPath();
	ctx.ellipse(0, r * 0.32, r * 0.55, r * 0.42, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	// Cabeza
	const cy = -r * 0.38;
	ctx.fillStyle = mira === 'arriba' ? PELO : PIEL;
	ctx.beginPath();
	ctx.arc(0, cy, r * 0.5, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = PELO;
	if (mira === 'abajo') {
		ctx.beginPath();
		ctx.arc(0, cy, r * 0.5, Math.PI * 1.05, Math.PI * 1.95);
		ctx.closePath();
		ctx.fill();
	} else if (mira === 'derecha' || mira === 'izquierda') {
		const lado = mira === 'derecha' ? 1 : -1;
		ctx.beginPath();
		ctx.arc(0, cy, r * 0.5, lado > 0 ? Math.PI * 0.6 : Math.PI * 1.9, lado > 0 ? Math.PI * 1.6 : Math.PI * 0.9);
		ctx.closePath();
		ctx.fill();
	}
	// Ojos
	ctx.fillStyle = contorno;
	const ojo = (ox) => {
		ctx.beginPath();
		ctx.arc(ox, cy + r * 0.05, r * 0.08, 0, Math.PI * 2);
		ctx.fill();
	};
	if (mira === 'abajo') (ojo(-r * 0.18), ojo(r * 0.18));
	else if (mira === 'derecha') ojo(r * 0.28);
	else if (mira === 'izquierda') ojo(-r * 0.28);
	ctx.restore();
}

// "!" o "?" en un globito sobre la hormiga
function globo(ctx, x, y, r, texto, color) {
	const tam = Math.max(14, r * 1.1);
	ctx.font = letra('titulo', tam);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	const by = y - r * 1.6;
	ctx.fillStyle = tarjeta;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.arc(x, by, tam * 0.7, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = color;
	ctx.fillText(texto, x, by + tam * 0.08);
}

// Estrellitas girando: lo atraparon
function mareado(ctx, x, y, r, t) {
	for (let k = 0; k < 3; k++) {
		const a = t * 5 + (k * Math.PI * 2) / 3;
		const sx = x + Math.cos(a) * r * 0.7, sy = y - r * 1.05 + Math.sin(a) * r * 0.25;
		ctx.fillStyle = oro;
		ctx.strokeStyle = contorno;
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		for (let j = 0; j < 8; j++) {
			const rr = j % 2 ? r * 0.08 : r * 0.2;
			const aa = (j * Math.PI) / 4 + t * 3;
			ctx.lineTo(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr);
		}
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}
}

/** Dibuja la partida `e` (o solo el bosque si no hay) con la cámara `camara`. `t`: segundos, para las animaciones. */
export function dibujar(ctx, vista, preparar, e, { camara, t = 0 } = {}) {
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.fillStyle = BOSQUE;
	ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
	preparar(ctx);
	if (!e || !camara) return;
	const { lab } = e;
	const p = proyector(vista, camara);
	const c = p.c;

	ctx.fillStyle = PISO;
	ctx.fillRect(p.x(0), p.y(0), c * lab.ancho, c * lab.alto);
	const ex = lab.entrada % lab.ancho, ey = Math.floor(lab.entrada / lab.ancho);
	ctx.fillStyle = ENTRADA;
	ctx.fillRect(p.x(ex), p.y(ey), c, c + c * 0.3);
	salida(ctx, lab, p, t);
	vistas(ctx, e, p);
	paredes(ctx, lab, p);

	const t0 = e.tomas;
	const pt = posicion(lab, t0);
	const tomasEn = celdaDe(t0);
	const oculto = escondido(e);
	const enArbusto = esconde(lab, tomasEn);
	const centro = (q) => ({ x: p.x(q.x + 0.5), y: p.y(q.y + 0.5) });
	for (let i = 0; i < lab.casillas.length; i++) {
		if (!esconde(lab, i) || (enArbusto && i === tomasEn)) continue;
		arbusto(ctx, p.x((i % lab.ancho) + 0.5), p.y(Math.floor(i / lab.ancho) + 0.5), c * 0.42);
	}

	const r = c * 0.36;
	for (const h of e.hormigas) {
		const q = centro(posicion(lab, h));
		hormiga(ctx, q.x, q.y, r, h.mira, t, h.estado !== 'alerta' && (h.avance > 0 || h.estado === 'persigue'));
	}

	const q = centro(pt);
	if (e.atrapada > 0) {
		if (Math.floor(t * 8) % 2) tomas(ctx, q.x, q.y, r, t0.mira, t, false);
		mareado(ctx, q.x, q.y, r, t);
	} else if (!oculto) tomas(ctx, q.x, q.y, r, t0.mira, t, t0.dir !== null);
	if (enArbusto) {
		const b = { x: p.x((tomasEn % lab.ancho) + 0.5), y: p.y(Math.floor(tomasEn / lab.ancho) + 0.5) };
		arbusto(ctx, b.x, b.y, c * 0.42, { alfa: oculto ? 0.85 : 0.7, sacude: oculto ? 0 : Math.sin(t * 40) * c * 0.06 });
		if (oculto) ojitos(ctx, b.x, b.y - c * 0.05, c * 0.42, t);
	}

	for (const h of e.hormigas) {
		const hq = centro(posicion(lab, h));
		if (h.estado === 'alerta' || h.estado === 'persigue') globo(ctx, hq.x, hq.y, r, '!', fuego);
		else if (h.estado === 'busca') globo(ctx, hq.x, hq.y, r, '?', lila);
	}
}
