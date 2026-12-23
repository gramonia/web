// Tests de los modos de Cada dragón en su nido (public/jugar/dragones-en-su-nido/modos.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUBIDA, DIA, armarPartida, descartes, dificultad, textoDelDia, textoDeSubida } from '../public/jugar/dragones-en-su-nido/modos.js';
import { soluciones } from '../public/jugar/dragones-en-su-nido/reglas.js';

const mediana = (l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];

test('la subida es cada vez más difícil y no se termina', () => {
	assert.equal(SUBIDA[0].desde, 0);
	SUBIDA.slice(1).forEach((f, k) => {
		const antes = SUBIDA[k];
		assert.ok(f.desde > antes.desde);
		assert.ok(f.n > antes.n || (f.n === antes.n && f.entre > antes.entre), `la fila ${k + 1} no es más difícil`);
	});
	assert.equal(dificultad(5000), SUBIDA.at(-1));
});

test('a igual tamaño, elegir entre más tableros da que pensar más', () => {
	const que = (paso) => mediana(Array.from({ length: 15 }, (_, s) => descartes(armarPartida({ modo: 'subida', paso, semilla: 100 + s }))));
	assert.ok(que(20) > que(16));
	assert.ok(que(34) > que(20));
});

test('cada escalón tiene una sola solución y la misma semilla arma el mismo', () => {
	for (const { desde, n } of SUBIDA) {
		const que = { modo: 'subida', paso: desde, semilla: 7 };
		const p = armarPartida(que);
		assert.equal(p.n, n);
		assert.deepEqual(soluciones(n, p.zonas, 2), [p.solucion]);
		assert.deepEqual(armarPartida(que).zonas, p.zonas);
	}
});

test('el del día es el mismo para todos y distinto cada día', () => {
	const vistos = new Set();
	for (let d = 1; d <= 31; d++) {
		const fecha = `2027-01-${String(d).padStart(2, '0')}`;
		const p = armarPartida({ modo: 'dia', fecha });
		assert.equal(p.n, DIA.n);
		assert.deepEqual(armarPartida({ modo: 'dia', fecha }), p);
		vistos.add(p.zonas.join(''));
	}
	assert.equal(vistos.size, 31);
});

test('los textos para compartir', () => {
	assert.equal(textoDelDia({ fecha: '2026-12-23', ayudas: 2 }), '🐲 Cada dragón en su nido · 23/12\nAcosté a los 7 dragones con 2 pistas\n¿Te animás al de hoy?');
	assert.match(textoDeSubida(3), /3 tableros\./);
});
