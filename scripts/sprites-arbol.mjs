// Exporta el tronco de "Subir al Árbol" desde el dibujo original (Photoshop) a webp.
//
//   node scripts/sprites-arbol.mjs [archivo.psd]      (por defecto temp/arbol/tronco.psd)
//
// Del PSD se usa la imagen compuesta (el lienzo, que recorta un tramo del tronco). El cielo de los costados se saca
// rellenando desde los bordes izquierdo y derecho todo lo claro y poco saturado. Para que el tramo se repita hacia
// arriba sin costura, las últimas filas de arriba se funden con las primeras de abajo y se descartan.
// Al final dice cuánto se notaba la costura antes y después.
//
// Salida: public/jugar/subir-al-arbol/img/tronco.webp. La copa todavía no tiene dibujo propio: se dibuja en código.

import sharp from 'sharp';
import agPsd from 'ag-psd';
import { mkdir, readFile } from 'node:fs/promises';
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
const origen = path.resolve(process.argv[2] || path.join(raiz, 'temp/arbol/tronco.psd'));
const destino = path.join(raiz, 'public/jugar/subir-al-arbol/img');
const ANCHO_SALIDA = 220; // el doble del tronco del juego (110 unidades), para pantallas con DPR 2
const FUNDIDO = 0.2; // parte del alto que se usa para fundir arriba con abajo

const psd = readPsd(await readFile(origen), { useImageData: true, skipThumbnail: true });
const { width: ancho, height: alto } = psd.imageData;
const px = Buffer.from(psd.imageData.data.buffer);

const esCielo = (k) => {
	const r = px[k * 4], g = px[k * 4 + 1], b = px[k * 4 + 2];
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	return max > 175 && (max - min) / max < 0.33;
};

// Relleno desde los costados: lo que toca el borde y es cielo deja de verse
const cielo = new Uint8Array(ancho * alto);
const pila = [];
for (let y = 0; y < alto; y++) pila.push(y * ancho, y * ancho + ancho - 1);
while (pila.length) {
	const k = pila.pop();
	if (cielo[k] || !esCielo(k)) continue;
	cielo[k] = 1;
	const x = k % ancho, y = (k - x) / ancho;
	if (x > 0) pila.push(k - 1);
	if (x < ancho - 1) pila.push(k + 1);
	if (y > 0) pila.push(k - ancho);
	if (y < alto - 1) pila.push(k + ancho);
}
// Borde suave: un píxel de tronco al lado del cielo queda a medias
for (let k = 0; k < ancho * alto; k++) {
	if (cielo[k]) px[k * 4 + 3] = 0;
	else if (cielo[k - 1] || cielo[k + 1]) px[k * 4 + 3] = 160;
}

// Cuánto cambia, en promedio, el color de la última fila a la primera (lo que se ve como costura al repetir)
function costura(datos, w, h) {
	let suma = 0, n = 0;
	for (let x = 0; x < w; x++) {
		const a = ((h - 1) * w + x) * 4, b = x * 4;
		if (!datos[a + 3] && !datos[b + 3]) continue;
		suma += Math.abs(datos[a] - datos[b]) + Math.abs(datos[a + 1] - datos[b + 1]) + Math.abs(datos[a + 2] - datos[b + 2]) + Math.abs(datos[a + 3] - datos[b + 3]);
		n++;
	}
	return n ? suma / n / 4 : 0;
}

// Las filas de arriba (que se van) se mezclan con las de abajo: al repetir, después de la última fila viene la primera
const antes = costura(px, ancho, alto);
const solape = Math.round(alto * FUNDIDO);
const altoFinal = alto - solape;
const salida = Buffer.alloc(ancho * altoFinal * 4);
for (let y = 0; y < altoFinal; y++) {
	for (let x = 0; x < ancho; x++) {
		const k = (y * ancho + x) * 4;
		const yAbajo = y - (altoFinal - solape);
		for (let c = 0; c < 4; c++) {
			const propio = px[((y + solape) * ancho + x) * 4 + c];
			salida[k + c] = yAbajo >= 0 ? Math.round(propio * (1 - (yAbajo + 1) / (solape + 1)) + px[(yAbajo * ancho + x) * 4 + c] * ((yAbajo + 1) / (solape + 1))) : propio;
		}
	}
}
// La imagen sale con el tramo de abajo del original arriba de todo: el fundido queda al final y empalma con el principio
const despues = costura(salida, ancho, altoFinal);

await mkdir(destino, { recursive: true });
const archivo = path.join(destino, 'tronco.webp');
const info = await sharp(salida, { raw: { width: ancho, height: altoFinal, channels: 4 } })
	.resize({ width: ANCHO_SALIDA })
	.webp({ quality: 88, alphaQuality: 90 })
	.toFile(archivo);
console.log(`tronco.webp: ${info.width}×${info.height} (original ${ancho}×${alto}, se fundieron ${solape} filas)`);
console.log(`costura al repetir: ${antes.toFixed(1)} → ${despues.toFixed(1)} (diferencia media de color entre la última fila y la primera, de 0 a 255)`);
