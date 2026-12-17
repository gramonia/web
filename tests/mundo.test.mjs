import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mundo, FLORES_POR_TRAMO, ADELANTE_AL_PASAR } from '../public/jugar/caperucita/mundo.js';
import { DIFICULTAD, VUELO, velocidadDeVigas } from '../public/jugar/caperucita/config.js';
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

test('las vigas se quedan quietas el primer día y después oscilan cada día más rápido, hasta un tope', () => {
	const { desdeDia, maxima } = VUELO.vigasMoviles;
	for (let dia = 1; dia < desdeDia; dia++) assert.equal(velocidadDeVigas(dia), 0);
	for (let dia = desdeDia + 1; velocidadDeVigas(dia - 1) < maxima; dia++) assert.ok(velocidadDeVigas(dia) > velocidadDeVigas(dia - 1), `día ${dia}`);
	assert.equal(velocidadDeVigas(100), maxima);
});

test('una viga nunca sube ni baja más rápido que el Rocanón', () => {
	const { amplitud, maxima } = VUELO.vigasMoviles;
	assert.ok(amplitud * maxima < VUELO.subida * 0.6, `${amplitud * maxima} contra ${VUELO.subida}`);
});

test('al moverse, la viga lleva sus pinchos', () => {
	const m = new Mundo({ nivel: VUELO.nivel, semilla: 4 });
	m.generarHasta(20000);
	const viga = m.plataformas.find((p) => p.yBase !== undefined);
	const suyos = m.pinchos.filter((p) => p.viga === viga);
	const separacion = suyos.map((p) => p.y - viga.y);
	m.moverVigas(Math.PI / 2 - viga.fase, 1);
	assert.equal(viga.y, viga.yBase + VUELO.vigasMoviles.amplitud);
	assert.deepEqual(suyos.map((p) => p.y - viga.y), separacion);
	m.moverVigas(0, 0);
	assert.equal(viga.y, viga.yBase);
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

test('con las vigas moviéndose y el vuelo acelerando, siguiendo las flores no se choca', () => {
	const r = volar(2, { distancia: 600000 });
	assert.ok(r.velocidadMaxima >= VUELO.velocidad + 2 * VUELO.porEscenario, `llegó solo a ${r.velocidadMaxima}`);
	assert.equal(r.excesos, 0, 'pasos más rápidos que lo previsto');
	assert.equal(r.errores, 0);
	assert.equal(r.choques, 0);
});

test('corriendo, todo lo de un tramo queda antes de su fin (al pasar de nivel se corta justo ahí)', () => {
	for (const semilla of SEMILLAS) {
		for (let nivel = 0; nivel <= 8; nivel++) {
			const m = new Mundo({ nivel, semilla });
			const tramo = m.tramo.bind(m);
			for (let i = 0; i < 300; i++) {
				const antes = { o: m.objetos.length, p: m.plataformas.length, k: m.pinchos.length, z: m.pozos.length };
				tramo();
				const fin = m.cursor;
				const nuevos = [...m.objetos.slice(antes.o), ...m.plataformas.slice(antes.p).map((p) => ({ x: p.x + p.ancho })), ...m.pinchos.slice(antes.k).map((p) => ({ x: p.x + p.ancho })), ...m.pozos.slice(antes.z).map((p) => ({ x: p.x1 }))];
				for (const o of nuevos) assert.ok(o.x <= fin, `semilla ${semilla}, nivel ${nivel}: algo en ${o.x | 0} pasado el fin del tramo (${fin | 0})`);
			}
		}
	}
});

test('al pasar de nivel, lo que estaba adelante sigue igual y el nivel nuevo no depende de cuánto se había generado', () => {
	const x = 3000;
	const corto = new Mundo({ nivel: 2, semilla: 9 });
	corto.generarHasta(x + 200);
	const largo = new Mundo({ nivel: 2, semilla: 9 });
	largo.generarHasta(x + 2600);
	const antes = largo.objetos.filter((o) => o.x > x && o.x < x + ADELANTE_AL_PASAR).map((o) => o.id);
	const corteCorto = corto.pasarANivel(3, x);
	const corteLargo = largo.pasarANivel(3, x);
	assert.equal(corteCorto, corteLargo);
	assert.ok(corteLargo >= x + ADELANTE_AL_PASAR);
	for (const id of antes) assert.ok(largo.objetos.some((o) => o.id === id), `el objeto ${id} desapareció`);
	corto.generarHasta(x + 8000);
	largo.generarHasta(x + 8000);
	const resumen = (m) => m.objetos.filter((o) => o.x > x).map((o) => [o.id, Math.round(o.x), Math.round(o.y)]);
	assert.deepEqual(resumen(corto), resumen(largo));
	assert.equal(largo.velocidadEn(x + 10), DIFICULTAD[2].velocidad);
	assert.equal(largo.velocidadEn(corteLargo + 10), DIFICULTAD[3].velocidad);
});
