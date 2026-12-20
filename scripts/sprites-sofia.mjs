// Exporta los dibujos de "Subir al Árbol" que no son tronco ni rama: Sofía, la nube, la copa, el pasto, el casco y
// la estrella fugaz.
//
//   node scripts/sprites-sofia.mjs [carpeta]      (por defecto temp/arbol)
//
// Sofía (sofia_parada, sofia_salta, sofia_herida en PNG transparente; sofia_duerme, sofia despierta y sofia_pluma
// en JPEG con fondo blanco, que se saca desde los bordes): se recorta cada pose a lo dibujado y todas van a la misma
// escala, la que deja a Sofía parada de ALTO_PARADA px. Salen en img/sofia/<pose>.webp (el juego las apoya por
// abajo al medio).
// La nube y la copa van enteras, achicadas; el casco y la estrella fugaz, recortados a lo dibujado: el juego las ubica con proporciones medidas sobre el dibujo
// (ver NUBE_ARTE y COPA_ARTE en dibujo.js). El pasto (fondo_pasto.psd) va con lo que se ve del lienzo del PSD (la
// capa es más alta), a PASTO_ANCHO px, y el borde de arriba se desvanece unos px para que no quede una línea dura
// contra el cielo.

import sharp from 'sharp';
import agPsd from 'ag-psd';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const ALTO_PARADA = 150; // px: 75 unidades del juego a DPR 2
const PASTO_ANCHO = 1440; // px: 720 unidades (más que la pantalla acostada) a DPR 2
const PASTO_BORDE = 10; // px que se desvanecen arriba
const PASTO_MARCO = 0.03; // parte del ancho que se saca a cada costado: el borde claro del papel, que se notaba al repetirlo
const BLANCO = 236; // desde acá un píxel del borde cuenta como fondo
const POSES = {
	parada: 'sofia_parada.png',
	salta: 'sofia_salta.png',
	herida: 'sofia_herida.png',
	duerme: 'sofia_duerme.jpeg',
	despierta: 'sofia despierta.jpeg',
	pluma: 'sofia_pluma.jpeg',
	casco: 'sofia_casco.png',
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

// Recortados a lo dibujado. La estrella: la cabeza va a la derecha y la estela hacia abajo a la izquierda
for (const [nombre, archivo, ancho] of [['casco', 'casco.png', 160], ['estrella', 'estrella_fugaz.png', 480]]) {
	const { data, info } = await sharp(path.join(carpeta, archivo)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const r = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
		.extract(recorte(data, info.width, info.height))
		.resize({ width: ancho })
		.webp({ quality: 86, alphaQuality: 90 })
		.toFile(path.join(destino, `${nombre}.webp`));
	console.log(`${nombre}.webp: ${r.width}×${r.height} (${(r.size / 1024).toFixed(0)} KB)`);
}

// El pasto: la parte de la capa que queda dentro del lienzo del PSD
const { readPsd, initializeCanvas } = agPsd;
initializeCanvas(
	() => {
		throw new Error('sin canvas');
	},
	(width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);
const psd = readPsd(await readFile(path.join(carpeta, 'fondo_pasto.psd')), { useImageData: true, skipThumbnail: true });
const capa = psd.children.find((c) => c.imageData);
const marco = Math.round(psd.width * PASTO_MARCO);
const visible = {
	left: Math.max(0, -capa.left) + marco,
	top: Math.max(0, -capa.top),
	width: Math.min(psd.width, capa.right) - Math.max(0, capa.left) - 2 * marco,
	height: Math.min(psd.height, capa.bottom) - Math.max(0, capa.top),
};
const { data: pasto, info: infoPasto } = await sharp(Buffer.from(capa.imageData.data.buffer), { raw: { width: capa.imageData.width, height: capa.imageData.height, channels: 4 } })
	.extract(visible)
	.resize({ width: PASTO_ANCHO })
	.raw()
	.toBuffer({ resolveWithObject: true });
for (let y = 0; y < PASTO_BORDE; y++) for (let x = 0; x < infoPasto.width; x++) pasto[(y * infoPasto.width + x) * 4 + 3] = Math.round(255 * ((y + 1) / (PASTO_BORDE + 1)));
const p = await sharp(pasto, { raw: { width: infoPasto.width, height: infoPasto.height, channels: 4 } }).webp({ quality: 80, alphaQuality: 90 }).toFile(path.join(destino, 'pasto.webp'));
console.log(`pasto.webp: ${p.width}×${p.height} (${(p.size / 1024).toFixed(0)} KB)`);
