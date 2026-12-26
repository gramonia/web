// Las gemas de Las gemas de los dragones, desde los dibujos: sin el fondo blanco y todas al mismo tamaño.
//
//   node scripts/gemas-dragones.mjs [carpeta]      (por defecto temp/montana-dragon/, con gema_1.jpeg … gema_9.jpeg)
//
// Usa sharp (ya viene con Astro). Salida: public/jugar/gemas-de-los-dragones/img/gema-1.webp … gema-9.webp, en el
// orden de GEMAS (config.js del juego).

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinFondo, TRANSPARENTE } from './dibujo-sin-fondo.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/montana-dragon'));
const destino = path.join(raiz, 'public/jugar/gemas-de-los-dragones/img');
const LADO = 160; // la gema más grande se ve a unos 70 px: alcanza para DPR 2

await mkdir(destino, { recursive: true });
await Promise.all(Array.from({ length: 9 }, async (_, k) =>
	sharp(await sinFondo(path.join(carpeta, `gema_${k + 1}.jpeg`)))
		.resize(LADO, LADO, { fit: 'contain', background: TRANSPARENTE })
		.webp({ quality: 86, alphaQuality: 90, effort: 6 })
		.toFile(path.join(destino, `gema-${k + 1}.webp`))));
console.log(`9 gemas en ${path.relative(raiz, destino)}`);
