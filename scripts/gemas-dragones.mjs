// Gemas provisorias de Las gemas de los dragones, "pintadas" por código: contorno irregular, facetas de acuarela y brillo.
// Se pisan con los dibujos cuando estén (docs/dibujos-montana-dragon.md).
//
//   node scripts/gemas-dragones.mjs
//
// Usa sharp (ya viene con Astro). Salida: public/jugar/gemas-de-los-dragones/img/gema-1.webp … gema-9.webp, en el
// orden de GEMAS (config.js del juego).

import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const destino = path.join(raiz, 'public/jugar/gemas-de-los-dragones/img');
const LADO = 160; // la gema más grande se ve a unos 70 px: alcanza para DPR 2

const tokens = await readFile(path.join(raiz, 'public/jugar/comun/tokens.css'), 'utf8');
const token = (nombre) => tokens.match(new RegExp(`--${nombre}: (#[0-9a-f]{6})`))[1];
const CONTORNO = token('contorno');

const rueda = (n, radio, giro = 0) => Array.from({ length: n }, (_, i) => {
	const a = giro + (i * 2 * Math.PI) / n;
	return [50 + radio * Math.cos(a), 50 + radio * Math.sin(a)];
});
const estrella = Array.from({ length: 10 }, (_, i) => {
	const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 26 : 48;
	return [50 + r * Math.cos(a), 53 + r * Math.sin(a)];
});

const GEMAS = [
	{ color: token('arcoiris-rojo'), puntos: [[50, 28], [64, 13], [83, 15], [95, 34], [89, 56], [50, 94], [11, 56], [5, 34], [17, 15], [36, 13]] },
	{ color: token('arcoiris-amarillo'), puntos: estrella },
	{ color: token('arcoiris-verde'), puntos: [[28, 7], [72, 7], [93, 28], [93, 72], [72, 93], [28, 93], [7, 72], [7, 28]] },
	{ color: token('arcoiris-azul'), puntos: [[50, 3], [71, 26], [90, 50], [71, 74], [50, 97], [29, 74], [10, 50], [29, 26]] },
	{ color: token('arcoiris-violeta'), puntos: [[42, 9], [58, 9], [95, 76], [87, 90], [13, 90], [5, 76]], centro: [50, 62] },
	{ color: token('arcoiris-naranja'), puntos: rueda(6, 46) },
	{ color: token('arcoiris-celeste'), puntos: [[50, 3], [66, 28], [81, 52], [83, 71], [70, 89], [50, 96], [30, 89], [17, 71], [19, 52], [34, 28]], centro: [50, 62] },
	{ color: '#fbeed3', puntos: rueda(16, 45), perla: true },
	{ color: '#3f394f', puntos: [[23, 11], [77, 11], [96, 40], [50, 95], [4, 40]], centro: [50, 42] },
];

const canales = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mezclar = (a, b, k) => `rgb(${canales(a).map((v, i) => Math.round(v * (1 - k) + canales(b)[i] * k))})`;

function dibujar({ color, puntos, centro: [cx, cy] = [50, 50], perla }, semilla) {
	const mesa = puntos.map(([x, y]) => [cx + (x - cx) * 0.56, cy + (y - cy) * 0.56]);
	const facetas = puntos.map((p, i) => {
		const j = (i + 1) % puntos.length, q = puntos[j];
		const luz = Math.cos(Math.atan2((p[1] + q[1]) / 2 - cy, (p[0] + q[0]) / 2 - cx) + 2.2);
		const tinta = luz > 0 ? mezclar(color, '#ffffff', luz * 0.45) : mezclar(color, '#2a1440', -luz * 0.34);
		return `<path fill="${tinta}" d="M${p}L${q}L${mesa[j]}L${mesa[i]}Z"/>`;
	}).join('');
	const cuerpo = perla
		? `<circle cx="50" cy="50" r="45" fill="url(#nacar)"/>
			<path d="M46 50h8l3 25q-7 3-14 0Z" fill="#8a5a2b" stroke="${CONTORNO}" stroke-width="2"/>
			<path d="M50 20c9-2 15 4 15 10 8 3 7 15-1 17-5 6-13 5-15 2-6 4-14 1-15-5-8-4-6-14 1-16 1-6 8-9 15-8Z" fill="${token('arcoiris-verde')}" stroke="${CONTORNO}" stroke-width="2.5"/>
			<circle cx="43" cy="31" r="6" fill="#a9dd9c" opacity=".8"/>`
		: `${facetas}<polygon points="${mesa.join(' ')}" fill="${mezclar(color, '#ffffff', 0.2)}"/>
			<polygon points="${mesa.join(' ')}" fill="url(#mesa)"/>`;
	const silueta = `<polygon points="${puntos.join(' ')}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${LADO * 2}" height="${LADO * 2}" viewBox="-5 -5 110 110">
		<defs>
			<filter id="pulso" x="-10%" y="-10%" width="120%" height="120%">
				<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${semilla}"/>
				<feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/>
			</filter>
			<filter id="agua" x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="${semilla + 20}"/>
				<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.6 0 0 0 -.62"/>
			</filter>
			<linearGradient id="mesa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient>
			<radialGradient id="nacar" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="${color}"/><stop offset="1" stop-color="#d9b8d8"/></radialGradient>
			<clipPath id="forma">${silueta}</clipPath>
		</defs>
		<g filter="url(#pulso)">
			<g clip-path="url(#forma)">${cuerpo}<rect x="-5" y="-5" width="110" height="110" filter="url(#agua)" opacity=".45"/></g>
			<g fill="none" stroke="${CONTORNO}" stroke-width="5.5" stroke-linejoin="round">${silueta}</g>
			<path d="M${cx - 17} ${cy - 6}q3-10 12-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".9"/>
		</g>
	</svg>`;
}

await mkdir(destino, { recursive: true });
await Promise.all(GEMAS.map((gema, i) =>
	sharp(Buffer.from(dibujar(gema, i + 1))).resize(LADO, LADO).webp({ quality: 86 }).toFile(path.join(destino, `gema-${i + 1}.webp`))));
console.log(`${GEMAS.length} gemas en ${path.relative(raiz, destino)}`);
