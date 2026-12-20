// Tests del ranking de Subir al Árbol: verificar-partida.js (lo corre el Worker) y puntaje-maximo.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, puntaje, metros, arbolCompleto } from '../public/jugar/subir-al-arbol/reglas.js';
import { PASO, COPA, ESTRELLAS } from '../public/jugar/subir-al-arbol/config.js';
import { anotarPaso } from '../public/jugar/subir-al-arbol/registro.js';
import { verificarPartida, PASOS_POR_SEGUNDO } from '../public/jugar/subir-al-arbol/verificar-partida.js';
import { puntajeMaximo } from '../public/jugar/subir-al-arbol/puntaje-maximo.js';
import { perfecto, golosa } from './subir-al-arbol-jugador.mjs';

// Juega como lo hace principal.js y anota los eventos igual
function partida(semilla, decidir, segundos = 600) {
	const e = nuevoEstado({ semilla });
	const eventos = [];
	for (let paso = 1; paso <= segundos / PASO && !e.terminado; paso++) {
		const [dir, salta] = decidir(e);
		controlar(e, dir < 0, dir > 0, salta);
		anotarPaso(eventos, avanzar(e, PASO), e, paso);
	}
	return { e, eventos };
}

const verificar = (semilla, eventos, segundosReales = 3600) => verificarPartida({ semilla, nivelInicial: 0, eventos, segundosReales });

test('una partida perfecta hasta la copa se verifica con el mismo puntaje', () => {
	for (const semilla of [1, 2, 3, 123456789, 4294967295]) {
		const { e, eventos } = partida(semilla, perfecto());
		assert.ok(e.ganado);
		const r = verificar(semilla, eventos);
		assert.deepEqual(r, { puntaje: puntaje(e), nivel: COPA }, `semilla ${semilla}: ${r.error}`);
		assert.ok(r.puntaje <= puntajeMaximo(r.nivel));
	}
});

test('una partida que pierde todas las vidas se verifica con sus metros', () => {
	// Sube un rato como el perfecto y después se tira por el costado una y otra vez
	const bueno = perfecto();
	const { e, eventos } = partida(8, (e) => (e.t < 25 ? bueno(e) : [-1, false]));
	assert.ok(e.terminado && !e.ganado);
	assert.ok(eventos.some((ev) => ev[0] === 'v'));
	const r = verificar(8, eventos);
	assert.deepEqual(r, { puntaje: puntaje(e), nivel: metros(e) }, r.error);
	assert.ok(r.nivel > 0);
});

test('se rechazan las partidas inventadas', () => {
	const { eventos } = partida(5, perfecto());
	const copa = eventos.find((ev) => ev[0] === 'a' && ev === eventos.at(-2));
	const rechaza = (lista, motivo) => assert.ok('error' in verificar(5, lista), motivo);
	rechaza([copa, ['f', copa[1], COPA]], 'de un salto a la copa');
	rechaza(eventos.map((ev) => [ev[0], Math.floor(ev[1] / 2), ...ev.slice(2)]), 'el doble de rápido');
	rechaza([['a', 10, 999999], ['f', 20, 0]], 'una rama que no existe');
	rechaza([...eventos.slice(0, -1), ['f', eventos.at(-1)[1], COPA + 1]], 'metros de más');
	rechaza(eventos.slice(0, 40), 'sin terminar');
	rechaza([...eventos, ['a', eventos.at(-1)[1] + 1, 1]], 'eventos después del final');
	assert.ok('error' in verificar(5, eventos, eventos.at(-1)[1] / PASOS_POR_SEGUNDO - 10), 'más larga que el tiempo real');
	assert.ok('error' in verificarPartida({ semilla: 5, nivelInicial: 1, eventos, segundosReales: 3600 }), 'nivel inicial');
	assert.ok('error' in verificar(6, eventos), 'con otra semilla');
});

test('se verifican las plumas: cuentan en el puntaje y en las vidas, y no se inventan', () => {
	const { e, eventos } = partida(11, golosa());
	assert.ok(e.ganado && e.plumas >= 3, `${e.plumas} plumas`);
	const r = verificar(11, eventos);
	assert.deepEqual(r, { puntaje: puntaje(e), nivel: COPA }, r.error);
	assert.ok(r.puntaje <= puntajeMaximo(r.nivel));
	const fin = eventos.at(-1);
	const sinFin = eventos.slice(0, -1);
	const pluma = eventos.find((ev) => ev[0] === 'p');
	const rechaza = (lista, motivo) => assert.ok('error' in verificar(11, lista), motivo);
	rechaza([...sinFin, ['p', fin[1], pluma[2]], fin], 'la misma pluma dos veces');
	rechaza([...sinFin, ['p', fin[1], 999999], fin], 'una pluma que no existe');
	rechaza([['p', 5, eventos.findLast((ev) => ev[0] === 'p')[2]], ...eventos], 'una pluma de arriba de todo al empezar');
});

test('se verifican las estrellas fugaces: 2 plumas cada una, sin vidas, y no se inventan', () => {
	const { e, eventos } = partida(11, golosa());
	const tocadas = eventos.filter((ev) => ev[0] === 'e');
	assert.ok(tocadas.length >= 2, `${tocadas.length} estrellas`);
	const r = verificar(11, eventos);
	assert.deepEqual(r, { puntaje: puntaje(e), nivel: COPA }, r.error);
	const sinEstrellas = eventos.filter((ev) => ev[0] !== 'e');
	assert.equal(verificar(11, sinEstrellas).puntaje, r.puntaje - tocadas.length * ESTRELLAS.plumas * 5, 'cada una, 2 plumas');
	const fin = eventos.at(-1);
	const sinFin = eventos.slice(0, -1);
	const rechaza = (lista, motivo) => assert.ok('error' in verificar(11, lista), motivo);
	rechaza([...sinFin, ['e', fin[1], tocadas[0][2]], fin], 'la misma estrella dos veces');
	rechaza([...sinFin, ['e', fin[1], 999999], fin], 'una estrella que no existe');
	rechaza([['e', 5, tocadas[0][2]], ...eventos], 'una estrella del espacio al empezar');
});

test('el máximo: metros, todas las plumas y estrellas que se pudieron ver y todas las vidas', () => {
	assert.ok(puntajeMaximo(100) > 100);
	for (const semilla of [1, 2, 3]) {
		const { plumas, estrellas } = arbolCompleto(semilla);
		assert.ok(puntajeMaximo(COPA) >= COPA + (plumas.length + estrellas.length * ESTRELLAS.plumas) * 5 + 5 * 10);
	}
});
