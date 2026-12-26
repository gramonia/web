// Tests del modelo de Cada dragón en su nido (public/jugar/dragones-en-su-nido/reglas.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES, TRAMOS, NIDOS } from '../public/jugar/dragones-en-su-nido/config.js';
import { armar, armarNivel, choca, conectada, deducir, porQueNo, sinLugar, soluciones } from '../public/jugar/dragones-en-su-nido/reglas.js';

function revisar(p) {
	const { n, zonas, solucion } = p;
	assert.deepEqual(soluciones(n, zonas, 2), [solucion], 'tiene una sola solución');
	for (let z = 0; z < n; z++) assert.ok(conectada(n, zonas, z), `el nido ${z} es de una sola pieza`);
	for (const a of solucion) for (const b of solucion) if (a !== b) assert.equal(choca(n, zonas, a, b), null);
	// Siguiendo solo las pistas se llega a la solución
	const dragones = [], fuera = new Set();
	for (let d; (d = deducir(p, dragones, fuera)); ) d.poner ? dragones.push(d.i) : fuera.add(d.i);
	assert.deepEqual(dragones.sort((a, b) => a - b), solucion);
}

test('cada nivel tiene una sola solución y sale con las pistas', () => {
	NIVELES.forEach((n, k) => {
		const p = armarNivel(k);
		assert.equal(p.n, n);
		revisar(p);
	});
});

test('los tableros al azar también, y la misma semilla arma el mismo', () => {
	for (const { azar } of TRAMOS) {
		for (let s = 1; s <= 15; s++) revisar(armar(azar, s));
		assert.deepEqual(armar(azar, 9), armar(azar, 9));
	}
});

test('choca dice por qué dos dragones no pueden estar juntos', () => {
	const zonas = Array.from({ length: 25 }, (_, i) => i); // sin nidos compartidos
	assert.equal(choca(5, zonas, 0, 4), 'fila');
	assert.equal(choca(5, zonas, 0, 20), 'columna');
	assert.equal(choca(5, zonas, 0, 6), 'pegado');
	assert.equal(choca(5, zonas, 0, 7), null);
	zonas[7] = 0;
	assert.equal(choca(5, zonas, 0, 7), 'nido');
});

test('toda casilla equivocada tiene un porqué: deja a un grupo sin lugar', () => {
	for (const { azar } of TRAMOS) for (let s = 1; s <= 5; s++) {
		const p = armar(azar, s);
		assert.equal(sinLugar(p, p.solucion), null);
		for (const i of p.zonas.keys()) {
			if (p.solucion.includes(i)) assert.equal(porQueNo(p, i), null);
			else {
				const buenos = p.solucion.filter((b) => !choca(p.n, p.zonas, b, i));
				assert.ok(porQueNo(p, i), `sin explicación para ${i}`);
				assert.ok(porQueNo(p, i, buenos), `sin explicación para ${i} con los demás bien puestos`);
			}
		}
	}
});

test('sinLugar encuentra el grupo que un dragón deja vacío', () => {
	const zonas = Array.from({ length: 25 }, (_, i) => Math.floor(i / 5));
	zonas[5] = zonas[6] = 0;
	zonas[0] = zonas[1] = zonas[2] = zonas[3] = zonas[4] = 1;
	const p = { n: 5, zonas };
	assert.equal(sinLugar(p, []), null);
	assert.deepEqual(sinLugar(p, [1]), { tipo: 'nido', casillas: [5, 6] });
});

test('hay un color por nido', () => assert.ok(NIDOS.length >= Math.max(...NIVELES)));
