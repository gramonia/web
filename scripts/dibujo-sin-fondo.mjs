// Saca el fondo blanco de un dibujo: lo que está conectado con los bordes queda transparente y el filo, según qué tan
// blanco es. Devuelve un PNG recortado al dibujo. Lo usan gemas-dragones.mjs y sprites-dragones.mjs.
import sharp from 'sharp';

const TRABAJO = 640; // px: se achica antes de recortar
const BLANCO = 226;

export async function sinFondo(archivo, { blanco = BLANCO } = {}) {
	const { data: px, info } = await sharp(archivo).resize(TRABAJO, TRABAJO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const { width: w, height: h } = info;
	const claro = (k) => Math.min(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]);
	const fondo = new Uint8Array(w * h);
	const pila = [];
	const meter = (k) => {
		if (fondo[k] || claro(k) < blanco) return;
		fondo[k] = 1;
		pila.push(k);
	};
	for (let i = 0; i < w; i++) meter(i), meter((h - 1) * w + i), meter(i * w), meter(i * w + w - 1);
	while (pila.length) {
		const k = pila.pop(), x = k % w;
		if (x > 0) meter(k - 1);
		if (x < w - 1) meter(k + 1);
		if (k >= w) meter(k - w);
		if (k < w * (h - 1)) meter(k + w);
	}
	for (let k = 0; k < w * h; k++) {
		if (fondo[k]) px[k * 4 + 3] = 0;
		else if (fondo[k - 1] || fondo[k + 1] || fondo[k - w] || fondo[k + w]) px[k * 4 + 3] = Math.min(255, (255 - claro(k)) * 3);
	}
	const entero = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
	return sharp(entero).trim({ threshold: 1 }).toBuffer();
}

export const TRANSPARENTE = { r: 0, g: 0, b: 0, alpha: 0 };
