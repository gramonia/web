import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificarPartida, EVENTOS_MAX } from '../public/jugar/caperucita/verificar-partida.js';
import { nuevoEstado, tomarObjeto, perderCorazon, premiosPorPuntos, nivelAlcanzado } from '../public/jugar/caperucita/reglas.js';
import { Mundo } from '../public/jugar/caperucita/mundo.js';
import { PUNTOS, BONUS, VUELO } from '../public/jugar/caperucita/config.js';
import { correr, volar, segundos } from './jugadores.mjs';

const verificar = (semilla, nivelInicial, eventos, paso, extra = {}) =>
	verificarPartida({ semilla, nivelInicial, eventos, segundosReales: segundos(paso) + 1, ...extra });

const rechaza = (r, motivo) => {
	assert.ok('error' in r, `tendría que rechazarse, pero dio ${JSON.stringify(r)}`);
	if (motivo) assert.match(r.error, motivo);
};

test('una partida completa, del tutorial a la pluma, se acepta y llega al nivel 9', () => {
	const r = correr(12345);
	assert.ok(r.pluma);
	const v = verificar(12345, 0, r.eventos, r.paso);
	assert.equal(v.nivel, VUELO.nivel);
	assert.ok(v.puntaje > PUNTOS.pluma + BONUS.partidaPerfecta);
});

test('el mismo mundo sale igual con cualquier ancho de pantalla', () => {
	const angosta = correr(555, { ancho: 430, hastaNivel: 3 });
	const ancha = correr(555, { ancho: 1472, hastaNivel: 3 });
	assert.deepEqual(angosta.eventos, ancha.eventos);
});

test('al pasar de nivel se pueden agarrar las flores que ya estaban adelante, pero no las descartadas', () => {
	const r = correr(31, { hastaNivel: 2 });
	const i = r.eventos.findIndex((e) => e[0] === 'n');
	const [, paso, x] = r.eventos[i];
	// Un mundo igual al del juego hasta el cambio de nivel, generado de más (pantalla muy ancha)
	const m = new Mundo({ nivel: 0, semilla: 31 });
	m.generarHasta(x + 2600);
	const delTutorial = m.objetos.filter((o) => o.x > x + 50);
	const corte = new Mundo({ nivel: 0, semilla: 31 });
	corte.generarHasta(x);
	const c = corte.pasarANivel(1, x);
	const queda = delTutorial.find((o) => o.x < c);
	const descartado = delTutorial.find((o) => o.x >= c);
	const previos = r.eventos.slice(0, i + 1);
	const llegada = (o) => paso + Math.ceil(((o.x - x) / 230) * 120);
	const ok = verificar(31, 0, [...previos, ['o', llegada(queda), queda.id]], llegada(queda));
	assert.ok(!('error' in ok), ok.error);
	rechaza(verificar(31, 0, [...previos, ['o', llegada(descartado), descartado.id]], llegada(descartado)), /no existe/);
});

test('se puede empezar en cualquier nivel guardado', () => {
	for (const nivelInicial of [1, 5, 8]) {
		const r = correr(42, { nivelInicial, hastaNivel: Math.min(8, nivelInicial + 1) });
		const v = verificar(42, nivelInicial, r.eventos, r.paso);
		assert.ok(!('error' in v), `desde el nivel ${nivelInicial}: ${v.error}`);
	}
});

test('perder un corazón cuesta la partida perfecta, el bonus del nivel y la racha', () => {
	const r = correr(2024);
	const perfecta = verificar(2024, 0, r.eventos, r.paso);
	const paso = r.eventos[29][1];
	const conDano = verificar(2024, 0, [...r.eventos.slice(0, 30), ['d', paso], ...r.eventos.slice(30)], r.paso);
	assert.ok(perfecta.puntaje - conDano.puntaje >= BONUS.partidaPerfecta + BONUS.nivelSinDano);
});

test('trampas en una partida corriendo', async (t) => {
	const base = correr(99, { hastaNivel: 2 });
	const intento = (eventos, extra) => verificar(99, 0, eventos, base.paso, extra);
	assert.ok(!('error' in intento(base.eventos)));

	await t.test('otra semilla', () => rechaza(intento(base.eventos, { semilla: 100 })));
	await t.test('objeto repetido', () =>
		rechaza(intento([...base.eventos.slice(0, 5), base.eventos[4], ...base.eventos.slice(5)]), /repetido/));
	await t.test('correr más rápido de lo posible', () =>
		rechaza(intento(base.eventos.map((e) => [e[0], Math.floor(e[1] / 2), ...e.slice(2)]))));
	await t.test('objeto inventado', () => rechaza(intento([...base.eventos, ['o', base.paso, 2e6 + 999999]]), /no existe/));
	await t.test('cambio de nivel sin la meta', () => rechaza(intento([['n', 10, 5]]), /meta/));
	await t.test('más tiempo de juego que tiempo real', () =>
		rechaza(intento(base.eventos, { segundosReales: segundos(base.paso) / 2 }), /tiempo real/));
	await t.test('todo doble sin flor de fuego', () =>
		rechaza(intento(base.eventos.map((e) => (e[0] === 'o' ? ['o', e[1], e[2], 2] : e))), /fuego/));
	await t.test('eventos después de quedarse sin corazones', () => {
		const [o] = base.eventos;
		rechaza(intento([['d', 1], ['d', 2], ['d', 3], o]));
	});
	await t.test('demasiados eventos', () =>
		rechaza(intento(Array.from({ length: EVENTOS_MAX + 1 }, (_, i) => ['d', i]))));
});

// El puntaje esperado de un vuelo: las reglas aplicadas a los mismos eventos, como hace el juego
function puntajeDelJuego(semilla, eventos, distancia) {
	const m = new Mundo({ nivel: VUELO.nivel, semilla });
	const porId = new Map();
	m.alCrear = (o) => porId.set(o.id, o);
	m.generarHasta(distancia + 2000);
	const e = nuevoEstado(VUELO.nivel);
	for (const ev of eventos) {
		if (ev[0] === 'o') {
			tomarObjeto(e, porId.get(ev[2]));
			premiosPorPuntos(e, true);
		} else perderCorazon(e);
	}
	return { puntaje: e.puntos, nivel: nivelAlcanzado(e) };
}

test('un vuelo largo, que cambia de velocidad, da en el servidor el mismo puntaje y día que en el juego', () => {
	const distancia = 300000;
	const r = volar(1, { distancia });
	assert.ok(r.velocidadMaxima > VUELO.velocidad, 'tendría que llegar a otro escenario');
	const v = verificar(1, VUELO.nivel, r.eventos, r.paso);
	assert.deepEqual(v, puntajeDelJuego(1, r.eventos, distancia));
});

test('trampas en el vuelo', async (t) => {
	const base = volar(11, { distancia: 40000 });
	const intento = (eventos, extra) => verificar(11, VUELO.nivel, eventos, base.paso, extra);
	assert.ok(!('error' in intento(base.eventos)));

	await t.test('volar más rápido', () => rechaza(intento(base.eventos.map((e) => [e[0], Math.floor(e[1] * 0.8), ...e.slice(2)]))));
	await t.test('otra semilla', () => rechaza(intento(base.eventos, { semilla: 12 })));
	await t.test('flor repetida', () => rechaza(intento([...base.eventos.slice(0, 10), base.eventos[9], ...base.eventos.slice(10)])));
	await t.test('volver a despegar', () => rechaza(intento([...base.eventos, ['n', base.paso, 100]])));
});
