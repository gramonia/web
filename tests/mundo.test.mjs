import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mundo, FLORES_POR_TRAMO } from '../public/jugar/caperucita/mundo.js';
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

test('un tramo del vuelo no crea más flores que las que el generador suma de antemano', () => {
	for (const semilla of [1, 2, 3]) {
		const m = new Mundo({ nivel: VUELO.nivel, semilla });
		while (m.cursor < 200000) {
			const antes = m.floresDeVuelo;
			m.tramo();
			assert.ok(m.floresDeVuelo - antes <= FLORES_POR_TRAMO, `semilla ${semilla}: ${m.floresDeVuelo - antes} flores en un tramo`);
		}
	}
});

test('en el vuelo siempre hay un pasillo libre: siguiendo las flores no se choca', () => {
	for (const semilla of [1, 2, 3]) {
		const r = volar(semilla, { distancia: 100000 });
		assert.equal(r.errores, 0, `semilla ${semilla}: errores del generador`);
		assert.equal(r.choques, 0, `semilla ${semilla}: choques`);
	}
});

test('el generador arma cada pedazo del vuelo para una velocidad mayor o igual a la que se vuela ahí', () => {
	const r = volar(2, { distancia: 600000 });
	assert.ok(r.velocidadMaxima >= VUELO.velocidad + 2 * VUELO.porEscenario, `llegó solo a ${r.velocidadMaxima}`);
	assert.equal(r.excesos, 0, 'pasos más rápidos que lo previsto');
	assert.equal(r.errores, 0);
	assert.equal(r.choques, 0);
});
