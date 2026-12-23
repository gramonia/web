// Fondos, dragones y portadas de los juegos de la Montaña Dragón. Las portadas y el grupo de dragones se arman con los
// otros dibujos hasta que estén los suyos (docs/dibujos-montana-dragon.md).
//
//   node scripts/sprites-dragones.mjs [carpeta]      (por defecto temp/montana-dragon/)
//
// Usa sharp (ya viene con Astro). Espera fondo_celu.jpeg, fondo_compu.jpeg y dragon_{rojo,amarillo,verde,violeta}.jpeg.
// Correr antes scripts/gemas-dragones.mjs (la portada usa las gemas). Salida: public/img/montana-dragon/ (lo que
// comparten los juegos; fuera de comun/ para que no lo descarguen los instalables) y public/img/juegos/<slug>.webp.

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinFondo, TRANSPARENTE } from './dibujo-sin-fondo.mjs';
import { NIDOS } from '../public/jugar/dragones-en-su-nido/config.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/montana-dragon'));
const destino = path.join(raiz, 'public/img/montana-dragon');
const portada = (slug) => path.join(raiz, `public/img/juegos/${slug}.webp`);
const gema = (n) => path.join(raiz, `public/jugar/gemas-de-los-dragones/img/gema-${n}.webp`);

const FONDOS = { celu: 1080, compu: 1920 }; // ancho en px
const LADO = 160; // el dragón más grande se ve a unos 80 px: alcanza para DPR 2
const COLORES = ['rojo', 'amarillo', 'verde', 'violeta'];
// Todos miran a la derecha: los dos de la derecha se dan vuelta, para que se miren
const GRUPO = [
	{ color: 'amarillo', alto: 300, x: 0 },
	{ color: 'verde', alto: 270, x: 425, espejo: true },
	{ color: 'violeta', alto: 300, x: 165 },
	{ color: 'rojo', alto: 250, x: 318, espejo: true },
];

await mkdir(destino, { recursive: true });
for (const [nombre, ancho] of Object.entries(FONDOS)) {
	await sharp(path.join(carpeta, `fondo_${nombre}.jpeg`)).resize({ width: ancho }).webp({ quality: 74, effort: 6 }).toFile(path.join(destino, `fondo-${nombre}.webp`));
}

const dragones = Object.fromEntries(await Promise.all(COLORES.map(async (c) => [c, await sinFondo(path.join(carpeta, `dragon_${c}.jpeg`))])));
const cuadrado = (color, lado) => sharp(dragones[color]).resize(lado, lado, { fit: 'contain', background: TRANSPARENTE });
for (const color of COLORES) {
	await cuadrado(color, LADO).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(destino, `dragon-${color}.webp`));
}

const parados = await Promise.all(GRUPO.map(async ({ color, alto, x, espejo }) => ({ input: await sharp(dragones[color]).resize({ height: alto }).flop(Boolean(espejo)).toBuffer(), left: x, top: 300 - alto })));
await sharp({ create: { width: 640, height: 300, channels: 4, background: TRANSPARENTE } }).composite(parados).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(path.join(destino, 'dragones.webp'));

const cielo = await sharp(path.join(carpeta, 'fondo_compu.jpeg')).resize(256, 256, { position: 'centre' }).toBuffer();
const gemas = await Promise.all([1, 2, 4, 5].map(async (n, i) => ({ input: await sharp(gema(n)).resize(58, 58).toBuffer(), left: 8 + i * 61, top: 190 })));
await sharp(cielo).composite([{ input: await cuadrado('violeta', 184).toBuffer(), left: 36, top: 8 }, ...gemas]).webp({ quality: 84 }).toFile(portada('gemas-de-los-dragones'));

const nidos = [['rojo', 0], ['amarillo', 1], ['verde', 2], ['violeta', 4]];
const casillas = await Promise.all(nidos.map(async ([color, z], i) => ({
	input: await sharp({ create: { width: 126, height: 126, channels: 3, background: NIDOS[z] } }).composite([{ input: await cuadrado(color, 112).toBuffer(), left: 7, top: 7 }]).png().toBuffer(),
	left: (i % 2) * 130,
	top: (i >> 1) * 130,
})));
await sharp({ create: { width: 256, height: 256, channels: 3, background: '#3b2a14' } }).composite(casillas).webp({ quality: 84 }).toFile(portada('dragones-en-su-nido'));
console.log('Listo: fondos, dragones y portadas.');
