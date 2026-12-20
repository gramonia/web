// Dibujo de Subir al Árbol en unidades del mundo (360 de ancho, ver comun/lienzo.js). La altura del modelo crece
// hacia arriba; en pantalla, hacia abajo. Regina y el Rocanón son los sprites de Regina y las flores; el tronco sale
// de img/tronco.webp y tronco-base.webp (scripts/sprites-arbol.mjs) y las ramas, las hojas y la copa se dibujan acá.
import { MUNDO, PERSONAJE, TRONCO, ETAPAS } from './config.js';
import { etapaDe, metros, PIES, ALTURA_COPA } from './reglas.js';
import { paleta } from '../comun/estetica.js';

const { contorno } = paleta();

// Sprites de Regina: píxeles del sheet → unidades (el sheet de correr mide 180 px: Regina queda de ~70 de alto)
const REGINA = {
	carpeta: '/img/personajes/regina/',
	escala: 0.4,
	correr: { sheet: 'correr', ancla: [0.5, 0.985] },
	caminar: { sheet: 'caminar', ancla: [0.5, 0.985] },
	saltar: { sheet: 'correr', cuadros: [3, 10], ancla: [0.5, 0.985] }, // [subiendo, cayendo]
	quieta: { sheet: 'frente', ancla: [0.5, 0.99] },
	triste: { sheet: 'triste', ancla: [0.5, 0.99] },
};
// El Rocanón con las medidas de Regina y las flores, achicado como Regina (0,4 en vez de 0,5)
const ACHIQUE = REGINA.escala / 0.5;
export const ROCANON = {
	carpeta: '/img/personajes/rocanon/',
	escala: 0.9 * ACHIQUE,
	escalaMontada: 0.85 * ACHIQUE,
	escena: { escala: 0.73 * ACHIQUE, ancla: { abrazo: [0.33, 0.845], subiendo: [0.325, 0.845] } },
	llegada: { dx: 75 * ACHIQUE, dy: 125 * ACHIQUE },
	montada: { dx: 55 * ACHIQUE, dy: 115 * ACHIQUE },
};
const ARTE_COPA = null; // 'img/copa.webp' cuando esté el dibujo de la copa (mientras tanto, se dibuja en código)

// Colores del escenario, propios de este juego: cielo de arriba y de abajo por etapa
const CIELOS = {
	manana: ['#8fcbea', '#e4f4fb'],
	tarde: ['#f2a36b', '#fde3c3'],
	noche: ['#1f1b45', '#4e3f84'],
	nubes: ['#17153a', '#3d3373'],
	espacio: ['#07061a', '#1f1b45'],
};
const TRANSICION = 60; // metros en los que un cielo pasa al siguiente
const MADERA = { gruesa: ['#8a5a32', '#6d4424'], fina: ['#9c6a3a', '#7a4e2b'], ramita: ['#b08050', '#8a6038'], rescate: ['#8a5a32', '#6d4424'] };
const LUZ = ['#f3d27a', '#c9962f'];
const VERDES = ['#5aa04a', '#3e7a35', '#7cc35e'];
const HOJA = ['#69b552', '#3f8a3a'];
const LILAS = ['#9d86d1', '#b9a6e0', '#e4daf7'];
const PASTO = ['#5aa04a', '#3e7a35'];
const NUBE = '#cfc6f0';
const ESTRELLA = '#fff6c8';
const CORAZON = '#e5383b';

function cargarImagen(src) {
	return new Promise((listo, error) => {
		const img = new Image();
		img.onload = () => listo(img);
		img.onerror = () => error(new Error(`No se pudo cargar ${src}`));
		img.src = src;
	});
}

async function cargarSheets(carpeta) {
	const defs = await fetch(carpeta + 'cuadros.json').then((r) => r.json());
	const sheets = {};
	await Promise.all(
		Object.entries(defs)
			.filter(([, d]) => d?.imagen)
			.map(async ([nombre, d]) => (sheets[nombre] = { ...d, img: await cargarImagen(carpeta + d.imagen) })),
	);
	return sheets;
}

/** Regina, el Rocanón y el tronco. */
export async function cargarSprites() {
	const [regina, rocanon, tronco, troncoBase, rama, ramaDatos, copa] = await Promise.all([
		cargarSheets(REGINA.carpeta),
		cargarSheets(ROCANON.carpeta),
		cargarImagen(new URL('./img/tronco.webp', import.meta.url).href),
		cargarImagen(new URL('./img/tronco-base.webp', import.meta.url).href),
		cargarImagen(new URL('./img/rama.webp', import.meta.url).href),
		fetch(new URL('./img/rama.json', import.meta.url)).then((r) => r.json()),
		ARTE_COPA ? cargarImagen(new URL(ARTE_COPA, import.meta.url).href) : null,
	]);
	return { regina, rocanon, tronco, troncoBase, rama, ramaDatos, copa };
}

function sprite(ctx, sheet, cuadro, ancla, x, y, escala, espejo = false) {
	const w = sheet.ancho * escala, h = sheet.alto * escala;
	ctx.save();
	ctx.translate(x, y);
	if (espejo) ctx.scale(-1, 1);
	ctx.drawImage(sheet.img, cuadro * sheet.ancho, 0, sheet.ancho, sheet.alto, -ancla[0] * w, -ancla[1] * h, w, h);
	ctx.restore();
}

const cuadroDe = (sheet, t) => Math.floor(t * sheet.fps) % sheet.cuadros;
const azar = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1; // solo para el dibujo: siempre igual

function mezclar(a, b, f) {
	const n = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
	const [x, y] = [n(a), n(b)];
	return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(',')})`;
}

// Qué cielo se ve y cuánto del siguiente (en los últimos metros de cada etapa)
function momento(m) {
	const i = ETAPAS.indexOf(etapaDe(m));
	const sig = ETAPAS[i + 1];
	const f = sig ? Math.max(0, Math.min(1, (m - (sig.desde - TRANSICION)) / TRANSICION)) : 0;
	return { actual: ETAPAS[i].id, siguiente: sig?.id, f };
}

const peso = (mo, id) => (mo.actual === id ? 1 - mo.f : 0) + (mo.siguiente === id ? mo.f : 0);

function cielo(ctx, alto, ancho, mo) {
	const [a1, b1] = CIELOS[mo.actual];
	const [a2, b2] = CIELOS[mo.siguiente ?? mo.actual];
	const g = ctx.createLinearGradient(0, 0, 0, alto);
	g.addColorStop(0, mezclar(a1, a2, mo.f));
	g.addColorStop(1, mezclar(b1, b2, mo.f));
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, ancho, alto);
}

// Estrellas que suben despacio con la cámara; en las nubes de noche, con forma de pluma
function estrellas(ctx, v, camara, mo, t) {
	const noche = peso(mo, 'noche') + peso(mo, 'nubes') + peso(mo, 'espacio');
	if (noche <= 0) return;
	const plumas = peso(mo, 'nubes');
	ctx.fillStyle = ESTRELLA;
	for (let i = 0; i < 46; i++) {
		const x = azar(i) * v.ancho;
		const y = (azar(i + 100) * (v.alto + 40) + camara * 0.04) % (v.alto + 40) - 20;
		const brillo = 0.55 + 0.45 * Math.sin(t * 2 + i);
		ctx.globalAlpha = noche * brillo;
		if (plumas > 0.5 && i % 3 === 0) pluma(ctx, x, y, 5 + azar(i + 7) * 3, azar(i + 9) * Math.PI);
		else {
			const r = 0.8 + azar(i + 50) * 1.4;
			ctx.fillRect(x - r, y - r / 3, r * 2, (r * 2) / 3);
			ctx.fillRect(x - r / 3, y - r, (r * 2) / 3, r * 2);
		}
	}
	ctx.globalAlpha = 1;
}

function pluma(ctx, x, y, largo, angulo) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(angulo);
	ctx.beginPath();
	ctx.ellipse(0, 0, largo, largo * 0.35, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}

function nube(ctx, x, y, tam) {
	ctx.beginPath();
	ctx.ellipse(x, y, tam, tam * 0.38, 0, 0, Math.PI * 2);
	ctx.ellipse(x - tam * 0.45, y + tam * 0.05, tam * 0.5, tam * 0.3, 0, 0, Math.PI * 2);
	ctx.ellipse(x + tam * 0.1, y - tam * 0.22, tam * 0.5, tam * 0.36, 0, 0, Math.PI * 2);
	ctx.fill();
}

// Dos capas de nubes que van de costado a distinta velocidad; `delante`: unas pocas, transparentes, sobre el tronco
function nubes(ctx, v, camara, mo, t, delante) {
	const cuanto = peso(mo, 'nubes');
	if (cuanto <= 0) return;
	const capas = delante ? [{ n: 2, vel: 14, par: 0.5, tam: 46, alfa: 0.32, sem: 300 }] : [{ n: 5, vel: 5, par: 0.15, tam: 40, alfa: 0.45, sem: 200 }, { n: 4, vel: 10, par: 0.3, tam: 58, alfa: 0.6, sem: 250 }];
	ctx.fillStyle = NUBE;
	for (const c of capas) {
		ctx.globalAlpha = c.alfa * cuanto;
		for (let i = 0; i < c.n; i++) {
			const vuelta = v.ancho + c.tam * 3;
			const x = ((azar(c.sem + i) * vuelta + t * c.vel * (i % 2 ? 1 : 0.7)) % vuelta) - c.tam * 1.5;
			const y = ((azar(c.sem + i + 50) * (v.alto + 120) + camara * c.par) % (v.alto + 120)) - 60;
			nube(ctx, delante ? MUNDO.ancho / 2 + (x - v.ancho / 2) * 0.4 : x, y, c.tam * (0.8 + azar(c.sem + i + 20) * 0.4));
		}
	}
	ctx.globalAlpha = 1;
}

// Las imágenes del tronco van a 2 px por unidad, con el tronco centrado (y lo pintado a los costados). La base va una vez, con las
// raíces hundidas en el pasto; arriba, el tramo recto se repite hasta la copa.
const RAICES = 14;

function tronco(ctx, s, aPantalla, camara) {
	const ancho = s.tronco.width / 2;
	const x = (MUNDO.ancho - ancho) / 2;
	const altoBase = (s.troncoBase.height / s.troncoBase.width) * ancho;
	const alto = (s.tronco.height / s.tronco.width) * ancho;
	const inicio = altoBase - RAICES;
	if (camara < inicio) ctx.drawImage(s.troncoBase, x, aPantalla(inicio), ancho, altoBase);
	const desde = inicio + Math.max(0, Math.floor((camara - inicio) / alto)) * alto;
	for (let y = desde; y < Math.min(camara + MUNDO.alto, ALTURA_COPA); y += alto) {
		ctx.drawImage(s.tronco, x, aPantalla(y + alto), ancho, alto + 0.5);
	}
}

function piso(ctx, aPantalla, ancho) {
	const y = aPantalla(0);
	if (y > MUNDO.alto + 10) return;
	ctx.fillStyle = PASTO[1];
	ctx.fillRect(-ancho, y, ancho * 3, MUNDO.alto);
	ctx.fillStyle = PASTO[0];
	ctx.fillRect(-ancho, y, ancho * 3, 10);
	for (let i = 0; i < 24; i++) {
		const x = i * 16 + azar(i) * 8;
		ctx.beginPath();
		ctx.moveTo(x, y + 2);
		ctx.lineTo(x + 3, y - 6 - azar(i + 3) * 5);
		ctx.lineTo(x + 6, y + 2);
		ctx.fill();
	}
}

// Una rama de la base (en el tronco o en otra rama) a la punta, con el lomo en la superficie que se pisa
const GROSOR = { gruesa: 15, fina: 10, luz: 10, ramita: 6 };

function hojita(ctx, x, y, tam, angulo, color) {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(angulo);
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.ellipse(0, -tam / 2, tam * 0.35, tam / 2, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.restore();
}

function rama(ctx, r, aPantalla, t) {
	const base = r.x - (r.lado * r.ancho) / 2;
	const punta = r.x + (r.lado * r.ancho) / 2;
	const y = aPantalla(r.y);
	const g = GROSOR[r.tipo];
	const curva = r.tipo === 'fina' ? r.golpe * 7 : r.tipo === 'gruesa' ? r.golpe * 1.5 : 0;
	const [claro, oscuro] = r.tipo === 'luz' ? LUZ : MADERA[r.rescate ? 'rescate' : r.tipo];
	ctx.save();
	if (r.cae) {
		ctx.translate(r.x, y);
		ctx.rotate(r.lado * r.giro);
		ctx.translate(-r.x, -y);
	}
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = contorno;
	ctx.lineJoin = 'round';
	const fin = g * 0.55;
	ctx.beginPath();
	ctx.moveTo(base - r.lado * 4, y - 1);
	ctx.quadraticCurveTo((base + punta) / 2, y + curva * 0.6, punta, y + curva);
	ctx.arc(punta, y + curva + fin / 2, fin / 2, -Math.PI / 2, Math.PI / 2, r.lado < 0);
	ctx.quadraticCurveTo((base + punta) / 2, y + g + curva * 0.6, base - r.lado * 4, y + g + 2);
	ctx.closePath();
	const grad = ctx.createLinearGradient(0, y, 0, y + g);
	grad.addColorStop(0, claro);
	grad.addColorStop(1, oscuro);
	ctx.fillStyle = grad;
	ctx.fill();
	ctx.stroke();
	if (r.tipo === 'luz') {
		ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3 + r.y);
		ctx.fillStyle = ESTRELLA;
		ctx.beginPath();
		ctx.ellipse(r.x, y + g / 2, r.ancho / 2 + 8, g, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.globalAlpha = 1;
	}
	// Unas hojitas de adorno, siempre las mismas para cada rama, colgando por debajo para no tapar dónde se pisa
	ctx.lineWidth = 1.5;
	const n = r.tipo === 'ramita' ? 1 : 2 + Math.floor(azar(r.y) * 2);
	for (let i = 0; i < n; i++) {
		const f = 0.3 + 0.6 * azar(r.y + i * 7);
		const x = base + (punta - base) * f;
		hojita(ctx, x, y + g * 0.8 + curva * f, 9, Math.PI + r.lado * (0.4 + azar(r.y + i) * 0.6), VERDES[i % 3]);
	}
	ctx.restore();
}

// La hoja grande: plana arriba (ahí se pisa), con la nervadura y el cabito pegado a la punta de la rama
// Las ramas donde se para Regina son el dibujo de img/rama.webp (scripts/sprites-rama.mjs): nace contra el tronco y
// el lomo, plano, queda en la superficie que se pisa (`superficie` en rama.json). Lo pisable del dibujo (de la base
// hasta `pisableHasta`) mide lo mismo que la rama; lo que sigue (ramitas y hojas) asoma más allá de la punta.
// Si la rama lleva una ramita o una hoja montada en la punta, el dibujo se corta ahí para no encimarse.
const BASE_ADENTRO = 0.11; // parte del dibujo que queda sobre el tronco: más que lo que se desvanece (FUNDIDO_BASE en sprites-rama.mjs)
const FINA = 0.8; // la fina, más delgada

function ramaDibujada(ctx, s, r, aPantalla, t, conPunta) {
	const { superficie, pisableHasta } = s.ramaDatos;
	const ancho = r.ancho / (pisableHasta - BASE_ADENTRO);
	const alto = (s.rama.height / s.rama.width) * ancho * (r.tipo === 'fina' ? FINA : 1);
	const base = r.x - (r.lado * r.ancho) / 2;
	const y = aPantalla(r.y) + (r.tipo === 'fina' ? r.golpe * 4 : r.tipo === 'gruesa' ? r.golpe * 1.5 : 0);
	ctx.save();
	if (conPunta) {
		ctx.beginPath();
		const punta = r.x + (r.lado * r.ancho) / 2;
		ctx.rect(Math.min(base, punta) - (r.lado < 0 ? 0 : ancho), y - alto, Math.abs(punta - base) + ancho, alto * 2);
		ctx.clip();
	}
	if (r.tipo === 'luz') {
		ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 3 + r.y);
		ctx.fillStyle = ESTRELLA;
		ctx.beginPath();
		ctx.ellipse(r.x, y, r.ancho / 2 + 14, 22, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.globalAlpha = 1;
	}
	ctx.translate(base, y);
	ctx.scale(r.lado < 0 ? -1 : 1, 1);
	ctx.drawImage(s.rama, -BASE_ADENTRO * ancho, -superficie * alto, ancho, alto);
	ctx.restore();
}

function hoja(ctx, r, aPantalla) {
	const y = aPantalla(r.y);
	const base = r.x - (r.lado * r.ancho) / 2;
	ctx.save();
	if (r.cae) {
		ctx.translate(r.x, y);
		ctx.rotate(Math.sin(r.giro * 2) * 0.5);
		ctx.translate(-r.x, -y);
	}
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = contorno;
	ctx.beginPath();
	ctx.moveTo(base, y);
	ctx.lineTo(r.x + (r.lado * r.ancho) / 2, y);
	ctx.quadraticCurveTo(r.x + (r.lado * r.ancho) / 2, y + 12, r.x, y + 15);
	ctx.quadraticCurveTo(base, y + 12, base, y);
	ctx.closePath();
	const grad = ctx.createLinearGradient(0, y, 0, y + 15);
	grad.addColorStop(0, HOJA[0]);
	grad.addColorStop(1, HOJA[1]);
	ctx.fillStyle = grad;
	ctx.fill();
	ctx.stroke();
	ctx.lineWidth = 1.2;
	ctx.beginPath();
	ctx.moveTo(base, y + 3);
	ctx.lineTo(r.x + (r.lado * r.ancho) / 2 - r.lado * 4, y + 3);
	ctx.stroke();
	ctx.restore();
}

// Copa provisoria: follaje lila detrás y un nido ancho donde se para Regina
function copaAtras(ctx, s, aPantalla) {
	const y = aPantalla(ALTURA_COPA);
	if (y < -400) return;
	if (s.copa) {
		const ancho = MUNDO.ancho + 80;
		const alto = (s.copa.height / s.copa.width) * ancho;
		ctx.drawImage(s.copa, -40, y - alto * 0.8, ancho, alto);
		return;
	}
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = contorno;
	for (let i = 0; i < 18; i++) {
		const x = 20 + azar(i + 400) * (MUNDO.ancho - 40);
		const yy = y - 30 - azar(i + 420) * 230;
		const r = 40 + azar(i + 440) * 35;
		ctx.fillStyle = LILAS[i % 3];
		ctx.beginPath();
		ctx.arc(x, yy, r, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
	ctx.fillStyle = ESTRELLA;
	for (let i = 0; i < 14; i++) {
		ctx.globalAlpha = 0.7;
		pluma(ctx, 30 + azar(i + 470) * 300, y - 40 - azar(i + 480) * 220, 3, 0);
	}
	ctx.globalAlpha = 1;
}

function copaDelante(ctx, r, aPantalla) {
	if (ARTE_COPA) return;
	const y = aPantalla(r.y);
	const izq = r.x - r.ancho / 2, der = r.x + r.ancho / 2;
	ctx.lineWidth = 2.5;
	ctx.strokeStyle = contorno;
	ctx.fillStyle = '#9c6a3a';
	ctx.beginPath();
	ctx.moveTo(izq, y);
	ctx.lineTo(der, y);
	ctx.quadraticCurveTo(der, y + 34, r.x, y + 36);
	ctx.quadraticCurveTo(izq, y + 34, izq, y);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
	ctx.strokeStyle = '#6d4424';
	ctx.lineWidth = 2;
	for (let i = 0; i < 9; i++) {
		ctx.beginPath();
		ctx.moveTo(izq + 10 + i * 32, y + 4);
		ctx.quadraticCurveTo(izq + 26 + i * 32, y + 22, izq + 46 + i * 32, y + 6);
		ctx.stroke();
	}
}

let mirando = 1;

function regina(ctx, s, e, aPantalla, t) {
	if (Math.abs(e.vx) > 15) mirando = Math.sign(e.vx);
	const espejo = mirando < 0;
	const x = e.x, y = aPantalla(e.y);
	if (e.invulnerable > 0 && Math.floor(t * 10) % 2 && e.triste <= 0) return;
	if (e.triste > 0) return sprite(ctx, s.regina[REGINA.triste.sheet], 0, REGINA.triste.ancla, x, y, REGINA.escala, espejo);
	if (!e.apoyo) {
		const a = REGINA.saltar;
		return sprite(ctx, s.regina[a.sheet], a.cuadros[e.vy > 0 ? 0 : 1], a.ancla, x, y, REGINA.escala, espejo);
	}
	if (Math.abs(e.vx) > 20) {
		const a = Math.abs(e.vx) > PERSONAJE.velocidad * 0.6 ? REGINA.correr : REGINA.caminar;
		const sheet = s.regina[a.sheet];
		return sprite(ctx, sheet, cuadroDe(sheet, t), a.ancla, x, y, REGINA.escala, espejo);
	}
	sprite(ctx, s.regina[REGINA.quieta.sheet], 0, REGINA.quieta.ancla, x, y, REGINA.escala);
}

/** Regina caminando (sin control) en el final, hacia donde la va a buscar el Rocanón. */
export function reginaCaminando(ctx, s, x, y, t, dir) {
	const sheet = s.regina.caminar;
	sprite(ctx, sheet, cuadroDe(sheet, t), REGINA.caminar.ancla, x, y, REGINA.escala, dir < 0);
}

// El final: el Rocanón baja, se abrazan, Regina se sube y se van volando
function final(ctx, s, f, aPantalla, t) {
	const y = aPantalla(f.y);
	const R = s.rocanon;
	if (f.fase === 'camina') return reginaCaminando(ctx, s, f.x, y, t, Math.sign(f.destino - f.x) || 1);
	if (f.fase === 'baja') {
		sprite(ctx, s.regina.frente, 0, REGINA.quieta.ancla, f.x, y, REGINA.escala);
		return sprite(ctx, R.volando, cuadroDe(R.volando, t), [0.5, 0.6], f.rx, aPantalla(f.ry), ROCANON.escala, true);
	}
	if (f.fase === 'abrazo' || f.fase === 'subida') {
		const nombre = f.fase === 'abrazo' ? 'abrazo' : 'subiendo';
		sprite(ctx, R[nombre], 0, ROCANON.escena.ancla[nombre], f.x, y, ROCANON.escena.escala);
		if (f.fase === 'abrazo') corazones(ctx, f.x + 20, y - 70, f.t);
		return;
	}
	sprite(ctx, R.con_regina, cuadroDe(R.con_regina, t), [0.5, 0.6], f.rx, aPantalla(f.ry), ROCANON.escalaMontada);
}

function corazones(ctx, x, y, t) {
	ctx.fillStyle = CORAZON;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 1.5;
	ctx.font = '18px sans-serif';
	ctx.textAlign = 'center';
	for (let i = 0; i < 4; i++) {
		const k = (t * 0.6 + i / 4) % 1;
		ctx.globalAlpha = 1 - k;
		const cx = x + Math.sin((k + i) * 5) * 16, cy = y - k * 70;
		ctx.strokeText('♥', cx, cy);
		ctx.fillText('♥', cx, cy);
	}
	ctx.globalAlpha = 1;
}

function cajas(ctx, e, aPantalla) {
	ctx.lineWidth = 1;
	for (const r of e.ramas) {
		if (r.cae) continue;
		const y = aPantalla(r.y);
		ctx.fillStyle = 'rgba(255, 120, 180, 0.35)';
		ctx.fillRect(r.x - r.ancho / 2 - PIES / 2, y - 2, r.ancho + PIES, 4);
		ctx.fillStyle = 'red';
		ctx.fillRect(r.x - r.ancho / 2, y - 1, r.ancho, 2);
	}
	ctx.strokeStyle = 'red';
	ctx.strokeRect(e.x - PERSONAJE.ancho / 2, aPantalla(e.y) - PERSONAJE.alto, PERSONAJE.ancho, PERSONAJE.alto);
	ctx.fillStyle = 'red';
	ctx.fillRect(e.x - PIES / 2, aPantalla(e.y) - 2, PIES, 2);
}

/**
 * Dibuja el cuadro. `e`: la partida (o null en el menú); `final`: la escena de la copa, si está pasando;
 * `t`: segundos (para lo que se mueve solo, como las nubes).
 */
export function dibujar(ctx, vista, preparar, s, e, { verCajas = false, final: escena = null, t = 0 } = {}) {
	const camara = e ? e.camara : -PERSONAJE.abajo;
	const mo = momento(e ? metros(e) : 0);
	const aPantalla = (y) => MUNDO.alto - (y - camara);
	// Afuera de la columna (con la pantalla acostada) también va el cielo
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	cielo(ctx, ctx.canvas.height, ctx.canvas.width, mo);
	preparar(ctx);
	const ancho = MUNDO.ancho;
	const lado = vista.offX / vista.escala;
	ctx.save();
	ctx.translate(-lado, 0);
	estrellas(ctx, { ancho: ancho + lado * 2, alto: MUNDO.alto }, camara, mo, t);
	nubes(ctx, { ancho: ancho + lado * 2, alto: MUNDO.alto }, camara, mo, t, false);
	ctx.restore();
	copaAtras(ctx, s, aPantalla);
	tronco(ctx, s, aPantalla, camara);
	nubes(ctx, { ancho, alto: MUNDO.alto }, camara, mo, t, true);
	piso(ctx, aPantalla, ancho);
	if (!e) return;
	// De abajo hacia arriba: el follaje de una rama no tapa la de arriba
	const conPunta = new Set(e.ramas.map((r) => r.padre).filter(Boolean));
	const visibles = e.ramas.filter((r) => !r.piso && aPantalla(r.y) > -160 && aPantalla(r.y) < MUNDO.alto + 160).sort((a, b) => a.y - b.y);
	for (const r of visibles) {
		if (r.tipo === 'copa') copaDelante(ctx, r, aPantalla);
		else if (r.tipo === 'hoja') hoja(ctx, r, aPantalla);
		else if (r.tipo === 'ramita') rama(ctx, r, aPantalla, t);
		else ramaDibujada(ctx, s, r, aPantalla, t, conPunta.has(r));
	}
	if (escena) final(ctx, s, escena, aPantalla, t);
	else regina(ctx, s, e, aPantalla, t);
	if (verCajas) cajas(ctx, e, aPantalla);
}
