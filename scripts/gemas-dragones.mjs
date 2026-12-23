// Las gemas de Las gemas de los dragones, desde los dibujos: les saca el fondo blanco y las lleva todas al mismo tamaño.
// La que no tiene dibujo todavía (docs/dibujos-montana-dragon.md) se pinta por código (PROVISORIAS).
//
//   node scripts/gemas-dragones.mjs [carpeta]      (por defecto temp/montana-dragon/, con gema_1.jpeg … gema_9.jpeg)
//
// Usa sharp (ya viene con Astro). Salida: public/jugar/gemas-de-los-dragones/img/gema-1.webp … gema-9.webp, en el
// orden de GEMAS (config.js del juego).

import sharp from 'sharp';
import { access, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/montana-dragon'));
const destino = path.join(raiz, 'public/jugar/gemas-de-los-dragones/img');
const LADO = 160; // la gema más grande se ve a unos 70 px: alcanza para DPR 2
const TRABAJO = 640; // tamaño al que se recorta el fondo, antes de achicar

const tokens = await readFile(path.join(raiz, 'public/jugar/comun/tokens.css'), 'utf8');
const token = (nombre) => tokens.match(new RegExp(`--${nombre}: (#[0-9a-f]{6})`))[1];
const CONTORNO = token('contorno');

const PROVISORIAS = {
	5: { color: token('arcoiris-violeta'), puntos: [[42, 9], [58, 9], [95, 76], [87, 90], [13, 90], [5, 76]], centro: [50, 62] },
};

const canales = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mezclar = (a, b, k) => `rgb(${canales(a).map((v, i) => Math.round(v * (1 - k) + canales(b)[i] * k))})`;

function pintar({ color, puntos, centro: [cx, cy] }, semilla) {
	const mesa = puntos.map(([x, y]) => [cx + (x - cx) * 0.56, cy + (y - cy) * 0.56]);
	const linea = `stroke="${CONTORNO}" stroke-linejoin="round"`;
	const facetas = puntos.map((p, i) => {
		const j = (i + 1) % puntos.length, q = puntos[j];
		const luz = Math.cos(Math.atan2((p[1] + q[1]) / 2 - cy, (p[0] + q[0]) / 2 - cx) + 2.2);
		const tinta = luz > 0 ? mezclar(color, '#ffffff', luz * 0.5) : mezclar(color, '#2a1440', -luz * 0.36);
		return `<path fill="${tinta}" ${linea} stroke-width="1" d="M${p}L${q}L${mesa[j]}L${mesa[i]}Z"/>`;
	}).join('');
	const silueta = `<polygon points="${puntos.join(' ')}"/>`;
	return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${TRABAJO}" height="${TRABAJO}" viewBox="0 0 100 100">
		<defs>
			<filter id="pulso" x="-10%" y="-10%" width="120%" height="120%">
				<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${semilla}"/>
				<feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/>
			</filter>
			<filter id="agua" x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="4" seed="${semilla + 20}"/>
				<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.2 0 0 0 -.8"/>
			</filter>
			<clipPath id="forma">${silueta}</clipPath>
		</defs>
		<g filter="url(#pulso)">
			<g clip-path="url(#forma)">${facetas}<polygon points="${mesa.join(' ')}" fill="${mezclar(color, '#ffffff', 0.22)}" ${linea} stroke-width="1"/>
				<rect width="100" height="100" filter="url(#agua)" opacity=".5"/></g>
			<g fill="none" ${linea} stroke-width="2.6">${silueta}</g>
			<path d="M${cx - 13} ${cy - 13}q1 6 6 7q-5 1-6 7q-1-6-6-7q5-1 6-7Z" fill="#fff"/>
		</g>
	</svg>`);
}

// Transparenta el blanco conectado con los bordes; en el filo, según qué tan blanco es
async function sinFondo(archivo) {
	const { data: px, info } = await sharp(archivo).resize(TRABAJO, TRABAJO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const { width: w, height: h } = info;
	const claro = (k) => Math.min(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]);
	const fondo = new Uint8Array(w * h);
	const pila = [];
	const meter = (k) => {
		if (fondo[k] || claro(k) < 226) return;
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
	return sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

const existe = (archivo) => access(archivo).then(() => true, () => false);
await mkdir(destino, { recursive: true });
await Promise.all(Array.from({ length: 9 }, async (_, k) => {
	const n = k + 1, dibujo = path.join(carpeta, `gema_${n}.jpeg`);
	const hay = await existe(dibujo);
	if (!hay && !PROVISORIAS[n]) throw new Error(`Falta ${dibujo}`);
	const entera = await sharp(hay ? await sinFondo(dibujo) : pintar(PROVISORIAS[n], n)).trim({ threshold: 1 }).toBuffer();
	await sharp(entera).resize(LADO, LADO, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(destino, `gema-${n}.webp`));
	if (!hay) console.log(`gema-${n}: provisoria, falta el dibujo`);
}));
console.log(`9 gemas en ${path.relative(raiz, destino)}`);
