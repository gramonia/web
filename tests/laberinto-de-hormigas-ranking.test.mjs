// La verificación de las partidas del ranking (verificar-partida.js): las partidas jugadas de verdad con el modelo
// pasan, y las inventadas que atraviesan paredes, corren o duran más que el tiempo real no.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar } from '../public/jugar/laberinto-de-hormigas/reglas.js';
import { armarLaberinto, armarGrilla, caminoSigiloso, semillaDeNivel, puedePasar, vecina, distancias, celdaDe, NOMBRES } from '../public/jugar/laberinto-de-hormigas/laberinto.js';
import { verificarInfinito, verificarDia, EVENTOS_MAX } from '../public/jugar/laberinto-de-hormigas/verificar-partida.js';
import { ATRAPADA, NIVEL_DEL_DIA } from '../public/jugar/laberinto-de-hormigas/config.js';

// Avanza un paso anotando lo mismo que principal.js
function paso(e, eventos) {
	const pasa = avanzar(e);
	if (pasa.llega >= 0) eventos.push(['c', e.pasos, pasa.llega]);
	if (pasa.atrapado) eventos.push(['a', e.pasos]);
	return pasa;
}

// Cruza el laberinto en que está con el camino sigiloso (recién empezado o recién vuelto al inicio)
function cruzar(e, eventos) {
	const nivel = e.nivel, pasados = e.pasados;
	for (const orden of caminoSigiloso(e.lab, e.lab.hormigas)) {
		controlar(e, orden);
		for (let k = 0; k < 30; k++) {
			paso(e, eventos);
			if (e.pasados > pasados || e.nivel !== nivel || e.terminado) return;
		}
	}
	assert.fail('el camino sigiloso no llegó');
}

// Va hacia la primera hormiga por el camino más corto, hasta que lo atrapen
function hacerseAtrapar(e, eventos) {
	const atrapadas = e.atrapadas;
	for (let k = 0; k < 100000 && e.atrapadas === atrapadas; k++) {
		if (e.tomas.avance === 0 && e.atrapada === 0) {
			const d = distancias(e.lab, celdaDe(e.hormigas[0]));
			const aqui = e.tomas.desde;
			const opciones = NOMBRES.filter((x) => puedePasar(e.lab, aqui, x) && vecina(e.lab, aqui, x) !== e.lab.salida);
			controlar(e, opciones.reduce((a, x) => (d[vecina(e.lab, aqui, x)] < d[vecina(e.lab, aqui, a)] ? x : a)) ?? 'parar');
		}
		paso(e, eventos);
	}
	assert.equal(e.atrapadas, atrapadas + 1, 'no lo atraparon');
	while (e.atrapada > 0) paso(e, eventos);
}

const segundos = (e) => e.pasos / 120;

test('las paredes, la entrada y la salida de armarGrilla son las de armarLaberinto', () => {
	for (let nivel = 0; nivel < 25; nivel++) {
		const s = semillaDeNivel(31337, nivel);
		const a = armarLaberinto(s, nivel), { lab: b } = armarGrilla(s, nivel);
		assert.deepEqual([...b.paredes], [...a.paredes]);
		assert.equal(b.entrada, a.entrada);
		assert.equal(b.salida, a.salida);
	}
});

test('una partida del infinito jugada de verdad pasa y da los laberintos y los segundos', () => {
	const e = nuevoEstado({ semilla: 4242 });
	const eventos = [];
	for (let n = 0; n < 6; n++) cruzar(e, eventos);
	while (!e.terminado) hacerseAtrapar(e, eventos);
	assert.equal(e.pasados, 6);
	const r = verificarInfinito({ semilla: 4242, nivelInicial: 0, eventos, segundosReales: segundos(e) + 1 });
	assert.deepEqual(r, { puntaje: 6, nivel: Math.floor(e.pasos / 120) });
	// Con otra semilla son otros laberintos: no pasa
	assert.ok('error' in verificarInfinito({ semilla: 4243, nivelInicial: 0, eventos, segundosReales: 1e6 }));
});

test('una partida del día jugada de verdad, con atrapadas, pasa y da el tiempo', () => {
	const e = nuevoEstado({ modo: 'dia', fecha: '2026-12-21' });
	const eventos = [];
	hacerseAtrapar(e, eventos);
	hacerseAtrapar(e, eventos);
	cruzar(e, eventos);
	assert.ok(e.terminado && e.ganado);
	const r = verificarDia({ semilla: e.semilla, nivelInicial: 0, eventos, segundosReales: segundos(e) });
	assert.deepEqual(r, { puntaje: e.pasos, nivel: 2 });
});

test('las partidas inventadas no pasan', () => {
	const e = nuevoEstado({ modo: 'dia', fecha: '2026-12-22' });
	const eventos = [];
	cruzar(e, eventos);
	const ok = { semilla: e.semilla, nivelInicial: 0, segundosReales: segundos(e) };
	assert.ok(!('error' in verificarDia({ ...ok, eventos })));
	const rechaza = (lista, por) => assert.match(verificarDia({ ...ok, eventos: lista }).error ?? '', por);
	// Más rápido que Tomás
	rechaza(eventos.map(([t, p, c]) => [t, Math.floor(p / 2), c]), /rápido/);
	// Saltando una casilla
	rechaza([...eventos.slice(0, 2), ...eventos.slice(3)], /pared/);
	// De la entrada derecho a la salida
	const { lab } = armarGrilla(e.semilla, NIVEL_DEL_DIA);
	rechaza([['c', 30, lab.salida]], /pared/);
	// Sin llegar a la salida, con cosas después del final o desconocidas
	rechaza(eventos.slice(0, -1), /no terminó/);
	rechaza([...eventos, ['a', e.pasos + 1]], /después del final/);
	rechaza([['x', 1], ...eventos], /desconocido/);
	rechaza([['c', 'diez', 3]], /inválido/);
	// Más larga que el tiempo real desde que el servidor la abrió
	assert.match(verificarDia({ ...ok, eventos, segundosReales: segundos(e) - 10 }).error, /tiempo real/);
	// Después de una atrapada, de vuelta en la entrada y quieto un rato
	const conAtrapada = [['a', 5], ...eventos.map(([t, p, c]) => [t, p + 5 + ATRAPADA.pasos, c])];
	assert.ok(!('error' in verificarDia({ ...ok, eventos: conAtrapada, segundosReales: 1e6 })));
	assert.match(verificarDia({ ...ok, eventos: [['a', 5], ...eventos.map(([t, p, c]) => [t, p + 5, c])], segundosReales: 1e6 }).error, /rápido/);
	assert.ok('error' in verificarDia({ ...ok, nivelInicial: 3, eventos }));
	assert.ok('error' in verificarDia({ ...ok, eventos: Array(EVENTOS_MAX + 1).fill(['a', 1]) }));
});

test('el infinito tiene que terminar con la última atrapada', () => {
	const e = nuevoEstado({ semilla: 77 });
	const eventos = [];
	cruzar(e, eventos);
	assert.match(verificarInfinito({ semilla: 77, nivelInicial: 0, eventos, segundosReales: 1e6 }).error, /no terminó/);
});

test('verificar una partida larga del infinito es barato (el Worker gratis tiene 10 ms de CPU)', () => {
	const e = nuevoEstado({ semilla: 9 });
	const eventos = [];
	for (let n = 0; n < 30; n++) cruzar(e, eventos);
	while (!e.terminado) hacerseAtrapar(e, eventos);
	const datos = { semilla: 9, nivelInicial: 0, eventos, segundosReales: 1e6 };
	verificarInfinito(datos);
	const t = performance.now();
	for (let k = 0; k < 5; k++) assert.equal(verificarInfinito(datos).puntaje, 30);
	// Sola tarda 1 a 3 ms; holgado para que no falle con la máquina cargada
	assert.ok((performance.now() - t) / 5 < 25, 'tarda demasiado');
});
