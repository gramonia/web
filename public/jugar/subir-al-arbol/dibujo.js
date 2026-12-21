// Dibujo de Subir al Árbol en unidades del mundo (360 de ancho, ver comun/lienzo.js). La altura del modelo crece
// hacia arriba; en pantalla, hacia abajo. Sofía, el tronco, las ramas, la nube, la copa y el pasto son dibujos
// (img/, ver scripts/sprites-sofia.mjs, sprites-arbol.mjs y sprites-rama.mjs); la pluma que cae es la del Rocanón
// (/img/personajes/rocanon/pluma.webp). En el espacio, el casco, Sofía con el casco puesto y las estrellas fugaces.
// El cielo se dibuja acá.
import { MUNDO, PERSONAJE, ETAPAS, TIPOS, TRONCO, CASCO } from './config.js';
import { etapaDe, metros, PIES, ALTURA_COPA } from './reglas.js';

// Sofía: los dibujos van a 2 px por unidad (parada mide ~75 unidades). Las poses sentadas, un poco más chicas.
const SOFIA = { escala: 0.5, sentada: 0.42, poses: ['parada', 'salta', 'herida', 'duerme', 'despierta', 'pluma', 'casco'], enPie: ['parada', 'salta', 'casco'] };
// La copa, medida sobre el dibujo: el nido (donde termina el árbol) a `nido` del alto y `centro` del ancho; el
// tronco del dibujo ocupa `tronco` del ancho, y se lo hace coincidir con el del juego.
const COPA_ARTE = { nido: 0.558, centro: 0.506, tronco: 0.235 };
// La nube, medida sobre el dibujo: lo dibujado ocupa `ancho` del ancho de la imagen y se pisa a `superficie` del alto
const NUBE_ARTE = { ancho: 0.762, superficie: 0.25 };
// La estrella fugaz, medida sobre el dibujo: la cabeza (donde se toca) en `cabeza` del ancho y del alto; el dibujo
// entero mide `ancho` veces el radio
const ESTRELLA_ARTE = { cabeza: [0.832, 0.274], ancho: 9 };

// Colores del escenario, propios de este juego: cielo de arriba y de abajo por etapa
const CIELOS = {
	manana: ['#8fcbea', '#e4f4fb'],
	tarde: ['#f2a36b', '#fde3c3'],
	noche: ['#1f1b45', '#4e3f84'],
	nubes: ['#17153a', '#3d3373'],
	espacio: ['#07061a', '#1f1b45'],
};
const TRANSICION = 60; // metros en los que un cielo pasa al siguiente
const PASTO_ARTE = { hundido: 4, debajo: '#6b7f45' }; // el borde de arriba, un poco sobre la línea del piso
const NUBE = '#cfc6f0';
const ESTRELLA = '#fff6c8';

function cargarImagen(src) {
	return new Promise((listo, error) => {
		const img = new Image();
		img.onload = () => listo(img);
		img.onerror = () => error(new Error(`No se pudo cargar ${src}`));
		img.src = src;
	});
}

const aqui = (ruta) => new URL(ruta, import.meta.url).href;

/** Sofía, el tronco, las ramas, la nube, la copa, el pasto, la pluma del Rocanón, el casco y la estrella fugaz. */
export async function cargarSprites() {
	const [sofia, tronco, troncoBase, rama, ramaSeca, ramaSecaRota, ramaDatos, nube, copa, pasto, pluma, casco, estrella] = await Promise.all([
		Promise.all(SOFIA.poses.map((p) => cargarImagen(aqui(`./img/sofia/${p}.webp`)))).then((imgs) => Object.fromEntries(SOFIA.poses.map((p, i) => [p, imgs[i]]))),
		cargarImagen(aqui('./img/tronco.webp')),
		cargarImagen(aqui('./img/tronco-base.webp')),
		cargarImagen(aqui('./img/rama.webp')),
		cargarImagen(aqui('./img/rama-seca.webp')),
		cargarImagen(aqui('./img/rama-seca-rota.webp')),
		fetch(aqui('./img/rama.json')).then((r) => r.json()),
		cargarImagen(aqui('./img/nube.webp')),
		cargarImagen(aqui('./img/copa.webp')),
		cargarImagen(aqui('./img/pasto.webp')),
		cargarImagen('/img/personajes/rocanon/pluma.webp'),
		cargarImagen(aqui('./img/casco.webp')),
		cargarImagen(aqui('./img/estrella.webp')),
	]);
	return { sofia, tronco, troncoBase, rama, ramaSeca, ramaSecaRota, ramaDatos, nube, copa, pasto, pluma, casco, estrella };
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

// El pasto (img/pasto.webp, a 2 px por unidad): centrado en el tronco y repetido a los costados, espejado de a uno
// para que los bordes coincidan (con la pantalla acostada se ve más ancho). Debajo, por si la pantalla es más alta.
function piso(ctx, s, aPantalla) {
	const y = aPantalla(0) - PASTO_ARTE.hundido;
	if (y > MUNDO.alto + 10) return;
	const ancho = s.pasto.width / 2, alto = s.pasto.height / 2;
	ctx.fillStyle = PASTO_ARTE.debajo;
	ctx.fillRect(-ancho * 2, y + alto - 1, ancho * 5, MUNDO.alto);
	for (let k = -2; k <= 2; k++) {
		ctx.save();
		ctx.translate(MUNDO.ancho / 2 + k * ancho, y);
		if (k % 2) ctx.scale(-1, 1);
		ctx.drawImage(s.pasto, -ancho / 2, 0, ancho, alto);
		ctx.restore();
	}
}

// Las ramas son dibujos (scripts/sprites-rama.mjs): las comunes, img/rama.webp (con follaje); las secas,
// img/rama-seca.webp. Nacen contra el tronco y el lomo, plano, queda en la superficie que se pisa (`superficie` en
// rama.json). Lo pisable del dibujo (de la base hasta `pisableHasta`) mide lo mismo que la rama; lo que sigue
// (ramitas y follaje) asoma más allá de la punta. Al partirse, la seca pasa a img/rama-seca-rota.webp: el pedazo
// de adentro queda en el tronco y el de afuera (desde `quiebre`) se cae girando.
const BASE_ADENTRO = 0.11; // parte del dibujo que queda sobre el tronco: más que lo que se desvanece (FUNDIDO_BASE en sprites-rama.mjs)
const FINA = 0.8; // la fina, más delgada

// Una parte de la imagen (de `desde` a `hasta`, en fracciones del ancho), con `desde` en x = `x0` (hacia afuera)
function tramo(ctx, img, desde, hasta, x0, escala, alto, superficie) {
	const sx = desde * img.width, sw = (hasta - desde) * img.width;
	ctx.drawImage(img, sx, 0, sw, img.height, x0, -superficie * alto, (hasta - desde) * escala, alto);
}

function ramaDibujada(ctx, s, r, aPantalla, t) {
	const seca = r.tipo === 'seca';
	const img = seca ? (r.cae ? s.ramaSecaRota : s.ramaSeca) : s.rama;
	const { superficie, pisableHasta, quiebre } = s.ramaDatos[seca ? 'seca' : 'comun'];
	const escala = r.ancho / (pisableHasta - BASE_ADENTRO);
	const alto = (img.height / img.width) * escala * (r.tipo === 'fina' ? FINA : 1);
	const base = r.x - (r.lado * r.ancho) / 2;
	const y = aPantalla(r.y) + (r.tipo === 'fina' ? r.golpe * 4 : r.tipo === 'gruesa' ? r.golpe * 1.5 : 0);
	const espejo = r.lado < 0 ? -1 : 1;
	ctx.save();
	if (r.tipo === 'luz') {
		ctx.globalAlpha = 0.3 + 0.15 * Math.sin(t * 3 + r.y);
		ctx.fillStyle = ESTRELLA;
		ctx.beginPath();
		ctx.ellipse(r.x, y, r.ancho / 2 + 14, 22, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.globalAlpha = 1;
	}
	if (!r.cae) {
		ctx.translate(base, y);
		ctx.scale(espejo, 1);
		tramo(ctx, img, 0, 1, -BASE_ADENTRO * escala, escala, alto, superficie);
		return ctx.restore();
	}
	// Partida: el pedazo de adentro sigue en el tronco y el de afuera se cae girando
	ctx.save();
	ctx.translate(base, aPantalla(r.quebrada));
	ctx.scale(espejo, 1);
	tramo(ctx, img, 0, quiebre, -BASE_ADENTRO * escala, escala, alto, superficie);
	ctx.restore();
	const corte = base + espejo * (quiebre - BASE_ADENTRO) * escala;
	ctx.translate(corte, y);
	ctx.rotate(espejo * r.giro * 0.5);
	ctx.scale(espejo, 1);
	tramo(ctx, img, quiebre, 1, 0, escala, alto, superficie);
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

// Pluma que cae: la del Rocanón, meciéndose, con un brillo alrededor
const PLUMA_ALTO = 30; // unidades
function plumaQueCae(ctx, s, p, aPantalla, t) {
	const x = p.x, y = aPantalla(p.y);
	ctx.save();
	ctx.translate(x, y);
	ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5 + p.id);
	ctx.fillStyle = ESTRELLA;
	ctx.beginPath();
	ctx.arc(0, 0, 19, 0, Math.PI * 2);
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.rotate(Math.sin(p.cayendo * 1.6 + p.fase) * 0.45);
	const ancho = (s.pluma.width / s.pluma.height) * PLUMA_ALTO;
	ctx.drawImage(s.pluma, -ancho / 2, -PLUMA_ALTO / 2, ancho, PLUMA_ALTO);
	ctx.restore();
}

// Estrella fugaz: espejada si va a la izquierda, con la cabeza donde se toca
function estrellaFugaz(ctx, s, f, aPantalla, t) {
	const ancho = f.radio * ESTRELLA_ARTE.ancho;
	const alto = (s.estrella.height / s.estrella.width) * ancho;
	ctx.save();
	ctx.translate(f.x, aPantalla(f.y));
	ctx.scale(f.dir, 1);
	ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 9 + f.id);
	ctx.drawImage(s.estrella, -ESTRELLA_ARTE.cabeza[0] * ancho, -ESTRELLA_ARTE.cabeza[1] * alto, ancho, alto);
	ctx.restore();
}

// El casco, esperando en su rama (flota un poquito y brilla) o volando hasta Sofía
function casco(ctx, s, c, aPantalla, t) {
	const ancho = CASCO.radio * 2.3;
	const flota = c.vuela ? 0 : Math.sin(t * 3) * 3 - 4;
	const x = c.x, y = aPantalla(c.y) + flota;
	ctx.save();
	ctx.globalAlpha = 0.3 + 0.12 * Math.sin(t * 4);
	ctx.fillStyle = ESTRELLA;
	ctx.beginPath();
	ctx.arc(x, y, ancho * 0.7, 0, Math.PI * 2);
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.drawImage(s.casco, x - ancho / 2, y - ancho / 2, ancho, ancho);
	ctx.restore();
}

function pose(ctx, s, nombre, x, y, espejo = false) {
	const img = s.sofia[nombre];
	const escala = SOFIA.enPie.includes(nombre) ? SOFIA.escala : SOFIA.sentada;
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
	// Con el casco puesto, el mismo dibujo parada y en el aire
	const conCasco = e.casco?.puesto;
	if (!e.apoyo) return pose(ctx, s, conCasco ? 'casco' : 'salta', e.x, y, mirando < 0);
	// Caminando por la rama, un saltito al paso
	const paso = Math.abs(e.vx) > 20 ? Math.abs(Math.sin(t * 14)) * 3 : 0;
	pose(ctx, s, conCasco ? 'casco' : 'parada', e.x, y - paso, mirando < 0);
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
	// Las estrellas fugaces cruzan el cielo, lejos: detrás del tronco
	if (e && !despierta) for (const f of e.estrellas) if (f.vuela !== undefined) estrellaFugaz(ctx, s, f, aPantalla, t);
	tronco(ctx, s, aPantalla, camara);
	copa(ctx, s, aPantalla);
	nubes(ctx, { ancho, alto: MUNDO.alto }, camara, mo, t, true);
	piso(ctx, s, aPantalla);
	if (e && !despierta) {
		// De abajo hacia arriba: las ramitas de una rama no tapan la de arriba
		const visibles = e.ramas.filter((r) => !r.piso && r.tipo !== 'copa' && aPantalla(r.y) > -160 && aPantalla(r.y) < MUNDO.alto + 160).sort((a, b) => a.y - b.y);
		for (const r of visibles) {
			if (r.tipo === 'nube') nube(ctx, s, r, aPantalla, e.t);
			else ramaDibujada(ctx, s, r, aPantalla, t);
		}
		for (const p of e.plumasEnElAire) if (p.cayendo) plumaQueCae(ctx, s, p, aPantalla, t);
		if (e.casco && !e.casco.puesto) casco(ctx, s, e.casco, aPantalla, t);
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
