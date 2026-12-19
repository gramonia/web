// Tests del modelo de El laberinto de las hormigas (public/jugar/laberinto-de-hormigas/reglas.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, elegirDireccion, generarLaberinto, distancias, puedePasar, dondeEsta, dondeSigue, DIRECCIONES } from '../public/jugar/laberinto-de-hormigas/reglas.js';
import { PASO, JUGADOR } from '../public/jugar/laberinto-de-hormigas/config.js';
import { generadorDeSemilla } from '../public/jugar/comun/azar.js';

const cerca = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Sigue el camino más corto a la salida; espera si una hormiga está en la próxima celda o está por entrar
const salidor = (e) => {
	const d = distancias(e.lab, e.salida.x, e.salida.y);
	const { x, y } = e.jugador;
	const [dir] = Object.entries(DIRECCIONES).find(([nombre, { dx, dy }]) => puedePasar(e.lab, x, y, nombre) && d[(y + dy) * e.lab.n + x + dx] === d[y * e.lab.n + x] - 1) ?? [null];
	if (!dir) return null;
	const proxima = { x: x + DIRECCIONES[dir].dx, y: y + DIRECCIONES[dir].dy };
	const peligro = (h) => cerca(dondeEsta(h), proxima) === 0 || (cerca(dondeSigue(h), proxima) === 0 && h.espera < JUGADOR.paso * 2);
	return e.hormigas.some(peligro) ? null : dir;
};

function jugar(semilla, segundos, decidir = () => null) {
	const e = nuevoEstado({ semilla });
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		elegirDireccion(e, decidir(e));
		avanzar(e, PASO);
	}
	return e;
}

test('el laberinto es perfecto: se llega a todas las celdas y hay un solo camino', () => {
	for (const n of [6, 9, 14]) {
		const lab = generarLaberinto(generadorDeSemilla(n), n);
		const d = distancias(lab, 0, 0);
		assert.ok(d.every((x) => x >= 0), `n=${n}: hay celdas sin llegar`);
		let aberturas = 0;
		for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const dir of ['derecha', 'abajo']) if (puedePasar(lab, x, y, dir)) aberturas++;
		assert.equal(aberturas, n * n - 1, 'un árbol tiene n² − 1 pasos');
	}
});

test('las paredes coinciden de los dos lados', () => {
	const lab = generarLaberinto(generadorDeSemilla(3), 8);
	for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) assert.equal(puedePasar(lab, x, y, 'derecha'), puedePasar(lab, x + 1, y, 'izquierda'));
});

test('con la misma semilla sale el mismo laberinto y la misma partida', () => {
	const a = jugar(42, 60, salidor);
	const b = jugar(42, 60, salidor);
	assert.deepEqual([...a.lab.paredes], [...b.lab.paredes]);
	assert.equal(a.nivel, b.nivel);
	assert.equal(a.vidas.quedan, b.vidas.quedan);
});

test('siguiendo el camino y esquivando hormigas se pasan laberintos', () => {
	for (const semilla of [1, 2, 3]) {
		const e = jugar(semilla, 90, salidor);
		assert.ok(e.nivel >= 3, `semilla ${semilla}: nivel ${e.nivel}`);
	}
});

test('las hormigas van y vienen sin salirse de su pasillo', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.nivel = 4;
	for (let i = 0; i < 2000; i++) {
		avanzar(e, PASO);
		e.invulnerable = 10;
		for (const h of e.hormigas) assert.ok(h.i >= 0 && h.i < h.camino.length);
	}
});

test('una hormiga en la misma celda cuesta una vida y manda a la entrada', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.jugador = { ...dondeEsta(e.hormigas[0]) };
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.golpe, true);
	assert.equal(e.vidas.quedan, 2);
	assert.deepEqual(e.jugador, { x: 0, y: 0 });
});

test('las hormigas no patrullan cerca de la entrada ni de la salida, ni tapan el camino', () => {
	for (const semilla of [1, 2, 3, 4, 5]) {
		const e = nuevoEstado({ semilla });
		e.nivel = 7;
		e.jugador = { ...e.salida };
		avanzar(e, PASO);
		const n = e.lab.n;
		const lejos = distancias(e.lab, 0, 0);
		const deLaSalida = distancias(e.lab, n - 1, n - 1);
		for (const h of e.hormigas) for (const c of h.camino) {
			assert.ok(lejos[c.y * n + c.x] >= 4, 'cerca de la entrada');
			assert.ok(deLaSalida[c.y * n + c.x] >= 2, 'cerca de la salida');
		}
		const largo = lejos[n * n - 1];
		for (const h of e.hormigas) assert.ok(h.camino.filter((c) => lejos[c.y * n + c.x] + deLaSalida[c.y * n + c.x] === largo).length <= 1, 'tapa el camino');
	}
});

test('las paredes frenan al jugador', () => {
	const e = nuevoEstado({ semilla: 5 });
	elegirDireccion(e, 'arriba');
	avanzar(e, PASO);
	assert.deepEqual(e.jugador, { x: 0, y: 0 });
});

test('al llegar a la salida hay un laberinto nuevo, más grande', () => {
	const e = nuevoEstado({ semilla: 5 });
	const n = e.lab.n;
	e.jugador = { ...e.salida };
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.salida, true);
	assert.equal(e.nivel, 2);
	assert.equal(e.lab.n, n + 1);
	assert.equal(e.puntos, 10);
});
