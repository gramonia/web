import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLimpieza, limpiarTodo } from '../public/jugar/keimy/limpieza.js';
import { montada, armado } from '../public/jugar/keimy/piezas.js';
import * as arreglos from '../public/jugar/keimy/arreglos.js';

const rect = (x, y, ancho, alto) => ({ tipo: 'rect', x, y, ancho, alto, radio: 0 });
const tierra = (forma) => [{ id: 'tierra', mugre: 'tierra', forma }];

// Un aparato de prueba con los cuatro tipos de arreglo
const aparato = {
	id: 'aparato',
	ancho: 200,
	alto: 200,
	piezas: [
		{ id: 'caja', forma: rect(0, 0, 200, 200), manchas: tierra(rect(150, 150, 40, 40)), rota: true, arreglos: [{ id: 'cuerda', tipo: 'dar_cuerda', repuesto: 'cuerdaRepuesto', vueltas: 3 }] },
		{ id: 'tornillo1', forma: rect(10, 10, 10, 10), manchas: [], rota: true, arreglos: [{ id: 'tornillos', tipo: 'atornillar', herramienta: 'destornillador', vueltas: 3 }] },
		{ id: 'tornillo2', forma: rect(30, 10, 10, 10), manchas: [], rota: true, arreglos: [{ id: 'tornillos', tipo: 'atornillar', herramienta: 'destornillador', vueltas: 3 }] },
		{ id: 'pantalla', forma: rect(40, 40, 80, 80), quitable: true, manchas: tierra(rect(40, 40, 80, 80)), rota: true, arreglos: [{ id: 'pantalla', tipo: 'reemplazar', repuesto: 'pantallaRepuesto' }] },
		{ id: 'muñeca', forma: rect(140, 20, 30, 40), quitable: true, empiezaSuelta: true, debajoDe: 'tapa', manchas: [], rota: true, arreglos: [{ id: 'despegada', tipo: 'pegar', herramienta: 'pegamento', segundos: 1, largo: 20, zona: rect(140, 55, 30, 10) }] },
		{ id: 'tapa', forma: rect(130, 10, 60, 70), quitable: true, manchas: [] },
	],
};

const partida = (herramientas = [], repuestos = {}) => ({ herramientas: ['dedo', 'trapo', ...herramientas], repuestos: { pantallaRepuesto: 0, cuerdaRepuesto: 0, ...repuestos } });

test('al empezar, cada pieza rota tiene su arreglo en el primer paso', () => {
	const e = nuevaLimpieza(aparato);
	assert.deepEqual(arreglos.pendientes(e, aparato).map((a) => [a.pieza, a.paso]), [
		['caja', 'poner'], ['tornillo1', 'girar'], ['tornillo2', 'girar'], ['pantalla', 'sacar'], ['muñeca', 'trazar'],
	]);
	assert.equal(montada(e, 'muñeca'), false);
	assert.equal(arreglos.arreglado(e), false);
});

test('atornillar: cada vuelta con el destornillador suma una, y a las 3 el tornillo queda ajustado', () => {
	const p = partida(['destornillador']);
	const e = nuevaLimpieza(aparato);
	assert.deepEqual(arreglos.vuelta(p, e, aparato, 'tornillo1', 'destornillador'), { ok: true, avance: 1, listo: false });
	assert.equal(arreglos.vuelta(p, e, aparato, 'tornillo1', 'destornillador').avance, 2);
	const r = arreglos.vuelta(p, e, aparato, 'tornillo1', 'destornillador');
	assert.equal(r.listo, true);
	assert.equal(r.arreglo, 'tornillos');
	assert.equal(e.piezas.tornillo1.rota, false);
	assert.equal(arreglos.actual(e, aparato, 'tornillo1'), null);
	assert.equal(arreglos.vuelta(p, e, aparato, 'tornillo1', 'destornillador').ok, false);
});

test('sin destornillador, el tornillo queda con candado; con otra herramienta no gira', () => {
	const e = nuevaLimpieza(aparato);
	const sin = arreglos.vuelta(partida(), e, aparato, 'tornillo1', 'dedo');
	assert.equal(sin.motivo, 'candado');
	assert.deepEqual(sin.falta, { herramienta: 'destornillador' });
	assert.equal(arreglos.vuelta(partida(['destornillador']), e, aparato, 'tornillo1', 'dedo').motivo, 'herramienta');
	assert.equal(e.piezas.tornillo1.arreglos[0].avance, 0);
});

test('pegar: primero la línea de pegamento, después poner la pieza y mantenerla apretada 1 segundo', () => {
	const p = partida(['pegamento']);
	const e = nuevaLimpieza(aparato);
	assert.equal(arreglos.encastrar(p, e, aparato, 'muñeca').motivo, 'pegamento');
	assert.equal(arreglos.trazar(p, e, aparato, 'muñeca', 5).motivo, 'tapada');
	arreglos.sacar(p, e, aparato, 'tapa');
	assert.equal(arreglos.trazar(p, e, aparato, 'muñeca', 12).listo, false);
	assert.equal(arreglos.trazar(p, e, aparato, 'muñeca', 12).listo, true);
	assert.ok(arreglos.encastrar(p, e, aparato, 'muñeca').ok);
	assert.equal(arreglos.actual(e, aparato, 'muñeca').paso, 'apretar');
	assert.equal(arreglos.apretar(e, aparato, 'muñeca', 0.5).listo, false);
	assert.equal(arreglos.apretar(e, aparato, 'muñeca', 0.99).listo, false);
	assert.equal(arreglos.apretar(e, aparato, 'muñeca', 1).listo, true);
	assert.equal(arreglos.actual(e, aparato, 'muñeca'), null);
});

test('la tapa no cierra sobre una pieza puesta pero sin terminar de pegar', () => {
	const p = partida(['pegamento']);
	const e = nuevaLimpieza(aparato);
	arreglos.sacar(p, e, aparato, 'tapa');
	arreglos.trazar(p, e, aparato, 'muñeca', 30);
	arreglos.encastrar(p, e, aparato, 'muñeca');
	assert.equal(arreglos.encastrar(p, e, aparato, 'tapa').antes, 'muñeca');
	arreglos.apretar(e, aparato, 'muñeca', 1);
	assert.ok(arreglos.encastrar(p, e, aparato, 'tapa').ok);
});

test('reemplazar: sin repuesto la rota no sale; con uno, sale sin limpiar, y el repuesto se gasta al encastrar', () => {
	const e = nuevaLimpieza(aparato);
	const sin = arreglos.sacar(partida(), e, aparato, 'pantalla');
	assert.equal(sin.motivo, 'candado');
	assert.deepEqual(sin.falta, { repuesto: 'pantallaRepuesto' });
	assert.equal(montada(e, 'pantalla'), true);

	const p = partida([], { pantallaRepuesto: 1 });
	const r = arreglos.sacar(p, e, aparato, 'pantalla');
	assert.ok(r.ok && r.guardada);
	assert.equal(e.piezas.pantalla.guardada, true);
	// La rota se guarda sin limpiar: el repuesto viene limpio
	assert.ok(Object.values(e.piezas.pantalla.manchas).every((c) => c.every((n) => n === 0)));
	assert.equal(p.repuestos.pantallaRepuesto, 1);
	const puesta = arreglos.encastrar(p, e, aparato, 'pantalla');
	assert.ok(puesta.ok && puesta.listo);
	assert.equal(p.repuestos.pantallaRepuesto, 0);
	assert.equal(e.piezas.pantalla.rota, false);
	assert.equal(montada(e, 'pantalla'), true);
});

test('si el repuesto se terminó entre sacar y poner, queda con candado hasta comprar otro', () => {
	const p = partida([], { pantallaRepuesto: 1 });
	const e = nuevaLimpieza(aparato);
	arreglos.sacar(p, e, aparato, 'pantalla');
	p.repuestos.pantallaRepuesto = 0;
	assert.equal(arreglos.encastrar(p, e, aparato, 'pantalla').motivo, 'candado');
	assert.equal(montada(e, 'pantalla'), false);
});

test('dar cuerda: la cuerda nueva se gasta al ponerla y después la llave lleva 3 vueltas, sin herramienta', () => {
	const p = partida([], { cuerdaRepuesto: 2 });
	const e = nuevaLimpieza(aparato);
	assert.equal(arreglos.vuelta(p, e, aparato, 'caja', 'dedo').motivo, 'no-va');
	assert.ok(arreglos.ponerRepuesto(p, e, aparato, 'caja').ok);
	assert.equal(p.repuestos.cuerdaRepuesto, 1);
	assert.equal(arreglos.ponerRepuesto(p, e, aparato, 'caja').ok, false);
	arreglos.vuelta(p, e, aparato, 'caja', 'dedo');
	arreglos.vuelta(p, e, aparato, 'caja', 'trapo');
	assert.equal(arreglos.vuelta(p, e, aparato, 'caja', 'dedo').listo, true);
	assert.equal(p.repuestos.cuerdaRepuesto, 1);
});

test('lo que hace falta: herramientas y repuestos de los arreglos que quedan', () => {
	const e = nuevaLimpieza(aparato);
	const n = arreglos.necesita(e, aparato);
	assert.deepEqual(n.herramientas.sort(), ['destornillador', 'pegamento']);
	assert.deepEqual(n.repuestos, { cuerdaRepuesto: 1, pantallaRepuesto: 1 });
	const p = partida([], { cuerdaRepuesto: 1 });
	arreglos.ponerRepuesto(p, e, aparato, 'caja');
	assert.deepEqual(arreglos.necesita(e, aparato).repuestos, { pantallaRepuesto: 1 });
});

test('las piezas con el mismo arreglo cuentan una vez para el pago: +2 piedras por arreglo', () => {
	assert.equal(arreglos.arreglosDistintos(aparato), 4);
	assert.equal(arreglos.piedrasPorArreglos(aparato), 8);
});

function arreglarTodo(e) {
	const p = partida(['destornillador', 'pegamento'], { pantallaRepuesto: 1, cuerdaRepuesto: 1 });
	for (const id of ['tornillo1', 'tornillo2']) for (let i = 0; i < 3; i++) arreglos.vuelta(p, e, aparato, id, 'destornillador');
	arreglos.ponerRepuesto(p, e, aparato, 'caja');
	for (let i = 0; i < 3; i++) arreglos.vuelta(p, e, aparato, 'caja', 'dedo');
	arreglos.sacar(p, e, aparato, 'pantalla');
	arreglos.encastrar(p, e, aparato, 'pantalla');
	arreglos.sacar(p, e, aparato, 'tapa');
	arreglos.trazar(p, e, aparato, 'muñeca', 20);
	arreglos.encastrar(p, e, aparato, 'muñeca');
	arreglos.apretar(e, aparato, 'muñeca', 1);
	arreglos.encastrar(p, e, aparato, 'tapa');
}

test('el medidor cuenta mugre y arreglos: mitad y mitad', () => {
	const e = nuevaLimpieza(aparato);
	assert.equal(arreglos.avanceTotal(e, aparato), 0);
	limpiarTodo(e);
	assert.equal(arreglos.avanceTotal(e, aparato), 0.5);
	arreglarTodo(e);
	assert.equal(arreglos.progresoArreglos(e, aparato), 1);
	assert.equal(arreglos.avanceTotal(e, aparato), 1);
});

test('una vuelta suma en el medidor antes de terminar el arreglo', () => {
	const e = nuevaLimpieza(aparato);
	const antes = arreglos.progresoArreglos(e, aparato);
	arreglos.vuelta(partida(['destornillador']), e, aparato, 'tornillo1', 'destornillador');
	assert.ok(arreglos.progresoArreglos(e, aparato) > antes);
});

test('todo arreglado y armado', () => {
	const e = nuevaLimpieza(aparato);
	arreglarTodo(e);
	assert.equal(arreglos.arreglado(e), true);
	assert.equal(armado(e, aparato), true);
});
