import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, ubicar, esQueso, esSucio } from '../public/jugar/quesos-de-kiribiki/reglas.js';
import { verificarPartida, PASOS_POR_SEGUNDO } from '../public/jugar/quesos-de-kiribiki/verificar-partida.js';
import { puntajeMaximo } from '../public/jugar/quesos-de-kiribiki/puntaje-maximo.js';
import { BOLSO, MUNDO, KIRIBIKI, PASO } from '../public/jugar/quesos-de-kiribiki/config.js';

// Va hacia el queso más bajo y se corre de lo sucio que está por llegar encima
function jugador(e) {
	const sucio = e.cosas.find((c) => esSucio(c) && c.y > BOLSO.y - 90 && Math.abs(c.x - e.x) < BOLSO.ancho);
	if (sucio) return sucio.x > e.x ? sucio.x - 120 : sucio.x + 120;
	return e.cosas.filter((c) => esQueso(c) && c.y < BOLSO.y).sort((a, b) => b.y - a.y)[0]?.x ?? null;
}

// Una partida como la anota el juego (principal.js → anotar)
function partida(semilla, ancho = MUNDO.ancho) {
	const e = nuevoEstado({ semilla, ancho });
	const eventos = [['a', e.ancho]];
	while (!e.terminado && e.pasos < 600 * PASOS_POR_SEGUNDO) {
		ubicar(e);
		const x = jugador(e);
		if (x !== null) controlar(e, x);
		if (avanzar(e).cruce) eventos.push(['c', e.pasos, e.x]);
	}
	eventos.push(['f', e.pasos]);
	return { e, eventos, segundos: e.pasos / PASOS_POR_SEGUNDO };
}

const verificar = (semilla, eventos, segundosReales = 9999) => verificarPartida({ semilla, nivelInicial: 0, eventos, segundosReales });
const copiar = (eventos) => eventos.map((ev) => [...ev]);

test('verificar: da el mismo puntaje y nivel que el juego, en cualquier ancho', () => {
	for (const [semilla, ancho] of [[1, 360], [2, 360], [3, 480], [4, 600], [5, 360]]) {
		const { e, eventos } = partida(semilla, ancho);
		assert.ok(e.terminado, `semilla ${semilla}: la partida no terminó`);
		assert.ok(e.gramos > 0);
		assert.deepEqual(verificar(semilla, eventos), { puntaje: e.gramos, nivel: e.nivel }, `semilla ${semilla}, ancho ${ancho}`);
	}
});

test('verificar: lo que se anota es poco (unos cruces por segundo)', () => {
	const { eventos, segundos } = partida(7);
	assert.ok(eventos.length / segundos < 4, `${eventos.length} eventos en ${segundos} s`);
	assert.ok(JSON.stringify(eventos).length < 40 * 1024);
});

test('verificar: el puntaje nunca pasa el máximo del nivel', () => {
	for (let semilla = 1; semilla <= 40; semilla++) {
		const { e } = partida(semilla, semilla % 2 ? 360 : 600);
		assert.ok(e.gramos <= puntajeMaximo(e.nivel), `semilla ${semilla}: ${e.gramos} g en el nivel ${e.nivel}`);
	}
});

test('verificar: rechaza partidas tocadas', () => {
	const semilla = 9;
	const { eventos, segundos } = partida(semilla);
	const cruces = eventos.filter((ev) => ev[0] === 'c');
	assert.ok(cruces.length > 20);
	const rechaza = (ev, motivo, real) => assert.ok('error' in verificar(semilla, ev, real), motivo);

	rechaza([['f', 10]], 'sin ancho');
	rechaza([['a', 1000], ...eventos.slice(1)], 'ancho fuera de rango');
	rechaza([['a', MUNDO.ancho + 120], ...eventos.slice(1)], 'otro ancho: las sueltas no coinciden');
	rechaza(eventos.slice(0, -1), 'sin final');
	rechaza([...eventos.slice(0, -1), ['c', eventos.at(-1)[1] + 10, 100], eventos.at(-1)], 'eventos después del final');
	rechaza(eventos, 'dura más que el tiempo real', segundos - 10);

	const sinUno = copiar(eventos);
	sinUno.splice(5, 1);
	rechaza(sinUno, 'falta un cruce');

	const corrido = copiar(eventos);
	corrido[5][1] += 1;
	rechaza(corrido, 'un cruce en un paso en que no cruza nada');

	const teletransporte = copiar(eventos);
	const i = teletransporte.findIndex((ev, j) => j > 1 && ev[0] === 'c' && teletransporte[j - 1][0] === 'c' && ev[1] - teletransporte[j - 1][1] < 30);
	assert.ok(i > 0);
	teletransporte[i][2] = teletransporte[i - 1][2] > MUNDO.ancho / 2 ? BOLSO.ancho / 2 : MUNDO.ancho - BOLSO.ancho / 2;
	rechaza(teletransporte, 'Kiribiki más rápido que su velocidad máxima');

	const afuera = copiar(eventos);
	afuera[3][2] = -50;
	rechaza(afuera, 'Kiribiki fuera del tambo');
});

test('verificar: esquivar de mentira lo que lo manchó no sirve (la partida no termina donde dice)', () => {
	const semilla = 12;
	const { e, eventos } = partida(semilla);
	// Corre a Kiribiki en el último cruce (el que lo dejó sin vidas), sin pasarse de la velocidad máxima
	const trucho = copiar(eventos);
	const ultimo = trucho.at(-2);
	const antes = trucho.at(-3);
	const margen = KIRIBIKI.velocidadMax * (ultimo[1] - antes[1]) * PASO;
	ultimo[2] = Math.max(BOLSO.ancho / 2, Math.min(e.ancho - BOLSO.ancho / 2, antes[2] + (ultimo[2] > antes[2] ? -1 : 1) * Math.min(margen, 60)));
	const r = verificar(semilla, trucho);
	assert.ok('error' in r, JSON.stringify(r));
});

test('verificar: cuesta poco aunque la partida sea larga', () => {
	const { eventos } = partida(5, 600);
	verificar(5, eventos);
	const t = performance.now();
	for (let i = 0; i < 10; i++) verificar(5, eventos);
	const ms = (performance.now() - t) / 10;
	assert.ok(ms < 20, `${ms.toFixed(1)} ms`);
});
