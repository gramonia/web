import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida, nuevoEncargo, empezarLimpieza, revisar, entregar, perfumar, sePuedeLimpiar, herramientaQueFalta, elegirObjeto } from '../public/jugar/keimy/partida.js';
import { limpiarTodo } from '../public/jugar/keimy/limpieza.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { comprar, sumarPiedras } from '../public/jugar/keimy/tienda.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';

function atender(partida) {
	const e = nuevoEncargo(partida);
	empezarLimpieza(partida);
	limpiarTodo(e.limpieza);
	assert.equal(revisar(partida), 'reluciente');
	return entregar(partida, '2026-12-17');
}

test('al principio solo llega el teclado: es lo único que se limpia con dedo y trapo', () => {
	const p = nuevaPartida(5);
	assert.equal(sePuedeLimpiar(p, objetoPorId('teclado')), true);
	assert.equal(sePuedeLimpiar(p, objetoPorId('telefono')), false);
	assert.equal(sePuedeLimpiar(p, objetoPorId('cajita')), false);
	for (let i = 0; i < 5; i++) assert.equal(elegirObjeto(p).id, 'teclado');
	assert.deepEqual(herramientaQueFalta(p), { id: 'aguaJabon', nombre: 'Agua y jabón', precio: 8 });
});

test('con las herramientas nuevas llegan los otros objetos, primero los que no están en la estantería', () => {
	const p = nuevaPartida(5);
	atender(p);
	p.herramientas.push('aguaJabon', 'detergente');
	const vistos = new Set(Array.from({ length: 2 }, () => atender(p).objeto));
	assert.deepEqual([...vistos].sort(), ['cajita', 'telefono']);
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
	atender(p);
	assert.equal(p.estanteria[0].veces, 2);
	assert.equal(p.atendidos, 2);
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
