import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida, nuevoEncargo, empezarLimpieza, revisar, entregar, perfumar, sePuedeTerminar, productoQueFalta, elegirObjeto, apartar, puedeApartar, alcanzable } from '../public/jugar/keimy/partida.js';
import { OBJETOS } from '../public/jugar/keimy/catalogo.js';
import { MAX_PENDIENTES, HERRAMIENTAS_INICIALES } from '../public/jugar/keimy/config.js';
import { limpiarTodo } from '../public/jugar/keimy/limpieza.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { comprar, sumarPiedras } from '../public/jugar/keimy/tienda.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';

// Atiende el próximo encargo y lo deja terminado de un saque: limpio, armado y arreglado
function atender(partida) {
	const e = nuevoEncargo(partida);
	empezarLimpieza(partida);
	limpiarTodo(e.limpieza);
	for (const p of Object.values(e.limpieza.piezas)) Object.assign(p, { montada: true, arreglos: [], rota: false });
	assert.equal(revisar(partida), 'reluciente');
	return entregar(partida, '2026-12-17');
}

test('al principio llega el teclado: es lo único nuevo que se termina con dedo, trapo y repasador', () => {
	const p = nuevaPartida(5);
	assert.equal(sePuedeTerminar(p, objetoPorId('teclado')), true);
	assert.equal(sePuedeTerminar(p, objetoPorId('telefono')), false);
	assert.equal(sePuedeTerminar(p, objetoPorId('cajita')), false);
	for (let i = 0; i < 5; i++) assert.equal(elegirObjeto(p).id, 'teclado');
	assert.deepEqual(productoQueFalta(p), { id: 'aguaJabon', nombre: 'Agua y jabón', precio: 8 });
});

test('siempre hay al menos un objeto que se termina con las herramientas iniciales', () => {
	const p = nuevaPartida(1);
	assert.deepEqual(p.herramientas, HERRAMIENTAS_INICIALES);
	assert.ok(OBJETOS.filter((o) => o.jugable && o.etapa === 1).some((o) => sePuedeTerminar(p, o)));
});

test('todo lo que llega se puede terminar con lo que hay o con algo que venden los enanitos', () => {
	const p = nuevaPartida(3);
	for (const o of OBJETOS.filter((x) => x.jugable && x.etapa === 1)) assert.equal(alcanzable(p, o), true, o.id);
});

test('con el teclado ya en la estantería llega un objeto nuevo que pide algo de la tienda, y se guarda para después', () => {
	const p = nuevaPartida(5);
	atender(p);
	const e = nuevoEncargo(p);
	assert.notEqual(e.objeto, 'teclado');
	assert.equal(sePuedeTerminar(p, objetoPorId(e.objeto)), false);
	assert.equal(puedeApartar(p), false);
	empezarLimpieza(p);
	assert.ok(apartar(p));
	assert.equal(p.encargo, null);
	assert.deepEqual(p.pendientes.map((x) => x.objeto), [e.objeto]);
	// Con algo esperando, no llega otro objeto imposible: vuelve el teclado
	for (let i = 0; i < 4; i++) assert.equal(atender(p).objeto, 'teclado');
});

test('un encargo guardado vuelve primero apenas se tiene lo que le faltaba, ya empezado', () => {
	const p = nuevaPartida(5);
	atender(p);
	const e = nuevoEncargo(p);
	empezarLimpieza(p);
	const pieza = Object.keys(e.limpieza.piezas)[0];
	const mancha = Object.keys(e.limpieza.piezas[pieza].manchas)[0];
	if (mancha) e.limpieza.piezas[pieza].manchas[mancha][0] = 0;
	apartar(p);
	assert.equal(atender(p).objeto, 'teclado');
	p.herramientas.push('aguaJabon', 'detergente', 'quitamanchas', 'destornillador', 'pegamento', 'jabonPetalos', 'aguaPozo');
	p.repuestos.pantallaRepuesto = 1;
	p.repuestos.cuerdaRepuesto = 1;
	const vuelve = nuevoEncargo(p);
	assert.equal(vuelve.objeto, e.objeto);
	assert.equal(vuelve.fase, 'limpiando');
	assert.equal(p.pendientes.length, 0);
	if (mancha) assert.equal(vuelve.limpieza.piezas[pieza].manchas[mancha][0], 0);
});

test('guardar para después no lo trae de vuelta enseguida: vuelve después de atender a otro', () => {
	const p = nuevaPartida(5);
	assert.equal(nuevoEncargo(p).objeto, 'teclado');
	empezarLimpieza(p);
	apartar(p);
	const otro = nuevoEncargo(p);
	assert.notEqual(otro.objeto, 'teclado');
	empezarLimpieza(p);
	limpiarTodo(otro.limpieza);
	p.atendidos++;
	p.encargo = null;
	assert.equal(nuevoEncargo(p).objeto, 'teclado');
});

test(`se guardan hasta ${MAX_PENDIENTES} encargos, y con los lugares llenos no llega nada imposible`, () => {
	const p = nuevaPartida(5);
	for (let i = 0; i < MAX_PENDIENTES; i++) {
		nuevoEncargo(p);
		empezarLimpieza(p);
		assert.ok(apartar(p));
	}
	assert.equal(p.pendientes.length, MAX_PENDIENTES);
	const e = nuevoEncargo(p);
	assert.equal(sePuedeTerminar(p, objetoPorId(e.objeto), e.limpieza), true);
	p.pendientes.push({ ...e, apartado: 0 });
	assert.equal(puedeApartar(p), false);
	assert.equal(apartar(p), false);
});

test('limpio pero desarmado todavía no está reluciente', () => {
	const p = nuevaPartida(1);
	const e = nuevoEncargo(p);
	empezarLimpieza(p);
	sacar(e.limpieza, objetoPorId(e.objeto), 'tecla2_1');
	limpiarTodo(e.limpieza);
	assert.equal(revisar(p), 'limpiando');
	e.limpieza.piezas.tecla2_1.montada = true;
	assert.equal(revisar(p), 'reluciente');
});

test('el ciclo completo: limpiar, cobrar, guardar en la estantería y comprar', () => {
	const p = nuevaPartida(9);
	const r = atender(p);
	assert.ok(r.piedras.length >= 3 && r.piedras.length <= 6);
	assert.equal(p.piedras.total, r.piedras.length);
	assert.equal(p.encargo, null);
	assert.deepEqual(p.estanteria.map((e) => [e.objeto, e.cliente, e.veces]), [['teclado', 'kiribiki', 1]]);
	p.herramientas.push('aguaJabon');
	atender(p);
	assert.equal(p.atendidos, 2);
	assert.equal(p.estanteria.length, 2);
	sumarPiedras(p, Array(10).fill('verde'));
	assert.ok(comprar(p, 'plumero').ok);
});

test('el perfume solo se pone si se compró, una vez, y suma una piedra', () => {
	const p = nuevaPartida(2);
	const e = nuevoEncargo(p);
	empezarLimpieza(p);
	limpiarTodo(e.limpieza);
	revisar(p);
	assert.equal(perfumar(p), false);
	p.herramientas.push('perfume');
	assert.equal(perfumar(p), true);
	assert.equal(perfumar(p), false);
	const n = entregar(p, null).piedras.length;
	assert.ok(n >= 4 && n <= 7);
});

test('no se entrega un objeto sucio', () => {
	const p = nuevaPartida(2);
	nuevoEncargo(p);
	empezarLimpieza(p);
	assert.equal(entregar(p, null), null);
});
