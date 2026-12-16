// Carga de sprites y cambios de color píxel por píxel (caperuza y flores).
// El tintado se hace una sola vez por color (al pasar de nivel) y queda en caché como canvas:
// durante el juego solo se hacen drawImage.
import { COLORES, FLOR } from './config.js';

export function cargarImagen(src) {
	return new Promise((ok, mal) => {
		const img = new Image();
		img.onload = () => ok(img);
		img.onerror = () => mal(new Error(`No se pudo cargar ${src}`));
		img.src = src;
	});
}

// Lee un cuadros.json y carga todos los sheets (y sus máscaras).
export async function cargarSheets(urlJson, carpeta) {
	const r = await fetch(urlJson);
	if (!r.ok) throw new Error(`No se pudo cargar ${urlJson}`);
	const defs = await r.json();
	const sheets = {};
	await Promise.all(
		Object.entries(defs).filter(([, d]) => d && d.imagen).map(async ([nombre, d]) => {
			const [img, mascara] = await Promise.all([
				cargarImagen(carpeta + d.imagen),
				d.mascara ? cargarImagen(carpeta + d.mascara) : null,
			]);
			sheets[nombre] = { ...d, img, mascaraImg: mascara, nombre, tintes: new Map() };
		}),
	);
	return sheets;
}

function lienzo(ancho, alto) {
	const c = document.createElement('canvas');
	c.width = ancho;
	c.height = alto;
	return c;
}

function pixeles(img) {
	const c = lienzo(img.width, img.height);
	const ctx = c.getContext('2d', { willReadFrequently: true });
	ctx.drawImage(img, 0, 0);
	return { c, ctx, datos: ctx.getImageData(0, 0, c.width, c.height) };
}

export function hslARgb(h, s, l) {
	const f = (n) => {
		const k = (n + h / 30) % 12;
		return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
	};
	return [f(0), f(8), f(4)];
}

function rgbAHsl(r, g, b) {
	r /= 255; g /= 255; b /= 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	let h;
	if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
	else if (max === g) h = (b - r) / d + 2;
	else h = (r - g) / d + 4;
	return [h * 60, s, l];
}

// Caperuza: 'blanca' (el dibujo original), 0..6 (índice de COLORES) o 'arcoiris' (al agarrar la pluma).
// Multiplica el color por la luz de la tela original, así se conservan pliegues y sombras.
export function tintarCaperuza(sheet, caperuza) {
	if (caperuza === 'blanca' || !sheet.mascaraImg) return sheet.img;
	if (sheet.tintes.has(caperuza)) return sheet.tintes.get(caperuza);
	const { c, ctx, datos } = pixeles(sheet.img);
	const m = pixeles(sheet.mascaraImg).datos.data;
	const px = datos.data;
	const ancho = c.width;
	const color = caperuza === 'arcoiris' ? null : hslARgb(COLORES[caperuza].matiz, COLORES[caperuza].sat, COLORES[caperuza].luz);
	for (let i = 0; i < px.length; i += 4) {
		const a = m[i] / 255;
		if (a === 0 || px[i + 3] === 0) continue;
		const [r, g, b] = color || colorArcoiris(i / 4, ancho, sheet);
		const luz = Math.min(1.15, (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 225);
		px[i] = px[i] * (1 - a) + Math.min(255, r * luz) * a;
		px[i + 1] = px[i + 1] * (1 - a) + Math.min(255, g * luz) * a;
		px[i + 2] = px[i + 2] * (1 - a) + Math.min(255, b * luz) * a;
	}
	ctx.putImageData(datos, 0, 0);
	sheet.tintes.set(caperuza, c);
	return c;
}

// Arcoíris: franjas en diagonal de ancho fijo (en píxeles del sheet), así se ven todos los colores
// aunque la caperuza sea chica en la imagen. k = índice del píxel.
const FRANJA = 9;
function colorArcoiris(k, anchoImagen, sheet) {
	const x = (k % anchoImagen) % sheet.ancho, y = (k / anchoImagen) | 0;
	const banda = Math.floor((y + x * 0.5) / FRANJA) % COLORES.length;
	const c = COLORES[banda];
	return hslARgb(c.matiz, c.sat, c.luz + 0.08);
}

// Pinta de arcoíris los píxeles de un rango de tono (la caperuza violeta de las imágenes del final,
// que no tienen máscara). Conserva la luz de cada píxel.
export function arcoirisPorMatiz(sheet, { matizMin, matizMax }) {
	if (sheet.tintes.has('arcoiris')) return sheet.tintes.get('arcoiris');
	const { c, ctx, datos } = pixeles(sheet.img);
	const px = datos.data;
	for (let i = 0; i < px.length; i += 4) {
		if (px[i + 3] === 0) continue;
		const [h, s, l] = rgbAHsl(px[i], px[i + 1], px[i + 2]);
		if (s < 0.2 || h < matizMin || h > matizMax) continue;
		const [r, g, b] = colorArcoiris(i / 4, c.width, sheet);
		const luz = Math.min(1.2, l / 0.45);
		px[i] = Math.min(255, r * luz);
		px[i + 1] = Math.min(255, g * luz);
		px[i + 2] = Math.min(255, b * luz);
	}
	ctx.putImageData(datos, 0, 0);
	sheet.tintes.set('arcoiris', c);
	return c;
}

// Flor de los siete colores, a partir de la flor base (FLOR en config.js): se cambia el tono de los
// pétalos y de su halo; el centro y el tallo quedan como están.
export function tintarFlor(img, indice) {
	const { c, ctx, datos } = pixeles(img);
	const px = datos.data;
	const col = COLORES[indice];
	for (let i = 0; i < px.length; i += 4) {
		if (px[i + 3] === 0) continue;
		const [h, s, l] = rgbAHsl(px[i], px[i + 1], px[i + 2]);
		if (s < 0.12 || h < FLOR.matizMin || h > FLOR.matizMax) continue;
		if (h < FLOR.centro.matizMax && l < FLOR.centro.luzMax) continue; // centro naranja
		if (s < 0.6 && l > 0.8) px[i + 3] *= 0.45; // halo: más transparente, para que la flor se lea
		// Lleva la luz del pétalo hacia la del color destino, sin perder el sombreado
		const nl = Math.max(0, Math.min(1, l + (col.luz - FLOR.luzBase) * 0.8));
		const ns = s < 0.45 ? Math.min(1, s * 1.1) : Math.min(1, Math.max(s, col.sat * 0.9));
		const [r, g, b] = hslARgb(col.matiz, ns, nl);
		px[i] = r; px[i + 1] = g; px[i + 2] = b;
	}
	ctx.putImageData(datos, 0, 0);
	return c;
}

// Copia un cuadro de un sheet a una imagen chiquita (para el HUD y las pantallas).
export function cuadroADataUrl(fuente, sheet, cuadro = 0, alto = 64) {
	const ancho = Math.round((sheet.ancho * alto) / sheet.alto);
	const c = lienzo(ancho, alto);
	c.getContext('2d').drawImage(fuente, cuadro * sheet.ancho, 0, sheet.ancho, sheet.alto, 0, 0, ancho, alto);
	return c.toDataURL();
}
