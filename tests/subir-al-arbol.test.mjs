// Tests del modelo de Subir al Árbol (public/jugar/subir-al-arbol/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, apuntar, metros, etapaDe } from '../public/jugar/subir-al-arbol/reglas.js';
import { PASO, FISICA, ETAPAS } from '../public/jugar/subir-al-arbol/config.js';

// Juega `segundos`; `decidir(estado)` devuelve adónde apuntar (o null para quedarse)
function jugar(semilla, segundos, decidir = () => null) {
	const e = nuevoEstado({ semilla });
	const pasos = [];
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		const x = decidir(e);
		if (x !== null) apuntar(e, x);
		pasos.push(avanzar(e, PASO));
	}
	return { e, pasos };
}

// Va hacia la rama más baja que está arriba del último rebote y que alcanza (prefiere ramas a hojas)
function nuevoTrepador() {
	let suelo = 0;
	let vyAntes = 0;
	return (e) => {
		if (e.vy > vyAntes + 100) suelo = e.y;
		vyAntes = e.vy;
		const alcance = (FISICA.rebote * FISICA.rebote) / (2 * FISICA.gravedad) - 20;
		const arriba = e.ramas.filter((r) => !r.cae && r.y > suelo + 5 && r.y < suelo + alcance).sort((a, b) => (a.tipo === 'hoja') - (b.tipo === 'hoja') || a.y - b.y);
		return arriba.length ? arriba[0].x : e.x;
	};
}

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 40, nuevoTrepador()).e;
	const b = jugar(42, 40, nuevoTrepador()).e;
	assert.equal(a.maxima, b.maxima);
	assert.equal(a.vidas.quedan, b.vidas.quedan);
	assert.deepEqual(a.ramas.map((r) => r.x), b.ramas.map((r) => r.x));
});

test('sin moverse rebota en el piso y no pierde vidas', () => {
	const { e } = jugar(7, 20);
	assert.equal(e.terminado, false);
	assert.equal(e.vidas.quedan, 3);
	assert.equal(metros(e), Math.floor(e.maxima / 40));
});

test('yendo de rama en rama se suben metros', () => {
	for (const semilla of [1, 2, 3]) {
		const { e } = jugar(semilla, 60, nuevoTrepador());
		assert.ok(metros(e) > 40, `semilla ${semilla}: ${metros(e)} metros`);
	}
});

test('las ramas nuevas siempre se alcanzan de un rebote', () => {
	const e = nuevoEstado({ semilla: 9 });
	for (let i = 0; i < 3000; i++) {
		e.camara += 20;
		avanzar(e, PASO);
		e.terminado = false;
		e.vidas.quedan = 3;
	}
	const alcance = (FISICA.rebote * FISICA.rebote) / (2 * FISICA.gravedad);
	const ys = e.ramas.filter((r) => !r.rescate).map((r) => r.y).sort((a, b) => a - b);
	for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] < alcance, `separación ${ys[i] - ys[i - 1]}`);
});

test('caerse de la pantalla cuesta una vida y aparece una rama de rescate', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.camara = 500;
	e.y = 100;
	e.vy = 0;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.caida, true);
	assert.equal(e.vidas.quedan, 2);
	assert.ok(e.ramas.some((r) => r.rescate && r.y > e.camara));
	assert.ok(e.invulnerable > 0);
});

test('una hoja aguanta un rebote y se cae', () => {
	const e = nuevoEstado({ semilla: 5 });
	const hoja = { x: e.x, y: 50, ancho: 80, tipo: 'hoja', cae: false, vy: 0 };
	e.ramas.push(hoja);
	e.y = 50.5;
	e.vy = -100;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.hoja, true);
	assert.equal(hoja.cae, true);
});

test('las etapas van de la mañana al espacio', () => {
	assert.equal(etapaDe(0).id, 'manana');
	assert.equal(etapaDe(ETAPAS[2].desde).id, 'noche');
	assert.equal(etapaDe(5000).id, 'espacio');
});

test('cada 100 metros, una vida más', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 2;
	e.y = 100 * 40 - 1;
	e.maxima = e.y;
	e.vy = 500;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.vidaExtra, true);
	assert.equal(e.vidas.quedan, 3);
});
