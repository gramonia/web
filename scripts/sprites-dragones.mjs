// Fondos, dragones y portadas de los juegos de la Montaña Dragón. El grupo de dragones se arma con los dragones sueltos.
// Las imágenes para compartir van aparte: scripts/imagenes-og.mjs.
//
//   node scripts/sprites-dragones.mjs [carpeta]      (por defecto temp/montana-dragon/)
//
// Usa sharp (ya viene con Astro). Espera fondo_celu.jpeg, fondo_compu.jpeg, dragon_{rojo,amarillo,verde,violeta}.jpeg,
// portada_gemas.jpeg y portada_nidos.jpeg. Salida: public/img/montana-dragon/ (lo que
// comparten los juegos; fuera de comun/ para que no lo descarguen los instalables) y public/img/juegos/<slug>.webp.

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinFondo, TRANSPARENTE } from './dibujo-sin-fondo.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/montana-dragon'));
const destino = path.join(raiz, 'public/img/montana-dragon');
const portada = (slug) => path.join(raiz, `public/img/juegos/${slug}.webp`);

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
// `recorte`: x, y y lado, en partes del dibujo. Saca el borde de papel y acerca al dragón, que en la tarjeta se ve chico
const PORTADAS = [
	{ slug: 'gemas-de-los-dragones', dibujo: 'portada_gemas', recorte: [0.06, 0.08, 0.89] },
	{ slug: 'dragones-en-su-nido', dibujo: 'portada_nidos', recorte: [0.17, 0.25, 0.7] },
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

for (const { slug, dibujo, recorte: [x, y, parte] } of PORTADAS) {
	const original = sharp(path.join(carpeta, `${dibujo}.jpeg`));
	const { width } = await original.metadata();
	const lado = Math.round(width * parte);
	await original.extract({ left: Math.round(width * x), top: Math.round(width * y), width: lado, height: lado }).resize(256, 256).webp({ quality: 84 }).toFile(portada(slug));
}
console.log('Listo: fondos, dragones y portadas.');
