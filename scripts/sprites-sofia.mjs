// Exporta los dibujos de "Subir al Árbol" que no son tronco ni rama: Sofía, la nube y la copa.
//
//   node scripts/sprites-sofia.mjs [carpeta]      (por defecto temp/arbol)
//
// Sofía (sofia_parada, sofia_salta, sofia_herida en PNG transparente; sofia_duerme, sofia despierta y sofia_pluma
// en JPEG con fondo blanco, que se saca desde los bordes): se recorta cada pose a lo dibujado y todas van a la misma
// escala, la que deja a Sofía parada de ALTO_PARADA px. Salen en img/sofia/<pose>.webp (el juego las apoya por
// abajo al medio).
// La nube y la copa van enteras, achicadas: el juego las ubica con proporciones medidas sobre el dibujo
// (ver NUBE y COPA en dibujo.js).

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const ALTO_PARADA = 150; // px: 75 unidades del juego a DPR 2
const BLANCO = 236; // desde acá un píxel del borde cuenta como fondo
const POSES = {
	parada: 'sofia_parada.png',
	salta: 'sofia_salta.png',
	herida: 'sofia_herida.png',
	duerme: 'sofia_duerme.jpeg',
	despierta: 'sofia despierta.jpeg',
	pluma: 'sofia_pluma.jpeg',
};

// Saca el fondo blanco conectado a los bordes (el blanco de adentro, como los ojos, queda) y suaviza el contorno
function sinFondo(px, ancho, alto) {
	const fondo = new Uint8Array(ancho * alto);
	const blanco = (i) => px[i * 4] >= BLANCO && px[i * 4 + 1] >= BLANCO && px[i * 4 + 2] >= BLANCO;
	const pila = [];
	for (let x = 0; x < ancho; x++) pila.push(x, (alto - 1) * ancho + x);
	for (let y = 0; y < alto; y++) pila.push(y * ancho, y * ancho + ancho - 1);
	while (pila.length) {
		const i = pila.pop();
		if (fondo[i] || !blanco(i)) continue;
		fondo[i] = 1;
		const x = i % ancho;
		if (x > 0) pila.push(i - 1);
		if (x < ancho - 1) pila.push(i + 1);
		if (i >= ancho) pila.push(i - ancho);
		if (i < ancho * (alto - 1)) pila.push(i + ancho);
	}
	for (let i = 0; i < ancho * alto; i++) {
		if (fondo[i]) {
			px[i * 4 + 3] = 0;
			continue;
		}
		const x = i % ancho;
		const borde = (x > 0 && fondo[i - 1]) || (x < ancho - 1 && fondo[i + 1]) || (i >= ancho && fondo[i - ancho]) || (i < ancho * (alto - 1) && fondo[i + ancho]);
		if (borde) px[i * 4 + 3] = Math.min(255, Math.round(((255 - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])) / 50) * 255));
	}
}

function recorte(px, ancho, alto) {
	let x0 = ancho, x1 = 0, y0 = alto, y1 = 0;
	for (let y = 0; y < alto; y++)
		for (let x = 0; x < ancho; x++)
			if (px[(y * ancho + x) * 4 + 3] > 40) {
				x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
			}
	return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

const poses = {};
for (const [pose, archivo] of Object.entries(POSES)) {
	const { data, info } = await sharp(path.join(carpeta, archivo)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	if (archivo.endsWith('.jpeg')) sinFondo(data, info.width, info.height);
	poses[pose] = { data, info, caja: recorte(data, info.width, info.height) };
}
const escala = ALTO_PARADA / poses.parada.caja.height;
await mkdir(path.join(destino, 'sofia'), { recursive: true });
for (const [pose, { data, info, caja }] of Object.entries(poses)) {
	const r = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
		.extract(caja)
		.resize({ width: Math.round(caja.width * escala) })
		.webp({ quality: 88, alphaQuality: 90 })
		.toFile(path.join(destino, 'sofia', `${pose}.webp`));
	console.log(`sofia/${pose}.webp: ${r.width}×${r.height}`);
}

for (const [nombre, ancho] of [['nube', 360], ['copa', 1000]]) {
	const r = await sharp(path.join(carpeta, `${nombre}.png`)).resize({ width: ancho }).webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(destino, `${nombre}.webp`));
	console.log(`${nombre}.webp: ${r.width}×${r.height} (${(r.size / 1024).toFixed(0)} KB)`);
}
