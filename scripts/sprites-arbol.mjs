// Exporta el tronco de "Subir al Árbol" desde el dibujo original (PNG con fondo transparente).
//
//   node scripts/sprites-arbol.mjs [archivo.png]      (por defecto temp/arbol/tronco_ramas_hojas.png)
//
// Salen dos piezas, del mismo ancho, con el tronco centrado y a 220 px de ancho (110 unidades a DPR 2); a los costados
// queda lo que el dibujo tenga pintado (ramas, hojas). El juego las dibuja a 2 px por unidad:
//  - tronco.webp: el tramo recto de arriba, que se repite hacia arriba. Para que no se note la costura, sus
//    primeras filas pasan de la continuación de la última fila (lo que sigue debajo en el original) a su propio
//    dibujo. La última fila queda como en el original, así empalma con la base.
//  - tronco-base.webp: lo de abajo (donde se ensancha), que va una sola vez, apoyado en el pasto.
// Al final dice cuánto se notaba la costura antes y después.

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const origen = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol/tronco_ramas_hojas.png'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const CORTE = 0.67; // fracción del alto donde termina el tramo recto y empieza la base
const FUNDIDO = 0.1; // fracción del alto que se usa para fundir la costura
const ANCHO_TRONCO = 220; // píxeles del tronco en la salida: 110 unidades del juego a DPR 2

const { data: px, info } = await sharp(origen).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: ancho, height: alto } = info;
const corte = Math.round(alto * CORTE);
const fundido = Math.round(alto * FUNDIDO);

// Bordes del tronco en cada fila del tramo recto, para centrarlo y medir su ancho
let suma = 0, centro = 0, filas = 0;
for (let y = 0; y < corte; y += 8) {
	// Solo el tronco: lo opaco que sigue sin cortarse desde el medio (las ramas pintadas no cuentan)
	let izq = ancho >> 1, der = ancho >> 1;
	if (px[(y * ancho + izq) * 4 + 3] <= 128) continue;
	while (izq > 0 && px[(y * ancho + izq - 1) * 4 + 3] > 128) izq--;
	while (der < ancho - 1 && px[(y * ancho + der + 1) * 4 + 3] > 128) der++;
	suma += der - izq;
	centro += (izq + der) / 2;
	filas++;
}
const anchoTronco = suma / filas;
centro = Math.round(centro / filas);
const recorte = 2 * Math.min(centro, ancho - centro);
const izquierda = centro - Math.round(recorte / 2);

const fila = (y, x) => ((y * ancho) + izquierda + x) * 4;

function costura(arriba, abajo) {
	let total = 0, n = 0;
	for (let x = 0; x < recorte; x++) {
		const a = fila(arriba, x), b = fila(abajo, x);
		if (!px[a + 3] && !px[b + 3]) continue;
		for (let c = 0; c < 4; c++) total += Math.abs(px[a + c] - px[b + c]);
		n++;
	}
	return total / n / 4;
}

const tramo = Buffer.alloc(recorte * corte * 4);
for (let y = 0; y < corte; y++) {
	const peso = y < fundido ? y / fundido : 1;
	for (let x = 0; x < recorte; x++) {
		const k = (y * recorte + x) * 4;
		for (let c = 0; c < 4; c++) {
			const propio = px[fila(y, x) + c];
			const abajo = px[fila(corte + y, x) + c];
			// El alfa, el del más angosto de los dos: así no queda un borde fantasma donde uno asoma más que el otro
			tramo[k + c] = peso >= 1 ? propio : c === 3 ? Math.min(abajo, propio) : Math.round(abajo * (1 - peso) + propio * peso);
		}
	}
}
let despues = 0, n = 0;
for (let x = 0; x < recorte; x++) {
	const a = ((corte - 1) * recorte + x) * 4, b = x * 4;
	if (!tramo[a + 3] && !tramo[b + 3]) continue;
	for (let c = 0; c < 4; c++) despues += Math.abs(tramo[a + c] - tramo[b + c]);
	n++;
}
despues /= n * 4;

const escala = ANCHO_TRONCO / anchoTronco;
const salida = Math.round(recorte * escala);
await mkdir(destino, { recursive: true });
const t = await sharp(tramo, { raw: { width: recorte, height: corte, channels: 4 } })
	.resize({ width: salida })
	.webp({ quality: 88, alphaQuality: 90 })
	.toFile(path.join(destino, 'tronco.webp'));
const b = await sharp(px, { raw: { width: ancho, height: alto, channels: 4 } })
	.extract({ left: izquierda, top: corte, width: recorte, height: alto - corte })
	.resize({ width: salida })
	.webp({ quality: 88, alphaQuality: 90 })
	.toFile(path.join(destino, 'tronco-base.webp'));
console.log(`tronco.webp: ${t.width}×${t.height} · tronco-base.webp: ${b.width}×${b.height} (tronco de ${anchoTronco.toFixed(0)} px en el original, centrado en x = ${centro})`);
console.log(`costura al repetir: ${costura(corte - 1, 0).toFixed(1)} → ${despues.toFixed(1)} (diferencia media de color entre la última fila y la primera, de 0 a 255)`);
