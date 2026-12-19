// La mugre de cada pieza se pinta en un lienzo aparte: cada celda es un punto difuso con la opacidad de sus capas
// (así se ve suave, no cuadriculada), y esa máscara se rellena con la textura de la mugre o con el dibujo
// <objeto>_<pieza>_mugre.webp (o el `imagenMugre` de la pieza) si existe. Solo se vuelve a pintar la pieza que cambió.
import { CELDA, COLORES_MUGRE, MUGRES } from './config.js';
import { celdas, capasDe, aLaVista } from './limpieza.js';
import { montada } from './piezas.js';
import { imagen } from './imagenes.js';
import { trazarForma } from './dibujo.js';
import { caja } from './formas.js';

// Estas no usan el dibujo de mugre de la pieza: el desteñido es la tela lavada en gris; lo mojado, gotas, y lo opaco,
// un velo
const SIN_DIBUJO = ['destenido', 'mojado', 'opaco'];

const RESOLUCION = 3;
const capas = new Map(); // `${objeto}/${pieza}` → { lienzo, sucio }
let punto = null;
const texturas = new Map();

function puntoDifuso() {
	if (punto) return punto;
	punto = document.createElement('canvas');
	punto.width = punto.height = 64;
	const c = punto.getContext('2d');
	const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
	g.addColorStop(0, 'rgba(0,0,0,1)');
	g.addColorStop(0.55, 'rgba(0,0,0,.85)');
	g.addColorStop(1, 'rgba(0,0,0,0)');
	c.fillStyle = g;
	c.fillRect(0, 0, 64, 64);
	return punto;
}

function azarFijo(semilla) {
	let s = semilla;
	return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function textura(mugre) {
	if (texturas.has(mugre)) return texturas.get(mugre);
	const t = document.createElement('canvas');
	t.width = t.height = 96;
	const c = t.getContext('2d');
	const { base, grano } = COLORES_MUGRE[mugre];
	const r = azarFijo(Object.keys(MUGRES).indexOf(mugre) * 97 + 13);
	c.fillStyle = base;
	c.fillRect(0, 0, 96, 96);
	c.fillStyle = grano;
	c.strokeStyle = grano;
	if (mugre === 'destenido') {
		// Gris liso: tapa el color de la tela y donde se limpia vuelve el rojo
	} else if (mugre === 'opaco') {
		c.clearRect(0, 0, 96, 96);
		c.fillStyle = base;
		c.globalAlpha = 0.55;
		c.fillRect(0, 0, 96, 96);
		c.globalAlpha = 0.5;
		c.lineWidth = 3;
		for (let i = 0; i < 6; i++) {
			const y = r() * 96;
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(96, y + (r() - 0.5) * 30);
			c.stroke();
		}
	} else if (mugre === 'mojado') {
		c.fillStyle = 'rgba(255,255,255,0)';
		c.clearRect(0, 0, 96, 96);
		for (let i = 0; i < 16; i++) {
			const x = r() * 96, y = r() * 96, tam = 2.5 + r() * 4;
			c.globalAlpha = 0.75;
			c.fillStyle = base;
			c.beginPath();
			c.ellipse(x, y, tam * 0.8, tam, 0, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = grano;
			c.beginPath();
			c.arc(x - tam * 0.3, y - tam * 0.4, tam * 0.3, 0, Math.PI * 2);
			c.fill();
		}
	} else if (mugre === 'hojas') {
		for (let i = 0; i < 12; i++) {
			c.globalAlpha = 0.9;
			c.fillStyle = r() > 0.5 ? base : grano;
			c.save();
			c.translate(r() * 96, r() * 96);
			c.rotate(r() * Math.PI);
			c.beginPath();
			c.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		}
	} else if (mugre === 'telarana') {
		c.fillStyle = 'rgba(255,255,255,.35)';
		c.fillRect(0, 0, 96, 96);
		c.lineWidth = 1.2;
		for (let i = 0; i < 12; i++) {
			c.beginPath();
			c.moveTo(48, 48);
			c.lineTo(48 + Math.cos(i * 0.52) * 70, 48 + Math.sin(i * 0.52) * 70);
			c.stroke();
		}
		for (let rr = 8; rr < 70; rr += 11) {
			c.beginPath();
			c.arc(48, 48, rr, 0, Math.PI * 2);
			c.stroke();
		}
	} else if (mugre === 'migas') {
		for (let i = 0; i < 40; i++) c.fillRect(r() * 96, r() * 96, 2 + r() * 4, 2 + r() * 3);
	} else if (mugre === 'pegajosa' || mugre === 'cera' || mugre === 'grasa') {
		for (let i = 0; i < 14; i++) {
			c.globalAlpha = 0.5;
			c.beginPath();
			c.arc(r() * 96, r() * 96, 4 + r() * 10, 0, Math.PI * 2);
			c.fill();
		}
		c.globalAlpha = 0.6;
		c.fillStyle = '#fff';
		for (let i = 0; i < 8; i++) {
			c.beginPath();
			c.ellipse(r() * 96, r() * 96, 3, 1.5, -0.6, 0, Math.PI * 2);
			c.fill();
		}
	} else {
		for (let i = 0; i < 260; i++) {
			c.globalAlpha = 0.3 + r() * 0.5;
			c.fillRect(r() * 96, r() * 96, 1 + r() * 2.5, 1 + r() * 2.5);
		}
	}
	texturas.set(mugre, t);
	return t;
}

const clave = (objeto, pieza) => `${objeto.id}/${pieza.id}`;

export function olvidar() {
	capas.clear();
}

let mascara = null;

function pintar(c, estado, objeto, pieza, suelta) {
	const ancho = objeto.ancho * RESOLUCION, alto = objeto.alto * RESOLUCION;
	c.clearRect(0, 0, ancho, alto);
	mascara ??= document.createElement('canvas');
	if (mascara.width !== ancho || mascara.height !== alto) Object.assign(mascara, { width: ancho, height: alto });
	const m = mascara.getContext('2d');
	const dot = puntoDifuso();
	const lado = CELDA * 2.3 * RESOLUCION;
	// El dibujo de mugre de la pieza: del lienzo entero del objeto, o solo de la pieza (`dibujoMugre`, en su caja)
	const recortado = pieza.dibujoMugre ? imagen(pieza.dibujoMugre) : null;
	const mugrePropia = recortado ?? (pieza.dibujoMugre ? null : imagen(pieza.imagenMugre ?? `objetos/${objeto.dibujos ?? objeto.id}_${pieza.id}_mugre`));
	const enCaja = recortado ? caja(pieza.forma) : { x: 0, y: 0, ancho: objeto.ancho, alto: objeto.alto };
	for (const mancha of pieza.manchas) {
		if (!suelta && mancha.debajoDe && montada(estado, mancha.debajoDe)) continue;
		if (!aLaVista(estado, pieza, mancha)) continue;
		const quedan = estado.piezas[pieza.id].manchas[mancha.id];
		if (!quedan.some((n) => n > 0)) continue;
		m.globalCompositeOperation = 'source-over';
		m.clearRect(0, 0, ancho, alto);
		const total = capasDe(mancha);
		celdas(pieza, mancha).forEach(([x, y], i) => {
			if (quedan[i] <= 0) return;
			m.globalAlpha = Math.min(1, (quedan[i] / total) * 1.1) * (mancha.intensidad ?? 1);
			m.drawImage(dot, x * RESOLUCION - lado / 2, y * RESOLUCION - lado / 2, lado, lado);
		});
		m.globalAlpha = 1;
		m.globalCompositeOperation = 'source-in';
		if (mugrePropia && !SIN_DIBUJO.includes(mancha.mugre)) m.drawImage(mugrePropia, enCaja.x * RESOLUCION, enCaja.y * RESOLUCION, enCaja.ancho * RESOLUCION, enCaja.alto * RESOLUCION);
		else {
			m.fillStyle = m.createPattern(textura(mancha.mugre), 'repeat');
			m.fillRect(0, 0, ancho, alto);
		}
		c.drawImage(mascara, 0, 0);
	}
	c.globalCompositeOperation = 'destination-in';
	// Si la pieza es un dibujo entero (la vajilla), la mugre queda solo sobre lo dibujado, no sobre la mesa
	const silueta = pieza.dibujoEntero ? imagen(pieza.dibujo) : null;
	if (silueta) {
		const cj = caja(pieza.forma);
		c.drawImage(silueta, cj.x * RESOLUCION, cj.y * RESOLUCION, cj.ancho * RESOLUCION, cj.alto * RESOLUCION);
	} else {
		c.save();
		c.scale(RESOLUCION, RESOLUCION);
		trazarForma(c, pieza.forma);
		c.fill('evenodd');
		c.restore();
	}
	c.globalCompositeOperation = 'source-over';
}

export function dibujarMugre(ctx, estado, objeto, pieza, suelta = false) {
	if (!pieza.manchas.length) return;
	const k = clave(objeto, pieza) + (suelta ? '#suelta' : '');
	let capa = capas.get(k);
	if (!capa) {
		const lienzo = document.createElement('canvas');
		lienzo.width = objeto.ancho * RESOLUCION;
		lienzo.height = objeto.alto * RESOLUCION;
		capa = { lienzo, sucio: true };
		capas.set(k, capa);
	}
	if (capa.sucio) {
		pintar(capa.lienzo.getContext('2d'), estado, objeto, pieza, suelta);
		capa.sucio = false;
	}
	ctx.drawImage(capa.lienzo, 0, 0, objeto.ancho, objeto.alto);
}

export function marcarSucia(objeto, piezaId) {
	for (const [k, capa] of capas) if (k === `${objeto.id}/${piezaId}` || k === `${objeto.id}/${piezaId}#suelta`) capa.sucio = true;
}

export function marcarTodo() {
	for (const capa of capas.values()) capa.sucio = true;
}
