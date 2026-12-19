// El Worker importa módulos de public/jugar/ (apodos, verificación de partidas). Si un import se rompe al mover
// archivos, el ranking se cae en producción: este test carga el Worker de verdad y le hace pedidos simples.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.ts';

const filas = [
	{ apodo: 'Hada Veloz', puntaje: 900, nivel: 3 },
	{ apodo: 'Lobo Azul', puntaje: 500, nivel: 1 },
];
const env = {
	ASSETS: { fetch: async () => new Response('asset') },
	DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: filas }) }) }) },
};
const pedir = (ruta, init) => worker.fetch(new Request(`https://gramonia.com.ar${ruta}`, init), env);

test('lo que no es /api/ va a los archivos estáticos', async () => {
	assert.equal(await (await pedir('/jugar/caperucita/')).text(), 'asset');
});

test('el top de un juego con ranking sale ordenado y con posiciones', async () => {
	const r = await pedir('/api/puntajes?juego=caperucita');
	assert.equal(r.status, 200);
	const datos = await r.json();
	assert.deepEqual(datos.puntajes.map((p) => [p.posicion, p.apodo]), [[1, 'Hada Veloz'], [2, 'Lobo Azul']]);
});

test('un juego sin ranking da error claro', async () => {
	const r = await pedir('/api/puntajes?juego=no-existe');
	assert.equal(r.status, 400);
	assert.equal((await r.json()).error, 'juego_invalido');
});

test('un POST con apodo feo se rechaza con el mismo validador que usa el juego', async () => {
	const r = await pedir('/api/puntajes', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ juego: 'caperucita', partida: '00000000-0000-4000-8000-000000000000', nivelInicial: 0, eventos: [{}], apodo: 'a1', token: 'x' }),
	});
	assert.equal(r.status, 400);
	assert.equal((await r.json()).error, 'apodo_invalido');
});
