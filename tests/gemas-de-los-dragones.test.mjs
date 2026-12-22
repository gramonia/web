// Tests del modelo de Las gemas de los dragones (public/jugar/gemas-de-los-dragones/reglas.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAS, NIVELES, TRAMOS, GEMAS } from '../public/jugar/gemas-de-los-dragones/config.js';
import { armar, armarNivel, candidatas, choques, deducir, forma, resolver } from '../public/jugar/gemas-de-los-dragones/reglas.js';

// Cuenta soluciones por fuerza bruta (hasta 2), sin usar las deducciones del juego
function contar(t, n) {
	let i = -1, menos = null;
	t.forEach((v, k) => {
		if (v) return;
		const c = candidatas(t, n, k);
		if (!menos || c.length < menos.length) [i, menos] = [k, c];
	});
	if (!menos) return 1;
	let total = 0;
	for (const v of menos) {
		t[i] = v;
		total += contar(t, n);
		if (total > 1) break;
	}
	t[i] = 0;
	return total;
}

function revisar(p) {
	for (const g of forma(p.n).grupos) assert.equal(new Set(g.casillas.map((i) => p.solucion[i])).size, p.n);
	assert.equal(contar(p.inicio.slice(), p.n), 1, 'tiene una sola solución');
	assert.deepEqual(resolver(p.inicio, p.n), p.solucion, 'sale deduciendo, sin adivinar');
}

test('cada nivel tiene una sola solución y las pistas que dice config.js', () => {
	NIVELES.forEach((nivel, k) => {
		const p = armarNivel(k);
		revisar(p);
		assert.equal(p.inicio.filter(Boolean).length, nivel.pistas);
	});
});

test('los tableros al azar también, y la misma semilla arma el mismo', () => {
	for (const { azar } of TRAMOS) {
		for (let s = 1; s <= 15; s++) revisar(armar(azar.n, azar.pistas, s));
		assert.deepEqual(armar(azar.n, azar.pistas, 9), armar(azar.n, azar.pistas, 9));
	}
});

test('choques encuentra la gema repetida', () => {
	const t = Array(16).fill(0);
	t[0] = 3;
	assert.deepEqual(choques(t, 4, 3, 3), [0]); // misma fila
	assert.deepEqual(choques(t, 4, 5, 3), [0]); // mismo bloque
	assert.deepEqual(choques(t, 4, 10, 3), []);
	assert.equal(deducir(t, 4), null);
});

test('hay una gema por isla y alcanza para el tablero más grande', () => {
	assert.equal(GEMAS.length, Math.max(...Object.keys(FORMAS).map(Number)));
});
