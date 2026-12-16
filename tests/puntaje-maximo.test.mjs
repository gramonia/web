import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puntajeMaximo } from '../public/jugar/caperucita/puntaje-maximo.js';
import { verificarPartida } from '../public/jugar/caperucita/verificar-partida.js';
import { VUELO } from '../public/jugar/caperucita/config.js';
import { correr, volar, segundos } from './jugadores.mjs';

// El tope tiene que dejar pasar a quien juega muy bien: si no, el servidor rechaza puntajes reales.
test('una partida completa que agarra todo queda por debajo del tope', () => {
	for (const semilla of [12345, 987654321]) {
		const r = correr(semilla);
		const v = verificarPartida({ semilla, nivelInicial: 0, eventos: r.eventos, segundosReales: segundos(r.paso) + 1 });
		assert.ok(v.puntaje < puntajeMaximo(v.nivel), `semilla ${semilla}: ${v.puntaje} ≥ ${puntajeMaximo(v.nivel)}`);
	}
});

test('un vuelo largo queda por debajo del tope de su día', () => {
	const r = volar(9, { distancia: 150000 });
	const v = verificarPartida({ semilla: 9, nivelInicial: VUELO.nivel, eventos: r.eventos, segundosReales: segundos(r.paso) + 1 });
	assert.ok(v.puntaje < puntajeMaximo(v.nivel), `${v.puntaje} ≥ ${puntajeMaximo(v.nivel)}`);
});

test('el tope crece con el nivel', () => {
	for (let nivel = 1; nivel <= 15; nivel++) assert.ok(puntajeMaximo(nivel) > puntajeMaximo(nivel - 1), `nivel ${nivel}`);
});
