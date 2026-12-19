// Dibujo del mundo en el canvas. Lo que se repite (cielo, colinas, textura del piso) se pre-dibuja
// una vez en canvas aparte; en cada cuadro solo se copian pedazos.
import { MUNDO, PERSONAJE, ROCANON, FONDOS, VUELO } from './config.js';
import { ALTO_PINCHO, ANCHO_PINCHO, GROSOR_PLATAFORMA } from './mundo.js';
import { paleta } from '../comun/estetica.js';

const CONTORNO = paleta().contorno;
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
	// Fondo en acuarela del nivel, con fundido al cambiar (día → tarde → noche)
	const cambio = { actual: null, anterior: null, desde: 0 };

	function fondo(camX, vista, nombre, t) {
		const imgs = recursos.fondos;
		if (imgs && imgs[nombre]) {
			if (cambio.actual !== nombre) {
				cambio.anterior = cambio.actual;
				cambio.actual = nombre;
				cambio.desde = t;
			}
			const k = cambio.anterior ? Math.min(1, (t - cambio.desde) / FONDOS.transicion) : 1;
			if (k < 1) capaFondo(imgs[cambio.anterior], camX, vista, 1);
			else cambio.anterior = null;
			capaFondo(imgs[nombre], camX, vista, k);
			return;
		}
		// Sin fondos (no cargaron): cielo y colinas dibujados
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

	// Una acuarela de 360 de alto: ocupa el alto del mundo y se repite a lo ancho, más lenta que el piso.
	// Arriba (pantallas verticales) se rellena con el color del cielo.
	function capaFondo(f, camX, vista, alfa) {
		const { ancho, alto, top } = vista;
		ctx.globalAlpha = alfa;
		const w = f.ancho * (MUNDO.alto / f.alto);
		const x0 = -((((camX * FONDOS.paralaje) % w) + w) % w);
		const arriba = -top + 10; // lo que queda arriba del mundo (pantallas verticales)
		for (let x = x0; x < ancho; x += w) {
			ctx.drawImage(f.img, Math.floor(x), 0, Math.ceil(w) + 1, MUNDO.alto);
			// Arriba: la primera fila de la acuarela estirada, así el color sigue sin costura
			if (arriba > 2) ctx.drawImage(f.img, 0, 0, f.img.width, 3, Math.floor(x), top - 10, Math.ceil(w) + 1, arriba + 1);
		}
		if (arriba > 2) {
			// ...y un degradé hacia el color del cielo, para que no se noten las rayas
			const g = ctx.createLinearGradient(0, top - 10, 0, 0);
			g.addColorStop(0, f.cielo);
			g.addColorStop(0.75, f.cielo.replace('rgb', 'rgba').replace(')', ',.35)'));
			g.addColorStop(1, f.cielo.replace('rgb', 'rgba').replace(')', ',0)'));
			ctx.fillStyle = g;
			ctx.fillRect(-10, top - 10, ancho + 20, arriba);
		}
		ctx.globalAlpha = 1;
		void alto;
	}

	function repetir(img, desplazamiento, y, ancho) {
		const w = img.width;
		let x = -(((desplazamiento % w) + w) % w);
		for (; x < ancho; x += w) ctx.drawImage(img, Math.floor(x), y);
	}

	function piso(mundo, camX, ancho) {
		const x0 = camX - 20, x1 = camX + ancho + 20;
		// Los pozos se generan en orden, así que ya vienen ordenados por x
		let desde = x0;
		ctx.save();
		ctx.translate(-camX, 0);
		for (const p of mundo.pozos) {
			if (p.x1 <= x0 || p.x0 >= x1) continue;
			interiorPozo(p);
			bloquePiso(desde, p.x0, camX);
			desde = p.x1;
		}
		bloquePiso(desde, x1, camX);
		ctx.restore();
	}

	// Adentro del pozo: se oscurece hacia abajo (y tapa lo que queda debajo del fondo en vertical)
	let gradPozo = null;
	function interiorPozo(p) {
		if (!gradPozo) {
			gradPozo = ctx.createLinearGradient(0, MUNDO.pisoY, 0, MUNDO.alto + 40);
			gradPozo.addColorStop(0, 'rgba(59,42,20,0)');
			gradPozo.addColorStop(0.5, 'rgba(59,42,20,.55)');
			gradPozo.addColorStop(1, '#2a1d0e');
		}
		ctx.fillStyle = gradPozo;
		ctx.fillRect(p.x0, MUNDO.pisoY, p.x1 - p.x0, MUNDO.alto + 40 - MUNDO.pisoY);
		ctx.fillStyle = '#2a1d0e';
		ctx.fillRect(p.x0, MUNDO.alto + 40, p.x1 - p.x0, ABAJO);
	}

	function bloquePiso(a, b, camX) {
		if (b - a < 1) return;
		const y = MUNDO.pisoY;
		ctx.fillStyle = patronPiso;
		ctx.fillRect(a, y, b - a, ABAJO);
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
			const n = Math.max(1, Math.round(p.ancho / ANCHO_PINCHO)) * 2;
			const w = p.ancho / n;
			// Hacia arriba (en el piso o arriba de una viga) o hacia abajo (colgando de una viga, en el vuelo)
			const s = p.abajo ? -1 : 1;
			ctx.beginPath();
			for (let i = 0; i < n; i++) {
				const x = p.x + i * w;
				ctx.moveTo(x, p.y - 2 * s);
				ctx.lineTo(x + w / 2, p.y - ALTO_PINCHO * s);
				ctx.lineTo(x + w, p.y - 2 * s);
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
				const h = 46, w = (h * img.width) / img.height;
				ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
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
			} else if (o.tipo === 'poder') {
				// Flor de fuego: con un halo que cambia de color
				const img = recursos.objetos.flor_fuego.img;
				ctx.save();
				ctx.globalAlpha = 0.45;
				ctx.fillStyle = `hsl(${(t * 200) % 360} 90% 65%)`;
				ctx.beginPath();
				ctx.arc(x, y, 30 + Math.sin(t * 8) * 4, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
				ctx.drawImage(img, x - 20, y - 30, 40, 60);
			} else if (o.tipo === 'pluma') {
				const img = recursos.objetos.pluma.img;
				ctx.save();
				ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.2;
				ctx.fillStyle = paleta().resaltado;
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
		const img = recursos.objetos.corazon?.img;
		if (img) {
			const w = r * 2.6, h = (w * img.height) / img.width;
			ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
			return;
		}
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

	function sprite(fuente, sheet, cuadro, ancla, x, y, escala, espejo = false) {
		const w = sheet.ancho * escala, h = sheet.alto * escala;
		ctx.save();
		ctx.translate(x, y);
		if (espejo) ctx.scale(-1, 1);
		ctx.drawImage(fuente, cuadro * sheet.ancho, 0, sheet.ancho, sheet.alto, -ancla[0] * w, -ancla[1] * h, w, h);
		ctx.restore();
	}

	function regina(c, camX) {
		if (c.poder > 0) auraDeFuego(c.x - camX, c.y - 45, 62, c.tAnim);
		const anim = PERSONAJE.animaciones[c.anim];
		const sheet = recursos.regina[anim.sheet];
		const fuente = c.caperuza == null ? sheet.img : recursos.tinte(sheet, c.caperuza);
		const esc = PERSONAJE.escala * (c.escala || 1);
		ctx.save();
		if (c.poder > 0) contornoDeFuego(c.tAnim);
		sprite(fuente, sheet, c.cuadro, anim.ancla, c.x - camX, c.y + (c.saltito || 0), esc);
		ctx.restore();
	}

	// Flor de fuego: aura de colores que late, con destellos que giran alrededor de Regina
	function auraDeFuego(x, y, radio, t) {
		const r = radio * (1.25 + 0.12 * Math.sin(t * 12));
		const matiz = (t * 300) % 360;
		ctx.save();
		ctx.globalCompositeOperation = 'lighter';
		const g = ctx.createRadialGradient(x, y, radio * 0.15, x, y, r);
		g.addColorStop(0, `hsla(${matiz}, 100%, 80%, .9)`);
		g.addColorStop(0.5, `hsla(${(matiz + 60) % 360}, 100%, 65%, .55)`);
		g.addColorStop(1, `hsla(${(matiz + 120) % 360}, 100%, 60%, 0)`);
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
		for (let i = 0; i < 6; i++) {
			const a = t * 3 + (i * Math.PI) / 3;
			const d = r * 0.8;
			const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
			const tam = 3 + 2 * Math.sin(t * 15 + i);
			ctx.fillStyle = `hsla(${(matiz + i * 60) % 360}, 100%, 85%, .95)`;
			ctx.beginPath();
			ctx.arc(px, py, tam, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
	}

	// Brillo pegado al dibujo (va dentro de un save/restore)
	function contornoDeFuego(t) {
		ctx.shadowColor = `hsl(${(t * 300 + 40) % 360}, 100%, 70%)`;
		ctx.shadowBlur = 14 * ctx.getTransform().a;
	}

	// Volando: Regina abrazada al Rocanón, con su centro (VUELO.ancla) en (c.x, c.y). Se inclina según suba o baje.
	function vuelo(c, camX, t, escala) {
		const sheet = recursos.rocanon.con_regina;
		const fuente = sheet.tintes.get('arcoiris') || sheet.img;
		const x = c.x - camX, y = c.y;
		if (c.poder > 0) auraDeFuego(x, y, 80, t);
		const cuadro = Math.floor(t * sheet.fps) % sheet.cuadros;
		ctx.save();
		if (c.poder > 0) contornoDeFuego(t);
		ctx.translate(x, y);
		ctx.rotate(Math.max(-0.25, Math.min(0.25, (c.vy / VUELO.subida) * 0.18)));
		sprite(fuente, sheet, cuadro, VUELO.ancla, 0, 0, escala);
		ctx.restore();
	}

	// El Rocanón solo (llega desde la derecha: mira a la izquierda) o con Regina arriba (se van a la derecha)
	function rocanon(r, camX, t) {
		const sheet = recursos.rocanon[r.sheet];
		const cuadro = Math.floor(t * sheet.fps) % sheet.cuadros;
		// Con Regina (abrazo, subida, volando juntos): con la caperuza ya multicolor (la pluma)
		const fuente = sheet.tintes.get('arcoiris') || sheet.img;
		const parados = ROCANON.escena.ancla[r.sheet];
		if (parados) {
			// Pies de Regina en (r.x, r.y)
			ctx.globalAlpha = r.alfa ?? 1;
			sprite(fuente, sheet, cuadro, parados, r.x - camX, r.y, ROCANON.escena.escala);
			ctx.globalAlpha = 1;
			return;
		}
		const montada = r.sheet === 'con_regina';
		sprite(fuente, sheet, cuadro, [0.5, 0.6], r.x - camX, r.y, montada ? ROCANON.escalaMontada : ROCANON.escala, !montada);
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
		ctx.save();
		ctx.translate(-camX, 0);
		ctx.strokeStyle = 'red';
		ctx.lineWidth = 1;
		const b = c.caja();
		ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
		ctx.strokeStyle = 'blue';
		for (const p of mundo.pinchos) ctx.strokeRect(p.x + 4, p.abajo ? p.y : p.y - ALTO_PINCHO + 6, p.ancho - 8, ALTO_PINCHO - 6);
		ctx.restore();
	}

	return { fondo, piso, pinchos, plataformas, objetos, regina, vuelo, rocanon, particulas, cajas };
}
