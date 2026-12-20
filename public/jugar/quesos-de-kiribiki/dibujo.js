// Dibujo de Los quesos de Kiribiki en el canvas, en unidades del mundo (360 × 640). Los dibujos salen de
// temp/kiribiki/ (scripts/sprites-kiribiki.mjs); la máquina, la mugre y los efectos se dibujan en código.
// Las migas son las de Keimy (../comun/img/migas/), oscurecidas: lo sucio va en grises y marrones, para no
// confundirlo con un queso.
import { MUNDO, BOLSO, MAQUINA, QUESOS, IMAN } from './config.js';
import { esQueso, avisando, kilos, quesosQueVienen } from './reglas.js';
import { paleta, letra } from '../comun/estetica.js';

const { contorno, oro, fuego, resaltado, arcoirisRojo } = paleta();
const TAU = Math.PI * 2;

// El fondo (el tambo, apaisado) ocupa el alto del mundo; el juego vertical ve el medio
const FONDO = { anchoOriginal: 2688, altoOriginal: 1512 };
export const ANCHO_FONDO = (MUNDO.alto * FONDO.anchoOriginal) / FONDO.altoOriginal;
export const X0_FONDO = MUNDO.ancho / 2 - ANCHO_FONDO / 2;
const enFondo = (px, py) => ({ x: X0_FONDO + (px / FONDO.anchoOriginal) * ANCHO_FONDO, y: (py / FONDO.altoOriginal) * MUNDO.alto });
// El botón rojo de la izquierda (sobre el tanque) y el estante de arriba de todo, que en el dibujo está vacío
export const BOTON = enFondo(293, 1080);
const ESTANTE = { y: 181, lugares: [82, 140, 218, 276] };

// Kiribiki: unidades del mundo por píxel del dibujo, dónde está la boca del bolso y dónde el cuerpo (en fracción)
const KIRIBIKI = { escala: 0.45, boca: { x: 0.835, y: 0.45 }, cuerpoTriste: 0.48, tiemblaHasta: 1.1 };

// Colores del dibujo (propios de este juego, no son tokens)
const QUESO = '#f7c843';
const CHOCOLATE = '#5b2f17';
const BARRO = '#6b4a2b';
const BARRO_OSCURO = '#4e3520';
const MAQUINA_CUERPO = '#c9633b';
const MAQUINA_METAL = '#8f8a9c';

const ARCHIVOS = ['fondo', 'kiribiki-queso', 'kiribiki-perdio', 'telarana', 'gruyere', 'sardo', 'mardelplata', 'roquefort'];
const img = {};
let migas = [];
let chocolate = null;
// Para pantallas más altas que el dibujo: el color de arriba (ladrillos) y el de abajo (piso)
let bordes = { arriba: '#8a5a48', abajo: '#cfc6b8' };

function cargar(src) {
	return new Promise((listo, error) => {
		const i = new Image();
		i.onload = () => listo(i);
		i.onerror = () => error(new Error(`No se pudo cargar ${src}`));
		i.src = src;
	});
}

function lienzoDe(i) {
	const c = document.createElement('canvas');
	c.width = i.naturalWidth;
	c.height = i.naturalHeight;
	const g = c.getContext('2d');
	g.drawImage(i, 0, 0);
	return [c, g];
}

// Las migas de Keimy son amarillas (de queso): acá se tiñen de gris marrón
function oscurecer(i) {
	const [c, g] = lienzoDe(i);
	g.globalCompositeOperation = 'source-atop';
	g.fillStyle = 'rgba(92, 78, 64, 0.72)';
	g.fillRect(0, 0, c.width, c.height);
	return c;
}

// El gruyere del cuento: el mismo gruyere, con cobertura de chocolate
function conChocolate(i) {
	const [c, g] = lienzoDe(i);
	const { width: w, height: h } = c;
	g.globalCompositeOperation = 'source-atop';
	g.fillStyle = CHOCOLATE;
	g.globalAlpha = 0.9;
	g.beginPath();
	g.moveTo(0, 0);
	g.lineTo(w, 0);
	g.lineTo(w, h * 0.42);
	for (let k = 6; k > 0; k--) {
		const x = ((k - 1) / 6) * w;
		g.quadraticCurveTo(x + w / 12, h * (k % 2 ? 0.66 : 0.44), x, h * 0.44);
	}
	g.closePath();
	g.fill();
	return c;
}

export async function cargarDibujos() {
	const lista = await Promise.all(ARCHIVOS.map((n) => cargar(`img/${n}.webp`)));
	ARCHIVOS.forEach((n, k) => (img[n] = lista[k]));
	migas = (await Promise.all(Array.from({ length: 8 }, (_, k) => cargar(`/jugar/comun/img/migas/miga_${k + 1}.webp`)))).map(oscurecer);
	chocolate = conChocolate(img.gruyere);
	bordes = { arriba: promedio(img.fondo, 0, 0.03), abajo: promedio(img.fondo, 0.97, 1) };
}

// El color promedio de una franja horizontal del dibujo (entre dos fracciones del alto)
function promedio(i, desde, hasta) {
	const c = document.createElement('canvas');
	c.width = c.height = 1;
	const g = c.getContext('2d');
	g.drawImage(i, 0, i.naturalHeight * desde, i.naturalWidth, i.naturalHeight * (hasta - desde), 0, 0, 1, 1);
	const [r, v, a] = g.getImageData(0, 0, 1, 1).data;
	return `rgb(${r}, ${v}, ${a})`;
}

function trazo(ctx, relleno, dibujarCamino, ancho = 3) {
	ctx.beginPath();
	dibujarCamino();
	if (relleno) {
		ctx.fillStyle = relleno;
		ctx.fill();
	}
	ctx.lineWidth = ancho;
	ctx.strokeStyle = contorno;
	ctx.stroke();
}

function circulo(ctx, x, y, r, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.arc(x, y, r, 0, TAU);
	ctx.fill();
}

// Estrella de cuatro puntas (las plumas del Rocanón)
function estrella(ctx, x, y, r, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const d = i % 2 ? r * 0.3 : r;
		ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
	}
	ctx.fill();
}

// —— El tambo ——

function fondo(ctx) {
	// Si la pantalla es más alta que el dibujo, arriba y abajo siguen con su color
	ctx.fillStyle = bordes.arriba;
	ctx.fillRect(X0_FONDO, -MUNDO.alto, ANCHO_FONDO, MUNDO.alto + 1);
	ctx.fillStyle = bordes.abajo;
	ctx.fillRect(X0_FONDO, MUNDO.alto - 1, ANCHO_FONDO, MUNDO.alto);
	ctx.drawImage(img.fondo, X0_FONDO, 0, ANCHO_FONDO, MUNDO.alto);
	// Un velo claro: el tambo está lleno de quesos pintados y lo que cae tiene que resaltar
	ctx.fillStyle = 'rgba(255, 250, 240, 0.3)';
	ctx.fillRect(X0_FONDO, -MUNDO.alto, ANCHO_FONDO, MUNDO.alto * 3);
}

// Lo que va a caer espera en el estante de arriba
function estante(ctx, e) {
	const vienen = quesosQueVienen(e).slice(0, ESTANTE.lugares.length);
	vienen.forEach((tipo, k) => queso(ctx, tipo, ESTANTE.lugares[k], ESTANTE.y, 0.8, true));
}

function manchas(ctx, lista) {
	for (const m of lista) {
		const color = m.tipo === 'chocolate' ? CHOCOLATE : QUESO;
		ctx.globalAlpha = Math.max(0, Math.min(1, m.vida / 2));
		trazo(ctx, color, () => ctx.ellipse(m.x, MUNDO.piso + 3, m.r * 1.2, m.r * 0.3, 0, 0, TAU), 2);
		circulo(ctx, m.x - m.r * 1.4, MUNDO.piso + 1, 2.5, color);
		circulo(ctx, m.x + m.r * 1.5, MUNDO.piso + 2, 2, color);
	}
	ctx.globalAlpha = 1;
}

// —— La máquina, colgada de la viga ——

function maquina(ctx, e, ef, t) {
	const aviso = e && !e.terminado && avisando(e);
	const temblor = aviso ? Math.sin(t * 70) * 2 : 0;
	const x = (e ? e.maquina.x : MUNDO.ancho / 2) + temblor;
	const y = MAQUINA.y;
	const anda = e && !e.terminado;

	for (const dx of [-24, 24]) {
		trazo(ctx, MAQUINA_METAL, () => ctx.arc(x + dx, y - 46, 8, 0, TAU), 2.5);
		const giro = anda ? e.maquina.x / 8 : 0;
		ctx.beginPath();
		ctx.moveTo(x + dx + Math.cos(giro) * 6, y - 46 + Math.sin(giro) * 6);
		ctx.lineTo(x + dx - Math.cos(giro) * 6, y - 46 - Math.sin(giro) * 6);
		ctx.stroke();
	}

	// Vapor al subir de nivel, por los costados
	for (let i = 0; i < 3 && ef.vapor > 0; i++) {
		const sale = (1.2 - ef.vapor) * 60 + i * 14;
		ctx.globalAlpha = Math.min(1, ef.vapor) * 0.85;
		for (const lado of [-1, 1]) {
			trazo(ctx, '#ffffff', () => ctx.arc(x + lado * (44 + sale), y - 24 - sale * 0.3 + Math.sin(t * 4 + i) * 3, 6 + i * 3, 0, TAU), 2);
		}
	}
	ctx.globalAlpha = 1;

	trazo(ctx, MAQUINA_METAL, () => {
		ctx.moveTo(x - 18, y - 12);
		ctx.lineTo(x + 18, y - 12);
		ctx.lineTo(x + 12, y);
		ctx.lineTo(x - 12, y);
		ctx.closePath();
	});
	trazo(ctx, MAQUINA_CUERPO, () => ctx.roundRect(x - 40, y - 42, 80, 32, 12));
	trazo(ctx, '#fff7e3', () => ctx.arc(x - 12, y - 26, 9, 0, TAU), 2.5);
	circulo(ctx, x - 12, y - 24, 5, QUESO);
	// Luz: titila antes de soltar algo grande
	const prendida = aviso && Math.floor(t * 10) % 2 === 0;
	trazo(ctx, prendida ? arcoirisRojo : '#7a3b2a', () => ctx.arc(x + 14, y - 26, 6, 0, TAU), 2.5);
	if (prendida) estrella(ctx, x + 14, y - 26, 13, resaltado);
}

// —— Lo que cae ——

// Un queso centrado en (x, y), o con la base en y (`apoyado`, en el estante)
function queso(ctx, tipo, x, y, escala = 1, apoyado = false, t = 0) {
	const dibujo = tipo === 'chocolate' ? chocolate : img[tipo];
	const ancho = QUESOS[tipo].radio * 2.6 * escala;
	const alto = (ancho * dibujo.height) / dibujo.width;
	ctx.drawImage(dibujo, x - ancho / 2, apoyado ? y - alto : y - alto / 2, ancho, alto);
	if (tipo === 'chocolate' && !apoyado) {
		const brillo = 1 + Math.sin(t * 9) * 0.3;
		estrella(ctx, x + ancho * 0.55, y - alto * 0.6, 7 * brillo, oro);
		estrella(ctx, x - ancho * 0.6, y + alto * 0.4, 5 / brillo, resaltado);
	}
}

function mugre(ctx, x, y, r) {
	trazo(ctx, BARRO, () => {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * TAU;
			ctx.moveTo(x + Math.cos(a) * r * 0.45 + r * 0.55, y + Math.sin(a) * r * 0.45);
			ctx.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.55, 0, TAU);
		}
	}, 2.5);
	circulo(ctx, x - r * 0.3, y - r * 0.1, r * 0.22, BARRO_OSCURO);
	circulo(ctx, x + r * 0.35, y + r * 0.25, r * 0.16, BARRO_OSCURO);
	trazo(ctx, BARRO, () => ctx.ellipse(x + r * 0.2, y + r * 1.05, r * 0.16, r * 0.25, 0, 0, TAU), 2);
}

// Un puñado de migas que se abre en el aire
function punado(ctx, c) {
	for (let i = 0; i < 8; i++) {
		const a = (i / 8) * TAU + c.fase * TAU;
		const d = c.r * (i % 2 ? 0.85 : 0.45);
		const lado = 10 + ((i * 7) % 4);
		ctx.save();
		ctx.translate(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.7);
		ctx.rotate(a + c.edad * 2);
		ctx.drawImage(migas[i], -lado / 2, -lado / 2, lado, lado);
		ctx.restore();
	}
}

// La telaraña es de hilos finos: se dibuja dos veces sobre una sombra gris, para que se vea al caer
function telarana(ctx, x, y, r) {
	const lado = r * 3.2;
	ctx.fillStyle = 'rgba(80, 76, 92, 0.28)';
	ctx.beginPath();
	ctx.arc(x, y, lado * 0.4, 0, TAU);
	ctx.fill();
	ctx.drawImage(img.telarana, x - lado / 2, y - lado / 2, lado, lado);
	ctx.drawImage(img.telarana, x - lado / 2, y - lado / 2, lado, lado);
	// La arañita
	circulo(ctx, x, y, 4, contorno);
	circulo(ctx, x - 1.4, y - 1, 1.1, '#ffffff');
	circulo(ctx, x + 1.4, y - 1, 1.1, '#ffffff');
}

// Con el imán, los quesos que van a entrar se ven yendo hacia el bolso (el modelo los cuenta al cruzar la boca)
function tirado(e, c) {
	if (e.iman <= 0 || !esQueso(c) || c.y >= BOLSO.y || Math.abs(c.x - e.x) >= IMAN.alcance) return c.x;
	const k = Math.max(0, (c.y - MAQUINA.y) / (BOLSO.y - MAQUINA.y));
	return c.x + (e.x - c.x) * k * k;
}

function cosa(ctx, e, c, t) {
	if (esQueso(c)) queso(ctx, c.tipo, tirado(e, c), c.y, 1, false, t);
	else if (c.tipo === 'mugre') mugre(ctx, c.x, c.y, c.r);
	else if (c.tipo === 'migas') punado(ctx, c);
	else telarana(ctx, c.x, c.y, c.r);
}

// —— Kiribiki ——

// El dibujo mira a la derecha; para la izquierda se espeja alrededor de `x`
function espejado(ctx, x, f, dibujar) {
	ctx.save();
	ctx.translate(x, 0);
	ctx.scale(f, 1);
	dibujar();
	ctx.restore();
}

function kiribiki(ctx, e, ef, t) {
	const f = ef.mira;
	if (e.invulnerable > 0 && !e.terminado && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.45;

	if (e.terminado) {
		const d = img['kiribiki-perdio'];
		const ancho = d.naturalWidth * KIRIBIKI.escala;
		const alto = d.naturalHeight * KIRIBIKI.escala;
		espejado(ctx, e.x, f, () => ctx.drawImage(d, -ancho * KIRIBIKI.cuerpoTriste, MUNDO.piso + 2 - alto, ancho, alto));
		ctx.globalAlpha = 1;
		return;
	}

	const d = img['kiribiki-queso'];
	const ancho = d.naturalWidth * KIRIBIKI.escala;
	const alto = d.naturalHeight * KIRIBIKI.escala;
	// Un solo dibujo: al caminar se hamaca un poco; con asco, se sacude
	const salto = Math.abs(Math.sin(ef.andar / 9)) * 4;
	const giro = Math.sin(ef.andar / 9) * 0.03;
	const sacude = e.manchado > KIRIBIKI.tiemblaHasta ? Math.sin(t * 60) * 2 : 0;
	const arriba = BOLSO.y - alto * KIRIBIKI.boca.y - salto;
	espejado(ctx, e.x + sacude, f, () => {
		ctx.rotate(giro);
		ctx.drawImage(d, -ancho * KIRIBIKI.boca.x, arriba, ancho, alto);
	});
	ctx.globalAlpha = 1;
	if (e.manchado > 0) {
		ctx.globalAlpha = Math.min(1, e.manchado * 2);
		circulo(ctx, e.x - 8, BOLSO.y + 14 - salto, 6, BARRO);
		circulo(ctx, e.x + 7, BOLSO.y + 22 - salto, 5, BARRO);
		circulo(ctx, e.x + 12, BOLSO.y + 9 - salto, 3.5, BARRO_OSCURO);
		ctx.globalAlpha = 1;
	}
	if (e.iman > 0) {
		ctx.globalAlpha = Math.min(1, e.iman) * (0.5 + Math.sin(t * 12) * 0.2);
		ctx.strokeStyle = oro;
		ctx.lineWidth = 4;
		for (const k of [1, 1.5]) {
			ctx.beginPath();
			ctx.ellipse(e.x, BOLSO.y - salto, (BOLSO.ancho / 2) * k + 6, 12 * k, 0, Math.PI, 0);
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
	}
}

function textos(ctx, lista) {
	ctx.font = letra('titulo', 18);
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	for (const p of lista) {
		ctx.globalAlpha = Math.min(1, p.vida * 2);
		const y = p.y - (1 - p.vida) * 50;
		ctx.lineWidth = 4;
		ctx.strokeStyle = contorno;
		ctx.strokeText(p.texto, p.x, y);
		ctx.fillStyle = p.color;
		ctx.fillText(p.texto, p.x, y);
	}
	ctx.globalAlpha = 1;
}

// —— La intro: el tambo a oscuras ——

function oscuridad(ctx, ef, t) {
	if (ef.oscuro <= 0) return;
	ctx.fillStyle = `rgba(12, 10, 24, ${ef.oscuro * 0.9})`;
	ctx.fillRect(X0_FONDO - MUNDO.ancho, -MUNDO.alto, ANCHO_FONDO + MUNDO.ancho * 2, MUNDO.alto * 3);
	if (ef.ojos) {
		const parpadeo = Math.floor(t * 2.3) % 7 === 0 ? 0.2 : 1;
		for (const dx of [-7, 7]) {
			ctx.fillStyle = '#ffffff';
			ctx.beginPath();
			ctx.ellipse(ef.ojos.x + dx, ef.ojos.y, 4, 5.5 * parpadeo, 0, 0, TAU);
			ctx.fill();
			circulo(ctx, ef.ojos.x + dx + 1.5, ef.ojos.y, 2, contorno);
		}
	}
	// El botón rojo brilla en la oscuridad
	if (ef.boton) {
		const pulso = 1 + Math.sin(t * 5) * 0.15;
		const g = ctx.createRadialGradient(BOTON.x, BOTON.y, 2, BOTON.x, BOTON.y, 34 * pulso);
		g.addColorStop(0, 'rgba(255, 90, 60, 0.95)');
		g.addColorStop(0.35, 'rgba(229, 56, 59, 0.55)');
		g.addColorStop(1, 'rgba(229, 56, 59, 0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(BOTON.x, BOTON.y, 34 * pulso, 0, TAU);
		ctx.fill();
	}
}

// El texto que flota al atrapar un queso
export const textoDePeso = (tipo) => `+${kilos(QUESOS[tipo].gramos).replace(',0', '')} kg`;

// `ef`: lo que es solo del dibujo (manchas, textos, vapor, destello, oscuridad, ojitos, hacia dónde mira).
// `camara`: cuánto se corre la vista en x (la intro mira el botón rojo y después va hasta los estantes).
export function dibujar(ctx, e, ef, t, camara = 0) {
	ctx.translate(-camara, 0);
	fondo(ctx);
	if (e) estante(ctx, e);
	// La partida puede ser más ancha que el mundo de 360: va centrada
	const dx = e ? (MUNDO.ancho - e.ancho) / 2 : 0;
	ctx.translate(dx, 0);
	manchas(ctx, ef.manchas);
	maquina(ctx, e, ef, t);
	if (e) {
		for (const c of e.pasaron) cosa(ctx, e, c, t);
		for (const c of e.cosas) cosa(ctx, e, c, t);
		kiribiki(ctx, e, ef, t);
	}
	textos(ctx, ef.textos);
	ctx.translate(-dx, 0);
	oscuridad(ctx, ef, t);
	if (ef.destello > 0) {
		ctx.globalAlpha = ef.destello * 0.9;
		ctx.fillStyle = BARRO;
		ctx.fillRect(X0_FONDO, -MUNDO.alto, ANCHO_FONDO, MUNDO.alto * 3);
		ctx.globalAlpha = 1;
	}
}
