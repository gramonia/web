// Genera los dibujos del Taller de limpieza de Keimy a partir de los maestros de temp/objetos/.
//
//   node scripts/sprites-keimy.mjs [carpeta de maestros]   (por defecto, temp/objetos; los fondos, en la carpeta de arriba)
//
// Se corre a mano cuando cambia un maestro, no en el build. Usa sharp (ya viene con Astro) y ag-psd (dependencia de
// desarrollo) para leer los .psd. Hace:
//  - la carcasa del teclado y su mugre (las migas de teclado_sucio.png, separadas por color), en el mismo encuadre;
//  - teclado-migas.js: dónde están las migas, en unidades del objeto, para las manchas del catálogo;
//  - los siete tipos de tecla, las migas sueltas para las partículas, Keimy y los cuadros de las garras sin fondo;
//  - los enanitos de la tienda y los animales del set de platos, sin fondo;
//  - los fondos: el frente del taller, el taller por dentro (con Keimy en el mostrador), el banco, la estantería y la
//    tienda de los enanitos;
//  - las herramientas dibujadas (por ahora, el cepillo chico).
//
// Salida: public/jugar/keimy/img/{objetos,efectos,personajes,herramientas,fondos}/ (webp),
// public/jugar/keimy/teclado-migas.js y public/jugar/keimy/vajilla-manchas.js.

import sharp from 'sharp';
import agPsd from 'ag-psd';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const { readPsd, initializeCanvas } = agPsd;
// ag-psd solo necesita crear los buffers de píxeles: sin canvas
initializeCanvas(
	() => {
		throw new Error('sin canvas');
	},
	(width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const argumentos = process.argv.slice(2);
const carpeta = argumentos.find((a) => a.includes('/') || a.includes('.'));
const pedidos = argumentos.filter((a) => a !== carpeta);
const maestros = path.resolve(carpeta ?? path.join(raiz, 'temp/objetos'));
const maestrosFondos = path.dirname(maestros);
const dirImg = path.join(raiz, 'public/jugar/keimy/img');
const CALIDAD = 80;

// Encuadre del teclado en los maestros de 2048 px (teclado_sucio.png y teclado_armado.png): es el lienzo del objeto
// en el juego, de 300 × 170 unidades (ver TECLADO en catalogo.js).
const ENCUADRE = { x: 90, y: 380, ancho: 1870, alto: 1060 };
const UNIDADES = 300;
const ESCALA = ENCUADRE.ancho / UNIDADES;
// Cuerpo del teclado (sin el cable): solo ahí hay migas
const CUERPO = { x: 101, y: 637, ancho: 1846, alto: 794 };
// teclado_base.png (461 px) está dibujado con el mismo encuadre, a otra escala: así coincide con los de 2048
const BASE = { x: 22, y: 90, escalaX: 1846 / 417, escalaY: 1032 / 232, destinoX: 101, destinoY: 399 };

const MAXIMO = { teclado: 1024, personaje: 768, tecla: 128, miga: 64, fondo: 1200, frente: 1512, mueble: 900, herramienta: 256, vajilla: 512, pila: 600 };
// Herramientas con dibujo: temp/objetos/<nombre> → img/herramientas/<id>.webp (en la garra, en su botón y en la tienda).
// Los .jpeg vienen con fondo blanco y se les saca.
const HERRAMIENTAS_DIBUJADAS = {
	cepillo: 'cepillo.png',
	aguaJabon: 'fuenton.jpeg',
	jabonPetalos: 'jabon.jpeg',
	repasador: 'trapo_limpio.jpeg',
	detergente: 'desengrasante.jpeg',
};
// La vajilla: cada pieza tiene un maestro limpio y uno sucio dibujados en el mismo lugar del lienzo (la diferencia es
// la mugre). Los cubiertos están juntos, de izquierda a derecha, en CUBIERTOS. La cuchara grande no está en las pilas
// sucias y no va en el set.
const VAJILLA = [
	{ id: 'platoPlayo', limpio: 'plato_limpio.jpeg', sucio: 'plato_sucio.jpeg' },
	{ id: 'platoHondo', limpio: 'plato_hondo_limpio.jpeg', sucio: 'plato_hondo_sucio.jpeg' },
	{ id: 'taza', limpio: 'taza.jpeg', sucio: 'taza_sucia.jpeg' },
];
const CUBIERTOS = { limpio: 'cubiertos_limpios.jpeg', sucio: 'cubiertos_sucios.jpeg', orden: ['tenedor', 'cuchillo', null, 'cucharon', 'cucharita'] };
// vajilla_sucia_1 … _6: la pila que traen los clientes, de completa a casi vacía (se va sacando de arriba)
const PILAS_SUCIAS = 6;
// Diferencia (0-255, en el canal que más cambia) desde la que un píxel del maestro sucio es mugre, y en cuánto más
// queda opaca del todo
const MUGRE_DESDE = 30, MUGRE_RAMPA = 40;
// Las islas de mugre de menos píxeles son ruido del JPEG, no mugre
const MUGRE_MINIMA = 30;
// Las manchas de mugre se marcan en una grilla de este tamaño (fracción del lado más largo de la pieza)
const GRILLA_VAJILLA = 1 / 30;
// Del frente y del taller por dentro solo se ve una franja vertical (la pantalla es angosta): se guarda esa franja,
// en fracciones del ancho. Las medidas de FRENTE y ADENTRO en config.js son de estos recortes.
const FRANJA = { frente: [0.3, 0.7], adentro: [0.12, 0.82] };
const TECLAS = ['tecla_chica_blanca', 'tecla_chica_color', 'tecla_chica_morada', 'tecla_chica_amarilla', 'tecla_media', 'tecla_media_rosada', 'tecla_larga'];
const MIGAS_SUELTAS = 8;

const escritos = [];
let migasDelSucio = null;

async function guardar(img, relativa) {
	const archivo = path.join(dirImg, relativa);
	await mkdir(path.dirname(archivo), { recursive: true });
	await img.webp({ quality: CALIDAD, alphaQuality: 90, effort: 6 }).toFile(archivo);
	escritos.push({ relativa, peso: (await stat(archivo)).size });
}

const crudo = (px, ancho, alto) => sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: ancho, height: alto, channels: 4 } });

async function leerRgba(archivo, opciones = {}) {
	const { data, info } = await sharp(archivo, opciones).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return { px: data, ancho: info.width, alto: info.height };
}

function leerPsd(archivo, { capa = false } = {}) {
	return readFile(archivo).then((buf) => {
		const psd = readPsd(buf, { useImageData: true, skipThumbnail: true });
		const img = capa ? psd.children[0].imageData : psd.imageData;
		return { px: Buffer.from(img.data.buffer), ancho: img.width, alto: img.height };
	});
}

function hsv(r, g, b) {
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	const s = max ? (max - min) / max : 0;
	let h = 0;
	if (max !== min) {
		if (max === r) h = ((g - b) / (max - min)) % 6;
		else if (max === g) h = (b - r) / (max - min) + 2;
		else h = (r - g) / (max - min) + 4;
		h *= 60;
		if (h < 0) h += 360;
	}
	return [h, s, max];
}

// Las migas de queso son amarillo-naranja y saturadas; la carcasa es crema (poco saturada) y los huecos, marrones
const esMiga = (r, g, b) => {
	const [h, s, v] = hsv(r, g, b);
	return s > 0.42 && h > 30 && h < 60 && v > 150;
};

const dentro = (x, y, c) => x >= c.x && x < c.x + c.ancho && y >= c.y && y < c.y + c.alto;

// Saca el fondo blanco conectado a los bordes. `blanco`: desde qué valor (en los tres canales) un píxel es fondo.
// El contorno queda con alfa según qué tan blanco es, para que no quede un halo.
function sacarFondo({ px, ancho, alto }, blanco) {
	const esFondo = (k) => px[k * 4] >= blanco && px[k * 4 + 1] >= blanco && px[k * 4 + 2] >= blanco;
	const fondo = new Uint8Array(ancho * alto);
	const pila = [];
	const empujar = (k) => {
		if (fondo[k] || !esFondo(k)) return;
		fondo[k] = 1;
		pila.push(k);
	};
	for (let x = 0; x < ancho; x++) {
		empujar(x);
		empujar((alto - 1) * ancho + x);
	}
	for (let y = 0; y < alto; y++) {
		empujar(y * ancho);
		empujar(y * ancho + ancho - 1);
	}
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
		const tocaFondo = (x > 0 && fondo[k - 1]) || (x < ancho - 1 && fondo[k + 1]) || fondo[k - ancho] || fondo[k + ancho];
		if (tocaFondo) {
			const m = Math.min(px[i], px[i + 1], px[i + 2]);
			px[i + 3] = Math.min(px[i + 3], Math.max(0, Math.min(255, Math.round(((255 - m) / 50) * 255))));
		}
	}
}

// Los huecos blancos encerrados (el agujero del asa de la taza, entre los cubiertos de la pila) también son fondo: los
// de blanco puro y más grandes que `minimo` píxeles. Los brillos chicos del dibujo quedan.
function sacarHuecos({ px, ancho, alto }, blanco = 247, minimo = 900) {
	const visto = new Uint8Array(ancho * alto);
	const esBlanco = (k) => px[k * 4 + 3] > 0 && px[k * 4] >= blanco && px[k * 4 + 1] >= blanco && px[k * 4 + 2] >= blanco;
	for (let k0 = 0; k0 < ancho * alto; k0++) {
		if (visto[k0] || !esBlanco(k0)) continue;
		const region = [k0];
		visto[k0] = 1;
		for (let i = 0; i < region.length; i++) {
			const k = region[i], x = k % ancho;
			for (const v of [x > 0 ? k - 1 : -1, x < ancho - 1 ? k + 1 : -1, k - ancho, k + ancho]) {
				if (v < 0 || v >= ancho * alto || visto[v] || !esBlanco(v)) continue;
				visto[v] = 1;
				region.push(v);
			}
		}
		if (region.length >= minimo) for (const k of region) px[k * 4 + 3] = 0;
	}
}

// Componentes conexas de los píxeles visibles (alfa ≥ umbral): cajas y áreas
function manchas({ px, ancho, alto }, umbral = 40) {
	const visto = new Uint8Array(ancho * alto);
	const lista = [];
	for (let k0 = 0; k0 < ancho * alto; k0++) {
		if (visto[k0] || px[k0 * 4 + 3] < umbral) continue;
		const pila = [k0];
		visto[k0] = 1;
		let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, area = 0, sx = 0, sy = 0;
		while (pila.length) {
			const k = pila.pop();
			const x = k % ancho, y = (k / ancho) | 0;
			area++;
			sx += x;
			sy += y;
			x0 = Math.min(x0, x);
			y0 = Math.min(y0, y);
			x1 = Math.max(x1, x);
			y1 = Math.max(y1, y);
			for (const v of [x > 0 ? k - 1 : -1, x < ancho - 1 ? k + 1 : -1, k - ancho, k + ancho]) {
				if (v < 0 || v >= ancho * alto || visto[v] || px[v * 4 + 3] < umbral) continue;
				visto[v] = 1;
				pila.push(v);
			}
		}
		lista.push({ x0, y0, x1, y1, area, cx: sx / area, cy: sy / area });
	}
	return lista;
}

async function teclado() {
	// Carcasa: teclado_base.png llevado al encuadre de los maestros de 2048
	const base = sharp(path.join(maestros, 'teclado_base.png'));
	const { width, height } = await base.metadata();
	const ancho = Math.round(width * BASE.escalaX), alto = Math.round(height * BASE.escalaY);
	const corrimientoX = Math.round(BASE.destinoX - BASE.x * BASE.escalaX);
	const corrimientoY = Math.round(BASE.destinoY - BASE.y * BASE.escalaY);
	const grande = await base.resize(ancho, alto, { kernel: 'lanczos3' }).toBuffer();
	const enMarco = await sharp({ create: { width: 2048 + 200, height: 2048 + 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
		.composite([{ input: grande, left: corrimientoX + 100, top: corrimientoY + 100 }])
		.png()
		.toBuffer();
	// La carcasa limpia es chica (461 px): se guarda a su resolución, sin agrandarla
	const anchoCarcasa = Math.min(MAXIMO.teclado, Math.round(ENCUADRE.ancho / BASE.escalaX));
	await guardar(
		sharp(await sharp(enMarco).extract({ left: ENCUADRE.x + 100, top: ENCUADRE.y + 100, width: ENCUADRE.ancho, height: ENCUADRE.alto }).toBuffer()).resize(anchoCarcasa),
		'objetos/teclado.webp',
	);

	// Mugre: solo las migas de teclado_sucio.png, en el mismo encuadre
	const sucio = await leerRgba(path.join(maestros, 'teclado_sucio.png'));
	const migas = { px: Buffer.alloc(ENCUADRE.ancho * ENCUADRE.alto * 4), ancho: ENCUADRE.ancho, alto: ENCUADRE.alto };
	for (let y = 0; y < ENCUADRE.alto; y++) {
		for (let x = 0; x < ENCUADRE.ancho; x++) {
			const mx = x + ENCUADRE.x, my = y + ENCUADRE.y;
			const i = (my * sucio.ancho + mx) * 4;
			const o = (y * ENCUADRE.ancho + x) * 4;
			if (!dentro(mx, my, CUERPO) || !esMiga(sucio.px[i], sucio.px[i + 1], sucio.px[i + 2])) continue;
			migas.px[o] = sucio.px[i];
			migas.px[o + 1] = sucio.px[i + 1];
			migas.px[o + 2] = sucio.px[i + 2];
			migas.px[o + 3] = 255;
		}
	}
	// Las chispitas de pocos píxeles son bordes de los huecos, no migas
	const islas = manchas(migas).filter((m) => m.area >= 60);
	const limpio = Buffer.alloc(migas.px.length);
	for (const m of islas) {
		for (let y = m.y0; y <= m.y1; y++) {
			for (let x = m.x0; x <= m.x1; x++) {
				const o = (y * migas.ancho + x) * 4;
				if (migas.px[o + 3]) migas.px.copy(limpio, o, o, o + 4);
			}
		}
	}
	migasDelSucio = { px: limpio, ancho: migas.ancho, alto: migas.alto };
	const suave = await crudo(limpio, migas.ancho, migas.alto).blur(0.8).raw().toBuffer();
	await guardar(crudo(suave, migas.ancho, migas.alto).resize(MAXIMO.teclado), 'objetos/teclado_mugre.webp');

	// Cada miga es un punto de la mancha. El radio mínimo asegura que caiga al menos una celda de la grilla (CELDA = 10)
	const puntos = islas.map((m) => {
		const r = Math.sqrt(m.area / Math.PI) / ESCALA + 1.5;
		return [m.cx / ESCALA, m.cy / ESCALA, Math.max(7.2, r)].map((n) => Math.round(n * 10) / 10);
	});
	await writeFile(
		path.join(raiz, 'public/jugar/keimy/teclado-migas.js'),
		`// Generado por scripts/sprites-keimy.mjs a partir de teclado_sucio.png: no editar a mano.\n` +
			`// Migas de queso del teclado de Kiribiki: [x, y, radio] en unidades del objeto (300 × 170).\n` +
			`export const MIGAS_TECLADO = ${JSON.stringify(puntos)};\n`,
	);
	console.log(`  teclado-migas.js: ${puntos.length} migas`);
}

async function teclas() {
	for (const nombre of TECLAS) {
		const { px, ancho, alto } = await leerPsd(path.join(maestros, `${nombre}.psd`));
		const recorte = await crudo(px, ancho, alto).trim({ threshold: 10 }).png().toBuffer();
		await guardar(sharp(recorte).resize({ height: MAXIMO.tecla, withoutEnlargement: true }), `objetos/${nombre}.webp`);
	}
}

async function migasSueltas() {
	// migas.psd es una hoja de migas en una sola capa, más grande que el lienzo: se usa la capa entera.
	// Sin ella, las migas más grandes del teclado sucio.
	const psd = path.join(maestros, 'migas.psd');
	const hoja = existsSync(psd) ? await leerPsd(psd, { capa: true }) : migasDelSucio;
	if (!existsSync(psd)) console.log('  (sin migas.psd: las migas sueltas salen de teclado_sucio.png)');
	const grandes = manchas(hoja, 60)
		.filter((m) => m.x1 - m.x0 >= 24 && m.y1 - m.y0 >= 24)
		.sort((a, b) => b.area - a.area)
		.slice(0, MIGAS_SUELTAS);
	let n = 0;
	for (const m of grandes) {
		const margen = 4;
		const left = Math.max(0, m.x0 - margen), top = Math.max(0, m.y0 - margen);
		const width = Math.min(hoja.ancho - left, m.x1 - m.x0 + 1 + 2 * margen), height = Math.min(hoja.alto - top, m.y1 - m.y0 + 1 + 2 * margen);
		const recorte = await crudo(hoja.px, hoja.ancho, hoja.alto).extract({ left, top, width, height }).png().toBuffer();
		await guardar(sharp(recorte).resize(MAXIMO.miga, MAXIMO.miga, { fit: 'inside', withoutEnlargement: true }), `efectos/miga_${++n}.webp`);
	}
}

async function keimy() {
	const img = await leerRgba(path.join(maestros, 'keimy.jpeg'));
	sacarFondo(img, 246);
	const recorte = await crudo(img.px, img.ancho, img.alto).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(recorte).resize(MAXIMO.personaje, MAXIMO.personaje, { fit: 'inside' }), 'personajes/keimy.webp');
}

async function garras() {
	const gif = sharp(path.join(maestrosFondos, 'garritas.gif'), { animated: true });
	const { pages, pageHeight } = await gif.metadata();
	const { data, info } = await gif.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const tam = info.width * pageHeight * 4;
	// Si el GIF nuevo tiene menos cuadros, no tienen que quedar los viejos
	const dir = path.join(dirImg, 'personajes');
	for (const f of await readdir(dir).catch(() => [])) if (/^garras_\d+\.webp$/.test(f)) await rm(path.join(dir, f));
	for (let p = 0; p < pages; p++) {
		const cuadro = { px: Buffer.from(data.subarray(p * tam, (p + 1) * tam)), ancho: info.width, alto: pageHeight };
		// El fondo es crema (251, 252, 247) y el pelo del brazo, más cálido (azul hasta ~231): 244 los separa
		sacarFondo(cuadro, 244);
		// El tramado del GIF deja puntitos sueltos en el fondo: quedan solo las islas grandes (las dos garras)
		const { etiqueta, islas } = etiquetar(cuadro, 1);
		for (let k = 0; k < etiqueta.length; k++) if (etiqueta[k] >= 0 && islas[etiqueta[k]].area < 2000) cuadro.px[k * 4 + 3] = 0;
		const nombre = `personajes/garras_${String(p + 1).padStart(2, '0')}.webp`;
		await guardar(crudo(cuadro.px, cuadro.ancho, cuadro.alto).resize(MAXIMO.personaje, MAXIMO.personaje, { fit: 'inside', withoutEnlargement: true }), nombre);
	}
}

// Personajes nuevos de temp/: los enanitos de la tienda (y su cara para el botón de arriba) y los animales del set de
// platos. Los animales traen pintado el cuadriculado gris de "transparencia": es fondo, igual que el blanco.
const CARA_ENANITO = { left: 1110, top: 300, width: 690, height: 690 };
async function personajes() {
	const enanos = await leerRgba(path.join(maestrosFondos, 'enanos_violetas.jpeg'));
	sacarFondo(enanos, 238);
	const cara = await crudo(enanos.px, enanos.ancho, enanos.alto).extract(CARA_ENANITO).png().toBuffer();
	await guardar(sharp(cara).resize(128, 128), 'interfaz/boton_tienda.webp');
	const recorte = await crudo(enanos.px, enanos.ancho, enanos.alto).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(recorte).resize(MAXIMO.personaje, MAXIMO.personaje, { fit: 'inside' }), 'personajes/enanitos.webp');
	const animales = await leerRgba(path.join(maestrosFondos, 'animales.jpeg'));
	sacarFondo(animales, 210);
	const { etiqueta, islas } = etiquetar(animales, 1);
	for (let k = 0; k < etiqueta.length; k++) if (etiqueta[k] >= 0 && islas[etiqueta[k]].area < 5000) animales.px[k * 4 + 3] = 0;
	const grupo = await crudo(animales.px, animales.ancho, animales.alto).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(grupo).resize(MAXIMO.personaje * 1.5, MAXIMO.personaje, { fit: 'inside' }), 'personajes/pasteleros.webp');
}

async function franja(archivo, [desde, hasta], alto = MAXIMO.fondo) {
	const img = sharp(archivo);
	const { width, height } = await img.metadata();
	const left = Math.round(width * desde);
	const recorte = await img.extract({ left, top: 0, width: Math.round(width * hasta) - left, height }).toBuffer();
	return sharp(recorte).resize({ height: alto, withoutEnlargement: true });
}

async function fondos() {
	// El frente se ve muy ampliado (solo la puerta y alrededor): va con toda la resolución del maestro
	await guardar(await franja(path.join(maestrosFondos, 'fondo_taller.jpeg'), FRANJA.frente, MAXIMO.frente), 'fondos/frente.webp');
	await guardar(await franja(path.join(maestrosFondos, 'taller_desde_adentro.jpeg'), FRANJA.adentro), 'fondos/adentro.webp');
}

async function muebles() {
	const estanteria = await sharp(path.join(maestrosFondos, 'estanteria.png')).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(estanteria).resize({ height: MAXIMO.mueble, withoutEnlargement: true }), 'fondos/estanteria.webp');
	const banco = await sharp(path.join(maestros, 'banco_trabajo.png')).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(banco).resize({ width: MAXIMO.mueble, withoutEnlargement: true }), 'fondos/banco.webp');
}

async function tienda() {
	await guardar(sharp(path.join(maestrosFondos, 'tienda.jpeg')).resize({ height: MAXIMO.fondo, withoutEnlargement: true }), 'fondos/tienda.webp');
}

async function sinFondo(archivo, blanco = 238) {
	const img = await leerRgba(archivo);
	if (/\.jpe?g$/.test(archivo)) {
		sacarFondo(img, blanco);
		sacarHuecos(img);
	}
	return img;
}

async function herramientas() {
	for (const [id, archivo] of Object.entries(HERRAMIENTAS_DIBUJADAS)) {
		const ruta = path.join(maestros, archivo);
		if (!existsSync(ruta)) {
			console.log(`  (sin ${archivo}: ${id} queda como estaba)`);
			continue;
		}
		const { px, ancho, alto } = await sinFondo(ruta);
		const recorte = await crudo(px, ancho, alto).trim({ threshold: 1 }).png().toBuffer();
		await guardar(sharp(recorte).resize(MAXIMO.herramienta, MAXIMO.herramienta, { fit: 'inside', withoutEnlargement: true }), `herramientas/${id}.webp`);
	}
}

// La mugre: los píxeles del sucio que cambian respecto del limpio, con su color y opacidad según cuánto cambian
function mugreEntre(limpio, sucio) {
	const px = Buffer.alloc(sucio.px.length);
	for (let i = 0; i < px.length; i += 4) {
		if (!sucio.px[i + 3]) continue;
		const d = Math.max(Math.abs(sucio.px[i] - limpio.px[i]), Math.abs(sucio.px[i + 1] - limpio.px[i + 1]), Math.abs(sucio.px[i + 2] - limpio.px[i + 2]));
		const a = Math.round(Math.min(1, Math.max(0, (d - MUGRE_DESDE) / MUGRE_RAMPA)) * 255);
		if (!a) continue;
		px[i] = sucio.px[i];
		px[i + 1] = sucio.px[i + 1];
		px[i + 2] = sucio.px[i + 2];
		px[i + 3] = Math.min(a, sucio.px[i + 3]);
	}
	const mugre = { px, ancho: sucio.ancho, alto: sucio.alto };
	for (const m of manchas(mugre, 1)) {
		if (m.area >= MUGRE_MINIMA) continue;
		for (let y = m.y0; y <= m.y1; y++) for (let x = m.x0; x <= m.x1; x++) px[(y * mugre.ancho + x) * 4 + 3] = 0;
	}
	return mugre;
}

// Islas de píxeles visibles con la etiqueta de cada píxel (-1 = fondo): separa los cubiertos aunque sus cajas se pisen
function etiquetar(img, umbral = 40) {
	const etiqueta = new Int32Array(img.ancho * img.alto).fill(-1);
	const islas = [];
	for (let k0 = 0; k0 < img.ancho * img.alto; k0++) {
		if (etiqueta[k0] >= 0 || img.px[k0 * 4 + 3] < umbral) continue;
		const n = islas.length;
		const isla = { n, x0: Infinity, y0: Infinity, x1: -1, y1: -1, area: 0 };
		const pila = [k0];
		etiqueta[k0] = n;
		while (pila.length) {
			const k = pila.pop();
			const x = k % img.ancho, y = (k / img.ancho) | 0;
			isla.area++;
			isla.x0 = Math.min(isla.x0, x);
			isla.y0 = Math.min(isla.y0, y);
			isla.x1 = Math.max(isla.x1, x);
			isla.y1 = Math.max(isla.y1, y);
			for (const v of [x > 0 ? k - 1 : -1, x < img.ancho - 1 ? k + 1 : -1, k - img.ancho, k + img.ancho]) {
				if (v < 0 || v >= img.ancho * img.alto || etiqueta[v] >= 0 || img.px[v * 4 + 3] < umbral) continue;
				etiqueta[v] = n;
				pila.push(v);
			}
		}
		islas.push(isla);
	}
	return { etiqueta, islas };
}

function recortar({ px, ancho }, caja) {
	const out = Buffer.alloc(caja.ancho * caja.alto * 4);
	for (let y = 0; y < caja.alto; y++) px.copy(out, y * caja.ancho * 4, ((caja.y + y) * ancho + caja.x) * 4, ((caja.y + y) * ancho + caja.x + caja.ancho) * 4);
	return { px: out, ancho: caja.ancho, alto: caja.alto };
}

function cajaVisible({ px, ancho, alto }, umbral = 10) {
	let x0 = ancho, y0 = alto, x1 = -1, y1 = -1;
	for (let k = 0; k < ancho * alto; k++) {
		if (px[k * 4 + 3] < umbral) continue;
		const x = k % ancho, y = (k / ancho) | 0;
		x0 = Math.min(x0, x);
		y0 = Math.min(y0, y);
		x1 = Math.max(x1, x);
		y1 = Math.max(y1, y);
	}
	return { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

// Dónde hay mugre, en una grilla: [u, v, r] en fracciones del ancho y el alto de la pieza (r, del ancho). Las
// manchitas sueltas y chicas (migas de torta) van aparte.
function puntosDeMugre(mugre) {
	const lado = Math.max(2, Math.round(Math.max(mugre.ancho, mugre.alto) * GRILLA_VAJILLA));
	const islas = manchas(mugre, 60);
	const chica = (m) => m.area < mugre.ancho * mugre.alto * 0.0025 && m.area > 40;
	const deIsla = new Int32Array(mugre.ancho * mugre.alto).fill(-1);
	islas.forEach((m, n) => {
		for (let y = m.y0; y <= m.y1; y++) for (let x = m.x0; x <= m.x1; x++) if (mugre.px[(y * mugre.ancho + x) * 4 + 3] >= 60) deIsla[y * mugre.ancho + x] = n;
	});
	const grandes = [], chicas = [];
	const redondo = (n) => Math.round(n * 1000) / 1000;
	for (let gy = 0; gy < mugre.alto; gy += lado) {
		for (let gx = 0; gx < mugre.ancho; gx += lado) {
			let total = 0, sucias = 0, deChicas = 0;
			for (let y = gy; y < Math.min(mugre.alto, gy + lado); y++) {
				for (let x = gx; x < Math.min(mugre.ancho, gx + lado); x++) {
					total++;
					const n = deIsla[y * mugre.ancho + x];
					if (n < 0) continue;
					sucias++;
					if (chica(islas[n])) deChicas++;
				}
			}
			if (sucias / total < 0.12) continue;
			const punto = [redondo((gx + lado / 2) / mugre.ancho), redondo((gy + lado / 2) / mugre.alto), redondo((lado * 0.8) / mugre.ancho)];
			(deChicas > sucias / 2 ? chicas : grandes).push(punto);
		}
	}
	return { grandes, chicas };
}

// `propio(k)`: si el píxel k del maestro es de esta pieza (para los cubiertos, que comparten lienzo)
async function piezaDeVajilla(id, limpio, sucio, caja, datos, propio = null) {
	const sola = (img) => {
		if (!propio) return img;
		const px = Buffer.from(img.px);
		for (let k = 0; k < img.ancho * img.alto; k++) if (!propio(k)) px[k * 4 + 3] = 0;
		return { ...img, px };
	};
	const pieza = recortar(sola(limpio), caja);
	const mugre = recortar(sola(mugreEntre(limpio, sucio)), caja);
	const tam = (img) => img.resize(MAXIMO.vajilla, MAXIMO.vajilla, { fit: 'inside', withoutEnlargement: true });
	await guardar(tam(crudo(pieza.px, pieza.ancho, pieza.alto)), `objetos/platos_${id}.webp`);
	await guardar(tam(crudo(mugre.px, mugre.ancho, mugre.alto).blur(0.6)), `objetos/platos_${id}_mugre.webp`);
	datos[id] = { aspecto: Math.round((caja.alto / caja.ancho) * 1000) / 1000, ...puntosDeMugre(mugre) };
}

async function vajilla() {
	const datos = {};
	for (const { id, limpio, sucio } of VAJILLA) {
		const a = await sinFondo(path.join(maestros, limpio));
		const b = await sinFondo(path.join(maestros, sucio));
		const c = cajaVisible(a);
		const d = cajaVisible(b);
		const x = Math.min(c.x, d.x), y = Math.min(c.y, d.y);
		await piezaDeVajilla(id, a, b, { x, y, ancho: Math.max(c.x + c.ancho, d.x + d.ancho) - x, alto: Math.max(c.y + c.alto, d.y + d.alto) - y }, datos);
	}
	// Los cubiertos: cada uno es una isla grande del limpio; su caja se agranda un poco para la mugre que sobresale
	const a = await sinFondo(path.join(maestros, CUBIERTOS.limpio));
	const b = await sinFondo(path.join(maestros, CUBIERTOS.sucio));
	const { etiqueta, islas: todas } = etiquetar(a);
	const islas = todas.filter((m) => m.area > 4000).sort((m, n) => m.x0 - n.x0);
	if (islas.length !== CUBIERTOS.orden.length) throw new Error(`cubiertos: hay ${islas.length} y se esperaban ${CUBIERTOS.orden.length}`);
	const margen = 14;
	const agrandada = (m) => ({ x0: m.x0 - margen, y0: m.y0 - margen, x1: m.x1 + margen, y1: m.y1 + margen });
	const adentro = (c, k) => {
		const x = k % a.ancho, y = (k / a.ancho) | 0;
		return x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;
	};
	for (const [n, id] of CUBIERTOS.orden.entries()) {
		if (!id) continue;
		const c = agrandada(islas[n]);
		// Lo que está sobre el cubierto es suyo; lo que sobresale (los fideos del tenedor), si no cae sobre otro
		const propia = islas[n].n;
		const propio = (k) => etiqueta[k] === propia || (etiqueta[k] < 0 && adentro(c, k) && !islas.some((o, j) => j !== n && adentro(agrandada(o), k)));
		const x = Math.max(0, c.x0), y = Math.max(0, c.y0);
		await piezaDeVajilla(id, a, b, { x, y, ancho: Math.min(a.ancho, c.x1 + 1) - x, alto: Math.min(a.alto, c.y1 + 1) - y }, datos, propio);
	}
	// Las pilas sucias, todas con el mismo recorte para que no salten al ir sacando piezas
	const pilas = [];
	for (let n = 1; n <= PILAS_SUCIAS; n++) pilas.push(await sinFondo(path.join(maestros, `vajilla_sucia_${n}.jpeg`)));
	const cajas = pilas.map((p) => cajaVisible(p));
	const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
	const caja = { x, y, ancho: Math.max(...cajas.map((c) => c.x + c.ancho)) - x, alto: Math.max(...cajas.map((c) => c.y + c.alto)) - y };
	for (const [n, p] of pilas.entries()) {
		const r = recortar(p, caja);
		await guardar(crudo(r.px, r.ancho, r.alto).resize({ width: MAXIMO.pila, withoutEnlargement: true }), `objetos/platos_pila_${n + 1}.webp`);
	}
	datos.pila = { aspecto: Math.round((caja.alto / caja.ancho) * 1000) / 1000 };
	await writeFile(
		path.join(raiz, 'public/jugar/keimy/vajilla-manchas.js'),
		`// Generado por scripts/sprites-keimy.mjs a partir de los maestros de la vajilla: no editar a mano.\n` +
			`// Por pieza: \`aspecto\` (alto / ancho del dibujo) y dónde está la mugre, [u, v, r] en fracciones del ancho y el alto\n` +
			`// (r, del ancho): \`grandes\` (manchas) y \`chicas\` (manchitas sueltas, como migas).\n` +
			`export const VAJILLA = ${JSON.stringify(datos)};\n`,
	);
	console.log(`  vajilla-manchas.js: ${Object.keys(datos).length - 1} piezas`);
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const PASOS = [
	[garras, ['../garritas.gif']],
	[keimy, ['keimy.jpeg']],
	[personajes, ['../enanos_violetas.jpeg', '../animales.jpeg']],
	[teclado, ['teclado_base.png', 'teclado_sucio.png']],
	[teclas, TECLAS.map((t) => `${t}.psd`)],
	[migasSueltas, ['teclado_sucio.png']],
	[fondos, ['../fondo_taller.jpeg', '../taller_desde_adentro.jpeg']],
	[muebles, ['../estanteria.png', 'banco_trabajo.png']],
	[tienda, ['../tienda.jpeg']],
	[herramientas, ['cepillo.png']],
	[vajilla, [...VAJILLA.flatMap((v) => [v.limpio, v.sucio]), CUBIERTOS.limpio, CUBIERTOS.sucio, ...Array.from({ length: PILAS_SUCIAS }, (_, i) => `vajilla_sucia_${i + 1}.jpeg`)]],
];

console.log('Maestros:', maestros);
for (const [paso, necesita] of PASOS) {
	if (pedidos.length && !pedidos.includes(paso.name)) continue;
	const faltan = necesita.filter((f) => !existsSync(path.join(maestros, f)));
	if (faltan.length) console.log(`✘ ${paso.name}: falta ${faltan.join(', ')}; se saltea (queda lo que había)`);
	else await paso();
}
for (const { relativa, peso } of escritos) console.log(`  ${relativa.padEnd(38)} ${kb(peso)}`);
console.log(`Total: ${escritos.length} archivos, ${kb(escritos.reduce((a, e) => a + e.peso, 0))}`);
