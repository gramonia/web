// Arma el mapa de /mapa/ a partir de los dibujos de temp/: el mapa completo de fondo y, encima, la isla principal
// compuesta con sus pedazos (montaña, bosque, árbol, aldea y ciudad). Cada pedazo es una zona que se toca: su
// forma sale del contorno de su transparencia.
//
//   node scripts/mapa.mjs [carpeta]      (por defecto temp/)
//
// Usa sharp (ya viene con Astro). Espera mapa_total.jpeg y montania.png, bosque.png, arbol.png, aldea.png y
// ciudad.png con fondo transparente. Salida: public/img/mapa/mapa.webp y src/mapa/mapa.svg (ver docs/mapa.md).
// Para mover o agrandar un pedazo, se cambia PEDAZOS y se vuelve a correr.

import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const origen = path.resolve(process.argv[2] || path.join(raiz, 'temp'));
const ANCHO = 1104; // a 560 px de ancho en pantalla alcanza para DPR 2

// Dónde va cada pedazo, en píxeles del mapa ya achicado (lo pintado del pedazo, sin su borde transparente).
// El orden es el de dibujo: lo de abajo primero. El árbol va sobre el bosque, que tiene un hueco para él.
const PEDAZOS = [
	{ archivo: 'montania.png', id: 'zona-montana-dragon', izquierda: 535, arriba: 622, ancho: 480 },
	{ archivo: 'bosque.png', id: 'zona-bosque-de-las-hormigas', izquierda: 140, arriba: 895, ancho: 690 },
	{ archivo: 'arbol.png', id: 'zona-arbol-magico', izquierda: 310, arriba: 799, ancho: 470 },
	{ archivo: 'aldea.png', id: 'zona-reino-animal', izquierda: 788, arriba: 1150, ancho: 258 },
	{ archivo: 'ciudad.png', id: 'zona-ciudad', izquierda: 426, arriba: 1563, ancho: 376 },
];

// La Isla Negra está pegada al cielo de tormenta: su forma va a mano
const ISLA_NEGRA = [[595, 240], [640, 190], [700, 172], [760, 148], [805, 125], [850, 140], [905, 168], [955, 205], [982, 248], [945, 292], [870, 304], [760, 302], [690, 284], [620, 268]];

// Contorno exterior de la mancha más grande de una máscara (vecinos de Moore), como lista de puntos
function contorno(mascara, ancho, alto) {
	const lleno = (x, y) => x >= 0 && y >= 0 && x < ancho && y < alto && mascara[y * ancho + x];
	const etiqueta = new Int32Array(ancho * alto);
	let mejor = { n: 0, inicio: -1 };
	for (let i = 0, actual = 0; i < mascara.length; i++) {
		if (!mascara[i] || etiqueta[i]) continue;
		actual++;
		const pila = [i];
		etiqueta[i] = actual;
		let n = 0;
		while (pila.length) {
			const j = pila.pop();
			n++;
			const x = j % ancho, y = (j - x) / ancho;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const k = (y + dy) * ancho + x + dx;
				if (lleno(x + dx, y + dy) && !etiqueta[k]) {
					etiqueta[k] = actual;
					pila.push(k);
				}
			}
		}
		if (n > mejor.n) mejor = { n, inicio: i, etiqueta: actual };
	}
	const de = (x, y) => lleno(x, y) && etiqueta[y * ancho + x] === mejor.etiqueta;
	const vecinos = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
	const x0 = mejor.inicio % ancho, y0 = (mejor.inicio - x0) / ancho;
	const puntos = [[x0, y0]];
	let [x, y] = [x0, y0];
	let desde = 0; // se entró desde la izquierda (el primer píxel se encontró barriendo filas)
	for (let pasos = 0; pasos < ancho * alto * 4; pasos++) {
		let movido = false;
		for (let k = 0; k < 8; k++) {
			const d = (desde + 1 + k) % 8;
			const [dx, dy] = vecinos[d];
			if (de(x + dx, y + dy)) {
				[x, y] = [x + dx, y + dy];
				desde = (d + 4) % 8;
				movido = true;
				break;
			}
		}
		if (!movido || (x === x0 && y === y0)) break;
		puntos.push([x, y]);
	}
	return puntos;
}

// Douglas-Peucker: menos puntos, misma forma (tolerancia en píxeles)
function simplificar(puntos, tolerancia) {
	if (puntos.length < 3) return puntos;
	const [a, b] = [puntos[0], puntos.at(-1)];
	let lejos = 0, indice = 0;
	for (let i = 1; i < puntos.length - 1; i++) {
		const [x, y] = puntos[i];
		const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const d = Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / largo;
		if (d > lejos) [lejos, indice] = [d, i];
	}
	if (lejos <= tolerancia) return [a, b];
	return [...simplificar(puntos.slice(0, indice + 1), tolerancia).slice(0, -1), ...simplificar(puntos.slice(indice), tolerancia)];
}

const trazo = (puntos, dx = 0, dy = 0) => 'M' + puntos.map(([x, y]) => `${x + dx} ${y + dy}`).join('L') + 'Z';

async function pedazo({ archivo, izquierda, arriba, ancho }) {
	// Se recorta por lo que de verdad está pintado: algunos dibujos traen un halo casi transparente alrededor
	const original = await sharp(path.join(origen, archivo)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const { width: w, height: h } = original.info;
	let [x0, y0, x1, y1] = [w, h, -1, -1];
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (original.data[(y * w + x) * 4 + 3] >= 128) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
	const recorte = await sharp(original.data, { raw: original.info }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer();
	const { data, info } = await sharp(recorte).resize({ width: ancho }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const mascara = new Uint8Array(info.width * info.height);
	for (let i = 0; i < mascara.length; i++) mascara[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
	const imagen = await sharp(data, { raw: info }).png().toBuffer();
	return { imagen, izquierda, arriba, forma: trazo(simplificar(contorno(mascara, info.width, info.height), 1.5), izquierda, arriba) };
}

// Tierra = lo que no es azul. La isla principal es la mancha de tierra más grande que no toca el marco.
async function islaPrincipal(fondo, alto) {
	const { data, info } = await sharp(fondo).raw().toBuffer({ resolveWithObject: true });
	const c = info.channels;
	const mascara = new Uint8Array(info.width * info.height);
	for (let i = 0; i < mascara.length; i++) {
		const [r, g, b] = [data[i * c], data[i * c + 1], data[i * c + 2]];
		mascara[i] = b < r + 20 && !(b > g && b > r) ? 1 : 0;
	}
	// Solo la mitad de abajo, sin el marco: ahí no hay otra tierra grande que la isla
	for (let y = 0; y < alto; y++) for (let x = 0; x < info.width; x++) if (y < alto * 0.34 || x < 40 || x > info.width - 40 || y > alto - 40) mascara[y * info.width + x] = 0;
	return simplificar(contorno(mascara, info.width, info.height), 3);
}

async function main() {
	const fondo = await sharp(path.join(origen, 'mapa_total.jpeg')).resize({ width: ANCHO }).toBuffer();
	const { height: alto } = await sharp(fondo).metadata();
	const pedazos = [];
	for (const p of PEDAZOS) pedazos.push({ ...p, ...(await pedazo(p)) });
	const isla = await islaPrincipal(fondo, alto);

	await mkdir(path.join(raiz, 'public/img/mapa'), { recursive: true });
	await sharp(fondo)
		.composite(pedazos.map((p) => ({ input: p.imagen, left: p.izquierda, top: p.arriba })))
		.webp({ quality: 80 })
		.toFile(path.join(raiz, 'public/img/mapa/mapa.webp'));

	const marco = `M30 30H${ANCHO - 30}V${alto - 30}H30Z`;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${alto}">
	<!-- Generado por scripts/mapa.mjs: no editar a mano. Los id="zona-…" son el contrato con src/data/zonas.json (docs/mapa.md). -->
	<image href="/img/mapa/mapa.webp" width="${ANCHO}" height="${alto}"/>
	<!-- Zonas: lo que va después queda arriba. El mar tiene agujeros donde están las islas. -->
	<path id="zona-mares-de-las-islas-arcoiris" d="${marco}${trazo(isla)}${trazo(ISLA_NEGRA)}" fill-rule="evenodd" fill="transparent"/>
	<path id="zona-isla-negra" d="${trazo(ISLA_NEGRA)}" fill="transparent"/>
	<path id="zona-gramonia-total" d="${trazo(isla)}" fill="transparent"/>
${pedazos.map((p) => `	<path id="${p.id}" d="${p.forma}" fill="transparent"/>`).join('\n')}
</svg>
`;
	await writeFile(path.join(raiz, 'src/mapa/mapa.svg'), svg);
	console.log(`mapa.webp ${ANCHO}×${alto}, isla de ${isla.length} puntos, pedazos: ${pedazos.map((p) => p.id).join(', ')}`);
}

main();
