// Genera las imágenes para compartir (Open Graph, 1200×630 en JPG) y los íconos del juego instalable.
// Se corre a mano cuando cambia alguna portada o entra un cuento nuevo:
//   node scripts/imagenes-og.mjs
// Para generar solo algunas, se nombran: node scripts/imagenes-og.mjs keimy
// Salida (se versiona):
//   public/img/og/{inicio,juegos,cuentos,caperucita,keimy,quesos-de-kiribiki,laberinto-de-hormigas}.jpg
//   public/jugar/{caperucita,keimy,laberinto-de-hormigas}/iconos/{icono-192,icono-512,icono-maskable-512,apple-touch-icon}.png
//   public/img/juegos/{keimy,laberinto-de-hormigas}.webp (portadas provisorias, hasta que estén los dibujos)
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

// ---------- El laberinto de las hormigas (provisorio: un laberinto de verdad del juego, dibujado acá) ----------
// Los colores son los del dibujo en código del juego (laberinto-de-hormigas/dibujo.js)
const LAB = { bosque: '#2f4a2b', piso: '#e9d3a4', entrada: '#f3e4bf', seto: '#4f8a3c', arbusto: '#5fa646', claro: '#7cc25a', hormiga: '#8a3b2a', vista: '#fff3c4' };
const { armarLaberinto, enRuta, vista: vistaDe, DIRECCIONES } = await import('../public/jugar/laberinto-de-hormigas/laberinto.js');
const GIRO = { arriba: 0, derecha: 90, abajo: 180, izquierda: -90 };

function laberintoSvg(lab, x0, y0, c) {
	const { ancho, alto } = lab;
	const px = (x) => x0 + x * c, py = (y) => y0 + y * c;
	const centro = (i) => [px((i % ancho) + 0.5), py(Math.floor(i / ancho) + 0.5)];
	let trazo = '';
	for (let y = 0; y < alto; y++)
		for (let x = 0; x < ancho; x++) {
			const i = y * ancho + x, pa = lab.paredes[i];
			const [a, b, d, e] = [px(x), py(y), px(x + 1), py(y + 1)];
			if (pa & DIRECCIONES.arriba.bit && i !== lab.salida) trazo += `M${a} ${b}H${d}`;
			if (pa & DIRECCIONES.izquierda.bit) trazo += `M${a} ${b}V${e}`;
			if (x === ancho - 1 && pa & DIRECCIONES.derecha.bit) trazo += `M${d} ${b}V${e}`;
			if (y === alto - 1 && pa & DIRECCIONES.abajo.bit && i !== lab.entrada) trazo += `M${a} ${e}H${d}`;
		}
	const hormigas = lab.hormigas.map((r) => ({ ...enRuta(lab, r, r.fase, 0), r }));
	const vistas = hormigas
		.flatMap((h) => vistaDe(lab, h.desde, h.mira, h.r.vision))
		.map((i) => `<rect x="${px(i % ancho)}" y="${py(Math.floor(i / ancho))}" width="${c}" height="${c}" fill="${LAB.vista}" fill-opacity=".55"/>`)
		.join('');
	const arbustos = lab.casillas
		.map((k, i) => (k === 'arbusto' ? i : -1))
		.filter((i) => i >= 0)
		.map((i) => {
			const [x, y] = centro(i), r = c * 0.36;
			const bolas = [[-0.45, 0.15, 0.55], [0.45, 0.15, 0.55], [0, -0.25, 0.62], [0, 0.35, 0.5]];
			return `<g transform="translate(${x} ${y})">${bolas.map(([dx, dy, rr]) => `<circle cx="${dx * r}" cy="${dy * r}" r="${rr * r}" fill="${LAB.arbusto}" stroke="${CONTORNO}" stroke-width="${r * 0.12}"/>`).join('')}${bolas.map(([dx, dy, rr]) => `<circle cx="${dx * r}" cy="${dy * r}" r="${rr * r - r * 0.06}" fill="${LAB.arbusto}"/>`).join('')}<circle cx="${-0.3 * r}" cy="${-0.35 * r}" r="${r * 0.13}" fill="${LAB.claro}"/><circle cx="${0.25 * r}" cy="${-0.1 * r}" r="${r * 0.13}" fill="${LAB.claro}"/></g>`;
		})
		.join('');
	const hormiga = (h) => {
		const [x, y] = centro(h.desde), r = c * 0.3;
		const patas = [-1, 1].flatMap((l) => [-0.35, 0.05, 0.45].map((dy) => `M0 ${dy * r}L${l * r * 0.95} ${dy * r + l * 0.1 * r}`)).join('');
		const antenas = [-1, 1].map((l) => `M${l * r * 0.12} ${-r * 0.85}Q${l * r * 0.35} ${-r * 1.25} ${l * r * 0.45} ${-r * 1.2}`).join('');
		const cuerpo = [[0.55, 0.42], [0, 0.28], [-0.62, 0.34]].map(([dy, rr]) => `<circle cy="${dy * r}" r="${rr * r}" fill="${LAB.hormiga}" stroke="${CONTORNO}" stroke-width="${r * 0.14}"/>`).join('');
		const ojos = [-1, 1].map((l) => `<circle cx="${l * r * 0.14}" cy="${-r * 0.72}" r="${r * 0.08}" fill="#fff"/>`).join('');
		return `<g transform="translate(${x} ${y}) rotate(${GIRO[h.mira]})"><path d="${patas}${antenas}" fill="none" stroke="${CONTORNO}" stroke-width="${r * 0.14}" stroke-linecap="round"/>${cuerpo}${ojos}</g>`;
	};
	// Tomás, provisorio (desde arriba, de espaldas): yendo hacia la salida desde la entrada
	const [tx, ty] = centro(lab.entrada), tr = c * 0.36;
	const tomas = `<g transform="translate(${tx} ${ty})" stroke="${CONTORNO}" stroke-width="${tr * 0.11}"><ellipse cy="${tr * 0.32}" rx="${tr * 0.55}" ry="${tr * 0.42}" fill="#4fb8ec"/><circle cy="${-tr * 0.38}" r="${tr * 0.5}" fill="#6b4423"/></g>`;
	const [sx] = centro(lab.salida);
	return `
		<rect x="${x0}" y="${y0}" width="${ancho * c}" height="${alto * c}" fill="${LAB.piso}"/>
		<rect x="${px(lab.entrada % ancho)}" y="${py(alto - 1)}" width="${c}" height="${c}" fill="${LAB.entrada}"/>
		${vistas}
		<defs><radialGradient id="luz"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient></defs>
		<circle cx="${sx}" cy="${y0}" r="${c * 1.2}" fill="url(#luz)"/>
		<path d="${trazo}" fill="none" stroke="${CONTORNO}" stroke-width="${c * 0.3}" stroke-linecap="round" stroke-linejoin="round"/>
		<path d="${trazo}" fill="none" stroke="${LAB.seto}" stroke-width="${c * 0.18}" stroke-linecap="round" stroke-linejoin="round"/>
		${arbustos}${hormigas.map(hormiga).join('')}${tomas}`;
}

// Semilla y nivel elegidos a ojo: un laberinto con varias hormigas y arbustos a la vista
const labPortada = () => armarLaberinto(4, 3);

async function laberintoPortada() {
	const lado = 512, lab = labPortada();
	const c = Math.floor((lado - 120) / lab.alto);
	const x0 = (lado - lab.ancho * c) / 2;
	const contenido = `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
		<rect width="${lado}" height="${lado}" fill="${LAB.bosque}"/>
		${laberintoSvg(lab, x0, 24, c)}
		${enDesarrollo(56, 430, 400, 64, 40)}
	</svg>`;
	const archivo = pub('img', 'juegos', 'laberinto-de-hormigas.webp');
	await sharp(Buffer.from(contenido)).resize(256, 256).webp({ quality: 86 }).toFile(archivo);
	console.log('✔', archivo.replace(raiz + '/', ''));
	return sharp(Buffer.from(contenido)).png().toBuffer();
}

async function laberinto() {
	const lab = labPortada();
	const c = Math.floor((ALTO - 70) / lab.alto);
	await guardarJpg(
		svg(`<rect width="${ANCHO}" height="${ALTO}" fill="${LAB.bosque}"/>
			${laberintoSvg(lab, 70, 35, c)}
			${titulo('El laberinto', 830, 190, 96)}
			${titulo('de las hormigas', 830, 290, 80)}
			<rect x="610" y="350" width="440" height="78" rx="39" fill="#ffffff" stroke="${CONTORNO}" stroke-width="6"/>
			<text x="830" y="403" text-anchor="middle" font-family="Luckiest Guy" font-size="42" fill="${CONTORNO}">Laberinto del día</text>
			${enDesarrollo(650, 470, 360, 64, 40)}`),
		pub('img', 'og', 'laberinto-de-hormigas.jpg'),
	);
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
};
const elegidas = process.argv.slice(2);
for (const nombre of elegidas) if (!TAREAS[nombre]) throw new Error(`No existe la tarea "${nombre}". Hay: ${Object.keys(TAREAS).join(', ')}`);

mkdirSync(pub('img', 'og'), { recursive: true });
for (const [nombre, tarea] of Object.entries(TAREAS)) if (!elegidas.length || elegidas.includes(nombre)) await tarea();
