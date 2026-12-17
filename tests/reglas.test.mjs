import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	nuevoEstado, tomarObjeto, perderCorazon, pasarDeNivel, premiosPorPuntos, empezarVuelo, sumarFlores,
	diaDeVuelo, faseDelCielo, escenarioDeVuelo, nivelAlcanzado, velocidadActualDeVuelo,
} from '../public/jugar/caperucita/reglas.js';
import { PUNTOS, BONUS, VIDAS, VUELO, floresPorFase, floresHastaElDia, diaConFlores } from '../public/jugar/caperucita/config.js';

const flor = (color) => ({ tipo: 'flor', color });
const ROJO = 0, AMARILLO = 2;

test('la flor del color buscado suma a la meta; las otras, solo puntos', () => {
	const e = nuevoEstado(1);
	tomarObjeto(e, flor(ROJO));
	tomarObjeto(e, flor(AMARILLO));
	assert.equal(e.contador, 1);
	assert.equal(e.puntos, PUNTOS.objetivo + PUNTOS.otraFlor);
});

test('la tela que quedó adelante al pasar el tutorial solo suma puntos', () => {
	const e = nuevoEstado(1);
	tomarObjeto(e, { tipo: 'tela' });
	assert.equal(e.contador, 0);
	assert.equal(e.puntos, PUNTOS.tela);
});

test('con la flor de fuego todo vale doble', () => {
	const e = nuevoEstado(1);
	tomarObjeto(e, flor(ROJO), 2);
	assert.equal(e.contador, 2);
	assert.equal(e.puntos, PUNTOS.objetivo * 2);
});

test('racha: cada 25 flores seguidas sin perder un corazón, +50', () => {
	const e = nuevoEstado(1);
	for (let i = 0; i < BONUS.cadaFlores - 1; i++) tomarObjeto(e, flor(AMARILLO));
	assert.equal(e.puntos, (BONUS.cadaFlores - 1) * PUNTOS.otraFlor);
	assert.ok(tomarObjeto(e, flor(AMARILLO)).racha);
	assert.equal(e.puntos, BONUS.cadaFlores * PUNTOS.otraFlor + BONUS.racha);
	for (let i = 0; i < BONUS.cadaFlores; i++) tomarObjeto(e, flor(AMARILLO));
	assert.equal(e.puntos, 2 * (BONUS.cadaFlores * PUNTOS.otraFlor + BONUS.racha));
});

test('perder un corazón corta la racha', () => {
	const e = nuevoEstado(1);
	for (let i = 0; i < BONUS.cadaFlores - 1; i++) tomarObjeto(e, flor(AMARILLO));
	perderCorazon(e);
	tomarObjeto(e, flor(AMARILLO));
	assert.equal(e.puntos, BONUS.cadaFlores * PUNTOS.otraFlor);
});

test('pasar un nivel sin perder corazones da +250; con uno perdido, nada; el siguiente vuelve a contar', () => {
	const e = nuevoEstado(1);
	assert.equal(pasarDeNivel(e), true);
	assert.equal(e.puntos, BONUS.nivelSinDano);
	assert.equal(e.nivel, 2);
	perderCorazon(e);
	assert.equal(pasarDeNivel(e), false);
	assert.equal(e.puntos, BONUS.nivelSinDano);
	assert.equal(pasarDeNivel(e), true);
	assert.equal(e.puntos, 2 * BONUS.nivelSinDano);
});

test('cada 2000 puntos, una vida si le faltan', () => {
	const e = nuevoEstado(2);
	e.puntos = PUNTOS.vidaCada - PUNTOS.objetivo;
	tomarObjeto(e, flor(1));
	const premios = premiosPorPuntos(e, true);
	assert.equal(e.vidas, VIDAS.inicio + 1);
	assert.deepEqual(premios, [{ vida: true, marca: PUNTOS.vidaCada }]);
});

test('cada 2000 puntos con todas las vidas: +20 flores a la meta', () => {
	const e = nuevoEstado(2);
	e.vidas = VIDAS.max;
	e.puntos = PUNTOS.vidaCada - PUNTOS.objetivo;
	tomarObjeto(e, flor(1));
	const premios = premiosPorPuntos(e, true);
	assert.equal(e.vidas, VIDAS.max);
	assert.equal(e.contador, 1 + PUNTOS.bonusCorazon);
	assert.deepEqual(premios, [{ flores: PUNTOS.bonusCorazon, marca: PUNTOS.vidaCada }]);
});

test('en el tramo final, el premio con todas las vidas son puntos', () => {
	const e = nuevoEstado(8);
	e.vidas = VIDAS.max;
	e.puntos = PUNTOS.vidaCada - PUNTOS.otraFlor;
	tomarObjeto(e, flor(AMARILLO));
	premiosPorPuntos(e, true);
	assert.equal(e.puntos, PUNTOS.vidaCada + PUNTOS.bonusCorazon * 10);
});

test('un corazón con todas las vidas da el mismo premio que los puntos', () => {
	const e = nuevoEstado(3);
	e.vidas = VIDAS.max;
	const r = tomarObjeto(e, { tipo: 'corazon' });
	assert.deepEqual(r.bonusCorazon, { flores: PUNTOS.bonusCorazon });
	assert.equal(e.contador, PUNTOS.bonusCorazon);
});

test('los 2000 que se pasan fuera de juego no se cobran después', () => {
	const e = nuevoEstado(2);
	e.puntos = PUNTOS.vidaCada + 500;
	premiosPorPuntos(e, false);
	assert.deepEqual(premiosPorPuntos(e, true), []);
	assert.equal(e.vidas, VIDAS.inicio);
});

test('partida perfecta: desde el tutorial hasta la pluma sin perder corazones, +1500', () => {
	const e = nuevoEstado(0);
	e.nivel = 8;
	const r = tomarObjeto(e, { tipo: 'pluma' });
	assert.ok(r.perfecta && r.bonusNivel);
	assert.equal(e.puntos, PUNTOS.pluma + BONUS.nivelSinDano + BONUS.partidaPerfecta);
});

test('sin empezar en el tutorial no hay partida perfecta', () => {
	const e = nuevoEstado(5);
	e.nivel = 8;
	assert.ok(!tomarObjeto(e, { tipo: 'pluma' }).perfecta);
});

test('un corazón perdido en cualquier nivel quita la partida perfecta, no el bonus del tramo final', () => {
	const e = nuevoEstado(0);
	perderCorazon(e);
	pasarDeNivel(e);
	e.nivel = 8;
	const r = tomarObjeto(e, { tipo: 'pluma' });
	assert.ok(!r.perfecta && r.bonusNivel);
});

test('en el vuelo cuentan todas las flores y el primer día cada 150 cambia el cielo', () => {
	const e = nuevoEstado(8);
	tomarObjeto(e, { tipo: 'pluma' });
	empezarVuelo(e);
	for (let i = 0; i < 149; i++) tomarObjeto(e, flor(i % 7));
	assert.equal(faseDelCielo(e), 0);
	tomarObjeto(e, flor(AMARILLO));
	assert.equal(faseDelCielo(e), 1);
	assert.equal(e.contador, 0);
	assert.equal(e.puntos, PUNTOS.pluma + BONUS.nivelSinDano + 150 * PUNTOS.objetivo + Math.floor(150 / BONUS.cadaFlores) * BONUS.racha);
});

test('cada momento del día pide 150 flores el día 1, y 25 más por cada día siguiente', () => {
	assert.deepEqual([1, 2, 3, 4].map(floresPorFase), [150, 175, 200, 225]);
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	for (let dia = 1; dia <= 4; dia++) {
		for (let fase = 0; fase < VUELO.fases.length; fase++) {
			assert.equal(diaDeVuelo(e), dia);
			assert.equal(faseDelCielo(e), fase);
			sumarFlores(e, floresPorFase(dia) - 1);
			assert.equal(faseDelCielo(e), fase, 'falta una flor');
			sumarFlores(e, 1);
		}
	}
	assert.equal(diaDeVuelo(e), 5);
});

test('flores hasta terminar un día y día según las flores', () => {
	assert.equal(floresHastaElDia(1), 450);
	assert.equal(floresHastaElDia(2), 450 + 525);
	assert.equal(diaConFlores(0), 1);
	assert.equal(diaConFlores(449), 1);
	assert.equal(diaConFlores(450), 2);
	assert.equal(diaConFlores(975), 3);
});

test('día, tarde y noche: al amanecer suma un día', () => {
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	const fases = VUELO.fases.length;
	assert.equal(diaDeVuelo(e), 1);
	sumarFlores(e, floresPorFase(1) * (fases - 1));
	assert.equal(diaDeVuelo(e), 1);
	assert.equal(faseDelCielo(e), fases - 1);
	sumarFlores(e, floresPorFase(1));
	assert.equal(diaDeVuelo(e), 2);
	assert.equal(faseDelCielo(e), 0);
});

test('los escenarios cambian cada 2 días, en ronda', () => {
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	const porDia = [];
	const dias = VUELO.diasPorEscenario * VUELO.escenarios.length + 1;
	for (let d = 1; d <= dias; d++) {
		porDia.push(escenarioDeVuelo(e));
		sumarFlores(e, floresPorFase(d) * VUELO.fases.length);
	}
	const esperado = Array.from({ length: dias }, (_, i) => Math.floor(i / VUELO.diasPorEscenario) % VUELO.escenarios.length);
	assert.deepEqual(porDia, esperado);
});

test('la velocidad del vuelo sube 100 con cada escenario nuevo, también al repetir la ronda, hasta el tope', () => {
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	const velocidades = [];
	for (let i = 0; i < 12; i++) {
		velocidades.push(velocidadActualDeVuelo(e));
		const floresPorEscenario = floresHastaElDia((i + 1) * VUELO.diasPorEscenario) - floresHastaElDia(i * VUELO.diasPorEscenario);
		sumarFlores(e, floresPorEscenario - 1);
		assert.equal(velocidadActualDeVuelo(e), velocidades.at(-1), 'no cambia en medio del escenario');
		sumarFlores(e, 1);
	}
	const esperado = velocidades.map((_, i) => Math.min(VUELO.maxima, VUELO.velocidad + VUELO.porEscenario * i));
	assert.deepEqual(velocidades, esperado);
	assert.equal(velocidades.at(-1), VUELO.maxima);
});

test('nivel para el ranking: tramo final 8, pluma 9, volando 9 + (día − 1)', () => {
	const e = nuevoEstado(8);
	assert.equal(nivelAlcanzado(e), 8);
	tomarObjeto(e, { tipo: 'pluma' });
	assert.equal(nivelAlcanzado(e), VUELO.nivel);
	empezarVuelo(e);
	assert.equal(nivelAlcanzado(e), 9);
	sumarFlores(e, floresHastaElDia(2));
	assert.equal(nivelAlcanzado(e), 11);
});

test('en el vuelo, el premio por puntos con todas las vidas son flores para el cielo', () => {
	const e = nuevoEstado(VUELO.nivel);
	empezarVuelo(e);
	e.vidas = VIDAS.max;
	e.puntos = PUNTOS.vidaCada - PUNTOS.objetivo;
	tomarObjeto(e, flor(AMARILLO));
	premiosPorPuntos(e, true);
	assert.equal(e.contador, 1 + PUNTOS.bonusCorazon);
});
