// Genera las ramas de "Subir al Árbol" (pixel art) a partir de los originales de PixelLab.
//
//   node scripts/sprites-arbol.mjs [carpeta]      (por defecto temp/arbol)
//
// Usa sharp (ya viene con Astro). Espera en la carpeta:
//  - gruesa/tileset.png + gruesa/metadata.json: tileset de costado de PixelLab (grilla dual de esquinas, 16 px).
//    De ahí salen la rama gruesa (base, centro repetible, punta), la fina (la misma, con menos corteza) y el tronco.
//  - ramita/original.png y hoja/original.png: solo referencia. PixelLab las dio onduladas y redondeadas, así que
//    acá se dibujan a mano con la misma paleta (superficie plana, que es lo que pide la colisión).
//
// Salida: public/jugar/subir-al-arbol/img/ramas.webp (sin pérdida) y ramas.json con cada cuadro y su colisión:
//   superficie: fila donde se apoyan los pies; pisableDesde/pisableHasta: columnas que cuentan como plataforma.

import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const origen = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');

// Paleta del juego para las ramas: madera, verdes, contorno y el toque mágico. Todo se reduce a estos colores.
export const PALETA = {
	h: '#3b2a14', // contorno
	k: '#44262c',
	n: '#5a3433',
	o: '#673d35',
	q: '#804d33',
	g: '#9c6a3a',
	j: '#35653f',
	v: '#40753f',
	d: '#5d9244',
	c: '#99d350',
	l: '#8a5cb5', // lila
	e: '#f6b73c', // dorado
};
const RGB = Object.fromEntries(Object.entries(PALETA).map(([k, h]) => [k, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]));

// Imagen chica en memoria: { ancho, alto, px: Array de letras de PALETA o '.' }
const nueva = (ancho, alto) => ({ ancho, alto, px: Array(ancho * alto).fill('.') });
const get = (im, x, y) => (x < 0 || y < 0 || x >= im.ancho || y >= im.alto ? '.' : im.px[y * im.ancho + x]);
const set = (im, x, y, c) => x >= 0 && y >= 0 && x < im.ancho && y < im.alto && (im.px[y * im.ancho + x] = c);

// El lila es solo para las vetas violetas: el borde verde azulado de las hojitas quedaría lila por cercanía
function cercano([r, g, b]) {
	let mejor = '.', dist = Infinity;
	for (const [k, [R, G, B]] of Object.entries(RGB)) {
		if (k === 'l' && g >= Math.min(r, b)) continue;
		const d = 2 * (r - R) ** 2 + 4 * (g - G) ** 2 + 3 * (b - B) ** 2;
		if (d < dist) [mejor, dist] = [k, d];
	}
	return mejor;
}

async function cargar(archivo) {
	const { data, info } = await sharp(archivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const im = nueva(info.width, info.height);
	for (let i = 0; i < im.px.length; i++) if (data[i * 4 + 3] >= 128) im.px[i] = cercano([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
	return im;
}

function recortar(im, x0, y0, ancho, alto) {
	const r = nueva(ancho, alto);
	for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) set(r, x, y, get(im, x0 + x, y0 + y));
	return r;
}

function pegar(destinoIm, im, x0, y0) {
	for (let y = 0; y < im.alto; y++) for (let x = 0; x < im.ancho; x++) if (get(im, x, y) !== '.') set(destinoIm, x0 + x, y0 + y, get(im, x, y));
}

const deFilas = (filas) => {
	const im = nueva(filas[0].length, filas.length);
	filas.forEach((f, y) => {
		if (f.length !== im.ancho) throw new Error(`fila ${y} de ${f.length} en vez de ${im.ancho}: ${f}`);
		[...f].forEach((c, x) => set(im, x, y, c));
	});
	return im;
};

// Grilla dual de PixelLab: cada esquina es "lower" (madera) o "upper" (aire). Una plataforma de una fila sale de
// dos filas de tiles: arriba los que tienen madera solo en las esquinas de abajo, abajo los que la tienen arriba.
async function plataformaGruesa() {
	const meta = JSON.parse(await readFile(path.join(origen, 'gruesa/metadata.json'), 'utf8'));
	const tileset = await cargar(path.join(origen, 'gruesa/tileset.png'));
	const caja = Object.fromEntries(meta.tileset_data.tiles.map((t) => [t.name, t.bounding_box]));
	const filas = [
		['wang_14', 'wang_12', 'wang_12', 'wang_12', 'wang_13'],
		['wang_11', 'wang_3', 'wang_3', 'wang_3', 'wang_7'],
	];
	const im = nueva(80, 32);
	filas.forEach((fila, fy) => fila.forEach((n, fx) => pegar(im, recortar(tileset, caja[n].x, caja[n].y, 16, 16), fx * 16, fy * 16)));
	return { im, macizo: recortar(tileset, caja.wang_0.x, caja.wang_0.y, 16, 16) };
}

// La plataforma ocupa las filas 9 a 20 de las 32: el recorte de 16 deja la superficie (las hojas) en la fila 2
const ARRIBA_GRUESA = 7;
// La fina: las hojas y un poco de corteza (filas 9 a 14) más el borde de abajo (19 y 20)
const FILAS_FINA = [9, 10, 11, 12, 13, 14, 19, 20];

function fina(plataforma, x0) {
	const im = nueva(16, 8);
	FILAS_FINA.forEach((fy, y) => {
		for (let x = 0; x < 16; x++) set(im, x, y, get(plataforma, x0 + x, fy));
	});
	return im;
}

function tronco(macizo) {
	const im = nueva(32, 32);
	for (let y = 0; y < 32; y += 16) for (let x = 0; x < 32; x += 16) pegar(im, macizo, x, y);
	for (let y = 0; y < 32; y++) {
		set(im, 0, y, 'h');
		set(im, 31, y, 'h');
	}
	return im;
}

// Ramita, 32×8: entera, con grieta y partida en dos
const RAMITA = deFilas([
	'................................',
	'.hhhhhhhhhhhhhhhhhhhhhhhhhhhh...',
	'hgggggqggggggggqgggggggggggqqh..',
	'hqqqqqoqqqqqoqqqqqqqoqqqqqqqqhcc',
	'hooqqoooqqqoooqqqqoooqqqqoooohdc',
	'.hhhhhhhhhhhhhhhhhhhhhhhhhhhh.vd',
	'.....kk.........kk...........v..',
	'................................',
]);

function ramitaConGrieta() {
	const im = recortar(RAMITA, 0, 0, 32, 8);
	set(im, 15, 1, '.');
	set(im, 15, 2, 'h');
	set(im, 16, 3, 'h');
	set(im, 15, 4, 'h');
	set(im, 16, 5, '.');
	return im;
}

function ramitaPartida() {
	const im = nueva(32, 8);
	const izq = recortar(RAMITA, 0, 0, 15, 8);
	const der = recortar(RAMITA, 17, 0, 15, 8);
	for (let y = 2; y <= 4; y++) {
		set(izq, 14, y, 'h');
		set(der, 0, y, 'h');
	}
	pegar(im, izq, 0, 1);
	pegar(im, der, 17, 2);
	return im;
}

// Hoja, 24×12: superficie plana arriba (fila 2), panza redonda y el tallo a la izquierda
const HOJA = deFilas([
	'........................',
	'........................',
	'....hhhhhhhhhhhhhhhhh...',
	'...hcccccccccccccccccch.',
	'..hdcccccccccccccccdddh.',
	'.hdddcccccccccccddddvh..',
	'qqcccccccccccccccccdvh..',
	'.hvdddddddddddddddvvh...',
	'..hvvddddddddddddvvh....',
	'...hhvvvvvvvvvvvvhh.....',
	'.....hhhhhhhhhhhh.......',
	'........................',
]);

function hojaSuelta() {
	const im = recortar(HOJA, 0, 0, 24, 12);
	set(im, 0, 6, '.');
	set(im, 1, 6, 'h');
	set(im, 0, 8, 'q');
	return im;
}

// Empieza a caer inclinada: la punta baja un píxel por cada 8 columnas (escalones, sin rotar)
function hojaInclinada() {
	const suelta = hojaSuelta();
	const im = nueva(24, 12);
	for (let y = 0; y < 12; y++) for (let x = 0; x < 24; x++) set(im, x, y + Math.floor((x - 4) / 8), get(suelta, x, y));
	return im;
}

// La superficie es la fila más alta con algo pintado; lo pisable, las columnas pintadas en esa fila o la de abajo
function colision(im) {
	let superficie = 0;
	while (superficie < im.alto && !Array.from({ length: im.ancho }, (_, x) => get(im, x, superficie)).some((c) => c !== '.')) superficie++;
	const pintada = (x) => get(im, x, superficie) !== '.' || get(im, x, superficie + 1) !== '.';
	let desde = 0;
	while (desde < im.ancho && !pintada(desde)) desde++;
	let hasta = im.ancho;
	while (hasta > desde && !pintada(hasta - 1)) hasta--;
	return { superficie, pisableDesde: desde, pisableHasta: hasta };
}

async function main() {
	const { im: plataforma, macizo } = await plataformaGruesa();
	const gruesa = (x0) => recortar(plataforma, x0, ARRIBA_GRUESA, 16, 16);
	const piezas = {
		ramaGruesaBase: gruesa(0),
		ramaGruesaCentro: gruesa(16),
		ramaGruesaPunta: gruesa(64),
		ramaFinaCentro: fina(plataforma, 16),
		ramaFinaPunta: fina(plataforma, 64),
		ramita1: RAMITA,
		ramita2: ramitaConGrieta(),
		ramita3: ramitaPartida(),
		hoja1: HOJA,
		hoja2: hojaSuelta(),
		hoja3: hojaInclinada(),
		tronco: tronco(macizo),
	};

	// Una tira por fila de alto parecido, con 1 px de separación para que no se mezclen al dibujar
	const ancho = 128;
	let x = 0, y = 0, altoFila = 0;
	const lugar = {};
	for (const [nombre, im] of Object.entries(piezas)) {
		if (x + im.ancho > ancho) [x, y, altoFila] = [0, y + altoFila + 1, 0];
		lugar[nombre] = { x, y };
		x += im.ancho + 1;
		altoFila = Math.max(altoFila, im.alto);
	}
	const hoja = nueva(ancho, y + altoFila);
	const json = {};
	for (const [nombre, im] of Object.entries(piezas)) {
		pegar(hoja, im, lugar[nombre].x, lugar[nombre].y);
		json[nombre] = { ...lugar[nombre], w: im.ancho, h: im.alto, ...(nombre === 'tronco' ? {} : colision(im)) };
	}

	const rgba = Buffer.alloc(hoja.ancho * hoja.alto * 4);
	hoja.px.forEach((c, i) => {
		if (c === '.') return;
		rgba.set([...RGB[c], 255], i * 4);
	});
	await mkdir(destino, { recursive: true });
	await sharp(rgba, { raw: { width: hoja.ancho, height: hoja.alto, channels: 4 } }).webp({ lossless: true }).toFile(path.join(destino, 'ramas.webp'));
	await writeFile(path.join(destino, 'ramas.json'), JSON.stringify(json, null, '\t') + '\n');
	console.log(`ramas.webp ${hoja.ancho}×${hoja.alto} y ramas.json (${Object.keys(json).length} cuadros)`);
}

main();
