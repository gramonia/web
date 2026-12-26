// Genera las imágenes para compartir (Open Graph, 1200×630 en JPG) y los íconos del juego instalable.
// Se corre a mano cuando cambia alguna portada o entra un cuento nuevo:
//   node scripts/imagenes-og.mjs
// Para generar solo algunas, se nombran: node scripts/imagenes-og.mjs keimy
// Salida (se versiona):
//   public/img/og/{inicio,juegos,cuentos,caperucita,keimy,quesos-de-kiribiki,laberinto-de-hormigas,gemas-de-los-dragones,dragones-en-su-nido}.jpg
//   public/jugar/{caperucita,keimy,laberinto-de-hormigas}/iconos/{icono-192,icono-512,icono-maskable-512,apple-touch-icon}.png
//   public/img/juegos/keimy.webp (portada provisoria, hasta que estén los dibujos) y laberinto-de-hormigas.webp
//
// JPG y no webp: WhatsApp no siempre muestra la vista previa si la imagen es webp.
// La portada de Cuentos sale del cuento más nuevo de cuentos/*.md: se baja de la CDN de Substack.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const pub = (...p) => join(raiz, 'public', ...p);

// Los títulos van con la tipografía del sitio (Luckiest Guy): fontconfig la busca en public/fuentes.
// Tiene que estar configurado antes de cargar sharp.
const conf = join(tmpdir(), 'gramonia-fonts.conf');
writeFileSync(
	conf,
	`<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${pub('fuentes')}</dir><include ignore_missing="yes">/etc/fonts/fonts.conf</include><cachedir>${join(tmpdir(), 'gramonia-fc-cache')}</cachedir></fontconfig>`,
);
process.env.FONTCONFIG_FILE = conf;
const { default: sharp } = await import('sharp');

const ANCHO = 1200;
const ALTO = 630;
const CONTORNO = '#3b2a14';
const ORO = '#f6b73c';
const LILA_OSCURO = '#5e3591';

const dataUrl = async (entrada) => `data:image/png;base64,${(await sharp(entrada).png().toBuffer()).toString('base64')}`;

// Estrellitas del fondo del sitio (son plumas caídas del Rocanón)
const estrella = (x, y, e, color = ORO, opacidad = 0.55) =>
	`<path transform="translate(${x} ${y}) scale(${e})" fill="${color}" fill-opacity="${opacidad}" d="M0-8C1-1 1-1 8 0C1 1 1 1 0 8C-1 1-1 1-8 0C-1-1-1-1 0-8Z"/>`;
const estrellas = [
	[70, 80, 2], [1130, 70, 1.6], [1040, 560, 2.2], [160, 560, 1.4], [620, 40, 1.2], [880, 120, 1], [330, 600, 1], [1170, 330, 1.3], [40, 330, 1.1],
]
	.map(([x, y, e]) => estrella(x, y, e))
	.join('');

const fondoLila = (arriba = '#ede4f7', abajo = '#b9a3dc') => `
	<defs><linearGradient id="fondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${arriba}"/><stop offset="1" stop-color="${abajo}"/></linearGradient></defs>
	<rect width="${ANCHO}" height="${ALTO}" fill="url(#fondo)"/>${estrellas}`;

// Título dorado con contorno marrón, como el del inicio del sitio
const titulo = (texto, x, y, tamano, ancla = 'middle') =>
	`<text x="${x}" y="${y}" text-anchor="${ancla}" font-family="Luckiest Guy" font-size="${tamano}" letter-spacing="1" fill="${ORO}" stroke="${CONTORNO}" stroke-width="${tamano / 7}" stroke-linejoin="round" paint-order="stroke fill">${texto}</text>`;

async function guardarJpg(svg, archivo) {
	await sharp(Buffer.from(svg)).flatten({ background: '#ffffff' }).jpeg({ quality: 84, mozjpeg: true }).toFile(archivo);
	console.log('✔', archivo.replace(raiz + '/', ''));
}

const svg = (contenido) =>
	`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">${contenido}</svg>`;

// ---------- Inicio: el mapa, recortado alrededor del Árbol Mágico ----------
async function inicio() {
	const mapa = sharp(pub('img', 'mapa.webp'));
	const { width } = await mapa.metadata();
	const escala = ANCHO / width;
	const centroArbol = 560; // y del Árbol Mágico en el mapa original
	const alto = Math.round(ALTO / escala);
	const recorte = await mapa
		.extract({ left: 0, top: centroArbol - Math.round(alto / 2), width, height: alto })
		.resize(ANCHO, ALTO)
		.toBuffer();
	const rocanon = await dataUrl(pub('img', 'personajes', 'rocanon.webp'));
	await guardarJpg(
		svg(`
			<image href="${await dataUrl(recorte)}" width="${ANCHO}" height="${ALTO}"/>
			<defs><linearGradient id="sombra" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#1d1a24" stop-opacity="0"/><stop offset="1" stop-color="#1d1a24" stop-opacity=".55"/></linearGradient></defs>
			<rect width="${ANCHO}" height="${ALTO}" fill="url(#sombra)"/>
			<image href="${rocanon}" x="930" y="330" width="260" height="260"/>
			${titulo('Gramonia', 60, 575, 120, 'start')}`),
		pub('img', 'og', 'inicio.jpg'),
	);
}

// ---------- Juegos: las portadas de todos los juegos, en fila ----------
async function juegos() {
	const lista = JSON.parse(readFileSync(join(raiz, 'src', 'data', 'juegos.json'), 'utf8'));
	const lado = Math.min(256, Math.floor((ANCHO - 80 - 28 * (lista.length - 1)) / lista.length));
	const separacion = 28;
	const total = lista.length * lado + (lista.length - 1) * separacion;
	let x = (ANCHO - total) / 2;
	const y = 250;
	let tarjetas = '';
	for (const juego of lista) {
		const img = await dataUrl(await sharp(pub(juego.portada)).resize(lado, lado, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).toBuffer());
		tarjetas += `
			<clipPath id="c-${juego.slug}"><rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="28"/></clipPath>
			<rect x="${x}" y="${y + 8}" width="${lado}" height="${lado}" rx="28" fill="${CONTORNO}"/>
			<image href="${img}" x="${x}" y="${y}" width="${lado}" height="${lado}" clip-path="url(#c-${juego.slug})"/>
			<rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="28" fill="none" stroke="${CONTORNO}" stroke-width="5"/>`;
		x += lado + separacion;
	}
	await guardarJpg(svg(`${fondoLila()}${titulo('Juegos de Gramonia', ANCHO / 2, 180, 92)}${tarjetas}`), pub('img', 'og', 'juegos.jpg'));
}

// ---------- Cuentos: la portada del cuento más nuevo ----------
async function cuentos() {
	const dir = join(raiz, 'cuentos');
	const campo = (md, nombre) => md.match(new RegExp(`^${nombre}:\\s*"?([^"\\n]+)"?`, 'm'))?.[1];
	const ultimo = readdirSync(dir)
		.filter((f) => f.endsWith('.md'))
		.map((f) => readFileSync(join(dir, f), 'utf8'))
		.map((md) => ({ fecha: new Date(campo(md, 'fecha')), portada: campo(md, 'portada'), titulo: campo(md, 'titulo') }))
		.filter((c) => c.portada)
		.sort((a, b) => b.fecha - a.fecha)[0];
	// Pide a la CDN de Substack la imagen ya achicada y en PNG
	const url = ultimo.portada.replace('f_auto,', `w_${ANCHO},c_limit,f_png,`);
	const r = await fetch(url);
	if (!r.ok) throw new Error(`No se pudo bajar la portada de "${ultimo.titulo}": HTTP ${r.status}`);
	const portada = await sharp(Buffer.from(await r.arrayBuffer())).resize(ANCHO, ALTO, { fit: 'cover', position: 'attention' }).toBuffer();
	await guardarJpg(
		svg(`
			<image href="${await dataUrl(portada)}" width="${ANCHO}" height="${ALTO}"/>
			<rect x="0" y="${ALTO - 130}" width="${ANCHO}" height="130" fill="${LILA_OSCURO}" fill-opacity=".85"/>
			${titulo('Cuentos de Gramonia', ANCHO / 2, ALTO - 42, 80)}`),
		pub('img', 'og', 'cuentos.jpg'),
	);
	console.log(`  (portada de "${ultimo.titulo}")`);
}

// ---------- Juego: Regina con la caperuza violeta ----------
const REGINA = pub('img', 'personajes', 'regina', 'final.webp');
async function caperucita() {
	const regina = await dataUrl(REGINA);
	const { width, height } = await sharp(REGINA).metadata();
	const alto = 560;
	const ancho = Math.round((width / height) * alto);
	const flor = await dataUrl(pub('jugar', 'caperucita', 'img', 'flor.webp'));
	const flores = [
		[700, 470, 0], [820, 500, 40], [940, 470, 80], [1060, 500, 125],
	]
		.map(([x, y, matiz]) => `<image href="${flor}" x="${x}" y="${y}" width="64" height="96" style="filter:hue-rotate(${matiz}deg)"/>`)
		.join('');
	await guardarJpg(
		svg(`${fondoLila('#f7f2fc', '#b9a3dc')}
			<ellipse cx="${110 + ancho / 2}" cy="${40 + alto}" rx="${ancho / 2 + 30}" ry="18" fill="${CONTORNO}" fill-opacity=".18"/>
			<image href="${regina}" x="110" y="40" width="${ancho}" height="${alto}"/>
			${titulo('Regina', 760, 230, 104)}
			${titulo('y las flores', 760, 340, 80)}
			${titulo('del arcoíris', 760, 440, 80)}
			${flores}`),
		pub('img', 'og', 'caperucita.jpg'),
	);
}

// ---------- Íconos de un juego instalable (a partir de su portada) ----------
async function iconos(juego, portada = pub('img', 'juegos', `${juego}.webp`)) {
	const dir = pub('jugar', juego, 'iconos');
	mkdirSync(dir, { recursive: true });
	// El celeste del fondo de la portada, para rellenar alrededor en el ícono maskable
	const { data } = await sharp(portada).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
	const fondo = { r: data[0], g: data[1], b: data[2] };
	const guardar = async (img, nombre) => {
		await img.png({ compressionLevel: 9 }).toFile(join(dir, nombre));
		console.log('✔', join(dir, nombre).replace(raiz + '/', ''));
	};
	await guardar(sharp(portada).resize(192, 192, { kernel: 'lanczos3' }), 'icono-192.png');
	await guardar(sharp(portada).resize(512, 512, { kernel: 'lanczos3' }), 'icono-512.png');
	await guardar(sharp(portada).resize(180, 180, { kernel: 'lanczos3' }), 'apple-touch-icon.png');
	// Maskable: el sistema recorta hasta un círculo del 80 % del lado; el personaje va adentro de esa zona segura
	const lado = 512;
	const adentro = Math.round(lado * 0.78);
	const borde = (lado - adentro) / 2;
	await guardar(
		sharp(await sharp(portada).resize(adentro, adentro, { kernel: 'lanczos3' }).toBuffer()).extend({
			top: Math.floor(borde), bottom: Math.ceil(borde), left: Math.floor(borde), right: Math.ceil(borde), background: fondo,
		}),
		'icono-maskable-512.png',
	);
}

// ---------- Keimy (provisorio: un panda dibujado acá y la marca "En desarrollo") ----------
const panda = (cx, cy, e) => `
	<g transform="translate(${cx} ${cy}) scale(${e})" stroke="${CONTORNO}" stroke-width="3">
		<ellipse cx="-16" cy="-6" rx="10" ry="8" fill="#2a2a33" stroke="none"/>
		<ellipse cx="16" cy="-6" rx="10" ry="8" fill="#2a2a33" stroke="none"/>
		<ellipse cx="0" cy="-34" rx="30" ry="32" fill="#fffdf8"/>
		<ellipse cx="-27" cy="-36" rx="9" ry="15" transform="rotate(25 -27 -36)" fill="#2a2a33" stroke="none"/>
		<ellipse cx="27" cy="-36" rx="9" ry="15" transform="rotate(-25 27 -36)" fill="#2a2a33" stroke="none"/>
		<rect x="-20" y="-58" width="40" height="30" rx="8" fill="#e8572a"/>
		<circle cx="-22" cy="-104" r="11" fill="#2a2a33" stroke="none"/>
		<circle cx="22" cy="-104" r="11" fill="#2a2a33" stroke="none"/>
		<ellipse cx="0" cy="-84" rx="32" ry="28" fill="#fffdf8"/>
		<ellipse cx="-12" cy="-86" rx="8" ry="10" transform="rotate(28 -12 -86)" fill="#2a2a33" stroke="none"/>
		<ellipse cx="12" cy="-86" rx="8" ry="10" transform="rotate(-28 12 -86)" fill="#2a2a33" stroke="none"/>
		<circle cx="-11" cy="-87" r="3" fill="#fff" stroke="none"/>
		<circle cx="11" cy="-87" r="3" fill="#fff" stroke="none"/>
		<ellipse cx="0" cy="-75" rx="4" ry="3" fill="#2a2a33" stroke="none"/>
		<ellipse cx="-21" cy="-75" rx="5" ry="3" fill="#f49ac1" fill-opacity=".6" stroke="none"/>
		<ellipse cx="21" cy="-75" rx="5" ry="3" fill="#f49ac1" fill-opacity=".6" stroke="none"/>
	</g>`;
const burbujas = (lista) =>
	lista.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bfe6ff" fill-opacity=".45" stroke="#ffffff" stroke-width="${Math.max(2, r / 8)}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.22}" fill="#fff"/>`).join('');
const enDesarrollo = (x, y, ancho, alto, tamano) => `
	<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" rx="${alto / 2}" fill="${ORO}" stroke="${CONTORNO}" stroke-width="${alto / 10}"/>
	<text x="${x + ancho / 2}" y="${y + alto * 0.7}" text-anchor="middle" font-family="Luckiest Guy" font-size="${tamano}" fill="${CONTORNO}">EN DESARROLLO</text>`;

async function keimyPortada() {
	const lado = 512;
	const contenido = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
		<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cde9fb"/><stop offset="1" stop-color="#4fb8ec"/></linearGradient></defs>
		<rect width="${lado}" height="${lado}" fill="url(#f)"/>
		${burbujas([[90, 120, 38], [420, 150, 30], [400, 300, 22], [110, 330, 18]])}
		${panda(256, 420, 2.6)}
		${enDesarrollo(56, 420, 400, 64, 40)}
	</svg>`;
	const archivo = pub('img', 'juegos', 'keimy.webp');
	await sharp(Buffer.from(contenido)).resize(256, 256).webp({ quality: 86 }).toFile(archivo);
	console.log('✔', archivo.replace(raiz + '/', ''));
	// Los íconos salen del dibujo a 512, no de la portada chica
	return sharp(Buffer.from(contenido)).png().toBuffer();
}

async function keimy() {
	await guardarJpg(
		svg(`${fondoLila('#e9f6ff', '#9fdcff')}
			${burbujas([[120, 120, 40], [480, 90, 26], [1100, 520, 44], [560, 560, 24], [1130, 110, 20]])}
			<ellipse cx="300" cy="575" rx="190" ry="18" fill="${CONTORNO}" fill-opacity=".18"/>
			${panda(300, 575, 3.6)}
			${titulo('Taller', 800, 210, 110)}
			${titulo('de limpieza', 800, 315, 80)}
			${titulo('de Keimy', 800, 415, 96)}
			${enDesarrollo(620, 470, 360, 64, 40)}`),
		pub('img', 'og', 'keimy.jpg'),
	);
}

// ---------- Los quesos de Kiribiki: Kiribiki con el bolso y los quesos cayendo ----------
async function kiribiki() {
	const img = (nombre) => pub('jugar', 'quesos-de-kiribiki', 'img', `${nombre}.webp`);
	const raton = await dataUrl(img('kiribiki-queso'));
	const { width, height } = await sharp(img('kiribiki-queso')).metadata();
	const alto = 470;
	const ancho = Math.round((width / height) * alto);
	const quesos = await Promise.all(
		[
			['sardo', 470, 70, 150, -12],
			['mardelplata', 700, 440, 120, 14],
			['gruyere', 90, 120, 120, -20],
			['roquefort', 960, 455, 100, -10],
		].map(async ([nombre, x, y, w, giro]) => {
			const { width: a, height: h } = await sharp(img(nombre)).metadata();
			const alt = Math.round((h / a) * w);
			return `<image href="${await dataUrl(img(nombre))}" x="${x}" y="${y}" width="${w}" height="${alt}" transform="rotate(${giro} ${x + w / 2} ${y + alt / 2})"/>`;
		}),
	);
	await guardarJpg(
		svg(`${fondoLila('#fff6e0', '#f3c97a')}
			${quesos.join('')}
			<ellipse cx="${90 + ancho / 2}" cy="${135 + alto - 6}" rx="${ancho / 2}" ry="18" fill="${CONTORNO}" fill-opacity=".18"/>
			<image href="${raton}" x="90" y="135" width="${ancho}" height="${alto}"/>
			${titulo('Los quesos', 880, 250, 100)}
			${titulo('de Kiribiki', 880, 360, 100)}`),
		pub('img', 'og', 'quesos-de-kiribiki.jpg'),
	);
}

// ---------- Tomás y el Laberinto del Bosque: de las portadas del menú (scripts/sprites-laberinto.mjs) ----------
const portadaLaberinto = (forma) => pub('jugar', 'laberinto-de-hormigas', 'img', `portada-${forma}.webp`);

// Catálogo: el cuadrado de abajo de la portada parada (Tomás y las hormigas), con la marca mientras esté en desarrollo.
// Los íconos: Tomás de cerca, sin la marca
async function laberintoPortada() {
	const parada = sharp(portadaLaberinto('v'));
	const { width, height } = await parada.metadata();
	const cuadro = await sharp(portadaLaberinto('v')).extract({ left: 0, top: height - width, width, height: width }).resize(512, 512).png().toBuffer();
	const lado = 512;
	const contenido = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
		<image href="${await dataUrl(cuadro)}" width="${lado}" height="${lado}"/>
		${enDesarrollo(56, 430, 400, 64, 40)}
	</svg>`;
	const archivo = pub('img', 'juegos', 'laberinto-de-hormigas.webp');
	await sharp(Buffer.from(contenido)).resize(256, 256).webp({ quality: 86 }).toFile(archivo);
	console.log('✔', archivo.replace(raiz + '/', ''));
	const tomas = Math.round(width * 0.62);
	return sharp(portadaLaberinto('v')).extract({ left: 0, top: Math.round(height * 0.62), width: tomas, height: tomas }).resize(512, 512).png().toBuffer();
}

async function laberinto() {
	const acostada = await sharp(portadaLaberinto('h')).resize(ANCHO).toBuffer();
	const { height } = await sharp(acostada).metadata();
	const fondo = await sharp(acostada).extract({ left: 0, top: height - ALTO, width: ANCHO, height: ALTO }).toBuffer();
	await guardarJpg(
		svg(`<image href="${await dataUrl(fondo)}" width="${ANCHO}" height="${ALTO}"/>
			<g transform="translate(0 6)">${titulo('Tomás y el', 50, 115, 92, 'start').replace(`fill="${ORO}"`, `fill="${CONTORNO}"`)}${titulo('Laberinto del Bosque', 50, 215, 76, 'start').replace(`fill="${ORO}"`, `fill="${CONTORNO}"`)}</g>
			${titulo('Tomás y el', 50, 115, 92, 'start')}
			${titulo('Laberinto del Bosque', 50, 215, 76, 'start')}
			<rect x="760" y="440" width="400" height="74" rx="37" fill="#ffffff" stroke="${CONTORNO}" stroke-width="6"/>
			<text x="960" y="491" text-anchor="middle" font-family="Luckiest Guy" font-size="40" fill="${CONTORNO}">Laberinto del día</text>
			${enDesarrollo(780, 534, 360, 64, 40)}`),
		pub('img', 'og', 'laberinto-de-hormigas.jpg'),
	);
}

// ---------- Montaña Dragón: de las portadas acostadas de temp/montana-dragon/ ----------
// `recorte`: x, y y ancho, en partes del dibujo
async function montanaDragon(slug, dibujo, [rx, ry, parte], renglones, x, y, tamano) {
	const original = sharp(join(raiz, 'temp', 'montana-dragon', `${dibujo}.jpeg`));
	const { width, height } = await original.metadata();
	const ancho = Math.round(width * parte);
	const fondo = await original
		.extract({ left: Math.round(width * rx), top: Math.round(height * ry), width: ancho, height: Math.round((ancho * ALTO) / ANCHO) })
		.resize(ANCHO, ALTO)
		.toBuffer();
	const textos = renglones.map((renglon, i) => titulo(renglon, x, y + i * tamano * 1.1, tamano)).join('');
	await guardarJpg(svg(`<image href="${await dataUrl(fondo)}" width="${ANCHO}" height="${ALTO}"/>${textos}`), pub('img', 'og', `${slug}.jpg`));
}

const TAREAS = {
	inicio,
	juegos,
	cuentos,
	caperucita: async () => {
		await caperucita();
		await iconos('caperucita');
	},
	keimy: async () => {
		const portada = await keimyPortada();
		await keimy();
		await iconos('keimy', portada);
	},
	'quesos-de-kiribiki': kiribiki,
	'laberinto-de-hormigas': async () => {
		const portada = await laberintoPortada();
		await laberinto();
		await iconos('laberinto-de-hormigas', portada);
	},
	// Al final: necesitan temp/, que no se versiona
	'gemas-de-los-dragones': () => montanaDragon('gemas-de-los-dragones', 'portada_gemas_horizontal', [0.13, 0.2, 0.8], ['Las gemas', 'de los', 'dragones'], 860, 150, 104),
	'dragones-en-su-nido': () => montanaDragon('dragones-en-su-nido', 'portada_nidos_horizontal', [0.03, 0.05, 0.94], ['Cada', 'dragón en', 'su nido'], 945, 150, 88),
};
const elegidas = process.argv.slice(2);
for (const nombre of elegidas) if (!TAREAS[nombre]) throw new Error(`No existe la tarea "${nombre}". Hay: ${Object.keys(TAREAS).join(', ')}`);

mkdirSync(pub('img', 'og'), { recursive: true });
for (const [nombre, tarea] of Object.entries(TAREAS)) if (!elegidas.length || elegidas.includes(nombre)) await tarea();
