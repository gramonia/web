// Genera los sprites del juego "Regina y las flores del arcoíris" a partir del arte original.
//
//   node scripts/sprites-caperucita.mjs <carpeta arte_general>
//
// Usa sharp (ya viene con Astro). Hace, para cada imagen:
//  - saca el fondo blanco (relleno desde los bordes) y suaviza el contorno;
//  - recorta todos los cuadros de un gif con la misma caja, así la animación no "salta";
//  - arma un spritesheet horizontal en webp y lo describe en un JSON;
//  - para las imágenes con caperuza, genera una máscara (png en escala de grises)
//    con la caperuza sola, que el juego usa para tintarla píxel por píxel.
//
// Salida: public/img/personajes/regina/, public/img/personajes/rocanon/ y public/jugar/caperucita/img/.

import sharp from 'sharp';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const arte = process.argv[2];
if (!arte) {
	console.error('Uso: node scripts/sprites-caperucita.mjs <carpeta arte_general>');
	process.exit(1);
}
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dirRegina = path.join(raiz, 'public/img/personajes/regina');
const dirRocanon = path.join(raiz, 'public/img/personajes/rocanon');
const dirJuego = path.join(raiz, 'public/jugar/caperucita/img');
const dirPortadas = path.join(raiz, 'public/img/juegos');

// Altura (px) de Regina corriendo en el sheet. En pantalla se dibuja a ~90 px lógicos: sirve hasta DPR 2.
const ALTO_REGINA = 180;

// ---------- utilidades de píxeles ----------

async function cargar(archivo, { animado = false } = {}) {
	const img = sharp(archivo, { animated: animado });
	const meta = await img.metadata();
	const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const paginas = animado ? meta.pages : 1;
	const alto = animado ? meta.pageHeight : info.height;
	const cuadros = [];
	const tam = info.width * alto * 4;
	for (let p = 0; p < paginas; p++) {
		cuadros.push({ ancho: info.width, alto, px: Buffer.from(data.subarray(p * tam, (p + 1) * tam)) });
	}
	return cuadros;
}

const esFondo = (px, i) => Math.min(px[i], px[i + 1], px[i + 2]) > 228 && Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) < 22;
// En la franja de abajo (donde está la sombra del piso) el fondo puede ser gris claro.
const FRANJA_SOMBRA = 0.8;
const esSombra = (px, i) => Math.min(px[i], px[i + 1], px[i + 2]) > 150 && Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) < 28;

// Saca el fondo claro conectado a los bordes. Devuelve el cuadro con alfa.
// huecos: también borra zonas de fondo encerradas (por ejemplo, entre las patas del Rocanón)
// si son grandes; los brillos chicos (ojos, lunares) quedan.
function sacarFondo(c, { huecos = false } = {}) {
	const { ancho, alto, px } = c;
	const fondo = new Uint8Array(ancho * alto);
	const pila = [];
	const empujar = (x, y) => {
		const k = y * ancho + x;
		if (fondo[k]) return;
		if (!esFondo(px, k * 4) && !(y > alto * FRANJA_SOMBRA && esSombra(px, k * 4))) return;
		fondo[k] = 1;
		pila.push(k);
	};
	for (let x = 0; x < ancho; x++) { empujar(x, 0); empujar(x, alto - 1); }
	for (let y = 0; y < alto; y++) { empujar(0, y); empujar(ancho - 1, y); }
	while (pila.length) {
		const k = pila.pop();
		const x = k % ancho, y = (k / ancho) | 0;
		if (x > 0) empujar(x - 1, y);
		if (x < ancho - 1) empujar(x + 1, y);
		if (y > 0) empujar(x, y - 1);
		if (y < alto - 1) empujar(x, y + 1);
	}
	if (huecos) {
		const minimo = ancho * alto * 0.0015;
		const visto = new Uint8Array(ancho * alto);
		for (let k0 = 0; k0 < ancho * alto; k0++) {
			if (fondo[k0] || visto[k0] || !esFondo(px, k0 * 4)) continue;
			const zona = [k0];
			visto[k0] = 1;
			for (let j = 0; j < zona.length; j++) {
				const k = zona[j], x = k % ancho;
				for (const v of [x > 0 ? k - 1 : -1, x < ancho - 1 ? k + 1 : -1, k - ancho, k + ancho]) {
					if (v < 0 || v >= ancho * alto || visto[v] || fondo[v] || !esFondo(px, v * 4)) continue;
					visto[v] = 1;
					zona.push(v);
				}
			}
			if (zona.length >= minimo) for (const k of zona) fondo[k] = 1;
		}
	}
	// Sombras grises clarísimas en el piso y destellos sueltos: componentes chicas y claras pegadas al fondo
	for (let k = 0; k < ancho * alto; k++) {
		const i = k * 4;
		if (fondo[k]) { px[i + 3] = 0; continue; }
		// Borde: si toca fondo, el alfa depende de qué tan blanco es (antialias del contorno)
		const x = k % ancho, y = (k / ancho) | 0;
		const tocaFondo = (x > 0 && fondo[k - 1]) || (x < ancho - 1 && fondo[k + 1]) || (y > 0 && fondo[k - ancho]) || (y < alto - 1 && fondo[k + ancho]);
		if (tocaFondo) {
			const m = Math.min(px[i], px[i + 1], px[i + 2]);
			px[i + 3] = Math.max(0, Math.min(255, Math.round(((255 - m) / 60) * 255)));
		}
	}
	quitarIslas(c, 0.004);
	return c;
}

// Componentes conexas de píxeles visibles; borra las que son menores a `fraccion` de la más grande
// (sombras del piso, chispitas, polvo).
function quitarIslas(c, fraccion) {
	const { ancho, alto, px } = c;
	const etiqueta = new Int32Array(ancho * alto).fill(-1);
	const tamanos = [];
	for (let k0 = 0; k0 < ancho * alto; k0++) {
		if (etiqueta[k0] !== -1 || px[k0 * 4 + 3] < 40) continue;
		const id = tamanos.length;
		let n = 0;
		const pila = [k0];
		etiqueta[k0] = id;
		while (pila.length) {
			const k = pila.pop();
			n++;
			const x = k % ancho, y = (k / ancho) | 0;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const nx = x + dx, ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto) continue;
				const nk = ny * ancho + nx;
				if (etiqueta[nk] === -1 && px[nk * 4 + 3] >= 40) { etiqueta[nk] = id; pila.push(nk); }
			}
		}
		tamanos.push(n);
	}
	const mayor = Math.max(...tamanos);
	for (let k = 0; k < ancho * alto; k++) {
		const e = etiqueta[k];
		if (e === -1) { if (px[k * 4 + 3] < 40) px[k * 4 + 3] = 0; continue; }
		if (tamanos[e] < mayor * fraccion) px[k * 4 + 3] = 0;
	}
}

// Máscara de la caperuza: tela clara y poco saturada (blanco/crema con sus sombras grises),
// en componentes grandes (descarta lunares del vestido, ojos y brillos).
function mascaraCaperuza(c, { luzMin = 150, grisMax = 45 } = {}) {
	const { ancho, alto, px } = c;
	const m = new Uint8Array(ancho * alto);
	for (let k = 0; k < ancho * alto; k++) {
		const i = k * 4;
		if (px[i + 3] < 30) continue;
		const r = px[i], g = px[i + 1], b = px[i + 2];
		const max = Math.max(r, g, b), min = Math.min(r, g, b);
		const lum = 0.3 * r + 0.59 * g + 0.11 * b;
		// La tela: clara, casi gris, y nunca celeste (el vestido tiene b > r)
		if (lum > luzMin && max - min < grisMax && b <= r + 6) m[k] = 255;
	}
	// Componentes grandes solamente
	const etiqueta = new Int32Array(ancho * alto).fill(-1);
	const tamanos = [];
	for (let k0 = 0; k0 < ancho * alto; k0++) {
		if (!m[k0] || etiqueta[k0] !== -1) continue;
		const id = tamanos.length;
		let n = 0;
		const pila = [k0];
		etiqueta[k0] = id;
		while (pila.length) {
			const k = pila.pop();
			n++;
			const x = k % ancho, y = (k / ancho) | 0;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const nx = x + dx, ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto) continue;
				const nk = ny * ancho + nx;
				if (m[nk] && etiqueta[nk] === -1) { etiqueta[nk] = id; pila.push(nk); }
			}
		}
		tamanos.push(n);
	}
	const mayor = tamanos.length ? Math.max(...tamanos) : 0;
	const salida = new Uint8Array(ancho * alto);
	for (let k = 0; k < ancho * alto; k++) {
		if (m[k] && tamanos[etiqueta[k]] >= mayor * 0.06) salida[k] = 255;
	}
	// Agranda 1 px a medias para tomar el antialias entre la tela y el contorno
	const final = Uint8Array.from(salida);
	for (let y = 1; y < alto - 1; y++) {
		for (let x = 1; x < ancho - 1; x++) {
			const k = y * ancho + x;
			if (salida[k] || px[k * 4 + 3] < 30) continue;
			if (salida[k - 1] || salida[k + 1] || salida[k - ancho] || salida[k + ancho]) final[k] = 128;
		}
	}
	return final;
}

function caja(cuadros) {
	let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
	for (const { ancho, alto, px } of cuadros) {
		for (let y = 0; y < alto; y++) {
			for (let x = 0; x < ancho; x++) {
				if (px[(y * ancho + x) * 4 + 3] > 20) {
					if (x < x0) x0 = x;
					if (x > x1) x1 = x;
					if (y < y0) y0 = y;
					if (y > y1) y1 = y;
				}
			}
		}
	}
	return { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

function recortar(c, cj, canales = 4, datos = c.px) {
	const salida = Buffer.alloc(cj.ancho * cj.alto * canales);
	for (let y = 0; y < cj.alto; y++) {
		const desde = ((cj.y + y) * c.ancho + cj.x) * canales;
		datos.copy ? datos.copy(salida, y * cj.ancho * canales, desde, desde + cj.ancho * canales)
			: salida.set(datos.subarray(desde, desde + cj.ancho * canales), y * cj.ancho * canales);
	}
	return salida;
}

// Escala y pega los cuadros en un sheet horizontal. Devuelve los buffers y el JSON.
async function armarSheet(cuadrosRGBA, mascaras, cj, escala, calidad = 88) {
	const w = Math.round(cj.ancho * escala), h = Math.round(cj.alto * escala);
	const partes = [], partesM = [];
	for (let i = 0; i < cuadrosRGBA.length; i++) {
		const buf = await sharp(cuadrosRGBA[i], { raw: { width: cj.ancho, height: cj.alto, channels: 4 } })
			.resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
		partes.push({ input: buf, left: i * w, top: 0 });
		if (mascaras) {
			const bm = await sharp(mascaras[i], { raw: { width: cj.ancho, height: cj.alto, channels: 1 } })
				.resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
			partesM.push({ input: bm, left: i * w, top: 0 });
		}
	}
	const lienzo = (canales) => sharp({ create: { width: w * cuadrosRGBA.length, height: h, channels: canales, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
	const hoja = await lienzo(4).composite(partes).webp({ quality: calidad, alphaQuality: 100, effort: 6 }).toBuffer();
	const hojaM = mascaras ? await lienzo(4).composite(partesM).extractChannel(0).png({ compressionLevel: 9 }).toBuffer() : null;
	return { hoja, hojaM, ancho: w, alto: h };
}

const existe = (f) => access(f).then(() => true, () => false);

async function procesar({ archivos, animado = false, cada = 1, conMascara = false, umbrales, escala, alto, salida, nombre, fps, calidad, crudo = false, huecos = false }) {
	// Si falta algún original, se saltea y queda lo que ya se había generado
	for (const a of archivos) {
		if (!(await existe(a))) {
			console.warn(`${nombre}: falta ${path.relative(arte, a)}, se saltea`);
			return null;
		}
	}
	let cuadros = [];
	for (const a of archivos) cuadros.push(...(await cargar(a, { animado })));
	cuadros = cuadros.filter((_, i) => i % cada === 0).map((c) => sacarFondo(c, { huecos }));
	const cj = caja(cuadros);
	cj.x = Math.max(0, cj.x - 2); cj.y = Math.max(0, cj.y - 2);
	cj.ancho = Math.min(cuadros[0].ancho - cj.x, cj.ancho + 4); cj.alto = Math.min(cuadros[0].alto - cj.y, cj.alto + 4);
	const esc = escala ?? alto / cj.alto;
	const rgba = cuadros.map((c) => recortar(c, cj));
	const mascaras = conMascara ? cuadros.map((c) => recortar(c, cj, 1, Buffer.from(mascaraCaperuza(c, umbrales)))) : null;
	if (crudo) return { rgba, mascaras, cj, escala: esc };
	const { hoja, hojaM, ancho, alto: h } = await armarSheet(rgba, mascaras, cj, esc, calidad);
	await writeFile(path.join(salida, `${nombre}.webp`), hoja);
	if (hojaM) await writeFile(path.join(salida, `${nombre}_mascara.png`), hojaM);
	const info = { imagen: `${nombre}.webp`, mascara: hojaM ? `${nombre}_mascara.png` : null, ancho, alto: h, cuadros: cuadros.length, fps: fps ?? null };
	console.log(`${nombre}: ${cuadros.length} cuadro(s) de ${ancho}×${h} (caja original ${cj.ancho}×${cj.alto}, escala ${esc.toFixed(3)})`);
	return { info, escala: esc, cajaAlto: cj.alto };
}

// ---------- recetas ----------

await Promise.all([dirRegina, dirRocanon, dirJuego, dirPortadas].map((d) => mkdir(d, { recursive: true })));
// Originales de la protagonista: se buscan como regina_*.  Si no están, con el nombre viejo candela_*
// (así funciona antes y después de renombrar los archivos de arte_general).
const P = (f) => {
	const ruta = path.join(arte, 'personajes', f);
	const vieja = path.join(arte, 'personajes', f.replace(/^regina_/, 'candela_'));
	return !existsSync(ruta) && existsSync(vieja) ? vieja : ruta;
};
const O = (f) => path.join(arte, 'objetos', f);

// 1) Regina corriendo sin caperuza: define la escala de todas las animaciones (mismo tamaño de dibujo).
//    Si falta, se usa la escala con la que se generó la última vez.
const anterior = await leerJson(path.join(dirRegina, 'cuadros.json'));
const correr = await procesar({ archivos: [P('regina_corriendo.gif')], animado: true, cada: 2, alto: ALTO_REGINA, salida: dirRegina, nombre: 'correr', fps: 15 });
const escGif = correr?.escala ?? anterior.escalaGif;
const altoFigura = correr ? Math.round(correr.cajaAlto * escGif * 1.05) : anterior.altoFigura;
const correrCap = await procesar({ archivos: [P('regina_caperuza_corriendo.gif')], animado: true, cada: 2, escala: escGif, conMascara: true, salida: dirRegina, nombre: 'correr_caperuza', fps: 15 });
const caminar = await procesar({ archivos: [P('regina_caminando.gif')], animado: true, cada: 2, escala: escGif, salida: dirRegina, nombre: 'caminar', fps: 10 });

// 2) Quietas (2048 px): al mismo alto de figura que las animaciones.
const frente = await procesar({ archivos: [P('regina_frente.jpeg')], alto: altoFigura, salida: dirRegina, nombre: 'frente' });
const frenteCap = await procesar({ archivos: [P('regina_caperuza_frente.jpeg')], alto: Math.round(altoFigura * 1.08), conMascara: true, salida: dirRegina, nombre: 'frente_caperuza' });
// Triste/llorando (con caperuza blanca, que se tinta como las demás)
// (la capa sobre los hombros tiene más sombra que en las otras imágenes: umbral más bajo)
const triste = await procesar({ archivos: [P('regina_triste.jpeg')], alto: Math.round(altoFigura * 1.08), conMascara: true, umbrales: { luzMin: 118, grisMax: 58 }, salida: dirRegina, nombre: 'triste' });

// Llorando sin caperuza (nivel 0) y la imagen final, con la caperuza violeta
const llorando = await procesar({ archivos: [P('regina_llorando.jpeg')], alto: altoFigura, salida: dirRegina, nombre: 'llorando' });
const final = await procesar({ archivos: [P('regina_caperuza_violeta.jpeg')], alto: 300, salida: dirRegina, nombre: 'final' });

// 3) Rocanón volando, y Regina montada en el Rocanón (cuando se van volando al final)
const rocanon = await procesar({ archivos: [P('rocanon_animado.gif')], animado: true, cada: 2, alto: 220, calidad: 72, salida: dirRocanon, nombre: 'volando', fps: 12 });
const montada = await procesar({ archivos: [P('regina_rocanon.gif')], animado: true, cada: 3, alto: 240, calidad: 72, salida: dirRocanon, nombre: 'con_regina', fps: 10 });
// Final: el Rocanón y Regina abrazados, y Regina subiéndose (un cuadro cada uno, parados en el piso)
const abrazo = await procesar({ archivos: [P('rocanon_abrazo.jpeg')], alto: 320, salida: dirRocanon, nombre: 'abrazo', huecos: true });
const subiendo = await procesar({ archivos: [P('regina_sube_rocanon.jpeg')], alto: 320, salida: dirRocanon, nombre: 'subiendo', huecos: true });

// 4) Objetos
const flor = await procesar({ archivos: [O('flor_lila.jpeg')], alto: 96, salida: dirJuego, nombre: 'flor' });
const tela = await procesar({ archivos: [O('tela_blanca.jpeg')], alto: 80, salida: dirJuego, nombre: 'tela' });
// La pluma del final es la de fuego (antes era pluma_rocanon.jpeg)
const pluma = await procesar({ archivos: [O('pluma_fuego.png')], alto: 140, salida: dirJuego, nombre: 'pluma' });
// Flor en acuarela (amarilla): el juego le cambia el color a los pétalos para los siete colores
const florAcuarela = await procesar({ archivos: [O('flor_acuarela.jpeg')], alto: 110, salida: dirJuego, nombre: 'flor_acuarela' });
// Corazón en acuarela
const corazon = await procesar({ archivos: [O('corazon.jpeg')], alto: 72, salida: dirJuego, nombre: 'corazon' });
// Flor de fuego multicolor: da unos segundos de inmortalidad
const florFuego = await procesar({ archivos: [O('flor_fuego.png')], alto: 120, salida: dirJuego, nombre: 'flor_fuego' });

// Los JSON se actualizan solo con lo que se generó; lo demás queda como estaba
async function leerJson(f) {
	try { return JSON.parse(await readFile(f, 'utf8')); } catch { return {}; }
}
async function actualizarJson(f, nuevos) {
	const datos = await leerJson(f);
	for (const [k, v] of Object.entries(nuevos)) if (v) datos[k] = v.info;
	await writeFile(f, JSON.stringify(datos, null, '\t') + '\n');
}
await actualizarJson(path.join(dirRegina, 'cuadros.json'), { correr, correr_caperuza: correrCap, caminar, frente, frente_caperuza: frenteCap, triste, llorando, final });
// Escala usada, para poder regenerar una sola imagen sin el resto
{
	const datos = await leerJson(path.join(dirRegina, 'cuadros.json'));
	if (escGif) Object.assign(datos, { escalaGif: escGif, altoFigura });
	await writeFile(path.join(dirRegina, 'cuadros.json'), JSON.stringify(datos, null, '\t') + '\n');
}
await actualizarJson(path.join(dirRocanon, 'cuadros.json'), { volando: rocanon, con_regina: montada, abrazo, subiendo });
await actualizarJson(path.join(dirJuego, 'objetos.json'), { flor, tela, pluma, flor_fuego: florFuego, flor_acuarela: florAcuarela, corazon });

// 5) Fondos (día, tarde, noche) de cada escenario: el de base, el desierto, la montaña y la playa. Los gifs son un paneo de cámara que no cierra en loop:
//    se usa el primer cuadro, y al lado el mismo dado vuelta, así se repite sin que se note la unión.
//    También se guarda el color de arriba del cielo, para rellenar en pantallas verticales.
{
	const fondos = {};
	for (const nombre of ['fondo_dia', 'fondo_tarde', 'fondo_noche', 'desierto_dia', 'desierto_tarde', 'desierto_noche', 'montania_dia', 'montania_tarde', 'montania_noche', 'playa_dia', 'playa_tarde', 'playa_noche']) {
		const archivo = path.join(arte, 'fondos', `${nombre}.gif`);
		if (!(await existe(archivo))) {
			console.warn(`${nombre}: falta fondos/${nombre}.gif, se saltea`);
			continue;
		}
		const cuadro = await sharp(archivo, { pages: 1 }).removeAlpha().png().toBuffer();
		const { width: w, height: h } = await sharp(cuadro).metadata();
		const espejo = await sharp(cuadro).flop().png().toBuffer();
		await sharp({ create: { width: w * 2, height: h, channels: 3, background: '#000' } })
			.composite([{ input: cuadro, left: 0, top: 0 }, { input: espejo, left: w, top: 0 }])
			.webp({ quality: 80, effort: 6 })
			.toFile(path.join(dirJuego, `${nombre}.webp`));
		const { data } = await sharp(cuadro).extract({ left: 0, top: 0, width: w, height: 6 }).resize(1, 1).raw().toBuffer({ resolveWithObject: true });
		fondos[nombre] = { imagen: `${nombre}.webp`, ancho: w * 2, alto: h, cielo: `rgb(${data[0]},${data[1]},${data[2]})` };
		console.log(`${nombre}: ${w * 2}×${h}`);
	}
	if (Object.keys(fondos).length) {
		const f = path.join(dirJuego, 'fondos.json');
		const datos = { ...(await leerJson(f)), ...fondos };
		await writeFile(f, JSON.stringify(datos, null, '\t') + '\n');
	}
}

// 6) Portada del juego (256×256): Regina de frente con la caperuza arcoíris, entre flores, sobre celeste
//    como las demás portadas. El tintado es el mismo que hace el juego (ver tintarCaperuza en sprites.js).
const fuentePortada = await procesar({ archivos: [P('regina_caperuza_frente.jpeg')], conMascara: true, crudo: true, nombre: 'portada' });
if (fuentePortada) {
	const { rgba, mascaras, cj } = fuentePortada;
	const px = rgba[0], m = mascaras[0];
	for (let k = 0; k < cj.ancho * cj.alto; k++) {
		if (!m[k]) continue;
		const i = k * 4, a = m[k] / 255;
		const y = (k / cj.ancho) | 0, x = k % cj.ancho;
		const [r, g, b] = hsl(((x / cj.ancho) * 0.35 + (y / cj.alto)) * 300 % 360, 0.85, 0.55);
		const luz = Math.min(1.15, (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 225);
		px[i] = Math.round(px[i] * (1 - a) + Math.min(255, r * luz) * a);
		px[i + 1] = Math.round(px[i + 1] * (1 - a) + Math.min(255, g * luz) * a);
		px[i + 2] = Math.round(px[i + 2] * (1 - a) + Math.min(255, b * luz) * a);
	}
	const alto = 226, ancho = Math.round((cj.ancho * alto) / cj.alto);
	const regina = await sharp(px, { raw: { width: cj.ancho, height: cj.alto, channels: 4 } }).resize(ancho, alto, { kernel: 'lanczos3' }).png().toBuffer();
	const florImg = await sharp(path.join(dirJuego, 'flor.webp')).resize({ height: 64 }).png().toBuffer();
	const flor2 = await sharp(florImg).modulate({ hue: 150 }).png().toBuffer();
	const flor3 = await sharp(florImg).modulate({ hue: 270 }).png().toBuffer();
	await sharp({ create: { width: 256, height: 256, channels: 4, background: '#5eaee3' } })
		.composite([
			{ input: flor2, left: 12, top: 180 },
			{ input: flor3, left: 196, top: 172 },
			{ input: florImg, left: 200, top: 40 },
			{ input: regina, left: Math.round((256 - ancho) / 2), top: 256 - alto - 8 },
		])
		.webp({ quality: 85 })
		.toFile(path.join(dirPortadas, 'caperucita.webp'));
	console.log('portada: img/juegos/caperucita.webp');
}

console.log('Listo.');

function hsl(h, s, l) {
	const f = (n) => {
		const k = (n + h / 30) % 12;
		return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
	};
	return [f(0), f(8), f(4)];
}
