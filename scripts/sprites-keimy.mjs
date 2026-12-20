// Genera los dibujos del Taller de limpieza de Keimy a partir de los maestros de temp/objetos/.
//
//   node scripts/sprites-keimy.mjs [carpeta de maestros]   (por defecto, temp/objetos; los fondos, en la carpeta de arriba)
//
// Se corre a mano cuando cambia un maestro, no en el build. Usa sharp (ya viene con Astro) y ag-psd (dependencia de
// desarrollo) para leer los .psd. Hace:
//  - la carcasa del teclado y su mugre (las migas de teclado_sucio.png, separadas por color), en el mismo encuadre;
//  - teclado-migas.js: dónde están las migas, en unidades del objeto, para las manchas del catálogo;
//  - los siete tipos de tecla, las migas sueltas para las partículas, Keimy y la garrita sin fondo;
//  - los enanitos de la tienda y los animales del set de platos, sin fondo;
//  - los fondos: el frente del taller, el taller por dentro (con Keimy en el mostrador), el banco, la estantería y la
//    tienda de los enanitos;
//  - la vajilla vieja (plato y cubiertos, con su óxido) y vajilla-manchas.js;
//  - el teléfono antiguo (entero, cada pieza armada y suelta, sus pedacitos) y telefono-antiguo.js;
//  - las herramientas dibujadas.
//
// Salida: public/jugar/keimy/img/{objetos,efectos,personajes,herramientas,fondos}/ (webp),
// public/jugar/keimy/teclado-migas.js, public/jugar/keimy/vajilla-manchas.js y public/jugar/keimy/telefono-antiguo.js.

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

const MAXIMO = { teclado: 1024, personaje: 768, tecla: 128, miga: 64, fondo: 1200, frente: 1512, mueble: 900, herramienta: 256, garrita: 320, vajilla: 512, pila: 600 };
// Herramientas con dibujo: temp/objetos/<nombre> → img/herramientas/<id>.webp (en la garra, en su botón y en la tienda).
// Los .jpeg vienen con fondo blanco y se les saca.
const HERRAMIENTAS_DIBUJADAS = {
	cepillo: 'cepillo.png',
	aguaJabon: 'fuenton.jpeg',
	jabonPetalos: 'jabon.jpeg',
	repasador: 'trapo_limpio.jpeg',
	detergente: 'desengrasante.jpeg',
	pinza: 'telefono/pinza_depilar.jpeg',
};
// La vajilla (temp/objetos/cubiertos/): cada pieza tiene un maestro limpio y uno gastado u oxidado dibujados en el mismo
// lugar del lienzo (la diferencia es el óxido). Los cubiertos están juntos, de izquierda a derecha, en CUBIERTOS.
// La bandeja es el juego terminado, como se lo llevan los clientes.
const VAJILLA = [{ id: 'plato', limpio: 'cubiertos/plato_limpio.jpeg', sucio: 'cubiertos/plato-gastado.jpeg' }];
const CUBIERTOS = { limpio: 'cubiertos/cubiertos_limpios.jpeg', sucio: 'cubiertos/cubiertos_oxidados.jpeg', orden: ['tenedor', 'cuchillo', 'cuchara', 'cucharon', 'cucharita'] };
const BANDEJA_VAJILLA = 'cubiertos/bandeja_vajilla.jpeg';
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

// `capa`: la primera capa con dibujo (o la que empieza con `nombre`) en vez de la imagen entera
function leerPsd(archivo, { capa = false, nombre = '' } = {}) {
	return readFile(archivo).then((buf) => {
		const psd = readPsd(buf, { useImageData: true, skipThumbnail: true });
		const img = capa ? (psd.children.find((c) => c.imageData && c.name?.startsWith(nombre)) ?? psd.children[0]).imageData : psd.imageData;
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
		await guardar(sharp(recorte).resize(MAXIMO.miga, MAXIMO.miga, { fit: 'inside', withoutEnlargement: true }), `../../comun/img/migas/miga_${++n}.webp`);
	}
}

async function keimy() {
	const img = await leerRgba(path.join(maestros, 'keimy.jpeg'));
	sacarFondo(img, 246);
	const recorte = await crudo(img.px, img.ancho, img.alto).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(recorte).resize(MAXIMO.personaje, MAXIMO.personaje, { fit: 'inside' }), 'personajes/keimy.webp');
}

// La garrita de Keimy que sigue al dedo (o al mouse) y sostiene la herramienta: la capa de temp/garrita.psd, ya sin
// fondo, recortada. Se borran los cuadros de las dos garras de antes.
async function garrita() {
	const dir = path.join(dirImg, 'personajes');
	for (const f of await readdir(dir).catch(() => [])) if (/^garras_\d+\.webp$/.test(f)) await rm(path.join(dir, f));
	const img = await leerPsd(path.join(maestrosFondos, 'garrita.psd'), { capa: true, nombre: 'Gemini' });
	const recorte = await crudo(img.px, img.ancho, img.alto).trim({ threshold: 1 }).png().toBuffer();
	await guardar(sharp(recorte).resize(MAXIMO.garrita, MAXIMO.garrita, { fit: 'inside' }), 'personajes/garrita.webp');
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
	const bandeja = await sinFondo(path.join(maestros, BANDEJA_VAJILLA));
	const cb = cajaVisible(bandeja, 40);
	const rb = recortar(bandeja, cb);
	await guardar(crudo(rb.px, rb.ancho, rb.alto).resize({ width: MAXIMO.pila, withoutEnlargement: true }), 'objetos/platos_bandeja.webp');
	datos.bandeja = { aspecto: Math.round((cb.alto / cb.ancho) * 1000) / 1000 };
	await writeFile(
		path.join(raiz, 'public/jugar/keimy/vajilla-manchas.js'),
		`// Generado por scripts/sprites-keimy.mjs a partir de los maestros de la vajilla: no editar a mano.\n` +
			`// Por pieza: \`aspecto\` (alto / ancho del dibujo) y dónde está la mugre, [u, v, r] en fracciones del ancho y el alto\n` +
			`// (r, del ancho): \`grandes\` (manchas) y \`chicas\` (manchitas sueltas). \`bandeja\`: el aspecto del juego terminado.\n` +
			`export const VAJILLA = ${JSON.stringify(datos)};\n`,
	);
	console.log(`  vajilla-manchas.js: ${Object.keys(datos).length - 1} piezas`);
}

// El teléfono antiguo de Papá (temp/objetos/telefono/). El entero sano, roto y sucio están dibujados en el mismo lugar:
// armado se ve el entero (la mugre es la diferencia entre el sucio y el roto) y cada pieza armada es un recorte de ese
// dibujo, salvo la carcasa, que sale de su propio maestro (viene en el mismo lugar) para que se vea entera al sacarle
// el disco o el auricular. Suelta, cada pieza usa su maestro sano y roto (alineados): los pedacitos que quedaron al
// costado del roto se recortan aparte, para llevarlos con la pinza al hueco más grande (donde más cambia del sano al
// roto). El cable no tiene maestro sano: el juego le dibuja el empalme.
const TELEFONO = {
	carpeta: 'telefono',
	encuadre: { x: 130, y: 400, ancho: 1620 },
	unidades: { ancho: 300, alto: 248 },
	salida: 900,
	// Dónde está cada pieza en el entero, en píxeles de los maestros de 2048: el disco es una elipse; el auricular, un
	// polígono; el cable, rectángulos [x0, y0, x1, y1]
	disco: { x: 1064, y: 1113, rx: 382, ry: 334 },
	auricular: [[430, 540], [560, 500], [760, 455], [1024, 425], [1290, 440], [1500, 490], [1650, 555], [1715, 640], [1735, 780], [1720, 880], [1640, 915], [1450, 912], [1365, 880], [1350, 760], [1330, 700], [1300, 640], [790, 640], [775, 700], [770, 880], [700, 912], [430, 912], [400, 860], [392, 700], [410, 600]],
	cable: [[140, 640, 395, 1565], [395, 1150, 585, 1565]],
	// La telaraña (entre las horquillas) y la mancha que chorrea (abajo a la derecha); el resto de la mugre es tierra
	telarana: [880, 585, 1075, 725],
	pegajosa: [1285, 1385, 1465, 1625],
	sueltas: {
		carcasa: ['carcaza.jpeg', 'carcaza_rota.jpeg'],
		disco: ['numeros.jpeg', 'numeros_rotos.jpeg'],
		auricular: ['auricular_listo.jpeg', 'auricular_roto.jpeg'],
		cable: ['cable.jpeg', 'cable_roto.jpeg'],
	},
	// Las dos puntas cortadas en cable_roto.jpeg: la que se lleva con la pinza y la que la espera
	puntasCable: { desde: [1092, 1052], hasta: [1002, 1012] },
	// Islas del roto, separadas de la pieza, de al menos estos píxeles: pedacitos (las más chicas son ruido o astillas)
	pedazoMinimo: 600,
};

const enPoligono = (lista, x, y) => {
	let dentro = false;
	for (let i = 0, j = lista.length - 1; i < lista.length; j = i++) {
		const [xi, yi] = lista[i], [xj, yj] = lista[j];
		if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
	}
	return dentro;
};
const ZONAS_TELEFONO = {
	disco: (x, y) => ((x - TELEFONO.disco.x) / TELEFONO.disco.rx) ** 2 + ((y - TELEFONO.disco.y) / TELEFONO.disco.ry) ** 2 <= 1,
	auricular: (x, y) => enPoligono(TELEFONO.auricular, x, y),
	cable: (x, y) => TELEFONO.cable.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1),
};

function soloZona(img, zona) {
	const px = Buffer.from(img.px);
	for (let k = 0; k < img.ancho * img.alto; k++) if (!zona(k % img.ancho, (k / img.ancho) | 0)) px[k * 4 + 3] = 0;
	return { ...img, px };
}

// Las islas sueltas del roto que son pedacitos: ni la pieza (la más grande) ni ruido
function pedacitos(img) {
	const { etiqueta, islas } = etiquetar(img);
	const pieza = islas.reduce((a, b) => (b.area > a.area ? b : a));
	const lista = islas.filter((m) => m !== pieza && m.area >= TELEFONO.pedazoMinimo && m.area < pieza.area * 0.2);
	return { etiqueta, lista };
}

const redondo = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

async function telefonoAntiguo() {
	const dir = path.join(maestros, TELEFONO.carpeta);
	const leer = (archivo) => sinFondo(path.join(dir, archivo));
	const { unidades, encuadre: e, salida } = TELEFONO;
	const escala = e.ancho / unidades.ancho;
	const encuadre = { x: e.x, y: e.y, ancho: e.ancho, alto: Math.round(unidades.alto * escala) };
	const aUnidades = (x, y) => [redondo((x - encuadre.x) / escala, 1), redondo((y - encuadre.y) / escala, 1)];
	const enLienzo = async (img, nombre, blur = 0) => {
		const r = recortar(img, encuadre);
		let s = crudo(r.px, r.ancho, r.alto).resize({ width: salida });
		if (blur) s = s.blur(blur);
		await guardar(s, `objetos/telefonoAntiguo${nombre}.webp`);
	};

	const sano = await leer('telefono_listo.jpeg');
	const roto = await leer('telefono_roto.jpeg');
	const sucio = await leer('telefono_roto_sucio.jpeg');
	await enLienzo(sano, '');
	await enLienzo(roto, '_rota');
	const mugre = mugreEntre(roto, sucio);
	await enLienzo(mugre, '_mugre', 0.6);

	// Armadas: recortes del entero; la carcasa, de su maestro sin los pedacitos del costado
	for (const [id, zona] of Object.entries(ZONAS_TELEFONO)) {
		await enLienzo(soloZona(sano, zona), `_${id}`);
		await enLienzo(soloZona(roto, zona), `_${id}_rota`);
	}
	const carcasa = await leer(TELEFONO.sueltas.carcasa[0]);
	const carcasaRota = await leer(TELEFONO.sueltas.carcasa[1]);
	const sinPedacitos = (img) => {
		const { etiqueta, lista } = pedacitos(img);
		const px = Buffer.from(img.px);
		for (let k = 0; k < img.ancho * img.alto; k++) if (lista.some((m) => m.n === etiqueta[k])) px[k * 4 + 3] = 0;
		return { ...img, px };
	};
	await enLienzo(carcasa, '_carcasa');
	await enLienzo(sinPedacitos(carcasaRota), '_carcasa_rota');

	// Dónde está cada pieza armada, en unidades: la elipse del disco y la caja de lo visible del resto
	const cajaEn = (img, zona) => cajaVisible(zona ? soloZona(img, zona) : img, 40);
	const rect = (c) => {
		const [x, y] = aUnidades(c.x, c.y);
		return { tipo: 'rect', x, y, ancho: redondo(c.ancho / escala, 1), alto: redondo(c.alto / escala, 1), radio: 0 };
	};
	const [dx, dy] = aUnidades(TELEFONO.disco.x, TELEFONO.disco.y);
	const formas = {
		carcasa: rect(cajaVisible(carcasa, 40)),
		disco: { tipo: 'elipse', x: dx, y: dy, rx: redondo(TELEFONO.disco.rx / escala, 1), ry: redondo(TELEFONO.disco.ry / escala, 1) },
		auricular: rect(cajaEn(sano, ZONAS_TELEFONO.auricular)),
		cable: rect(cajaEn(sano, ZONAS_TELEFONO.cable)),
	};

	// La mugre, en la grilla de celdas del juego (CELDA = 10 unidades): cada celda con mugre es de la pieza de más
	// arriba que la tapa (la misma que la limpia en el juego)
	const CELDA = 10;
	const contiene = (f, x, y) =>
		f.tipo === 'elipse' ? ((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 <= 1 : x >= f.x && x <= f.x + f.ancho && y >= f.y && y <= f.y + f.alto;
	const deArribaAbajo = ['cable', 'auricular', 'disco', 'carcasa'];
	const enCaja = ([x0, y0, x1, y1], x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
	const sucias = Object.fromEntries(deArribaAbajo.map((id) => [id, {}]));
	for (let uy = 0; uy < unidades.alto; uy += CELDA) {
		for (let ux = 0; ux < unidades.ancho; ux += CELDA) {
			const x0 = Math.round(encuadre.x + ux * escala), y0 = Math.round(encuadre.y + uy * escala);
			const x1 = Math.round(encuadre.x + (ux + CELDA) * escala), y1 = Math.round(encuadre.y + (uy + CELDA) * escala);
			let total = 0, conMugre = 0;
			const cuenta = {};
			for (let y = y0; y < y1; y++) {
				for (let x = x0; x < x1; x++) {
					total++;
					if (mugre.px[(y * mugre.ancho + x) * 4 + 3] < 60) continue;
					conMugre++;
					const tipo = enCaja(TELEFONO.telarana, x, y) ? 'telarana' : enCaja(TELEFONO.pegajosa, x, y) ? 'pegajosa' : 'tierra';
					cuenta[tipo] = (cuenta[tipo] ?? 0) + 1;
				}
			}
			if (conMugre / total < 0.08) continue;
			const cx = ux + CELDA / 2, cy = uy + CELDA / 2;
			const pieza = deArribaAbajo.find((id) => contiene(formas[id], cx, cy));
			if (!pieza) continue;
			const tipo = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0][0];
			(sucias[pieza][tipo] ??= []).push([cx, cy, CELDA / 2]);
		}
	}

	// Sueltas: el maestro sano y el roto recortados a la caja de los dos (con los pedacitos)
	const sueltas = {};
	for (const [id, [archivoSano, archivoRoto]] of Object.entries(TELEFONO.sueltas)) {
		const b = await leer(archivoRoto);
		const a = existsSync(path.join(dir, archivoSano)) ? await leer(archivoSano) : null;
		const { etiqueta, lista } = id === 'cable' ? { etiqueta: null, lista: [] } : pedacitos(b);
		const deUnPedazo = (k) => lista.findIndex((m) => m.n === etiqueta[k]);
		const rotaSola = { ...b, px: Buffer.from(b.px) };
		for (let k = 0; k < b.ancho * b.alto; k++) if (lista.length && deUnPedazo(k) >= 0) rotaSola.px[k * 4 + 3] = 0;
		const cajas = [cajaVisible(b, 40), ...(a ? [cajaVisible(a, 40)] : [])];
		const x = Math.min(...cajas.map((c) => c.x)), y = Math.min(...cajas.map((c) => c.y));
		const caja = { x, y, ancho: Math.max(...cajas.map((c) => c.x + c.ancho)) - x, alto: Math.max(...cajas.map((c) => c.y + c.alto)) - y };
		const fraccion = (px, py) => [redondo((px - caja.x) / caja.ancho), redondo((py - caja.y) / caja.alto)];
		const tam = (s) => s.resize(MAXIMO.vajilla, MAXIMO.vajilla, { fit: 'inside', withoutEnlargement: true });
		const guardarRecorte = async (img, c, nombre) => {
			const r = recortar(img, c);
			await guardar(tam(crudo(r.px, r.ancho, r.alto)), `objetos/telefonoAntiguo_${id}_${nombre}.webp`);
		};
		if (a) await guardarRecorte(a, caja, 'suelta');
		await guardarRecorte(rotaSola, caja, 'suelta_rota');
		const datos = { aspecto: redondo(caja.alto / caja.ancho) };
		if (id === 'cable') {
			datos.puntas = { desde: fraccion(...TELEFONO.puntasCable.desde), hasta: fraccion(...TELEFONO.puntasCable.hasta) };
		} else {
			// El hueco: la isla más grande de lo que cambia del sano al roto, sin contar los pedacitos
			const islas = manchas(mugreEntre(a, rotaSola), 1).sort((m, n) => n.area - m.area);
			datos.hueco = fraccion(islas[0].cx, islas[0].cy);
			datos.pedazos = [];
			for (const [n, m] of lista.entries()) {
				const solo = { ...b, px: Buffer.from(b.px) };
				for (let k = 0; k < b.ancho * b.alto; k++) if (etiqueta[k] !== m.n) solo.px[k * 4 + 3] = 0;
				const c = { x: m.x0 - 2, y: m.y0 - 2, ancho: m.x1 - m.x0 + 5, alto: m.y1 - m.y0 + 5 };
				await guardarRecorte(solo, c, `pedazo_${n + 1}`);
				datos.pedazos.push([...fraccion(c.x + c.ancho / 2, c.y + c.alto / 2), redondo(c.ancho / caja.ancho), redondo(c.alto / caja.alto)]);
			}
		}
		sueltas[id] = datos;
	}

	const piezas = Object.fromEntries(deArribaAbajo.reverse().map((id) => [id, { forma: formas[id], manchas: sucias[id], ...sueltas[id] }]));
	await writeFile(
		path.join(raiz, 'public/jugar/keimy/telefono-antiguo.js'),
		`// Generado por scripts/sprites-keimy.mjs a partir de los maestros de temp/objetos/telefono/: no editar a mano.\n` +
			`// El lienzo del teléfono (\`ancho\` × \`alto\`) y, por pieza: \`forma\` (dónde va armada), \`manchas\` (por mugre, puntos\n` +
			`// [x, y, r] en unidades del lienzo), \`aspecto\` (alto / ancho del dibujo suelto) y, en fracciones del dibujo suelto,\n` +
			`// los \`pedazos\` ([u, v, ancho, alto], del centro) y el \`hueco\` donde van, o las \`puntas\` del cable cortado.\n` +
			`export const TELEFONO_ANTIGUO = ${JSON.stringify({ ...unidades, piezas })};\n`,
	);
	console.log(`  telefono-antiguo.js: ${Object.entries(piezas).map(([id, p]) => `${id} ${p.pedazos?.length ?? 0} pedazos`).join(', ')}`);
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const PASOS = [
	[garrita, ['../garrita.psd']],
	[keimy, ['keimy.jpeg']],
	[personajes, ['../enanos_violetas.jpeg', '../animales.jpeg']],
	[teclado, ['teclado_base.png', 'teclado_sucio.png']],
	[teclas, TECLAS.map((t) => `${t}.psd`)],
	[migasSueltas, ['teclado_sucio.png']],
	[fondos, ['../fondo_taller.jpeg', '../taller_desde_adentro.jpeg']],
	[muebles, ['../estanteria.png', 'banco_trabajo.png']],
	[tienda, ['../tienda.jpeg']],
	[herramientas, ['cepillo.png']],
	[telefonoAntiguo, ['telefono_listo.jpeg', 'telefono_roto.jpeg', 'telefono_roto_sucio.jpeg', ...Object.values(TELEFONO.sueltas).map(([, roto]) => roto)].map((f) => `${TELEFONO.carpeta}/${f}`)],
	[vajilla, [...VAJILLA.flatMap((v) => [v.limpio, v.sucio]), CUBIERTOS.limpio, CUBIERTOS.sucio, BANDEJA_VAJILLA]],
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
