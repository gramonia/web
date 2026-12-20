// Exporta los dibujos de "Los quesos de Kiribiki" desde los originales (temp/kiribiki/):
//  - fondo.jpeg → img/fondo.webp (el tambo entero, apaisado: el juego vertical muestra el medio y la intro, el botón
//    rojo de la izquierda);
//  - kiribiki_queso.jpeg, kiribiki_perdio.jpeg, kiribiki_asco.jpeg y kiribiki_quesos.jpeg (con el bolso lleno, al
//    terminar) → img/kiribiki-queso.webp, kiribiki-perdio.webp, kiribiki-asco.webp y kiribiki-quesos.webp, sin el
//    fondo blanco y recortados;
//  - queso_chocolate.jpeg y polvo.jpeg → img/chocolate.webp y img/polvo.webp (la mugre), sin el fondo blanco;
//  - telaraña.png → img/telarana.webp;
//  - gruyere.psd, sardo.psd, mardelplata.psd y roquefort.psd → img/<queso>.webp. Cada PSD es un recorte de la misma
//    lámina: la capa es más grande que el documento y se usa solo lo que entra en el documento;
//  - la portada del catálogo, public/img/juegos/quesos-de-kiribiki.webp (256 × 256).
//
//   node scripts/sprites-kiribiki.mjs [carpeta]

import sharp from 'sharp';
import agPsd from 'ag-psd';
import { mkdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const { readPsd, initializeCanvas } = agPsd;
initializeCanvas(
	() => {
		throw new Error('sin canvas');
	},
	(width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/kiribiki'));
const destino = path.join(raiz, 'public/jugar/quesos-de-kiribiki/img');
// Alto en px de cada cosa: el doble de lo que se ve en el juego (el lienzo usa hasta devicePixelRatio 2)
const ALTO = { fondo: 1280, kiribiki: 340, queso: 120, telarana: 120 };

async function guardar(img, nombre) {
	const archivo = path.join(destino, `${nombre}.webp`);
	const info = await img.webp({ quality: nombre === 'fondo' ? 78 : 86, alphaQuality: 90, effort: 6 }).toFile(archivo);
	console.log(`${nombre}.webp: ${info.width}×${info.height}, ${Math.round((await stat(archivo)).size / 1024)} KB`);
}

const crudo = ({ px, ancho, alto }) => sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: ancho, height: alto, channels: 4 } });

async function leerRgba(archivo) {
	const { data, info } = await sharp(archivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return { px: data, ancho: info.width, alto: info.height };
}

// Saca el fondo blanco conectado a los bordes; el borde del dibujo queda con alfa según qué tan blanco es
function sacarFondo(img, umbral = 232) {
	const { px, ancho, alto } = img;
	const blanco = (k) => {
		const i = k * 4;
		const min = Math.min(px[i], px[i + 1], px[i + 2]);
		return min > umbral && Math.max(px[i], px[i + 1], px[i + 2]) - min < 24;
	};
	const fondo = new Uint8Array(ancho * alto);
	const pila = [];
	const empujar = (k) => {
		if (fondo[k] || !blanco(k)) return;
		fondo[k] = 1;
		pila.push(k);
	};
	for (let x = 0; x < ancho; x++) empujar(x), empujar((alto - 1) * ancho + x);
	for (let y = 0; y < alto; y++) empujar(y * ancho), empujar(y * ancho + ancho - 1);
	while (pila.length) {
		const k = pila.pop();
		const x = k % ancho;
		if (x > 0) empujar(k - 1);
		if (x < ancho - 1) empujar(k + 1);
		if (k >= ancho) empujar(k - ancho);
		if (k < ancho * (alto - 1)) empujar(k + ancho);
	}
	for (let k = 0; k < ancho * alto; k++) {
		const i = k * 4;
		if (fondo[k]) {
			px[i + 3] = 0;
			continue;
		}
		const x = k % ancho;
		const toca = (x > 0 && fondo[k - 1]) || (x < ancho - 1 && fondo[k + 1]) || fondo[k - ancho] || fondo[k + ancho];
		if (toca) px[i + 3] = Math.max(0, Math.min(255, Math.round(((255 - Math.min(px[i], px[i + 1], px[i + 2])) / 50) * 255)));
	}
	return img;
}

async function recortado(img, alto) {
	const png = await crudo(img).trim({ threshold: 1 }).png().toBuffer();
	return sharp(png).resize({ height: alto, withoutEnlargement: true });
}

// La capa de un PSD, recortada a lo que entra en el documento
function leerPsd(archivo, buffer) {
	const psd = readPsd(buffer, { useImageData: true, skipThumbnail: true });
	const capa = psd.children.find((c) => c.imageData && !c.hidden);
	if (!capa) throw new Error(`${archivo}: sin capa con dibujo`);
	const d = capa.imageData;
	const px = Buffer.alloc(psd.width * psd.height * 4);
	for (let y = 0; y < psd.height; y++) {
		const yc = y - capa.top;
		if (yc < 0 || yc >= d.height) continue;
		for (let x = 0; x < psd.width; x++) {
			const xc = x - capa.left;
			if (xc < 0 || xc >= d.width) continue;
			const o = (yc * d.width + xc) * 4;
			px.set(d.data.subarray(o, o + 4), (y * psd.width + x) * 4);
		}
	}
	return { px, ancho: psd.width, alto: psd.height };
}

await mkdir(destino, { recursive: true });

await guardar(sharp(path.join(carpeta, 'fondo.jpeg')).resize({ height: ALTO.fondo }), 'fondo');

for (const [original, nombre] of [['kiribiki_queso.jpeg', 'kiribiki-queso'], ['kiribiki_perdio.jpeg', 'kiribiki-perdio'], ['kiribiki_asco.jpeg', 'kiribiki-asco'], ['kiribiki_quesos.jpeg', 'kiribiki-quesos']]) {
	await guardar(await recortado(sacarFondo(await leerRgba(path.join(carpeta, original))), ALTO.kiribiki), nombre);
}

for (const [original, nombre] of [['queso_chocolate.jpeg', 'chocolate'], ['polvo.jpeg', 'polvo']]) {
	await guardar(await recortado(sacarFondo(await leerRgba(path.join(carpeta, original))), ALTO.queso), nombre);
}

// La telaraña original es de hilos finísimos: se refuerzan (más opacos y más oscuros) para que se vea al caer
const tela = await leerRgba(path.join(carpeta, 'telaraña.png'));
for (let i = 0; i < tela.px.length; i += 4) {
	tela.px[i + 3] = Math.min(255, tela.px[i + 3] * 3);
	for (let c = 0; c < 3; c++) tela.px[i + c] = Math.round(tela.px[i + c] * 0.6);
}
await guardar(await recortado(tela, ALTO.telarana), 'telarana');

for (const queso of ['gruyere', 'sardo', 'mardelplata', 'roquefort']) {
	const archivo = path.join(carpeta, `${queso}.psd`);
	const img = leerPsd(archivo, await readFile(archivo));
	await guardar(await recortado(img, ALTO.queso), queso);
}

// Portada del catálogo: Kiribiki con el bolso sobre el tambo
const portada = path.join(raiz, 'public/img/juegos/quesos-de-kiribiki.webp');
const fondoPortada = await sharp(path.join(carpeta, 'fondo.jpeg')).extract({ left: 900, top: 300, width: 900, height: 900 }).resize(256, 256).toBuffer();
const kiri = await sharp(path.join(destino, 'kiribiki-queso.webp')).resize({ height: 220 }).toBuffer();
const { width: anchoKiri } = await sharp(kiri).metadata();
await sharp(fondoPortada)
	.composite([{ input: kiri, left: Math.round((256 - anchoKiri) / 2), top: 30 }])
	.webp({ quality: 84 })
	.toFile(portada);
console.log('portada: public/img/juegos/quesos-de-kiribiki.webp');
