// Tests del modelo de __NOMBRE__ (public/jugar/__SLUG__/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, saltar } from '../public/jugar/__SLUG__/reglas.js';
import { PASO, PERSONAJE, OBSTACULOS } from '../public/jugar/__SLUG__/config.js';

// Juega `segundos` con una estrategia: `decidir(estado)` devuelve true para saltar
function jugar(semilla, segundos, decidir = () => false) {
	const e = nuevoEstado({ semilla });
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		if (decidir(e)) saltar(e);
		avanzar(e, PASO);
	}
	return e;
}

const saltaAlLlegar = (e) => e.obstaculos.some((o) => !o.pasado && o.x - PERSONAJE.x < OBSTACULOS.ancho * 2.2 && o.x > PERSONAJE.x);

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 30, saltaAlLlegar);
	const b = jugar(42, 30, saltaAlLlegar);
	assert.equal(a.puntos, b.puntos);
	assert.equal(a.vidas.quedan, b.vidas.quedan);
});

test('sin saltar, se pierden las vidas y termina', () => {
	const e = jugar(7, 120);
	assert.equal(e.terminado, true);
	assert.equal(e.vidas.quedan, 0);
});

test('saltando a tiempo, se suman puntos', () => {
	const e = jugar(7, 20, saltaAlLlegar);
	assert.ok(e.puntos > 5, `puntos: ${e.puntos}`);
});

test('no se puede saltar en el aire', () => {
	const e = nuevoEstado({ semilla: 1 });
	assert.equal(saltar(e), true);
	avanzar(e, PASO);
	assert.equal(saltar(e), false);
});
