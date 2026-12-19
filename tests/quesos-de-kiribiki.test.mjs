// Tests del modelo de Los quesos de Kiribiki (public/jugar/quesos-de-kiribiki/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, apuntar, esMugre } from '../public/jugar/quesos-de-kiribiki/reglas.js';
import { PASO, CANASTA, MUNDO } from '../public/jugar/quesos-de-kiribiki/config.js';

function jugar(semilla, segundos, decidir = () => null) {
	const e = nuevoEstado({ semilla });
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		const x = decidir(e);
		if (x !== null) apuntar(e, x);
		avanzar(e, PASO);
	}
	return e;
}

// Va al queso más bajo; si hay mugre cerca de la canasta, se corre al costado más lejano
const atrapador = (e) => {
	const peligro = e.cosas.find((c) => esMugre(c) && c.y > CANASTA.y - 160 && Math.abs(c.x - e.x) < CANASTA.ancho);
	if (peligro) return peligro.x > MUNDO.ancho / 2 ? CANASTA.ancho / 2 : MUNDO.ancho - CANASTA.ancho / 2;
	const quesos = e.cosas.filter((c) => !esMugre(c) && c.y < CANASTA.y).sort((a, b) => b.y - a.y);
	return quesos.length ? quesos[0].x : null;
};

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 60, atrapador);
	const b = jugar(42, 60, atrapador);
	assert.equal(a.quesos, b.quesos);
	assert.equal(a.vidas.quedan, b.vidas.quedan);
});

test('yendo a buscar los quesos se atrapan muchos', () => {
	for (const semilla of [1, 2, 3]) {
		const e = jugar(semilla, 60, atrapador);
		assert.ok(e.quesos > 25, `semilla ${semilla}: ${e.quesos} quesos`);
	}
});

test('atrapar mugre ensucia el queso y cuesta una vida', () => {
	const e = nuevoEstado({ semilla: 1 });
	e.cosas.push({ tipo: 'barro', x: e.x, y: CANASTA.y - 10 });
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.mugre, true);
	assert.equal(e.vidas.quedan, 2);
	assert.ok(e.sucio > 0);
	assert.equal(e.quesos, 0);
});

test('un queso que se cae al piso no cuesta vidas', () => {
	const e = nuevoEstado({ semilla: 1 });
	e.cosas.push({ tipo: 'queso', x: 20, y: MUNDO.piso + 30 });
	e.x = e.objetivo = MUNDO.ancho - 40;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.perdido, true);
	assert.equal(e.vidas.quedan, 3);
});

test('quedándose quieto en el medio, la mugre termina la partida', () => {
	const e = jugar(7, 600);
	assert.equal(e.terminado, true);
});

test('cada 25 quesos, una vida más', () => {
	const e = nuevoEstado({ semilla: 1 });
	e.vidas.quedan = 2;
	e.quesos = 24;
	e.cosas.push({ tipo: 'queso', x: e.x, y: CANASTA.y - 10 });
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.vidaExtra, true);
	assert.equal(e.vidas.quedan, 3);
});
