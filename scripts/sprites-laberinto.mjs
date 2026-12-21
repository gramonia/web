// Exporta los dibujos de "Tomás y el Laberinto del Bosque" desde los originales (temp/laberinto/) a
// public/jugar/laberinto-de-hormigas/img/:
//  - fondo_tierra.jpeg → piso.webp, que empalma consigo mismo (el original casi: se le funden los bordes con su
//    mitad corrida, así no se ve la unión al repetirlo);
//  - tronco_costado.jpeg → pared-v.webp y pared-h.webp (la misma, girada), sin el fondo blanco;
//  - tronco_arriba.jpeg → poste.webp (va en las esquinas y tapa las uniones); arbusto.jpeg → arbusto.webp;
//  - hormiga_mueve.gif → hormiga.webp, una tira con uno de cada dos cuadros (camina en el lugar, mirando para arriba;
//    todos son el doble de lo que hace falta), y hormiga.json (`ancho`, `alto`, `cuadros`, `fps`). Todos con el mismo
//    recorte, para que no tiemble;
//  - tomas_camina.gif → tomas.webp y tomas.json, igual que la hormiga (camina hacia la derecha; para la izquierda se
//    da vuelta en código) y tomas_frente.jpeg → tomas-quieto.webp;
//  - portada_vertical.jpeg y portada_horizontal.jpeg → portada-v.webp y portada-h.webp, el fondo del menú (celu
//    parado o compu y celu acostado).
//
//   node scripts/sprites-laberinto.mjs [carpeta]

import sharp from 'sharp';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/laberinto'));
const destino = path.join(raiz, 'public/jugar/laberinto-de-hormigas/img');
// En px: el doble de lo que se ve con la casilla más grande (`PANTALLA.celdaMax`, 64), porque el lienzo usa hasta
// devicePixelRatio 2. La pared, de largo una casilla; el piso, de lado `PISO_CASILLAS` casillas (ver dibujo.js).
const TAM = { piso: 384, pared: 128, poste: 64, arbusto: 120, hormiga: 112, tomas: 160 };
const FPS = { hormiga: 12, tomas: 14 };
// El menú: lo más grande que se ve (compu y celu parado grande), sin pasarse de peso
const PORTADA = { 'portada-h': { archivo: 'portada_horizontal.jpeg', ancho: 1920 }, 'portada-v': { archivo: 'portada_vertical.jpeg', ancho: 1080 } };

async function guardar(img, nombre, calidad = 86) {
	const archivo = path.join(destino, `${nombre}.webp`);
	const info = await img.webp({ quality: calidad, alphaQuality: 90, effort: 6 }).toFile(archivo);
	console.log(`${nombre}.webp: ${info.width}×${info.height}, ${Math.round((await stat(archivo)).size / 1024)} KB`);
	return info;
}

const crudo = ({ px, ancho, alto }) => sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: ancho, height: alto, channels: 4 } });

async function leerRgba(entrada) {
	const { data, info } = await entrada.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return { px: data, ancho: info.width, alto: info.height };
}

// Saca el fondo blanco conectado a los bordes; el borde del dibujo queda con alfa según qué tan blanco es. Con
// `huecos`, también el blanco puro encerrado (entre las piernas), si es más que una pizca
function sacarFondo(img, { umbral = 228, huecos = false } = {}) {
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
	const inundar = (meter) => {
		while (pila.length) {
			const k = pila.pop();
			const x = k % ancho;
			if (x > 0) meter(k - 1);
			if (x < ancho - 1) meter(k + 1);
			if (k >= ancho) meter(k - ancho);
			if (k < ancho * (alto - 1)) meter(k + ancho);
		}
	};
	inundar(empujar);
	if (huecos) {
		const puro = (k) => {
			const i = k * 4;
			const min = Math.min(px[i], px[i + 1], px[i + 2]);
			return min > 244 && Math.max(px[i], px[i + 1], px[i + 2]) - min < 10;
		};
		const visto = new Uint8Array(ancho * alto);
		for (let k0 = 0; k0 < ancho * alto; k0++) {
			if (fondo[k0] || visto[k0] || !puro(k0)) continue;
			const grupo = [];
			const meter = (k) => {
				if (fondo[k] || visto[k] || !puro(k)) return;
				visto[k] = 1;
				grupo.push(k);
				pila.push(k);
			};
			meter(k0);
			inundar(meter);
			if (grupo.length >= (ancho * alto) / 4000) for (const k of grupo) fondo[k] = 1;
		}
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

// La caja de lo que no es transparente
function caja({ px, ancho, alto }) {
	let x0 = ancho, y0 = alto, x1 = -1, y1 = -1;
	for (let y = 0; y < alto; y++) {
		for (let x = 0; x < ancho; x++) {
			if (px[(y * ancho + x) * 4 + 3] < 8) continue;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
	}
	return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

async function recortado(img, { alto, ancho }) {
	const png = await crudo(img).extract(caja(img)).png().toBuffer();
	return sharp(png).resize({ height: alto, width: ancho, withoutEnlargement: true });
}

// Que empalme: se mezcla con su mitad corrida (que en los bordes ya empalma) solo cerca de los bordes
async function sinUniones(entrada, lado, banda = 0.18) {
	const { data } = await entrada.resize(lado, lado).removeAlpha().raw().toBuffer({ resolveWithObject: true });
	const salida = Buffer.alloc(data.length);
	const medio = lado / 2;
	const peso = (u) => Math.min(1, Math.min(u, lado - 1 - u) / (lado * banda));
	for (let y = 0; y < lado; y++) {
		for (let x = 0; x < lado; x++) {
			const w = Math.min(peso(x), peso(y));
			const a = (y * lado + x) * 3;
			const b = (((y + medio) % lado) * lado + ((x + medio) % lado)) * 3;
			for (let c = 0; c < 3; c++) salida[a + c] = Math.round(data[a + c] * w + data[b + c] * (1 - w));
		}
	}
	return sharp(salida, { raw: { width: lado, height: lado, channels: 3 } });
}

await mkdir(destino, { recursive: true });

await guardar(await sinUniones(sharp(path.join(carpeta, 'fondo_tierra.jpeg')), TAM.piso), 'piso', 80);

const pared = await (await recortado(sacarFondo(await leerRgba(sharp(path.join(carpeta, 'tronco_costado.jpeg')))), { alto: TAM.pared })).png().toBuffer();
await guardar(sharp(pared), 'pared-v');
await guardar(sharp(pared).rotate(90), 'pared-h');

await guardar(await recortado(sacarFondo(await leerRgba(sharp(path.join(carpeta, 'tronco_arriba.jpeg')))), { ancho: TAM.poste }), 'poste');
await guardar(await recortado(sacarFondo(await leerRgba(sharp(path.join(carpeta, 'arbusto.jpeg')))), { ancho: TAM.arbusto }), 'arbusto');

// Una tira con uno de cada dos cuadros del GIF, sin fondo y todos con la caja que los contiene a todos
async function tira(original, nombre) {
	const gif = path.join(carpeta, original);
	const { pages } = await sharp(gif).metadata();
	const cuadros = [];
	for (let k = 0; k < pages; k += 2) cuadros.push(sacarFondo(await leerRgba(sharp(gif, { page: k })), { huecos: nombre === 'tomas' }));
	const cajas = cuadros.map(caja);
	const izq = Math.min(...cajas.map((c) => c.left)), arriba = Math.min(...cajas.map((c) => c.top));
	const todo = {
		left: izq,
		top: arriba,
		width: Math.max(...cajas.map((c) => c.left + c.width)) - izq,
		height: Math.max(...cajas.map((c) => c.top + c.height)) - arriba,
	};
	const alto = TAM[nombre];
	const ancho = Math.round((todo.width / todo.height) * alto);
	const tiras = await Promise.all(cuadros.map(async (img, k) => ({ input: await crudo(img).extract(todo).resize(ancho, alto).png().toBuffer(), left: k * ancho, top: 0 })));
	await guardar(sharp({ create: { width: ancho * cuadros.length, height: alto, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiras), nombre);
	await writeFile(path.join(destino, `${nombre}.json`), JSON.stringify({ ancho, alto, cuadros: cuadros.length, fps: FPS[nombre] }) + '\n');
	console.log(`${nombre}.json: ${cuadros.length} cuadros de ${ancho}×${alto}`);
}

await tira('hormiga_mueve.gif', 'hormiga');
await tira('tomas_camina.gif', 'tomas');
await guardar(await recortado(sacarFondo(await leerRgba(sharp(path.join(carpeta, 'tomas_frente.jpeg'))), { huecos: true }), { alto: TAM.tomas }), 'tomas-quieto');

for (const [nombre, { archivo, ancho }] of Object.entries(PORTADA)) {
	await guardar(sharp(path.join(carpeta, archivo)).resize({ width: ancho }), nombre, 76);
}
