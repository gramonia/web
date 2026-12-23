// Tests de los modos de Las gemas de los dragones (public/jugar/gemas-de-los-dragones/modos.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotarDia, resueltoHoy } from '../public/jugar/comun/dia.js';
import { SUBIDA, DIA, armarPartida, dificultad, textoDelDia, textoDeSubida } from '../public/jugar/gemas-de-los-dragones/modos.js';
import { resolver } from '../public/jugar/gemas-de-los-dragones/reglas.js';

const puestas = (p) => p.inicio.filter(Boolean).length;

test('la subida es cada vez más difícil y no se termina', () => {
	assert.equal(SUBIDA[0].desde, 0);
	SUBIDA.slice(1).forEach((f, k) => {
		const antes = SUBIDA[k];
		assert.ok(f.desde > antes.desde);
		assert.ok(f.n > antes.n || (f.n === antes.n && f.pistas < antes.pistas), `la fila ${k + 1} no es más difícil`);
	});
	assert.equal(dificultad(0), SUBIDA[0]);
	assert.equal(dificultad(5), SUBIDA[4]);
	assert.equal(dificultad(5000), SUBIDA.at(-1));
});

test('cada escalón de la subida se arma con sus gemas y sale sin adivinar', () => {
	for (const { desde, n, pistas } of SUBIDA) {
		for (let semilla = 1; semilla <= 3; semilla++) {
			const p = armarPartida({ modo: 'subida', paso: desde, semilla });
			assert.equal(p.n, n);
			assert.equal(puestas(p), pistas);
			assert.deepEqual(resolver(p.inicio, n), p.solucion);
		}
	}
});

test('el del día es el mismo para todos, distinto cada día y sale sin adivinar', () => {
	const vistos = new Set();
	for (let d = 1; d <= 31; d++) {
		const fecha = `2027-01-${String(d).padStart(2, '0')}`;
		const p = armarPartida({ modo: 'dia', fecha });
		assert.deepEqual(armarPartida({ modo: 'dia', fecha }), p);
		assert.equal(puestas(p), DIA.pistas);
		assert.deepEqual(resolver(p.inicio, DIA.n), p.solucion);
		vistos.add(p.inicio.join(''));
	}
	assert.equal(vistos.size, 31);
});

test('del día vale la primera vez que se resuelve', () => {
	const guardado = anotarDia(null, '2026-12-23', 3);
	assert.deepEqual(anotarDia(guardado, '2026-12-23', 0), { fecha: '2026-12-23', ayudas: 3 });
	assert.deepEqual(anotarDia(guardado, '2026-12-24', 1), { fecha: '2026-12-24', ayudas: 1 });
	assert.equal(resueltoHoy(guardado, '2026-12-24'), null);
});

test('los textos para compartir', () => {
	assert.equal(textoDelDia({ fecha: '2026-12-23', ayudas: 0 }), '💎 Las gemas de los dragones · 23/12\nEngarcé las 9 islas ¡sin pistas!\n¿Te animás al de hoy?');
	assert.match(textoDelDia({ fecha: '2026-12-23', ayudas: 1 }), /con 1 pista\n/);
	assert.match(textoDeSubida(1), /1 tablero\./);
});
