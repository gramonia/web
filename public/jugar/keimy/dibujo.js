// Figuras provisorias dibujadas por código. Cada una usa su archivo de img/ si existe (ver img/README.md).
import { imagen, cuadroDe, cuadros } from './imagenes.js';
import { caja } from './formas.js';
import { GARRITA, FRENTE, ADENTRO, HERRAMIENTAS } from './config.js';
import { CLIENTES } from './catalogo.js';
import { paleta } from '../comun/estetica.js';

export const CONTORNO = paleta().contorno;
const BLANCO = '#fffdf8';
const NEGRO = '#2a2a33';

export function trazarForma(ctx, f) {
	ctx.beginPath();
	switch (f.tipo) {
		case 'rect':
			ctx.roundRect(f.x, f.y, f.ancho, f.alto, f.radio ?? 0);
			break;
		case 'elipse':
			ctx.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI * 2);
			break;
		case 'marco':
			ctx.roundRect(f.x, f.y, f.ancho, f.alto, f.radio);
			ctx.roundRect(f.x + f.borde, f.y + f.borde, f.ancho - 2 * f.borde, f.alto - 2 * f.borde, Math.max(0, f.radio - f.borde));
			break;
		case 'puntos':
			for (const [x, y, r] of f.puntos) {
				ctx.moveTo(x + r, y);
				ctx.arc(x, y, r, 0, Math.PI * 2);
			}
			break;
	}
}

const ESTILOS = {
	teclas(ctx, p) {
		const f = p.forma;
		const n = 9;
		const ancho = (f.ancho - 8) / n;
		for (let i = 0; i < n; i++) {
			ctx.fillStyle = '#ffffff';
			ctx.strokeStyle = '#b9b0a0';
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.roundRect(f.x + 4 + i * ancho + 1.5, f.y + 3, ancho - 3, f.alto - 7, 4);
			ctx.fill();
			ctx.stroke();
			ctx.fillStyle = '#e7dfd0';
			ctx.fillRect(f.x + 4 + i * ancho + 3, f.y + f.alto - 9, ancho - 6, 3);
		}
	},
	pantalla(ctx, p) {
		const f = p.forma;
		const g = ctx.createLinearGradient(f.x, f.y, f.x + f.ancho, f.y + f.alto);
		g.addColorStop(0, '#2b4a6b');
		g.addColorStop(1, '#14202e');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.roundRect(f.x, f.y, f.ancho, f.alto, f.radio);
		ctx.fill();
		ctx.fillStyle = 'rgba(255,255,255,.12)';
		ctx.beginPath();
		ctx.moveTo(f.x + 10, f.y);
		ctx.lineTo(f.x + 60, f.y);
		ctx.lineTo(f.x + 10, f.y + 90);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = '#4fb8ec';
		for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
			ctx.beginPath();
			ctx.roundRect(f.x + 16 + i * 36, f.y + 20 + j * 40, 24, 24, 7);
			ctx.fill();
		}
	},
	cajita(ctx, p) {
		const f = p.forma;
		ctx.fillStyle = '#5b3418';
		ctx.fillRect(f.x + 16, f.y + 4, f.ancho - 32, 22);
		ctx.strokeStyle = 'rgba(59,42,20,.35)';
		ctx.lineWidth = 2;
		for (let y = f.y + 40; y < f.y + f.alto - 10; y += 24) {
			ctx.beginPath();
			ctx.moveTo(f.x + 8, y);
			ctx.lineTo(f.x + f.ancho - 8, y);
			ctx.stroke();
		}
		ctx.fillStyle = '#f6b73c';
		ctx.beginPath();
		ctx.arc(f.x + f.ancho / 2, f.y + 80, 10, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		// La llave para dar cuerda (la zona LLAVE del catálogo): una mariposa dorada
		const kx = f.x + 168, ky = f.y + 38;
		ctx.fillStyle = '#e0a526';
		ctx.strokeStyle = '#3b2a14';
		ctx.lineWidth = 1.5;
		for (const lado of [-1, 1]) {
			ctx.beginPath();
			ctx.ellipse(kx + lado * 8, ky, 7, 9, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
		}
		ctx.beginPath();
		ctx.arc(kx, ky, 3.5, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	},
	tapa(ctx, p) {
		const f = p.forma;
		ctx.fillStyle = '#f6b73c';
		ctx.beginPath();
		ctx.arc(f.x + f.ancho / 2, f.y + f.alto / 2, 8, 0, Math.PI * 2);
		ctx.fill();
	},
	tecla(ctx, p) {
		const f = p.forma;
		ctx.fillStyle = 'rgba(255,255,255,.45)';
		ctx.beginPath();
		ctx.roundRect(f.x + 2.5, f.y + 1.5, f.ancho - 5, f.alto - 6, 2);
		ctx.fill();
	},
	carcasaTeclado(ctx, p) {
		ctx.fillStyle = '#8a5a3c';
		for (const h of p.huecos) {
			ctx.beginPath();
			ctx.roundRect(h.x + 1, h.y + 1, h.ancho - 2, h.alto - 3, 2);
			ctx.fill();
		}
	},
	tornillo(ctx, p) {
		const { x, y, rx } = p.forma;
		ctx.strokeStyle = '#5b5f6a';
		ctx.lineWidth = 1.6;
		ctx.beginPath();
		ctx.moveTo(x - rx * 0.6, y);
		ctx.lineTo(x + rx * 0.6, y);
		ctx.moveTo(x, y - rx * 0.6);
		ctx.lineTo(x, y + rx * 0.6);
		ctx.stroke();
	},
	caperuza(ctx, p) {
		const f = p.forma;
		ctx.fillStyle = 'rgba(255,255,255,.85)';
		for (let y = f.y + 30; y < f.y + f.alto - 10; y += 34) {
			for (let x = f.x + 24 + ((y / 34) % 2) * 17; x < f.x + f.ancho - 10; x += 34) {
				ctx.beginPath();
				ctx.arc(x, y, 6, 0, Math.PI * 2);
				ctx.fill();
			}
		}
		ctx.strokeStyle = 'rgba(120,20,20,.5)';
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.ellipse(f.x + f.ancho / 2, f.y + 70, 58, 46, 0, Math.PI * 0.1, Math.PI * 0.9);
		ctx.stroke();
	},
	bailarina(ctx, p) {
		const { x, y } = p.forma;
		ctx.fillStyle = '#fbe3d2';
		ctx.beginPath();
		ctx.arc(x, y - 22, 8, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#ffffff';
		ctx.beginPath();
		ctx.ellipse(x, y + 4, 20, 7, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = '#fbe3d2';
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(x - 3, y + 8);
		ctx.lineTo(x - 4, y + 30);
		ctx.moveTo(x + 3, y + 8);
		ctx.lineTo(x + 8, y + 28);
		ctx.stroke();
	},
};

// Estira el dibujo a lo ancho por el medio y deja las puntas como están: una tecla larga no se deforma
function estirarPorElMedio(ctx, img, x, y, ancho, alto) {
	const puntaOrigen = Math.min(img.width / 2, img.height * 0.45);
	const punta = Math.min(ancho / 2, (puntaOrigen * alto) / img.height);
	ctx.drawImage(img, 0, 0, puntaOrigen, img.height, x, y, punta, alto);
	ctx.drawImage(img, puntaOrigen, 0, img.width - 2 * puntaOrigen, img.height, x + punta, y, ancho - 2 * punta, alto);
	ctx.drawImage(img, img.width - puntaOrigen, 0, puntaOrigen, img.height, x + ancho - punta, y, punta, alto);
}

// En coordenadas del objeto. Usa el dibujo de la pieza si existe: `dibujo` (solo la pieza) o `imagen`
// (img/objetos/<objeto>_<pieza>.webp por defecto, del lienzo del objeto entero).
// `estado`: el de la pieza en la limpieza (para dibujarla rota: <dibujos>_<pieza>_rota.webp o una rajadura).
export function dibujarPieza(ctx, objeto, pieza, estado = null) {
	if (pieza.dibujoSuelta && estado && !estado.montada && piezaSuelta(ctx, pieza, estado)) return;
	const rota = estado?.rota && !estado.guardada ? imagen(`objetos/${objeto.dibujos ?? objeto.id}_${pieza.id}_rota`) : null;
	if (rota) {
		ctx.drawImage(rota, 0, 0, objeto.ancho, objeto.alto);
		return;
	}
	const propio = pieza.dibujo ? imagen(pieza.dibujo) : null;
	if (propio) {
		const c = caja(pieza.forma);
		if (pieza.dibujoEntero) ctx.drawImage(propio, c.x, c.y, c.ancho, c.alto);
		else estirarPorElMedio(ctx, propio, c.x, c.y, c.ancho, c.alto);
		return;
	}
	const img = imagen(pieza.imagen ?? `objetos/${objeto.dibujos ?? objeto.id}_${pieza.id}`);
	if (img) {
		ctx.drawImage(img, 0, 0, objeto.ancho, objeto.alto);
		if (seVeRota(pieza, estado)) rajadura(ctx, pieza);
		return;
	}
	trazarForma(ctx, pieza.forma);
	ctx.fillStyle = pieza.color;
	ctx.fill('evenodd');
	ctx.save();
	ctx.clip('evenodd');
	ESTILOS[pieza.estilo]?.(ctx, pieza);
	ctx.restore();
	trazarForma(ctx, pieza.forma);
	ctx.lineWidth = Math.min(3, caja(pieza.forma).ancho / 12);
	ctx.strokeStyle = CONTORNO;
	ctx.stroke();
	if (seVeRota(pieza, estado)) rajadura(ctx, pieza);
	if (pieza.etiqueta) etiqueta(ctx, pieza);
}

// Fuera del objeto, con su propio dibujo (`dibujoSuelta`, y `_rota` mientras le falte arreglo) en su `cajaSuelta`.
// Si no hay dibujo sano (el cable del teléfono antiguo), se ve el roto con el empalme encima.
function piezaSuelta(ctx, pieza, estado) {
	const c = pieza.cajaSuelta;
	const rota = imagen(`${pieza.dibujoSuelta}_rota`);
	const sana = estado.rota ? null : imagen(pieza.dibujoSuelta);
	const img = sana ?? rota;
	if (!img) return false;
	ctx.drawImage(img, c.x, c.y, c.ancho, c.alto);
	const empalme = !sana && !estado.rota && pieza.arreglos?.[0]?.pedazos?.find((p) => !p.dibujo);
	if (empalme) {
		const { desde: a, hasta: b } = empalme;
		ctx.save();
		ctx.lineCap = 'round';
		ctx.strokeStyle = '#8a6a45';
		ctx.lineWidth = 7;
		ctx.beginPath();
		ctx.moveTo(a.x, a.y);
		ctx.lineTo(b.x, b.y);
		ctx.stroke();
		ctx.strokeStyle = '#f3e2b8';
		ctx.lineWidth = 5;
		ctx.stroke();
		ctx.restore();
	}
	return true;
}

// Un objeto con dibujo `entero` (el teléfono antiguo) armado: sano o, si algo sigue roto, el roto. Sin el dibujo,
// devuelve false y se dibuja pieza por pieza.
export function dibujarEntero(ctx, objeto, roto = false) {
	if (!objeto.entero) return false;
	const img = roto ? imagen(`${objeto.entero}_rota`) : imagen(objeto.entero);
	if (!img) return false;
	// Entero dentro del lienzo del objeto, sin deformarse (la bandeja de la vajilla es más alta que su lienzo)
	const s = Math.min(objeto.ancho / img.width, objeto.alto / img.height);
	const ancho = img.width * s, alto = img.height * s;
	ctx.drawImage(img, (objeto.ancho - ancho) / 2, objeto.alto - alto, ancho, alto);
	return true;
}

// Lo que se ve roto: lo que hay que reemplazar (rajado) y los tornillos flojos. Una cuerda cortada o algo despegado
// no se nota desde afuera.
const seVeRota = (pieza, estado) =>
	Boolean(estado?.rota && !estado.guardada && pieza.arreglos?.some((a) => a.tipo === 'reemplazar' || a.tipo === 'atornillar'));

// Lo roto, mientras no hay dibujo: un tornillo flojo asoma torcido; lo demás, rajado
function rajadura(ctx, pieza) {
	const c = caja(pieza.forma);
	ctx.save();
	if (pieza.estilo === 'tornillo') {
		ctx.strokeStyle = '#e5383b';
		ctx.lineWidth = 1.4;
		ctx.setLineDash([2, 2]);
		ctx.beginPath();
		ctx.arc(c.x + c.ancho / 2, c.y + c.alto / 2, c.ancho * 0.75, 0, Math.PI * 2);
		ctx.stroke();
		ctx.restore();
		return;
	}
	trazarForma(ctx, pieza.forma);
	ctx.clip('evenodd');
	ctx.strokeStyle = 'rgba(255,255,255,.85)';
	ctx.lineWidth = 1.6;
	const cx = c.x + c.ancho * 0.62, cy = c.y + c.alto * 0.3;
	for (const [dx, dy] of [[-0.6, 0.5], [0.4, 0.6], [-0.3, -0.4], [0.5, -0.3], [0.05, 0.95]]) {
		ctx.beginPath();
		ctx.moveTo(cx, cy);
		const pasos = 4;
		for (let i = 1; i <= pasos; i++) ctx.lineTo(cx + dx * c.ancho * (i / pasos) + (i % 2 ? 4 : -4), cy + dy * c.alto * 0.5 * (i / pasos));
		ctx.stroke();
	}
	ctx.restore();
}

function etiqueta(ctx, pieza) {
	const c = caja(pieza.forma);
	const tam = Math.max(6, Math.min(14, c.ancho / 6));
	ctx.save();
	ctx.font = `800 ${tam}px Nunito, system-ui, sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = 'rgba(59,42,20,.6)';
	const x = c.x + c.ancho / 2, y = c.y + c.alto / 2;
	if (c.alto > c.ancho * 2) {
		ctx.translate(x, y);
		ctx.rotate(-Math.PI / 2);
		ctx.fillText(pieza.etiqueta, 0, 0);
	} else ctx.fillText(pieza.etiqueta, x, y);
	ctx.restore();
}

// La pila de vajilla armada con las piezas que haya, en cualquier orden y cantidad: el plato abajo y los cubiertos
// encima. El plato se ve en perspectiva (aplastado). En coordenadas del objeto: (x, y) es el centro de la base y
// `ancho`, el del plato. `sucia`: con su mugre encima.
const ORDEN_PILA = ['plato', 'cucharon', 'tenedor', 'cuchillo', 'cuchara', 'cucharita'];
// Cubiertos acostados sobre el plato: [corrimiento, largo] en anchos del plato
const CUBIERTOS_PILA = { cucharon: [-0.22, 0.62], tenedor: [-0.13, 0.6], cuchillo: [-0.04, 0.62], cuchara: [0.05, 0.58], cucharita: [0.14, 0.44] };
export function pilaDeVajilla(ctx, objeto, ids, x, y, ancho, { sucia = false } = {}) {
	const pieza = (id) => objeto.piezas.find((p) => p.id === id);
	let arriba = y;
	const dibujar = (p, cx, cy, w, h, angulo = 0) => {
		ctx.save();
		ctx.translate(cx, cy);
		ctx.rotate(angulo);
		const img = imagen(p.dibujo);
		if (img) {
			ctx.drawImage(img, -w / 2, -h / 2, w, h);
			const mugre = sucia ? imagen(p.dibujoMugre) : null;
			if (mugre) ctx.drawImage(mugre, -w / 2, -h / 2, w, h);
		} else {
			ctx.fillStyle = p.color;
			ctx.strokeStyle = CONTORNO;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			if (p.forma.tipo === 'elipse') ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
			else ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(6, w / 3));
			ctx.fill();
			ctx.stroke();
		}
		ctx.restore();
	};
	for (const id of ORDEN_PILA.filter((i) => ids.includes(i))) {
		const p = pieza(id);
		const c = caja(p.forma);
		const aspecto = c.alto / c.ancho;
		if (id === 'plato') {
			const h = ancho * aspecto * 0.42;
			dibujar(p, x, arriba - h / 2, ancho, h);
			arriba -= h * 0.32;
		} else {
			const [dx, largo] = CUBIERTOS_PILA[id];
			const h = ancho * largo;
			const w = h / aspecto;
			dibujar(p, x + dx * ancho - ancho * 0.08, arriba + ancho * 0.02, w, h, -1.15);
		}
	}
}

// El candado de un arreglo al que le falta algo de la tienda
export function candado(ctx, x, y, s = 1) {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(s, s);
	ctx.fillStyle = '#fff6c4';
	ctx.strokeStyle = CONTORNO;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.arc(0, -5, 5.5, Math.PI, 0);
	ctx.stroke();
	ctx.beginPath();
	ctx.roundRect(-8, -5, 16, 13, 3);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = CONTORNO;
	ctx.beginPath();
	ctx.arc(0, 1, 2, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
}

// Cuánto falta de un gesto (vueltas, segundos): un aro que se va llenando alrededor del punto
export function aro(ctx, x, y, r, fraccion, color = '#3fae4a') {
	ctx.save();
	ctx.lineWidth = 3;
	ctx.strokeStyle = 'rgba(255,255,255,.75)';
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.stroke();
	ctx.strokeStyle = color;
	ctx.beginPath();
	ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, fraccion));
	ctx.stroke();
	ctx.restore();
}

export function brillo(ctx, pieza, t, fuerza) {
	if (fuerza <= 0) return;
	ctx.save();
	trazarForma(ctx, pieza.forma);
	ctx.clip('evenodd');
	const x = ((t * 160) % 600) - 150;
	const g = ctx.createLinearGradient(x, 0, x + 60, 60);
	g.addColorStop(0, 'rgba(255,255,255,0)');
	g.addColorStop(0.5, `rgba(255,255,255,${0.55 * fuerza})`);
	g.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = g;
	ctx.fillRect(-50, -50, 800, 800);
	ctx.restore();
}

export function keimy(ctx, x, y, alto, t, pose = 'quieto') {
	const img = cuadroDe(`personajes/keimy_${pose}`, t) ?? imagen('personajes/keimy');
	if (img) {
		const ancho = (img.width / img.height) * alto;
		ctx.drawImage(img, x - ancho / 2, y - alto, ancho, alto);
		return;
	}
	const s = alto / 120;
	const rebote = Math.sin(t * 3) * 1.5 * s;
	ctx.save();
	ctx.translate(x, y + rebote);
	ctx.scale(s, s);
	ctx.lineWidth = 3;
	ctx.strokeStyle = CONTORNO;
	ctx.fillStyle = NEGRO;
	for (const lx of [-16, 16]) {
		ctx.beginPath();
		ctx.ellipse(lx, -6, 10, 8, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = BLANCO;
	ctx.beginPath();
	ctx.ellipse(0, -34, 30, 32, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = NEGRO;
	const brazo = pose === 'saluda' ? Math.sin(t * 8) * 0.5 - 1.2 : 0.4;
	ctx.save();
	ctx.translate(-26, -46);
	ctx.rotate(-brazo);
	ctx.beginPath();
	ctx.ellipse(0, 12, 9, 15, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.restore();
	ctx.beginPath();
	ctx.ellipse(27, -34, 9, 15, -0.4, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#e8572a';
	ctx.beginPath();
	ctx.roundRect(-20, -58, 40, 30, 8);
	ctx.fill();
	ctx.fillStyle = BLANCO;
	ctx.fillRect(-8, -50, 16, 3);
	ctx.translate(0, -84);
	ctx.fillStyle = NEGRO;
	for (const ox of [-22, 22]) {
		ctx.beginPath();
		ctx.arc(ox, -20, 11, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = BLANCO;
	ctx.beginPath();
	ctx.ellipse(0, 0, 32, 28, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = NEGRO;
	for (const ox of [-12, 12]) {
		ctx.beginPath();
		ctx.ellipse(ox, -2, 8, 10, ox < 0 ? 0.5 : -0.5, 0, Math.PI * 2);
		ctx.fill();
	}
	const parpadeo = t % 3.4 < 0.12;
	ctx.fillStyle = '#fff';
	for (const ox of [-11, 11]) {
		ctx.beginPath();
		if (parpadeo) ctx.fillRect(ox - 3, -2, 6, 1.5);
		else ctx.arc(ox, -3, 3, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.fillStyle = NEGRO;
	ctx.beginPath();
	ctx.ellipse(0, 9, 4, 3, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = NEGRO;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.arc(-3, 13, 3, 0.2, Math.PI - 0.2);
	ctx.arc(3, 13, 3, 0.2, Math.PI - 0.2);
	ctx.stroke();
	ctx.fillStyle = 'rgba(244,154,193,.6)';
	for (const ox of [-21, 21]) {
		ctx.beginPath();
		ctx.ellipse(ox, 9, 5, 3, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.restore();
}

// Devuelve dónde quedó dibujado (centro de los pies, ancho y alto), para ponerle cosas en las manos.
// Los grupos anchos (los animales del set de platos) se achican para entrar y se corren hacia el mostrador.
const ANCHO_CLIENTE = 200;
export function cliente(ctx, id, x, y, alto, t) {
	const datos = CLIENTES[id] ?? { nombre: '?', color: '#cccccc' };
	const img = cuadroDe(`personajes/${id}`, t) ?? (datos.imagen ? imagen(`personajes/${id}`, datos.imagen) : null);
	if (img) {
		let ancho = (img.width / img.height) * alto;
		if (ancho > ANCHO_CLIENTE) {
			alto *= ANCHO_CLIENTE / ancho;
			ancho = ANCHO_CLIENTE;
		}
		x -= Math.max(0, ancho / 2 - 70);
		ctx.drawImage(img, x - ancho / 2, y - alto, ancho, alto);
		return { id, x, y, ancho, alto };
	}
	ctx.save();
	ctx.fillStyle = datos.color;
	ctx.strokeStyle = CONTORNO;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(x - alto * 0.28, y - alto * 0.62, alto * 0.56, alto * 0.62, [alto * 0.2, alto * 0.2, 6, 6]);
	ctx.fill();
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(x, y - alto * 0.78, alto * 0.2, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = CONTORNO;
	for (const ox of [-0.07, 0.07]) {
		ctx.beginPath();
		ctx.arc(x + ox * alto, y - alto * 0.8, alto * 0.025, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.font = `800 ${Math.round(alto * 0.11)}px Nunito, system-ui, sans-serif`;
	ctx.textAlign = 'center';
	ctx.fillText(datos.nombre.replace(/^(el|la|los|las) /, ''), x, y - alto * 0.28);
	ctx.restore();
	return { id, x, y, ancho: alto * 0.56, alto };
}

function fondoDibujado(ctx, nombre, ancho, alto, t) {
	const img = cuadroDe(`fondos/${nombre}`, t, 6);
	if (!img) return false;
	const s = Math.max(ancho / img.width, alto / img.height);
	ctx.drawImage(img, (ancho - img.width * s) / 2, alto - img.height * s, img.width * s, img.height * s);
	return true;
}

export function fondoTaller(ctx, ancho, alto, t = 0) {
	if (fondoDibujado(ctx, 'taller', ancho, alto, t)) return;
	const g = ctx.createLinearGradient(0, 0, 0, alto);
	g.addColorStop(0, paleta().crema);
	g.addColorStop(1, '#e9dcc8');
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, ancho, alto);
	ctx.fillStyle = 'rgba(138,92,181,.08)';
	for (let x = 0; x < ancho; x += 36) ctx.fillRect(x, 0, 18, alto);
	const mesa = alto * 0.7;
	ctx.fillStyle = '#c99a6b';
	ctx.fillRect(0, mesa, ancho, alto - mesa);
	ctx.fillStyle = '#b4845a';
	for (let y = mesa + 22; y < alto; y += 28) ctx.fillRect(0, y, ancho, 3);
	ctx.fillStyle = CONTORNO;
	ctx.fillRect(0, mesa - 2, ancho, 4);
}

// Una imagen a (x0, y0) con tamaño (w, h), cubriendo de 0 a `alto`: arriba estira la primera fila; abajo repite la
// franja final (`banda`, fracción del alto de la imagen) o, sin banda, estira la última fila.
function cubrirAlto(ctx, img, x0, y0, w, h, alto, banda = 0) {
	ctx.drawImage(img, x0, y0, w, h);
	if (y0 > 0) ctx.drawImage(img, 0, 0, img.width, 2, x0, 0, w, y0 + 0.5);
	if (banda > 0) {
		const sh = img.height * banda;
		for (let y = y0 + h; y < alto; y += h * banda - 0.5) ctx.drawImage(img, 0, img.height - sh, img.width, sh, x0, y, w, h * banda);
	} else if (y0 + h < alto) ctx.drawImage(img, 0, img.height - 2, img.width, 2, x0, y0 + h - 0.5, w, alto - y0 - h + 0.5);
}

const enPantalla = (r, x0, y0, w, h) => ({ x: x0 + r.x * w, y: y0 + r.y * h, ancho: r.ancho * w, alto: r.alto * h });
const enImagen = (r, img) => ({ sx: r.x * img.width, sy: r.y * img.height, sw: r.ancho * img.width, sh: r.alto * img.height });

// Con el dibujo del frente, la puerta es la del dibujo (centrada; el dibujo, apoyado abajo). Sin él, la puerta y el piso
// de la figura provisoria.
export function frenteTienda(ctx, ancho, alto, t = 0) {
	const dibujo = imagen('fondos/frente');
	if (dibujo) {
		const h = alto * FRENTE.alto;
		const w = (dibujo.width * h) / dibujo.height;
		const x0 = ancho / 2 - (FRENTE.puerta.x + FRENTE.puerta.ancho / 2) * w;
		const y0 = alto - h;
		cubrirAlto(ctx, dibujo, x0, y0, w, h, alto);
		const puerta = enPantalla(FRENTE.puerta, x0, y0, w, h);
		return {
			puerta,
			piso: puerta.y + puerta.alto,
			tapa: { img: dibujo, ...enImagen(FRENTE.puerta, dibujo) },
			cartel: { img: dibujo, ...enImagen(FRENTE.cartel, dibujo), ...enPantalla(FRENTE.cartel, x0, y0, w, h) },
		};
	}
	const piso = alto * 0.78;
	const puerta = { x: 60, y: alto * 0.2 + 54, ancho: ancho - 120, alto: piso - alto * 0.2 - 54 };
	if (fondoDibujado(ctx, 'frente', ancho, alto, t)) return { puerta, piso };
	const cielo = ctx.createLinearGradient(0, 0, 0, alto);
	cielo.addColorStop(0, '#cde9fb');
	cielo.addColorStop(1, '#efe4f8');
	ctx.fillStyle = cielo;
	ctx.fillRect(0, 0, ancho, alto);
	ctx.fillStyle = '#9fd18b';
	ctx.fillRect(0, piso, ancho, alto - piso);
	ctx.fillStyle = '#f4d9b0';
	ctx.strokeStyle = CONTORNO;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(24, alto * 0.2, ancho - 48, piso - alto * 0.2 + 2, [18, 18, 0, 0]);
	ctx.fill();
	ctx.stroke();
	for (let i = 0; i < 7; i++) {
		ctx.fillStyle = i % 2 ? '#fffdf8' : '#e8572a';
		ctx.beginPath();
		const x = 14 + i * ((ancho - 28) / 7);
		ctx.moveTo(x, alto * 0.2 - 6);
		ctx.lineTo(x + (ancho - 28) / 7, alto * 0.2 - 6);
		ctx.lineTo(x + (ancho - 28) / 7, alto * 0.2 + 30);
		ctx.quadraticCurveTo(x + (ancho - 28) / 14, alto * 0.2 + 46, x, alto * 0.2 + 30);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(ancho / 2 - 110, alto * 0.08, 220, 52, 14);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#e8572a';
	ctx.font = '24px "Luckiest Guy", system-ui, sans-serif';
	ctx.textAlign = 'center';
	ctx.fillText('TALLER DE KEIMY', ancho / 2, alto * 0.08 + 35);
	return { puerta, piso };
}

// Lo que se ve por la puerta abierta: el taller por dentro, con Keimy en el mostrador. False si no está el dibujo.
export function adentroPorLaPuerta(ctx, puerta) {
	const img = imagen('fondos/adentro');
	if (!img) return false;
	const r = enImagen(ADENTRO.puerta, img);
	ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, puerta.x, puerta.y, puerta.ancho, puerta.alto);
	return true;
}

export function cartelDelFrente(ctx, c) {
	ctx.drawImage(c.img, c.sx, c.sy, c.sw, c.sh, c.x, c.y, c.ancho, c.alto);
}

// Con el dibujo del frente (`tapa`), la puerta de madera se abre hacia adentro; si no, sube la persiana
export function persiana(ctx, puerta, apertura, tapa = null) {
	if (tapa) {
		const ancho = puerta.ancho * (1 - apertura * 0.85);
		ctx.drawImage(tapa.img, tapa.sx, tapa.sy, tapa.sw, tapa.sh, puerta.x, puerta.y, ancho, puerta.alto);
		ctx.fillStyle = `rgba(40,25,10,${apertura * 0.45})`;
		ctx.fillRect(puerta.x, puerta.y, ancho, puerta.alto);
		return;
	}
	const alto = puerta.alto * (1 - apertura);
	if (alto <= 1) return;
	const img = imagen('fondos/persiana');
	if (img) {
		ctx.drawImage(img, 0, img.height * apertura, img.width, img.height * (1 - apertura), puerta.x, puerta.y, puerta.ancho, alto);
		return;
	}
	ctx.save();
	ctx.beginPath();
	ctx.rect(puerta.x, puerta.y, puerta.ancho, alto);
	ctx.clip();
	ctx.fillStyle = '#b9bcc8';
	ctx.fillRect(puerta.x, puerta.y, puerta.ancho, alto);
	ctx.strokeStyle = '#8d909c';
	ctx.lineWidth = 2;
	for (let y = puerta.y + alto - 12; y > puerta.y; y -= 12) {
		ctx.beginPath();
		ctx.moveTo(puerta.x, y);
		ctx.lineTo(puerta.x + puerta.ancho, y);
		ctx.stroke();
	}
	ctx.restore();
	ctx.fillStyle = '#7c7f8b';
	ctx.fillRect(puerta.x - 4, puerta.y + alto - 6, puerta.ancho + 8, 8);
}

// El taller por dentro, con Keimy y el mostrador ya dibujados: el borde del mostrador queda en `piso`. False si falta.
export function fondoAdentro(ctx, ancho, alto, piso) {
	const img = imagen('fondos/adentro');
	if (!img) return false;
	const h = piso / ADENTRO.mostrador;
	const w = (img.width * h) / img.height;
	cubrirAlto(ctx, img, ancho / 2 - ADENTRO.centro * w, 0, w, h, alto, ADENTRO.frenteMostrador);
	return true;
}

// El banco de trabajo, abajo del objeto: cubre por lo menos `anchoMin` × `altoMin` alrededor de (x, y)
export function banco(ctx, x, y, anchoMin, altoMin) {
	const img = imagen('fondos/banco');
	if (!img) return;
	const w = Math.max(anchoMin, (altoMin * img.width) / img.height);
	const h = (w * img.height) / img.width;
	ctx.drawImage(img, x - w / 2, y - h * 0.46, w, h);
}

export function mostrador(ctx, ancho, y) {
	const img = imagen('fondos/mostrador');
	if (img) {
		ctx.drawImage(img, 10, y, ancho - 20, ((ancho - 20) * img.height) / img.width);
		return;
	}
	ctx.fillStyle = '#b4845a';
	ctx.strokeStyle = CONTORNO;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(10, y, ancho - 20, 90, 10);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#d7ab7c';
	ctx.fillRect(12, y + 2, ancho - 24, 14);
}

export function frasco(ctx, x, y, ancho, alto, progreso, t, burbujas) {
	const vacio = imagen('interfaz/frasco');
	ctx.save();
	if (vacio) {
		ctx.drawImage(vacio, x, y, ancho, alto);
		const lleno = imagen('interfaz/frasco_lleno');
		if (lleno) {
			const h = alto * progreso;
			ctx.drawImage(lleno, 0, lleno.height * (1 - progreso), lleno.width, lleno.height * progreso, x, y + alto - h, ancho, h);
		}
		ctx.restore();
		return;
	}
	ctx.lineWidth = 3;
	ctx.strokeStyle = CONTORNO;
	ctx.fillStyle = 'rgba(255,255,255,.7)';
	ctx.beginPath();
	ctx.roundRect(x, y + 12, ancho, alto - 12, [10, 10, 16, 16]);
	ctx.fill();
	ctx.save();
	ctx.clip();
	const nivel = y + alto - (alto - 16) * progreso;
	const g = ctx.createLinearGradient(0, nivel, 0, y + alto);
	g.addColorStop(0, '#9fdcff');
	g.addColorStop(1, '#4fb8ec');
	ctx.fillStyle = g;
	ctx.beginPath();
	ctx.moveTo(x, nivel);
	for (let i = 0; i <= ancho; i += 4) ctx.lineTo(x + i, nivel + Math.sin(t * 4 + i * 0.3) * 1.5);
	ctx.lineTo(x + ancho, y + alto);
	ctx.lineTo(x, y + alto);
	ctx.fill();
	ctx.strokeStyle = 'rgba(255,255,255,.9)';
	ctx.lineWidth = 1.2;
	for (const b of burbujas) {
		const by = y + alto - ((t * b.vel + b.fase) % 1) * (y + alto - nivel);
		ctx.beginPath();
		ctx.arc(x + b.x * ancho + Math.sin(t * 3 + b.fase * 9) * 2, by, b.r, 0, Math.PI * 2);
		ctx.stroke();
	}
	ctx.restore();
	ctx.strokeStyle = CONTORNO;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(x, y + 12, ancho, alto - 12, [10, 10, 16, 16]);
	ctx.stroke();
	ctx.fillStyle = '#e8572a';
	ctx.beginPath();
	ctx.roundRect(x - 3, y, ancho + 6, 14, 5);
	ctx.fill();
	ctx.stroke();
	ctx.restore();
}

const DIBUJO_HERRAMIENTA = {
	dedo(ctx) {},
	trapo(ctx, t, frota) {
		ctx.fillStyle = '#f49ac1';
		ctx.beginPath();
		ctx.moveTo(-18, -10);
		ctx.quadraticCurveTo(0, -20 + (frota ? Math.sin(t * 30) * 3 : 0), 20, -10);
		ctx.lineTo(16, 14);
		ctx.quadraticCurveTo(0, 20, -16, 14);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = '#d46a9a';
		for (let i = -10; i < 16; i += 8) {
			ctx.beginPath();
			ctx.moveTo(i, -12);
			ctx.lineTo(i - 2, 14);
			ctx.stroke();
		}
	},
	plumero(ctx, t, frota) {
		ctx.fillStyle = '#8a5a2e';
		ctx.fillRect(-3, 0, 6, 34);
		ctx.strokeRect(-3, 0, 6, 34);
		const colores = ['#e5383b', '#f6c90e', '#4fb8ec', '#a347c9', '#3fae4a'];
		colores.forEach((c, i) => {
			ctx.fillStyle = c;
			ctx.beginPath();
			ctx.ellipse(-14 + i * 7, -10 + (frota ? Math.sin(t * 25 + i) * 2 : 0), 6, 14, (i - 2) * 0.3, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
		});
	},
	aguaJabon(ctx) {
		ctx.fillStyle = '#f6c90e';
		ctx.beginPath();
		ctx.roundRect(-18, -12, 36, 24, 6);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#3fae4a';
		ctx.fillRect(-18, 4, 36, 8);
		ctx.strokeRect(-18, 4, 36, 8);
	},
	detergente: (ctx) => botella(ctx, '#4fb8ec'),
	quitamanchas: (ctx) => botella(ctx, '#a347c9'),
	aspiradora(ctx) {
		ctx.fillStyle = '#e5383b';
		ctx.beginPath();
		ctx.roundRect(-10, -6, 44, 22, 8);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#8d8f99';
		ctx.fillRect(-22, -2, 14, 12);
		ctx.strokeRect(-22, -2, 14, 12);
	},
	cepillo(ctx) {
		ctx.fillStyle = '#c98b5a';
		ctx.beginPath();
		ctx.roundRect(-13, -10, 26, 11, 4);
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = '#5b3418';
		for (let i = -10; i <= 10; i += 3) {
			ctx.beginPath();
			ctx.moveTo(i, 1);
			ctx.lineTo(i + (i % 2 ? 1 : -1), 10);
			ctx.stroke();
		}
	},
	cepilloAlfombras(ctx) {
		ctx.fillStyle = '#8a5a2e';
		ctx.beginPath();
		ctx.roundRect(-22, -12, 44, 14, 5);
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = '#f6c90e';
		for (let i = -18; i <= 18; i += 4) {
			ctx.beginPath();
			ctx.moveTo(i, 2);
			ctx.lineTo(i, 12);
			ctx.stroke();
		}
	},
	pincel(ctx) {
		ctx.fillStyle = '#8a5a2e';
		ctx.fillRect(-2, -2, 4, 34);
		ctx.fillStyle = '#d7ab7c';
		ctx.beginPath();
		ctx.moveTo(-6, -2);
		ctx.quadraticCurveTo(0, -22, 6, -2);
		ctx.fill();
		ctx.stroke();
	},
	gamuza(ctx) {
		ctx.fillStyle = '#f6b73c';
		ctx.beginPath();
		ctx.roundRect(-18, -14, 36, 28, 10);
		ctx.fill();
		ctx.stroke();
	},
	manguera: (ctx) => botella(ctx, '#3fae4a'),
	canonEspuma: (ctx) => botella(ctx, '#f3842a'),
	secadorGoma(ctx) {
		ctx.fillStyle = '#2d5bd0';
		ctx.fillRect(-24, -8, 48, 8);
		ctx.strokeRect(-24, -8, 48, 8);
		ctx.fillRect(-3, 0, 6, 30);
	},
	ceraLustradora(ctx) {
		ctx.fillStyle = '#f4ecd2';
		ctx.beginPath();
		ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	},
	repasador(ctx, t, frota) {
		ctx.fillStyle = '#d9c7ef';
		ctx.beginPath();
		ctx.roundRect(-18, -14 + (frota ? Math.sin(t * 30) * 2 : 0), 36, 28, 4);
		ctx.fill();
		ctx.stroke();
		ctx.strokeStyle = '#a58bd0';
		for (let i = -12; i <= 12; i += 8) {
			ctx.beginPath();
			ctx.moveTo(i, -12);
			ctx.lineTo(i, 12);
			ctx.moveTo(-16, i);
			ctx.lineTo(16, i);
			ctx.stroke();
		}
	},
	jabonPetalos(ctx) {
		const colores = ['#f49ac1', '#f6c90e', '#a9c8f0', '#9fd89b', '#c7a6e8'];
		colores.forEach((c, i) => {
			const a = (i * Math.PI * 2) / 5;
			ctx.fillStyle = c;
			ctx.beginPath();
			ctx.ellipse(Math.cos(a) * 8, Math.sin(a) * 8, 8, 5, a, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
		});
		ctx.fillStyle = '#f49ac1';
		ctx.beginPath();
		ctx.arc(0, 0, 5, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	},
	aguaPozo(ctx) {
		ctx.fillStyle = '#bfe6ff';
		ctx.beginPath();
		ctx.moveTo(0, -20);
		ctx.quadraticCurveTo(16, 2, 12, 10);
		ctx.arc(0, 8, 12, 0.2, Math.PI - 0.2);
		ctx.quadraticCurveTo(-16, 2, 0, -20);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#ffffff';
		estrellita(ctx, -4, 4, 4);
	},
	destornillador(ctx) {
		ctx.fillStyle = '#e5383b';
		ctx.beginPath();
		ctx.roundRect(-5, 4, 10, 22, 4);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#c9ccd4';
		ctx.fillRect(-1.5, -22, 3, 26);
		ctx.strokeRect(-1.5, -22, 3, 26);
	},
	pegamento(ctx) {
		ctx.fillStyle = '#f6c90e';
		ctx.beginPath();
		ctx.roundRect(-8, -6, 16, 28, 5);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#fff';
		ctx.beginPath();
		ctx.moveTo(-4, -6);
		ctx.lineTo(0, -20);
		ctx.lineTo(4, -6);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	},
	pantallaRepuesto(ctx) {
		ctx.fillStyle = '#2b4a6b';
		ctx.beginPath();
		ctx.roundRect(-12, -20, 24, 40, 4);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = 'rgba(255,255,255,.25)';
		ctx.fillRect(-9, -17, 8, 20);
	},
	cuerdaRepuesto(ctx) {
		ctx.strokeStyle = '#c98b5a';
		ctx.lineWidth = 3;
		ctx.beginPath();
		for (let a = 0; a < Math.PI * 6; a += 0.2) {
			const r = 4 + a * 1.1;
			ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
		}
		ctx.stroke();
	},
	mano() {},
};

function estrellita(ctx, x, y, r) {
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const rr = i % 2 ? r * 0.35 : r;
		ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
	}
	ctx.closePath();
	ctx.fill();
}

function botella(ctx, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.roundRect(-11, -16, 22, 34, 7);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#fff';
	ctx.fillRect(-7, -4, 14, 10);
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(-5, -26, 10, 10, 3);
	ctx.fill();
	ctx.stroke();
}

function patita(ctx, dedo) {
	ctx.fillStyle = NEGRO;
	ctx.beginPath();
	ctx.ellipse(10, 26, 18, 16, 0.3, 0, Math.PI * 2);
	ctx.fill();
	if (dedo) {
		ctx.beginPath();
		ctx.roundRect(-4, -2, 12, 30, 6);
		ctx.fill();
		ctx.fillStyle = '#f49ac1';
		ctx.beginPath();
		ctx.arc(2, 3, 4, 0, Math.PI * 2);
		ctx.fill();
	}
}

// La garrita de Keimy con la punta de la uña (o, si sostiene una herramienta, la punta de la herramienta) en (x, y).
// Mientras frota se mueve un poco. Devuelve false si no está el dibujo.
export function garrita(ctx, x, y, t, { frota = false, sosteniendo = false } = {}) {
	const img = imagen('personajes/garrita');
	if (!img) return false;
	const ancho = GARRITA.ancho;
	const alto = (ancho * img.height) / img.width;
	const corrida = sosteniendo ? GARRITA.sosteniendo : { x: 0, y: 0 };
	ctx.save();
	ctx.translate(x + corrida.x, y + corrida.y);
	if (frota) ctx.rotate(Math.sin(t * 22) * 0.08);
	ctx.drawImage(img, -ancho * GARRITA.punta.x, -alto * GARRITA.punta.y, ancho, alto);
	ctx.restore();
	return true;
}

// La herramienta con la punta en (x, y): se mueve al usarla y tiembla si no sirve.
// `sinPatita`: con la garrita dibujada, la herramienta va sola (y el dedo no se dibuja: es la garrita).
export function herramienta(ctx, id, x, y, s, t, { frota = false, temblor = 0, sinPatita = false } = {}) {
	if (sinPatita && id === 'dedo') return;
	const img = cuadroDe(`herramientas/${id}${frota ? '_usando' : ''}`, t) ?? imagen(`herramientas/${id}`);
	ctx.save();
	ctx.translate(x + (temblor ? Math.sin(t * 90) * 3 * temblor : 0), y);
	ctx.rotate(frota ? Math.sin(t * 22) * 0.12 : 0);
	ctx.scale(s, s);
	if (img) {
		const alto = (64 * img.height) / img.width;
		const punta = HERRAMIENTAS[id]?.punta;
		if (punta) ctx.drawImage(img, -64 * punta.x, -alto * punta.y, 64, alto);
		else ctx.drawImage(img, -32, -32, 64, alto);
	} else {
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = CONTORNO;
		if (!sinPatita) {
			ctx.save();
			ctx.translate(18, 30);
			ctx.rotate(-0.5);
			patita(ctx, false);
			ctx.restore();
		}
		if (id === 'dedo') patita(ctx, true);
		else DIBUJO_HERRAMIENTA[id]?.(ctx, t, frota);
	}
	ctx.restore();
}

export function iconoHerramienta(lienzo, id) {
	const c = lienzo.getContext('2d');
	c.clearRect(0, 0, lienzo.width, lienzo.height);
	c.save();
	c.scale(lienzo.width / 64, lienzo.height / 64);
	c.lineWidth = 2.5;
	c.strokeStyle = CONTORNO;
	const img = imagen(`interfaz/herramienta_${id}`);
	const dibujada = img ? null : imagen(`herramientas/${id}`);
	if (img) c.drawImage(img, 0, 0, 64, 64);
	else if (dibujada) {
		const s = 60 / Math.max(dibujada.width, dibujada.height);
		c.drawImage(dibujada, 32 - (dibujada.width * s) / 2, 32 - (dibujada.height * s) / 2, dibujada.width * s, dibujada.height * s);
	}
	else if (id === 'mano') {
		c.translate(32, 36);
		c.fillStyle = NEGRO;
		c.beginPath();
		c.ellipse(0, 6, 16, 14, 0, 0, Math.PI * 2);
		c.fill();
		for (const [dx, dy] of [[-14, -10], [-5, -16], [5, -16], [14, -10]]) {
			c.beginPath();
			c.arc(dx, dy, 5.5, 0, Math.PI * 2);
			c.fill();
		}
	} else if (id === 'dedo') {
		c.translate(26, 26);
		patita(c, true);
	} else if (id === 'perfume') {
		c.translate(32, 36);
		botella(c, '#f49ac1');
	} else {
		c.translate(32, 32);
		DIBUJO_HERRAMIENTA[id]?.(c, 0, false);
	}
	c.restore();
}

