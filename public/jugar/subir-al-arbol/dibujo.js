// Dibujo de Subir al Árbol en unidades del mundo (360 de ancho, ver comun/lienzo.js). La altura del modelo crece
// hacia arriba; en pantalla, hacia abajo. Sofía, el tronco, las ramas, la nube y la copa son dibujos (img/, ver
// scripts/sprites-sofia.mjs, sprites-arbol.mjs y sprites-rama.mjs); el cielo y las plumas se dibujan acá.
import { MUNDO, PERSONAJE, ETAPAS, TIPOS, TRONCO } from './config.js';
import { etapaDe, metros, PIES, ALTURA_COPA } from './reglas.js';
import { paleta } from '../comun/estetica.js';

const { contorno } = paleta();

// Sofía: los dibujos van a 2 px por unidad (parada mide ~75 unidades). Las poses sentadas, un poco más chicas.
const SOFIA = { escala: 0.5, sentada: 0.42, poses: ['parada', 'salta', 'herida', 'duerme', 'despierta', 'pluma'] };
// La copa, medida sobre el dibujo: el nido (donde termina el árbol) a `nido` del alto y `centro` del ancho; el
// tronco del dibujo ocupa `tronco` del ancho, y se lo hace coincidir con el del juego.
const COPA_ARTE = { nido: 0.558, centro: 0.506, tronco: 0.235 };
// La nube, medida sobre el dibujo: lo dibujado ocupa `ancho` del ancho de la imagen y se pisa a `superficie` del alto
const NUBE_ARTE = { ancho: 0.762, superficie: 0.25 };

// Colores del escenario, propios de este juego: cielo de arriba y de abajo por etapa
const CIELOS = {
	manana: ['#8fcbea', '#e4f4fb'],
	tarde: ['#f2a36b', '#fde3c3'],
	noche: ['#1f1b45', '#4e3f84'],
	nubes: ['#17153a', '#3d3373'],
	espacio: ['#07061a', '#1f1b45'],
};
const TRANSICION = 60; // metros en los que un cielo pasa al siguiente
const PASTO = ['#5aa04a', '#3e7a35'];
const NUBE = '#cfc6f0';
const ESTRELLA = '#fff6c8';
const PLUMA = ['#ffd27a', '#f08a24', '#c2410c']; // la pluma naranja del dibujo de Sofía

function cargarImagen(src) {
	return new Promise((listo, error) => {
		const img = new Image();
		img.onload = () => listo(img);
		img.onerror = () => error(new Error(`No se pudo cargar ${src}`));
		img.src = src;
	});
}

const aqui = (ruta) => new URL(ruta, import.meta.url).href;

/** Sofía, el tronco, las ramas, la nube y la copa. */
export async function cargarSprites() {
	const [sofia, tronco, troncoBase, rama, ramaRota, ramaDatos, nube, copa] = await Promise.all([
		Promise.all(SOFIA.poses.map((p) => cargarImagen(aqui(`./img/sofia/${p}.webp`)))).then((imgs) => Object.fromEntries(SOFIA.poses.map((p, i) => [p, imgs[i]]))),
		cargarImagen(aqui('./img/tronco.webp')),
		cargarImagen(aqui('./img/tronco-base.webp')),
		cargarImagen(aqui('./img/rama.webp')),
		cargarImagen(aqui('./img/rama-rota.webp')),
		fetch(aqui('./img/rama.json')).then((r) => r.json()),
		cargarImagen(aqui('./img/nube.webp')),
		cargarImagen(aqui('./img/copa.webp')),
	]);
	return { sofia, tronco, troncoBase, rama, ramaRota, ramaDatos, nube, copa };
}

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

function nubeDeFondo(ctx, x, y, tam) {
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
			nubeDeFondo(ctx, delante ? MUNDO.ancho / 2 + (x - v.ancho / 2) * 0.4 : x, y, c.tam * (0.8 + azar(c.sem + i + 20) * 0.4));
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
	// Termina en el nido: más arriba, solo la copa
	ctx.save();
	ctx.beginPath();
	const tope = Math.max(0, aPantalla(ALTURA_COPA));
	ctx.rect(x, tope, ancho, MUNDO.alto - tope);
	ctx.clip();
	for (let y = desde; y < Math.min(camara + MUNDO.alto, ALTURA_COPA); y += alto) {
		ctx.drawImage(s.tronco, x, aPantalla(y + alto), ancho, alto + 0.5);
	}
	ctx.restore();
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

// Las ramas donde se para Sofía son el dibujo de img/rama.webp (scripts/sprites-rama.mjs): nace contra el tronco y
// el lomo, plano, queda en la superficie que se pisa (`superficie` en rama.json). Lo pisable del dibujo (de la base
// hasta `pisableHasta`) mide lo mismo que la rama; lo que sigue (ramitas) asoma más allá de la punta.
// Si lleva una ramita en la punta, la rama y la ramita son las dos partes de img/rama-rota.webp, cortada en la
// rajadura (`quiebre`). Si lleva una nube, el dibujo se corta en la punta para no encimarse.
const BASE_ADENTRO = 0.11; // parte del dibujo que queda sobre el tronco: más que lo que se desvanece (FUNDIDO_BASE en sprites-rama.mjs)
const FINA = 0.8; // la fina, más delgada

// Unidades por ancho de imagen y alto del dibujo de una rama (la ramita usa las de su rama)
function medidas(s, r) {
	const { pisableHasta, quiebre } = s.ramaDatos;
	const conRamita = r.punta?.tipo === 'ramita';
	const escala = r.ancho / ((conRamita ? quiebre : pisableHasta) - BASE_ADENTRO);
	return { escala, alto: (s.rama.height / s.rama.width) * escala * (r.tipo === 'fina' ? FINA : 1) };
}

// Una parte de la imagen (de `desde` a `hasta`, en fracciones del ancho), con `desde` en x = `x0` (hacia afuera)
function tramo(ctx, img, desde, hasta, x0, escala, alto, superficie) {
	const sx = desde * img.width, sw = (hasta - desde) * img.width;
	ctx.drawImage(img, sx, 0, sw, img.height, x0, -superficie * alto, (hasta - desde) * escala, alto);
}

function ramaDibujada(ctx, s, r, aPantalla, t) {
	const { superficie, quiebre } = s.ramaDatos;
	const { escala, alto } = medidas(s, r);
	const base = r.x - (r.lado * r.ancho) / 2;
	const y = aPantalla(r.y) + (r.tipo === 'fina' ? r.golpe * 4 : r.tipo === 'gruesa' ? r.golpe * 1.5 : 0);
	ctx.save();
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
	if (r.punta?.tipo === 'ramita') tramo(ctx, s.ramaRota, 0, quiebre, -BASE_ADENTRO * escala, escala, alto, superficie);
	else {
		if (r.punta) {
			ctx.beginPath();
			ctx.rect(-r.ancho, -alto, r.ancho * 2, alto * 2);
			ctx.clip();
		}
		tramo(ctx, s.rama, 0, 1, -BASE_ADENTRO * escala, escala, alto, superficie);
	}
	ctx.restore();
}

// La ramita: la parte de afuera de la rama quebrada. Al partirse, se cae girando.
function ramita(ctx, s, r, aPantalla) {
	const { superficie, pisableHasta, quiebre } = s.ramaDatos;
	const { alto } = medidas(s, r.padre);
	const escala = r.ancho / (pisableHasta - quiebre);
	const base = r.x - (r.lado * r.ancho) / 2;
	const y = aPantalla(r.y);
	ctx.save();
	if (r.cae) {
		ctx.translate(r.x, y);
		ctx.rotate(r.lado * r.giro * 0.5);
		ctx.translate(-r.x, -y);
	}
	ctx.translate(base, y);
	ctx.scale(r.lado < 0 ? -1 : 1, 1);
	tramo(ctx, s.ramaRota, quiebre, 1, 0, escala, alto, superficie);
	ctx.restore();
}

// La nube: al pisarla se va volviendo invisible y, cuando desaparece, no se dibuja más
function nube(ctx, s, r, aPantalla, t) {
	if (r.cae) return;
	const ancho = (r.ancho + 24) / NUBE_ARTE.ancho;
	const alto = (s.nube.height / s.nube.width) * ancho;
	const pasado = r.pisada === undefined ? 0 : t - r.pisada;
	ctx.globalAlpha = Math.max(0.1, 1 - pasado / TIPOS.nube.desaparece);
	ctx.drawImage(s.nube, r.x - ancho / 2, aPantalla(r.y) - NUBE_ARTE.superficie * alto, ancho, alto);
	ctx.globalAlpha = 1;
}

// La copa del árbol: el dibujo, con el nido a la altura de la copa y su tronco sobre el del juego
function copa(ctx, s, aPantalla) {
	const ancho = TRONCO.ancho / COPA_ARTE.tronco;
	const alto = (s.copa.height / s.copa.width) * ancho;
	const y = aPantalla(ALTURA_COPA) - COPA_ARTE.nido * alto;
	if (y > MUNDO.alto || y + alto < 0) return;
	ctx.drawImage(s.copa, MUNDO.ancho / 2 - COPA_ARTE.centro * ancho, y, ancho, alto);
}

// Pluma que cae: naranja, como la del dibujo de Sofía, con un brillo alrededor
function plumaQueCae(ctx, p, aPantalla, t) {
	const x = p.x, y = aPantalla(p.y);
	ctx.save();
	ctx.translate(x, y);
	ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5 + p.id);
	ctx.fillStyle = ESTRELLA;
	ctx.beginPath();
	ctx.arc(0, 0, 17, 0, Math.PI * 2);
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.rotate(0.6 + Math.sin(p.cayendo * 1.6 + p.fase) * 0.45);
	const g = ctx.createLinearGradient(0, -13, 0, 13);
	g.addColorStop(0, PLUMA[0]);
	g.addColorStop(0.5, PLUMA[1]);
	g.addColorStop(1, PLUMA[2]);
	ctx.fillStyle = g;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.moveTo(0, -14);
	ctx.quadraticCurveTo(8, -6, 5, 6);
	ctx.quadraticCurveTo(2, 11, 0, 12);
	ctx.quadraticCurveTo(-2, 11, -5, 6);
	ctx.quadraticCurveTo(-8, -6, 0, -14);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(0, -11);
	ctx.lineTo(0, 16);
	ctx.stroke();
	ctx.restore();
}

function pose(ctx, s, nombre, x, y, espejo = false) {
	const img = s.sofia[nombre];
	const escala = ['parada', 'salta'].includes(nombre) ? SOFIA.escala : SOFIA.sentada;
	const w = img.width * escala, h = img.height * escala;
	ctx.save();
	ctx.translate(x, y);
	if (espejo) ctx.scale(-1, 1);
	ctx.drawImage(img, -w / 2, -h, w, h);
	ctx.restore();
}

let mirando = 1;

// Parada mientras no saltó (o quieta en una rama), saltando en el aire y herida un rato al perder una vida
function sofia(ctx, s, e, aPantalla, t) {
	if (Math.abs(e.vx) > 15) mirando = Math.sign(e.vx);
	const y = aPantalla(e.y);
	if (e.triste > 0) return pose(ctx, s, 'herida', e.x, y + 2, mirando < 0);
	if (e.invulnerable > 0 && Math.floor(t * 10) % 2) return;
	if (!e.apoyo) return pose(ctx, s, 'salta', e.x, y, mirando < 0);
	// Caminando por la rama, un saltito al paso
	const paso = Math.abs(e.vx) > 20 ? Math.abs(Math.sin(t * 14)) * 3 : 0;
	pose(ctx, s, 'parada', e.x, y - paso, mirando < 0);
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
 * Dibuja el cuadro. `e`: la partida (o null en el menú); `escena`: Sofía sentada al pie del árbol ({ pose, x },
 * al empezar y al final, con `sueno: false` cuando ya se despertó y el árbol queda sin ramas); `negro`: cuánto se
 * oscurece todo (0 a 1); `t`: segundos (para lo que se mueve solo, como las nubes).
 */
export function dibujar(ctx, vista, preparar, s, e, { verCajas = false, escena = null, negro = 0, t = 0 } = {}) {
	const despierta = escena && escena.sueno === false;
	const camara = e && !despierta ? e.camara : -PERSONAJE.abajo;
	const mo = momento(e && !despierta ? metros(e) : 0);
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
	tronco(ctx, s, aPantalla, camara);
	copa(ctx, s, aPantalla);
	nubes(ctx, { ancho, alto: MUNDO.alto }, camara, mo, t, true);
	piso(ctx, aPantalla, ancho);
	if (e && !despierta) {
		// De abajo hacia arriba: las ramitas de una rama no tapan la de arriba
		for (const r of e.ramas) if (r.padre) r.padre.punta = r;
		const visibles = e.ramas.filter((r) => !r.piso && r.tipo !== 'copa' && aPantalla(r.y) > -160 && aPantalla(r.y) < MUNDO.alto + 160).sort((a, b) => a.y - b.y);
		for (const r of visibles) {
			if (r.tipo === 'nube') nube(ctx, s, r, aPantalla, e.t);
			else if (r.tipo === 'ramita') ramita(ctx, s, r, aPantalla);
			else ramaDibujada(ctx, s, r, aPantalla, t);
		}
		for (const p of e.plumasEnElAire) if (p.cayendo) plumaQueCae(ctx, p, aPantalla, t);
	}
	if (escena) pose(ctx, s, escena.pose, escena.x, aPantalla(0) + 6);
	else if (e) sofia(ctx, s, e, aPantalla, t);
	if (e && verCajas) cajas(ctx, e, aPantalla);
	if (negro > 0) {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = Math.min(1, negro);
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		ctx.globalAlpha = 1;
	}
}
