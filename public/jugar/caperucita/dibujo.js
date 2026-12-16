// Dibujo del mundo en el canvas. Lo que se repite (cielo, colinas, textura del piso) se pre-dibuja
// una vez en canvas aparte; en cada cuadro solo se copian pedazos.
import { MUNDO, PERSONAJE, ROCANON } from './config.js';
import { ALTO_PINCHO, ANCHO_PINCHO, GROSOR_PLATAFORMA } from './mundo.js';

const CONTORNO = '#3b2a14';
const ABAJO = 2000; // el piso se dibuja "hasta el fondo" para pantallas verticales

function lienzo(w, h) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

// Colinas que se repiten cada `ancho` unidades (la curva cierra igual en los dos bordes)
function capaColinas(ancho, alto, base, amplitud, ondas, relleno, borde) {
	const c = lienzo(ancho, alto);
	const g = c.getContext('2d');
	g.beginPath();
	g.moveTo(0, alto);
	for (let x = 0; x <= ancho; x += 4) {
		const t = (x / ancho) * Math.PI * 2;
		const y = base - amplitud * (0.6 * Math.sin(t * ondas[0]) + 0.4 * Math.sin(t * ondas[1] + 1.3)) ** 2;
		g.lineTo(x, y);
	}
	g.lineTo(ancho, alto);
	g.closePath();
	g.fillStyle = relleno;
	g.fill();
	g.lineWidth = 3;
	g.strokeStyle = borde;
	g.stroke();
	return c;
}

function capaNubes(ancho, alto) {
	const c = lienzo(ancho, alto);
	const g = c.getContext('2d');
	g.fillStyle = 'rgba(255,255,255,.85)';
	const nubes = [[80, 60, 1], [330, 100, 0.7], [560, 45, 0.9], [820, 90, 0.6]];
	for (const [x, y, s] of nubes) nube(g, x, y, 90 * s, 30 * s);
	return c;
}

function nube(g, x, y, w, h) {
	g.beginPath();
	g.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
	g.ellipse(x - w * 0.28, y + h * 0.1, w * 0.3, h * 0.42, 0, 0, Math.PI * 2);
	g.ellipse(x + w * 0.3, y + h * 0.08, w * 0.32, h * 0.45, 0, 0, Math.PI * 2);
	g.ellipse(x + w * 0.05, y - h * 0.3, w * 0.28, h * 0.5, 0, 0, Math.PI * 2);
	g.fill();
}

function texturaPiso() {
	const c = lienzo(64, 64);
	const g = c.getContext('2d');
	g.fillStyle = '#a0704a';
	g.fillRect(0, 0, 64, 64);
	g.fillStyle = '#8d5f3c';
	for (const [x, y, r] of [[10, 14, 4], [40, 8, 3], [28, 36, 5], [54, 46, 3], [8, 52, 3]]) {
		g.beginPath();
		g.ellipse(x, y, r * 1.4, r, 0, 0, Math.PI * 2);
		g.fill();
	}
	return c;
}

export function crearDibujo(ctx, recursos) {
	const capas = {
		nubes: capaNubes(1000, 160),
		lejos: capaColinas(1200, 260, 200, 90, [2, 3], '#c9b3e6', '#a98bcf'),
		cerca: capaColinas(900, 220, 150, 70, [3, 5], '#9fcf86', '#6f9e58'),
	};
	const patronPiso = ctx.createPattern(texturaPiso(), 'repeat');
	let cielo = null;

	function fondo(camX, vista) {
		// Cielo en coordenadas de pantalla (cubre todo, también arriba/abajo del mundo en vertical)
		const { ancho, alto, top } = vista;
		if (!cielo || cielo.clave !== top + ',' + alto) {
			cielo = ctx.createLinearGradient(0, top, 0, top + alto);
			cielo.addColorStop(0, '#a98bd6');
			cielo.addColorStop(0.55, '#e9dcf7');
			cielo.addColorStop(1, '#fbeedd');
			cielo.clave = top + ',' + alto;
		}
		ctx.fillStyle = cielo;
		ctx.fillRect(-10, top - 10, ancho + 20, alto + 20);
		repetir(capas.nubes, camX * 0.08, 10, ancho);
		repetir(capas.lejos, camX * 0.2, MUNDO.pisoY - 220, ancho);
		repetir(capas.cerca, camX * 0.45, MUNDO.pisoY - 150, ancho);
	}

	function repetir(img, desplazamiento, y, ancho) {
		const w = img.width;
		let x = -(((desplazamiento % w) + w) % w);
		for (; x < ancho; x += w) ctx.drawImage(img, Math.floor(x), y);
	}

	function piso(mundo, camX, ancho) {
		const x0 = camX - 20, x1 = camX + ancho + 20;
		// Tramos de piso entre pozos
		// (los pozos se generan en orden, así que ya vienen ordenados por x)
		let desde = x0;
		ctx.save();
		ctx.translate(-camX, 0);
		for (const p of mundo.pozos) {
			if (p.x1 <= x0 || p.x0 >= x1) continue;
			bloquePiso(desde, p.x0, camX);
			desde = p.x1;
		}
		bloquePiso(desde, x1, camX);
		ctx.restore();
	}

	function bloquePiso(a, b, camX) {
		if (b - a < 1) return;
		const y = MUNDO.pisoY;
		ctx.fillStyle = patronPiso;
		ctx.fillRect(a, y, b - a, ABAJO);
		// pasto
		ctx.fillStyle = '#7cc35a';
		ctx.fillRect(a, y - 4, b - a, 14);
		ctx.fillStyle = '#5ea442';
		ctx.fillRect(a, y + 8, b - a, 3);
		ctx.strokeStyle = CONTORNO;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(a, ABAJO);
		ctx.lineTo(a, y - 4);
		ctx.lineTo(b, y - 4);
		ctx.lineTo(b, ABAJO);
		ctx.stroke();
	}

	function pinchos(mundo, camX, ancho) {
		ctx.save();
		ctx.translate(-camX, 0);
		ctx.lineJoin = 'round';
		for (const p of mundo.pinchos) {
			if (p.x > camX + ancho + 40 || p.x + p.ancho < camX - 40) continue;
			const n = Math.round(p.ancho / ANCHO_PINCHO) * 2;
			const w = p.ancho / n;
			ctx.beginPath();
			for (let i = 0; i < n; i++) {
				const x = p.x + i * w;
				ctx.moveTo(x, MUNDO.pisoY - 2);
				ctx.lineTo(x + w / 2, MUNDO.pisoY - ALTO_PINCHO);
				ctx.lineTo(x + w, MUNDO.pisoY - 2);
			}
			ctx.fillStyle = '#b8b2c4';
			ctx.fill();
			ctx.strokeStyle = CONTORNO;
			ctx.lineWidth = 2.5;
			ctx.stroke();
		}
		ctx.restore();
	}

	function plataformas(mundo, camX, ancho) {
		ctx.save();
		ctx.translate(-camX, 0);
		for (const p of mundo.plataformas) {
			if (p.x > camX + ancho + 20 || p.x + p.ancho < camX - 20) continue;
			if (p.nube) {
				ctx.fillStyle = '#fff';
				ctx.strokeStyle = '#a98bcf';
				ctx.lineWidth = 3;
				for (let x = p.x + 20; x < p.x + p.ancho; x += 40) {
					ctx.beginPath();
					ctx.ellipse(x, p.y + 8, 26, 14, 0, 0, Math.PI * 2);
					ctx.fill();
					ctx.stroke();
				}
				ctx.fillRect(p.x + 10, p.y + 2, p.ancho - 20, 14);
				continue;
			}
			redondeado(p.x, p.y - 2, p.ancho, GROSOR_PLATAFORMA, 8);
			ctx.fillStyle = patronPiso;
			ctx.fill();
			ctx.fillStyle = '#7cc35a';
			ctx.fillRect(p.x + 2, p.y - 1, p.ancho - 4, 7);
			ctx.strokeStyle = CONTORNO;
			ctx.lineWidth = 3;
			redondeado(p.x, p.y - 2, p.ancho, GROSOR_PLATAFORMA, 8);
			ctx.stroke();
		}
		ctx.restore();
	}

	function redondeado(x, y, w, h, r) {
		ctx.beginPath();
		ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
	}

	function objetos(mundo, camX, ancho, t) {
		for (const o of mundo.objetos) {
			if (o.tomado || o.x < camX - 40 || o.x > camX + ancho + 40) continue;
			const x = o.x - camX;
			const y = o.y + Math.sin(t * 3 + o.fase) * 3;
			if (o.tipo === 'flor') {
				const img = recursos.flores[o.color];
				ctx.drawImage(img, x - 16, y - 24, 32, 48);
			} else if (o.tipo === 'tela') {
				const img = recursos.objetos.tela.img;
				ctx.save();
				ctx.translate(x, y);
				ctx.rotate(Math.sin(t * 2 + o.fase) * 0.15);
				ctx.drawImage(img, -24, -17, 48, 34);
				ctx.restore();
			} else if (o.tipo === 'corazon') {
				const s = 1 + Math.sin(t * 6 + o.fase) * 0.08;
				corazon(x, y, 13 * s);
			} else if (o.tipo === 'pluma') {
				const img = recursos.objetos.pluma.img;
				ctx.save();
				ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.2;
				ctx.fillStyle = '#fff6c8';
				ctx.beginPath();
				ctx.arc(x, y, 40, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
				ctx.save();
				ctx.translate(x, y);
				ctx.rotate(Math.sin(t * 2) * 0.2);
				ctx.drawImage(img, -28, -35, 56, 70);
				ctx.restore();
			}
		}
	}

	function corazon(x, y, r) {
		ctx.beginPath();
		ctx.moveTo(x, y + r * 0.9);
		ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.4, x, y - r * 0.5);
		ctx.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.6, y - r * 0.1, x, y + r * 0.9);
		ctx.fillStyle = '#e5383b';
		ctx.fill();
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = CONTORNO;
		ctx.stroke();
		ctx.fillStyle = 'rgba(255,255,255,.7)';
		ctx.beginPath();
		ctx.ellipse(x - r * 0.45, y - r * 0.45, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
		ctx.fill();
	}

	// Dibuja un cuadro de un sheet con su ancla en (x, y).
	function sprite(fuente, sheet, cuadro, ancla, x, y, escala, espejo = false) {
		const w = sheet.ancho * escala, h = sheet.alto * escala;
		ctx.save();
		ctx.translate(x, y);
		if (espejo) ctx.scale(-1, 1);
		ctx.drawImage(fuente, cuadro * sheet.ancho, 0, sheet.ancho, sheet.alto, -ancla[0] * w, -ancla[1] * h, w, h);
		ctx.restore();
	}

	function candela(c, camX) {
		const anim = PERSONAJE.animaciones[c.anim];
		const sheet = recursos.candela[anim.sheet];
		const fuente = c.caperuza == null ? sheet.img : recursos.tinte(sheet, c.caperuza);
		const esc = PERSONAJE.escala * (c.escala || 1);
		sprite(fuente, sheet, c.cuadro, anim.ancla, c.x - camX, c.y + (c.saltito || 0), esc);
	}

	function rocanon(r, camX, t) {
		const sheet = recursos.rocanon.volando;
		const cuadro = Math.floor(t * sheet.fps) % sheet.cuadros;
		sprite(sheet.img, sheet, cuadro, [0.5, 0.6], r.x - camX, r.y, ROCANON.escala, true);
	}

	function particulas(lista, camX) {
		for (const p of lista) {
			ctx.globalAlpha = Math.max(0, p.vida / p.vidaMax);
			ctx.fillStyle = p.color;
			if (p.forma === 'corazon') {
				corazon(p.x - camX, p.y, p.r);
			} else {
				ctx.beginPath();
				estrella(p.x - camX, p.y, p.r, p.giro);
				ctx.fill();
			}
		}
		ctx.globalAlpha = 1;
	}

	function estrella(x, y, r, giro) {
		for (let i = 0; i < 8; i++) {
			const a = giro + (i * Math.PI) / 4;
			const rr = i % 2 ? r * 0.4 : r;
			ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
		}
		ctx.closePath();
	}

	function cajas(mundo, c, camX) {
		// Modo debug: cajas de choque
		ctx.save();
		ctx.translate(-camX, 0);
		ctx.strokeStyle = 'red';
		ctx.lineWidth = 1;
		const b = c.caja();
		ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
		ctx.strokeStyle = 'blue';
		for (const p of mundo.pinchos) ctx.strokeRect(p.x + 4, MUNDO.pisoY - ALTO_PINCHO + 6, p.ancho - 8, ALTO_PINCHO - 6);
		ctx.restore();
	}

	return { fondo, piso, pinchos, plataformas, objetos, candela, rocanon, particulas, cajas };
}
