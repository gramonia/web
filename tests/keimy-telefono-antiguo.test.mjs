import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida, revisar, sePuedeTerminar, necesidades } from '../public/jugar/keimy/partida.js';
import { nuevaLimpieza, limpiarTodo } from '../public/jugar/keimy/limpieza.js';
import { puedeSacar, sacar, montada, armado } from '../public/jugar/keimy/piezas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { contiene } from '../public/jugar/keimy/formas.js';
import * as arreglos from '../public/jugar/keimy/arreglos.js';
import { terminarEncargo } from './keimy-jugadores.mjs';

const telefono = objetoPorId('telefonoAntiguo');

function conEncargo({ herramientas = ['aguaJabon', 'pinza'] } = {}) {
	const p = nuevaPartida(7);
	p.herramientas.push(...herramientas);
	p.encargo = { objeto: telefono.id, cliente: telefono.cliente, fase: 'limpiando', perfume: false, limpieza: nuevaLimpieza(telefono) };
	return p;
}

const desarmar = (estado) => {
	for (const id of ['cable', 'auricular', 'disco', 'carcasa']) assert.ok(sacar(estado, telefono, id).ok, id);
};

test('teléfono antiguo: lo trae Papá, llega roto en sus cuatro piezas y pide la pinza y algo para lo pegajoso', () => {
	assert.equal(telefono.cliente, 'papa');
	assert.deepEqual(telefono.piezas.map((p) => p.id), ['carcasa', 'disco', 'auricular', 'cable']);
	for (const p of telefono.piezas) assert.equal(p.arreglos[0].herramienta, 'pinza', p.id);
	const mugres = new Set(telefono.piezas.flatMap((p) => p.manchas.map((m) => m.mugre)));
	assert.deepEqual([...mugres].sort(), ['pegajosa', 'telarana', 'tierra']);
	const p = nuevaPartida(1);
	assert.equal(sePuedeTerminar(p, telefono), false);
	assert.deepEqual(necesidades(p, telefono).map((n) => n.opciones[0]).sort(), ['aguaJabon', 'pinza']);
});

test('teléfono antiguo: primero se limpia entero; recién limpio se desarma', () => {
	const e = nuevaLimpieza(telefono);
	assert.equal(puedeSacar(e, telefono, 'cable').motivo, 'sucio');
	limpiarTodo(e);
	assert.ok(puedeSacar(e, telefono, 'cable').ok);
});

test('teléfono antiguo: se desarma de arriba hacia abajo y se arma al revés', () => {
	const e = nuevaLimpieza(telefono);
	limpiarTodo(e);
	assert.deepEqual(puedeSacar(e, telefono, 'auricular'), { ok: false, motivo: 'encima', encima: 'cable' });
	assert.equal(puedeSacar(e, telefono, 'carcasa').motivo, 'encima');
	desarmar(e);
	for (const p of telefono.piezas) e.piezas[p.id].arreglos = [];
	assert.deepEqual(arreglos.encastrar(nuevaPartida(1), e, telefono, 'disco'), { ok: false, motivo: 'antes', antes: 'carcasa' });
	for (const id of ['carcasa', 'auricular', 'cable', 'disco']) assert.ok(arreglos.encastrar(nuevaPartida(1), e, telefono, id).ok, id);
	assert.ok(armado(e, telefono));
});

test('teléfono antiguo: con la pinza, cada pedazo una vez y con la pieza afuera; rota no vuelve a su lugar', () => {
	const p = conEncargo();
	const e = p.encargo.limpieza;
	limpiarTodo(e);
	assert.equal(arreglos.pinzar(p, e, telefono, 'disco', 0).motivo, 'montada');
	desarmar(e);
	assert.equal(arreglos.encastrar(p, e, telefono, 'carcasa').motivo, 'rota');
	const n = telefono.piezas[0].arreglos[0].pedazos.length;
	assert.ok(n >= 1);
	for (let i = 0; i < n - 1; i++) assert.deepEqual(arreglos.pinzar(p, e, telefono, 'carcasa', i), { ok: true, listo: false, avance: i + 1 });
	if (n > 1) assert.equal(arreglos.pinzar(p, e, telefono, 'carcasa', 0).motivo, 'no-va');
	assert.equal(arreglos.pinzar(p, e, telefono, 'carcasa', n - 1).listo, true);
	assert.equal(e.piezas.carcasa.rota, false);
	assert.ok(arreglos.encastrar(p, e, telefono, 'carcasa').ok);
});

test('teléfono antiguo: sin pinza, los pedazos quedan con candado', () => {
	const p = conEncargo({ herramientas: ['aguaJabon'] });
	const e = p.encargo.limpieza;
	limpiarTodo(e);
	desarmar(e);
	const r = arreglos.pinzar(p, e, telefono, 'cable', 0);
	assert.equal(r.motivo, 'candado');
	assert.deepEqual(r.falta, { herramienta: 'pinza' });
});

test('teléfono antiguo: limpio y armado pero roto, todavía no está reluciente; arreglado, sí (+8 piedras)', () => {
	const p = conEncargo();
	limpiarTodo(p.encargo.limpieza);
	assert.equal(revisar(p), 'limpiando');
	assert.equal(arreglos.piedrasPorArreglos(telefono), 8);
	assert.equal(terminarEncargo(p).objeto, 'telefonoAntiguo');
});

test('teléfono antiguo: los pedazos y su hueco caen dentro del dibujo suelto, y cada mancha sobre su pieza', () => {
	for (const p of telefono.piezas) {
		for (const pd of p.arreglos[0].pedazos) {
			assert.ok(contiene(p.cajaSuelta, pd.desde.x, pd.desde.y), `${p.id} desde`);
			assert.ok(contiene(p.cajaSuelta, pd.hasta.x, pd.hasta.y), `${p.id} hasta`);
		}
		for (const m of p.manchas) for (const [x, y] of m.forma.puntos) assert.ok(contiene(p.forma, x, y), `${p.id}/${m.id}`);
	}
	assert.ok(telefono.piezas.every((p) => montada(nuevaLimpieza(telefono), p.id)));
});
