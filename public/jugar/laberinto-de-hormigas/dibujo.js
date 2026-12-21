// Dibujo de Tomás y el Laberinto del Bosque, en unidades del mundo (ver PANTALLA). Piso, paredes, arbustos, hormigas
// y Tomás son dibujos (img/, de scripts/sprites-laberinto.mjs); la salida, la entrada y el bosque, en código.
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
const ENTRADA = 'rgba(255, 248, 225, 0.55)';

const ANGULO = { arriba: 0, derecha: Math.PI / 2, abajo: Math.PI, izquierda: -Math.PI / 2 };

// Medidas de los dibujos, en casillas
const PISO_CASILLAS = 4;
const PARED = { grueso: 0.24, largo: 1.08 };
const POSTE = 0.36;
const ARBUSTO = 0.94;
const HORMIGA = 0.9;
const TOMAS = { alto: 1.15, pies: 0.42 };

// Los dibujos se cargan solos (en Node, para los tests, no hay Image); hasta que llegan, no se dibujan
const DIBUJOS = typeof Image === 'undefined' ? {} : Object.fromEntries(['piso', 'pared-v', 'pared-h', 'poste', 'arbusto', 'hormiga', 'tomas', 'tomas-quieto'].map((n) => {
	const img = new Image();
	img.src = new URL(`./img/${n}.webp`, import.meta.url).href;
	return [n, img];
}));
const TIRAS = { hormiga: { ancho: 82, alto: 112, cuadros: 1, fps: 12 }, tomas: { ancho: 96, alto: 160, cuadros: 1, fps: 14 } };
if (typeof Image !== 'undefined') {
	for (const n of Object.keys(TIRAS)) fetch(new URL(`./img/${n}.json`, import.meta.url)).then((r) => r.json()).then((d) => (TIRAS[n] = d), () => {});
}
const listo = (n) => DIBUJOS[n]?.complete && DIBUJOS[n].naturalWidth > 0;
let piso = null;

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

// Cada pared, un tronco con hojas de esquina a esquina; en cada esquina con alguna pared, un tocón que tapa las uniones
function paredes(ctx, lab, p) {
	const { ancho, alto } = lab;
	const c = p.c;
	const esquinas = new Set();
	const tramo = (x0, y0, x1, y1) => {
		esquinas.add(y0 * (ancho + 1) + x0).add(y1 * (ancho + 1) + x1);
		const horizontal = y0 === y1;
		const img = DIBUJOS[horizontal ? 'pared-h' : 'pared-v'];
		const largo = c * PARED.largo, grueso = c * PARED.grueso;
		const cx = p.x((x0 + x1) / 2), cy = p.y((y0 + y1) / 2);
		if (horizontal) ctx.drawImage(img, cx - largo / 2, cy - grueso / 2, largo, grueso);
		else ctx.drawImage(img, cx - grueso / 2, cy - largo / 2, grueso, largo);
	};
	if (!listo('pared-h') || !listo('pared-v')) return;
	for (let y = 0; y < alto; y++) {
		for (let x = 0; x < ancho; x++) {
			const i = y * ancho + x;
			const pa = lab.paredes[i];
			if (pa & N && i !== lab.salida) tramo(x, y, x + 1, y);
			if (pa & O) tramo(x, y, x, y + 1);
			if (x === ancho - 1 && pa & E) tramo(x + 1, y, x + 1, y + 1);
			if (y === alto - 1 && pa & S && i !== lab.entrada) tramo(x, y + 1, x + 1, y + 1);
		}
	}
	if (!listo('poste')) return;
	const lado = c * POSTE;
	for (const k of esquinas) {
		const x = p.x(k % (ancho + 1)), y = p.y(Math.floor(k / (ancho + 1)));
		ctx.drawImage(DIBUJOS.poste, x - lado / 2, y - lado / 2, lado, lado);
	}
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

function arbusto(ctx, x, y, c, { alfa = 1, sacude = 0 } = {}) {
	if (!listo('arbusto')) return;
	const lado = c * ARBUSTO;
	ctx.save();
	ctx.globalAlpha = alfa;
	ctx.drawImage(DIBUJOS.arbusto, x + sacude - lado / 2, y - lado / 2, lado, lado);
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

// Mira para arriba en el dibujo: se gira para donde va. Quieta, el primer cuadro; caminando, la tira
function hormiga(ctx, x, y, c, mira, t, anda) {
	if (!listo('hormiga')) return;
	const { ancho, alto, cuadros, fps } = TIRAS.hormiga;
	const cuadro = anda ? Math.floor(t * fps) % cuadros : 0;
	const h = c * HORMIGA, w = (h * ancho) / alto;
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(ANGULO[mira] ?? 0);
	ctx.drawImage(DIBUJOS.hormiga, cuadro * ancho, 0, ancho, alto, -w / 2, -h / 2, w, h);
	ctx.restore();
}

// Tomás está dibujado de tres cuartos, parado: quieto, de frente; caminando, de costado hacia el último lado al que
// fue (para arriba o abajo no hay dibujo propio). Los pies, un poco abajo del centro de la casilla
let ladoTomas = 1;
function tomas(ctx, x, y, c, mira, t, anda) {
	if (mira === 'derecha') ladoTomas = 1;
	else if (mira === 'izquierda') ladoTomas = -1;
	const h = c * TOMAS.alto, pies = y + c * TOMAS.pies;
	if (!anda) {
		if (!listo('tomas-quieto')) return;
		const img = DIBUJOS['tomas-quieto'];
		const w = (h * img.naturalWidth) / img.naturalHeight;
		ctx.drawImage(img, x - w / 2, pies - h, w, h);
		return;
	}
	if (!listo('tomas')) return;
	const { ancho, alto, cuadros, fps } = TIRAS.tomas;
	const w = (h * ancho) / alto;
	ctx.save();
	ctx.translate(x, pies);
	ctx.scale(ladoTomas, 1);
	ctx.drawImage(DIBUJOS.tomas, (Math.floor(t * fps) % cuadros) * ancho, 0, ancho, alto, -w / 2, -h, w, h);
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

	if (!piso && listo('piso')) piso = ctx.createPattern(DIBUJOS.piso, 'repeat');
	if (piso) {
		const escala = (c * PISO_CASILLAS) / DIBUJOS.piso.naturalWidth;
		piso.setTransform(new DOMMatrix([escala, 0, 0, escala, p.x(0), p.y(0)]));
	}
	ctx.fillStyle = piso || PISO;
	ctx.fillRect(p.x(0), p.y(0), c * lab.ancho, c * lab.alto);
	const ex = lab.entrada % lab.ancho, ey = Math.floor(lab.entrada / lab.ancho);
	ctx.fillRect(p.x(ex), p.y(ey + 1), c, c * 0.3);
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
		arbusto(ctx, p.x((i % lab.ancho) + 0.5), p.y(Math.floor(i / lab.ancho) + 0.5), c);
	}

	const r = c * 0.36;
	for (const h of e.hormigas) {
		const q = centro(posicion(lab, h));
		hormiga(ctx, q.x, q.y, c, h.mira, t, h.estado !== 'alerta' && (h.avance > 0 || h.estado === 'persigue'));
	}

	const q = centro(pt);
	if (e.atrapada > 0) {
		if (Math.floor(t * 8) % 2) tomas(ctx, q.x, q.y, c, t0.mira, t, false);
		mareado(ctx, q.x, q.y - c * 0.4, r, t);
	} else if (!oculto) tomas(ctx, q.x, q.y, c, t0.mira, t, t0.dir !== null);
	if (enArbusto) {
		const b = { x: p.x((tomasEn % lab.ancho) + 0.5), y: p.y(Math.floor(tomasEn / lab.ancho) + 0.5) };
		arbusto(ctx, b.x, b.y, c, { alfa: oculto ? 0.85 : 0.7, sacude: oculto ? 0 : Math.sin(t * 40) * c * 0.06 });
		if (oculto) ojitos(ctx, b.x, b.y - c * 0.05, c * 0.42, t);
	}

	for (const h of e.hormigas) {
		const hq = centro(posicion(lab, h));
		if (h.estado === 'alerta' || h.estado === 'persigue') globo(ctx, hq.x, hq.y, r, '!', fuego);
		else if (h.estado === 'busca') globo(ctx, hq.x, hq.y, r, '?', lila);
	}
}
