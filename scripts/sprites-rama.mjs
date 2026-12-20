// Exporta la rama de "Subir al Árbol" (donde se para Regina) desde el dibujo original en Photoshop.
//
//   node scripts/sprites-rama.mjs [archivo.psd]      (por defecto temp/arbol/rama.psd)
//
// Usa la capa con el dibujo (no la de fondo). La rama nace a la izquierda (contra el tronco) y termina en ramitas a
// la derecha. El lomo de madera del dibujo sube y baja: para que Regina no flote ni se hunda, cada columna se corre
// en vertical (con un corrimiento suavizado) hasta que el lomo queda plano. Las hojas se corren con su columna.
// El comienzo (el corte de la rama) se desvanece, para que se funda con el tronco.
//
// Salida en public/jugar/subir-al-arbol/img/:
//  - rama.webp
//  - rama.json: { superficie, pisableHasta } en fracciones de la imagen: la fila del lomo (donde se apoyan los pies)
//    y hasta dónde la madera es gruesa (de ahí en adelante son ramitas: no se pisan).
// Al final dice cuánto ondulaba el lomo antes y después.

import sharp from 'sharp';
import agPsd from 'ag-psd';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
const origen = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol/rama.psd'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const ANCHO_SALIDA = 480; // px: la rama más larga se dibuja de ~200 unidades, a DPR 2
const GRUESA = 24; // px de madera (de arriba abajo) desde los que el lomo se puede pisar
const FUNDIDO_BASE = 0.1; // parte del ancho, desde la base, que se desvanece contra el tronco
const HUECO = 4; // px sin madera dentro del lomo que no lo cortan (vetas de la corteza)
const SALTO_MAXIMO = 6; // px que puede cambiar el borde de arriba del lomo de una columna a la siguiente
const SUAVIZADO = 21; // px de ancho del promedio que suaviza el corrimiento

const psd = readPsd(await readFile(origen), { useImageData: true, skipThumbnail: true });
const capa = psd.children.find((c) => c.imageData && !c.name.startsWith('Background'));
const { width: ancho, height: alto } = capa.imageData;
const px = Buffer.from(capa.imageData.data.buffer);

const madera = (x, y) => {
	const k = (y * ancho + x) * 4;
	const [r, g, b, a] = [px[k], px[k + 1], px[k + 2], px[k + 3]];
	return a > 200 && r >= g && g >= b && r - b > 18 && r < 235;
};

// Tramos de madera de cada columna, de arriba abajo
const tramos = Array.from({ length: ancho }, (_, x) => {
	const lista = [];
	let desde = -1;
	for (let y = 0; y <= alto; y++) {
		const m = y < alto && madera(x, y);
		if (m && desde < 0) desde = y;
		if (!m && desde >= 0) {
			// Una veta oscura de la corteza no corta el tramo
			const previo = lista.at(-1);
			if (previo && desde - (previo.arriba + previo.grosor) <= HUECO) previo.grosor = y - previo.arriba;
			else lista.push({ arriba: desde, grosor: y - desde });
			desde = -1;
		}
	}
	return lista;
});

// El lomo se sigue desde la base (el tramo más grueso de las primeras columnas): en cada columna, el tramo que más
// se superpone con el anterior. Cada borde se mueve como mucho SALTO_MAXIMO por columna: una ramita que sale de
// arriba o de abajo se junta con el tramo, pero no lo desvía. Donde se afina o se pierde, termina lo que se pisa.
const inicio = Math.round(ancho * 0.03);
const masGrueso = tramos[inicio].reduce((a, t) => (t.grosor > (a?.grosor ?? 0) ? t : a), null);
let actual = { arriba: masGrueso.arriba, abajo: masGrueso.arriba + masGrueso.grosor };
const lomo = new Array(ancho).fill(null);
let pisable = inicio, flojos = 0;
const acotar = (v, ref) => Math.max(ref - SALTO_MAXIMO, Math.min(ref + SALTO_MAXIMO, v));
for (let x = inicio; x < ancho; x++) {
	const solape = (t) => Math.min(actual.abajo, t.arriba + t.grosor) - Math.max(actual.arriba, t.arriba);
	const t = tramos[x].reduce((a, t) => (solape(t) > (a ? solape(a) : 0) ? t : a), null);
	if (!t) break;
	const arriba = acotar(t.arriba, actual.arriba);
	const abajo = Math.max(arriba + 1, acotar(t.arriba + t.grosor, actual.abajo));
	actual = { arriba, abajo };
	const grosor = abajo - arriba;
	flojos = grosor >= GRUESA ? 0 : flojos + 1;
	if (flojos > SUAVIZADO) break;
	lomo[x] = { arriba, grosor };
	if (grosor >= GRUESA) pisable = x;
}
for (let x = 0; x < inicio; x++) lomo[x] = lomo[inicio];
if (process.env.VER) console.log(lomo.filter((_, x) => x % 25 === 0).map((l, i) => `${i * 25}:${l ? l.arriba + '/' + l.grosor : '-'}`).join(' '));

// La altura del lomo en la parte pisable (más allá, la del final), suavizada
const crudo = lomo.map((l, x) => (x <= pisable && l ? l.arriba : null));
for (let x = 0; x < ancho; x++) if (crudo[x] === null) crudo[x] = x > 0 ? crudo[x - 1] : crudo.find((v) => v !== null);
const suave = crudo.map((_, x) => {
	let s = 0, n = 0;
	for (let i = Math.max(0, x - (SUAVIZADO >> 1)); i <= Math.min(ancho - 1, x + (SUAVIZADO >> 1)); i++) (s += crudo[i]), n++;
	return s / n;
});
const ordenadas = suave.slice(0, pisable + 1).sort((a, b) => a - b);
const meta = Math.round(ordenadas[ordenadas.length >> 1]);
const corrimiento = suave.map((v) => Math.round(meta - v));
const arriba = Math.max(0, ...corrimiento.map((c) => -c));
const abajo = Math.max(0, ...corrimiento);

const altoNuevo = alto + arriba + abajo;
const plano = Buffer.alloc(ancho * altoNuevo * 4);
for (let x = 0; x < ancho; x++) {
	for (let y = 0; y < alto; y++) {
		const destinoY = y + corrimiento[x] + arriba;
		px.copy(plano, (destinoY * ancho + x) * 4, (y * ancho + x) * 4, (y * ancho + x) * 4 + 4);
	}
}
const superficie = meta + arriba;

// El dibujo empieza con el corte de la rama (un leño): se desvanece para que se funda con el tronco
const fundido = Math.round(ancho * FUNDIDO_BASE);
for (let x = 0; x < fundido; x++) {
	const k = (x / fundido) ** 1.5;
	for (let y = 0; y < altoNuevo; y++) plano[(y * ancho + x) * 4 + 3] = Math.round(plano[(y * ancho + x) * 4 + 3] * k);
}

// Cuánto se aparta el lomo de una línea recta, en la parte pisable
const onda = (alturas) => Math.max(...alturas) - Math.min(...alturas);
const antes = onda(lomo.slice(0, pisable + 1).map((l) => l.arriba));
const despues = onda(lomo.slice(0, pisable + 1).map((l, x) => l.arriba + corrimiento[x] + arriba));

await mkdir(destino, { recursive: true });
const info = await sharp(plano, { raw: { width: ancho, height: altoNuevo, channels: 4 } })
	.resize({ width: ANCHO_SALIDA })
	.webp({ quality: 88, alphaQuality: 90 })
	.toFile(path.join(destino, 'rama.webp'));
const datos = { superficie: +(superficie / altoNuevo).toFixed(4), pisableHasta: +(pisable / ancho).toFixed(4) };
await writeFile(path.join(destino, 'rama.json'), JSON.stringify(datos, null, '\t') + '\n');
console.log(`rama.webp: ${info.width}×${info.height} · rama.json: ${JSON.stringify(datos)}`);
console.log(`el lomo ondulaba ${antes} px y ahora ${despues} px (en ${alto} px de alto; el suavizado deja algo)`);
