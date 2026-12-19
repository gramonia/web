// Tests del modelo de Batalla de Caperucitas (public/jugar/batalla-de-caperucitas/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, apuntar, tirar } from '../public/jugar/batalla-de-caperucitas/reglas.js';
import { PASO, BARCO, RIVALES, MUNDO } from '../public/jugar/batalla-de-caperucitas/config.js';

function jugar(semilla, segundos, decidir = () => {}) {
	const e = nuevoEstado({ semilla });
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		decidir(e);
		avanzar(e, PASO);
	}
	return e;
}

// Sigue a la rival más mojada y tira siempre; esquiva el globo enemigo que está por llegar
const marinera = (e) => {
	tirar(e, true);
	const peligro = e.globos.find((g) => !g.nuestro && g.y > BARCO.y - 140 && Math.abs(g.x - e.x) < BARCO.ancho);
	if (peligro) return apuntar(e, peligro.x > MUNDO.ancho / 2 ? BARCO.ancho : MUNDO.ancho - BARCO.ancho);
	const blanco = e.rivales.filter((r) => r.yendose === 0).sort((a, b) => b.mojado - a.mojado)[0];
	if (blanco) apuntar(e, blanco.x);
};

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 60, marinera);
	const b = jugar(42, 60, marinera);
	assert.equal(a.empapadas, b.empapadas);
	assert.equal(a.mojado, b.mojado);
	assert.equal(a.ronda, b.ronda);
});

test('apuntando y tirando se empapa a las rivales y se pasan rondas', () => {
	for (const semilla of [1, 2, 3]) {
		const e = jugar(semilla, 60, marinera);
		assert.ok(e.ronda >= 3, `semilla ${semilla}: ronda ${e.ronda}`);
	}
});

test('sin tirar no se moja a nadie y al final te empapan', () => {
	const e = jugar(7, 600);
	assert.equal(e.empapadas, 0);
	assert.equal(e.terminado, true);
	assert.equal(e.mojado, 100);
});

test('una rival empapada no se hunde: se va remando y ya no recibe globos', () => {
	const e = nuevoEstado({ semilla: 1 });
	const r = e.rivales[0];
	r.mojado = 100 - RIVALES.mojaGlobo;
	r.vx = 0;
	e.globos.push({ x: r.x, y: r.y + 5, vy: -1, nuestro: true });
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.empapada, true);
	assert.equal(e.empapadas, 1);
	assert.ok(r.yendose > 0);
	e.globos.push({ x: r.x, y: r.y + 5, vy: -1, nuestro: true });
	assert.equal(avanzar(e, PASO).acierto, false);
});

test('cuando se van todas, empieza otra ronda con más rivales y la jugadora se seca un poco', () => {
	const e = nuevoEstado({ semilla: 1 });
	e.mojado = 60;
	for (const r of e.rivales) r.yendose = RIVALES.seVa;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.ronda, true);
	assert.equal(e.ronda, 2);
	assert.equal(e.rivales.length, 3);
	assert.equal(e.mojado, 30);
});

test('un globo rival en el barco moja a la jugadora', () => {
	const e = nuevoEstado({ semilla: 1 });
	e.globos.push({ x: e.x, y: BARCO.y, vy: 1, nuestro: false });
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.mojada, true);
	assert.equal(e.mojado, 20);
});
