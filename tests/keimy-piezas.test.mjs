import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLimpieza } from '../public/jugar/keimy/limpieza.js';
import { sacar, encastrar, puedeSacar, armado, sueltas, piezaEn, cercaDeSuLugar, visible, arreglosPendientes } from '../public/jugar/keimy/piezas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { centro } from '../public/jugar/keimy/formas.js';
import { IMAN } from '../public/jugar/keimy/config.js';

const cajita = objetoPorId('cajita');
const telefono = objetoPorId('telefono');

test('las piezas fijas no se sacan', () => {
	const e = nuevaLimpieza(telefono);
	assert.equal(puedeSacar(e, telefono, 'pantalla').motivo, 'fija');
	assert.ok(sacar(e, telefono, 'funda').ok);
	assert.deepEqual(sueltas(e, telefono).map((p) => p.id), ['funda']);
	assert.equal(armado(e, telefono), false);
});

test('la bailarina no se ve ni se saca con la tapa puesta', () => {
	const e = nuevaLimpieza(cajita);
	assert.equal(visible(e, cajita, 'bailarina'), false);
	assert.equal(puedeSacar(e, cajita, 'bailarina').motivo, 'tapada');
	sacar(e, cajita, 'tapa');
	assert.equal(visible(e, cajita, 'bailarina'), true);
	assert.ok(sacar(e, cajita, 'bailarina').ok);
});

test('lo de adentro se pone primero: la tapa no cierra sin la bailarina', () => {
	const e = nuevaLimpieza(cajita);
	sacar(e, cajita, 'tapa');
	sacar(e, cajita, 'bailarina');
	const r = encastrar(e, cajita, 'tapa');
	assert.equal(r.ok, false);
	assert.equal(r.antes, 'bailarina');
	assert.ok(encastrar(e, cajita, 'bailarina').ok);
	assert.ok(encastrar(e, cajita, 'tapa').ok);
	assert.equal(armado(e, cajita), true);
});

test('una pieza encastra solo cerca de su lugar', () => {
	const c = centro(cajita.piezas.find((p) => p.id === 'tapa').forma);
	assert.equal(cercaDeSuLugar(cajita, 'tapa', c.x + IMAN - 1, c.y), true);
	assert.equal(cercaDeSuLugar(cajita, 'tapa', c.x + IMAN + 20, c.y), false);
});

test('se agarra la pieza de más arriba', () => {
	const e = nuevaLimpieza(cajita);
	const c = centro(cajita.piezas.find((p) => p.id === 'tapa').forma);
	assert.equal(piezaEn(e, cajita, c.x, c.y).id, 'tapa');
});

test('el modelo ya guarda piezas rotas y arreglos, aunque todavía no se usen', () => {
	const e = nuevaLimpieza(telefono);
	assert.equal(e.piezas.pantalla.rota, false);
	assert.deepEqual(arreglosPendientes(e), []);
	e.piezas.pantalla.rota = true;
	e.piezas.pantalla.arreglos.push('rayon');
	assert.deepEqual(arreglosPendientes(e), [{ pieza: 'pantalla', arreglo: 'rayon' }]);
});
