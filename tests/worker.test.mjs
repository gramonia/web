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

// Una base de mentira que anota cada consulta con sus valores
function baseQueAnota(resultados = []) {
	const consultas = [];
	const sentencia = (sql) => ({
		sql,
		bind: (...valores) => {
			consultas.push({ sql, valores });
			return { all: async () => ({ results: resultados }), run: async () => ({}), first: async () => null };
		},
	});
	return { consultas, DB: { prepare: sentencia, batch: async () => [] } };
}

test('el ranking del laberinto del día muestra solo el de hoy (en Argentina), del más rápido al más lento', async () => {
	const { fechaArgentina } = await import('../public/jugar/laberinto-de-hormigas/reglas.js');
	const { consultas, DB } = baseQueAnota([{ apodo: 'Hada Veloz', puntaje: 9000, nivel: 2 }]);
	const r = await worker.fetch(new Request('https://gramonia.com.ar/api/puntajes?juego=laberinto-de-hormigas-dia'), { ...env, DB });
	const datos = await r.json();
	assert.equal(datos.dia, fechaArgentina(Date.now()));
	assert.match(consultas[0].sql, /dia IS \?3 ORDER BY puntaje ASC/);
	assert.equal(consultas[0].valores[2], datos.dia);
});

test('el ranking del infinito: más laberintos primero y, a igual cantidad, menos tiempo; los demás juegos sin día', async () => {
	const { consultas, DB } = baseQueAnota();
	await worker.fetch(new Request('https://gramonia.com.ar/api/puntajes?juego=laberinto-de-hormigas'), { ...env, DB });
	await worker.fetch(new Request('https://gramonia.com.ar/api/puntajes?juego=caperucita'), { ...env, DB });
	assert.match(consultas[0].sql, /ORDER BY puntaje DESC, nivel ASC, id ASC/);
	assert.equal(consultas[0].valores[2], null);
	assert.match(consultas[1].sql, /ORDER BY puntaje DESC, id ASC/);
	assert.equal(consultas[1].valores[2], null);
});

test('una partida del laberinto del día viene con el día y la semilla del día, igual para todos', async () => {
	const { semillaDelDia, fechaArgentina } = await import('../public/jugar/laberinto-de-hormigas/reglas.js');
	const { DB } = baseQueAnota();
	const abrir = async () =>
		(await worker.fetch(
			new Request('https://gramonia.com.ar/api/partidas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego: 'laberinto-de-hormigas-dia' }) }),
			{ ...env, DB },
		)).json();
	const a = await abrir(), b = await abrir();
	assert.equal(a.dia, fechaArgentina(Date.now()));
	assert.equal(a.semilla, semillaDelDia(a.dia));
	assert.equal(b.semilla, a.semilla);
	assert.notEqual(b.partida, a.partida);
});
