import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mundo } from '../public/jugar/caperucita/mundo.js';
import { DIFICULTAD, VUELO } from '../public/jugar/caperucita/config.js';
import { volar } from './jugadores.mjs';

const SEMILLAS = [1, 2, 3, 12345, 987654321];

test('todo lo que se genera se puede pasar o alcanzar, en todos los niveles', () => {
	for (const semilla of SEMILLAS) {
		for (let nivel = 0; nivel < DIFICULTAD.length; nivel++) {
			const m = new Mundo({ nivel, semilla });
			m.generarHasta(50000);
			assert.equal(m.errores, 0, `semilla ${semilla}, nivel ${nivel}`);
		}
	}
});

test('con la misma semilla sale el mismo mundo, sin importar cuánto se genera de una vez', () => {
	const deUnaVez = new Mundo({ nivel: 4, semilla: 77 });
	deUnaVez.generarHasta(20000);
	const deAPoco = new Mundo({ nivel: 4, semilla: 77 });
	for (let x = 500; x <= 20000; x += 500) deAPoco.generarHasta(x);
	const resumen = (m) => m.objetos.filter((o) => o.x < 19000).map((o) => [o.id, o.tipo, o.color, Math.round(o.x), Math.round(o.y)]);
	assert.deepEqual(resumen(deAPoco), resumen(deUnaVez));
});

test('cada objeto tiene un id único que dice su nivel', () => {
	const m = new Mundo({ nivel: 3, semilla: 5 });
	m.generarHasta(30000);
	const ids = m.objetos.map((o) => o.id);
	assert.equal(new Set(ids).size, ids.length);
	assert.ok(ids.every((id) => Math.floor(id / 1e6) === 3));
});

test('la velocidad del vuelo sube con la distancia y tiene tope', () => {
	const m = new Mundo({ nivel: VUELO.nivel, semilla: 1 });
	assert.equal(m.velocidadEn(0), VUELO.velocidad);
	assert.equal(m.velocidadEn(VUELO.cada), VUELO.velocidad + VUELO.aumento);
	assert.equal(m.velocidadEn(VUELO.cada * 1000), VUELO.maxima);
});

test('en el vuelo siempre hay un pasillo libre: siguiendo las flores no se choca', () => {
	for (const semilla of [1, 2, 3]) {
		const r = volar(semilla, { distancia: 100000 });
		assert.equal(r.errores, 0, `semilla ${semilla}: errores del generador`);
		assert.equal(r.choques, 0, `semilla ${semilla}: choques`);
	}
});
