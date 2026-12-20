// Exporta las ramas de "Subir al Árbol" desde los dibujos originales (temp/arbol/):
//  - la común, con follaje, que no se rompe: rama.psd (la capa del dibujo, no la de fondo) → img/rama.webp
//  - la seca, sin follaje, que se rompe: rama_sin_follaje.png → img/rama-seca.webp, y la misma ya quebrada:
//    rama_rota.png → img/rama-seca-rota.webp
//
//   node scripts/sprites-rama.mjs [carpeta]
//
// Las ramas nacen a la izquierda (contra el tronco) y terminan en ramitas a la derecha. El lomo de madera del dibujo
// sube y baja: para que Sofía no flote ni se hunda, cada columna se corre en vertical (con un corrimiento suavizado)
// hasta que el lomo queda plano. Lo demás se corre con su columna. La quebrada lleva el mismo corrimiento que la
// seca, así coinciden. Se recorta desde donde empieza el leño y ese comienzo se desvanece contra el tronco.
//
// img/rama.json: { comun, seca }, cada una con { superficie, pisableHasta } en fracciones de la imagen: la fila del
// lomo (donde se apoyan los pies) y hasta dónde la madera es gruesa (de ahí en adelante son ramitas: no se pisan).
// La seca, además, `quiebre`: la columna de la rajadura de la quebrada (lo de afuera es lo que se cae).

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
const carpeta = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const ANCHO_SALIDA = 480; // px: la rama más larga se dibuja de ~200 unidades, a DPR 2
const GRUESA = 24; // px de madera (de arriba abajo) desde los que el lomo se puede pisar
const FUNDIDO_BASE = 0.1; // parte del ancho, desde la base, que se desvanece contra el tronco
const HUECO = 4; // px sin madera dentro del lomo que no lo cortan (vetas de la corteza)
const SALTO_MAXIMO = 6; // px que puede cambiar el borde de arriba del lomo de una columna a la siguiente
const SUAVIZADO = 21; // px de ancho del promedio que suaviza el corrimiento

async function leer(archivo) {
	if (archivo.endsWith('.psd')) {
		const psd = readPsd(await readFile(archivo), { useImageData: true, skipThumbnail: true });
		const capa = psd.children.find((c) => c.imageData && !c.name.startsWith('Background'));
		return { px: Buffer.from(capa.imageData.data.buffer), ancho: capa.imageData.width, alto: capa.imageData.height };
	}
	const { data, info } = await sharp(archivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return { px: data, ancho: info.width, alto: info.height };
}

// Sigue el lomo y calcula cómo aplanarlo. Devuelve `aplanar(px)` (para esta imagen y otras del mismo tamaño) y las medidas.
function lomoDe({ px, ancho, alto }) {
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

	// El dibujo se recorta desde donde empieza el leño (`primera`). El lomo se sigue desde ahí (el tramo más grueso):
	// en cada columna, el tramo que más se superpone con el anterior. Cada borde se mueve como mucho SALTO_MAXIMO por
	// columna: una ramita que sale de arriba o de abajo se junta con el tramo, pero no lo desvía. Donde se afina o se
	// pierde, termina lo que se pisa.
	const primera = tramos.findIndex((lista) => lista.some((t) => t.grosor >= GRUESA * 2));
	const inicio = primera + Math.round(ancho * 0.03);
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
	const altoNuevo = alto + arriba + Math.max(0, ...corrimiento);
	const superficie = meta + arriba;
	const fundido = Math.round(ancho * FUNDIDO_BASE);

	function aplanar(origen) {
		const plano = Buffer.alloc(ancho * altoNuevo * 4);
		for (let x = 0; x < ancho; x++) {
			for (let y = 0; y < alto; y++) {
				const k = (y * ancho + x) * 4;
				origen.copy(plano, ((y + corrimiento[x] + arriba) * ancho + x) * 4, k, k + 4);
			}
		}
		// El dibujo empieza con el corte de la rama (un leño): se desvanece para que se funda con el tronco
		for (let x = 0; x < fundido; x++) {
			const f = (x / fundido) ** 1.5;
			for (let y = 0; y < altoNuevo; y++) plano[(y * ancho + primera + x) * 4 + 3] = Math.round(plano[(y * ancho + primera + x) * 4 + 3] * f);
		}
		return plano;
	}

	const onda = (alturas) => Math.max(...alturas) - Math.min(...alturas);
	const antes = onda(lomo.slice(inicio, pisable + 1).map((l) => l.arriba));
	const despues = onda(lomo.slice(inicio, pisable + 1).map((l, i) => l.arriba + corrimiento[inicio + i] + arriba));
	const fraccion = (x) => +((x - primera) / (ancho - primera)).toFixed(4);
	return { aplanar, ancho, altoNuevo, primera, superficie, pisable, fraccion, antes, despues };
}

async function exportar(l, datos, nombre) {
	return sharp(datos, { raw: { width: l.ancho, height: l.altoNuevo, channels: 4 } })
		.extract({ left: l.primera, top: 0, width: l.ancho - l.primera, height: l.altoNuevo })
		.resize({ width: ANCHO_SALIDA })
		.webp({ quality: 88, alphaQuality: 90 })
		.toFile(path.join(destino, nombre));
}

await mkdir(destino, { recursive: true });
const medidas = {};

const comun = await leer(path.join(carpeta, 'rama.psd'));
const lc = lomoDe(comun);
const ic = await exportar(lc, lc.aplanar(comun.px), 'rama.webp');
medidas.comun = { superficie: +(lc.superficie / lc.altoNuevo).toFixed(4), pisableHasta: lc.fraccion(lc.pisable) };
console.log(`rama.webp: ${ic.width}×${ic.height} · el lomo ondulaba ${lc.antes} px y ahora ${lc.despues} px`);

const seca = await leer(path.join(carpeta, 'rama_sin_follaje.png'));
const rota = await leer(path.join(carpeta, 'rama_rota.png'));
if (rota.ancho !== seca.ancho || rota.alto !== seca.alto) throw new Error('rama_sin_follaje y rama_rota tienen que medir lo mismo');
const ls = lomoDe(seca);
const planoSeca = ls.aplanar(seca.px);
const planoRota = ls.aplanar(rota.px);
// La rajadura: dentro de lo pisable, la columna donde la quebrada tiene menos madera en el lomo que la entera
const maderaEn = (datos, x) => {
	let n = 0;
	for (let y = Math.max(0, ls.superficie - 10); y < Math.min(ls.altoNuevo, ls.superficie + 2 * GRUESA); y++) if (datos[(y * ls.ancho + x) * 4 + 3] > 200) n++;
	return n;
};
let quiebre = 0, peor = Infinity;
for (let x = Math.round(ls.primera + (ls.pisable - ls.primera) * 0.3); x <= ls.pisable; x++) {
	const falta = maderaEn(planoRota, x) - maderaEn(planoSeca, x);
	if (falta < peor) (peor = falta), (quiebre = x);
}
const is = await exportar(ls, planoSeca, 'rama-seca.webp');
await exportar(ls, planoRota, 'rama-seca-rota.webp');
medidas.seca = { superficie: +(ls.superficie / ls.altoNuevo).toFixed(4), pisableHasta: ls.fraccion(ls.pisable), quiebre: ls.fraccion(quiebre) };
console.log(`rama-seca.webp y rama-seca-rota.webp: ${is.width}×${is.height} · el lomo ondulaba ${ls.antes} px y ahora ${ls.despues} px`);

await writeFile(path.join(destino, 'rama.json'), JSON.stringify(medidas, null, '\t') + '\n');
console.log(`rama.json: ${JSON.stringify(medidas)}`);
