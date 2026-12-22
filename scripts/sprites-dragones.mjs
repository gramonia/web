// Fondo, dragones y portadas (provisorios) de los juegos de la Montaña Dragón. Lo que falta dibujar está en
// docs/dibujos-montana-dragon.md.
//
//   node scripts/sprites-dragones.mjs [dragones.webp]      (por defecto, el de temp/montana-dragon/prototipo/img/)
//
// Usa sharp (ya viene con Astro). El original es el mismo dibujo de public/img/personajes/dragones.webp, al doble de
// tamaño: con el del sitio las caras salen borrosas. Correr antes scripts/gemas-dragones.mjs (la portada usa las gemas).
// Salida: public/img/montana-dragon/ (lo que comparten los juegos; fuera de comun/ para que no lo descarguen los
// instalables) y public/img/juegos/<slug>.webp.

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const original = path.resolve(process.argv[2] || path.join(raiz, 'temp/montana-dragon/prototipo/img/dragones.webp'));
const destino = path.join(raiz, 'public/img/montana-dragon');
const mapa = path.join(raiz, 'public/img/mapa/mapa.webp');
const gema = (n) => path.join(raiz, `public/jugar/gemas-de-los-dragones/img/gema-${n}.webp`);

const MONTANA = { left: 640, top: 650, width: 370, height: 480 };
const CARAS = { // sobre el original de 640 × 501
	violeta: { left: 172, top: 12, width: 138, height: 138 },
	fuego: { left: 394, top: 12, width: 150, height: 150 },
};

await mkdir(destino, { recursive: true });
await sharp(mapa).extract(MONTANA).resize({ width: 1000, kernel: 'lanczos3' }).webp({ quality: 72 }).toFile(path.join(destino, 'fondo.webp'));
await sharp(original).webp({ quality: 84 }).toFile(path.join(destino, 'dragones.webp'));
for (const [nombre, caja] of Object.entries(CARAS)) {
	await sharp(original).extract(caja).webp({ quality: 86 }).toFile(path.join(destino, `${nombre}.webp`));
}

const cielo = await sharp(mapa).extract({ ...MONTANA, height: 370 }).resize(256, 256).modulate({ brightness: 1.15 }).toBuffer();
const pareja = await sharp(original).resize({ width: 236 }).toBuffer();
const gemas = await Promise.all([1, 2, 4, 7].map(async (n, i) => ({ input: await sharp(gema(n)).resize(58, 58).toBuffer(), left: 8 + i * 61, top: 192 })));
await sharp(cielo).composite([{ input: pareja, left: 10, top: 14 }, ...gemas]).webp({ quality: 84 }).toFile(path.join(raiz, 'public/img/juegos/gemas-de-los-dragones.webp'));
console.log('Listo: fondo, dragones, caras y portada.');
