import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida, nuevoEncargo, empezarLimpieza, revisar, entregar, perfumar, sePuedeTerminar, productoQueFalta, elegirObjeto, apartar, puedeApartar, alcanzable, disculparse, faltaParaEncargo, jugables } from '../public/jugar/keimy/partida.js';
import { OBJETOS } from '../public/jugar/keimy/catalogo.js';
import { MAX_PENDIENTES, HERRAMIENTAS_INICIALES } from '../public/jugar/keimy/config.js';
import { limpiarTodo, nuevaLimpieza } from '../public/jugar/keimy/limpieza.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { comprar, sumarPiedras } from '../public/jugar/keimy/tienda.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';

// Llega un cliente con este objeto
function encargar(partida, id) {
	const o = objetoPorId(id);
	partida.encargo = { objeto: o.id, cliente: o.cliente, fase: 'llega', perfume: false, limpieza: nuevaLimpieza(o) };
	return partida.encargo;
}

// Pasan clientes al azar (Keimy pide perdón a los que no puede atender) hasta uno que se puede terminar
function llegaUnoPosible(partida) {
	const disculpas = [];
	for (let e = nuevoEncargo(partida, disculpas); ; e = nuevoEncargo(partida, disculpas)) {
		if (sePuedeTerminar(partida, objetoPorId(e.objeto), e.limpieza)) return e;
		disculpas.push(disculparse(partida));
	}
}

// Atiende el próximo encargo que se pueda y lo deja terminado de un saque: limpio, armado y arreglado
function atender(partida, e = llegaUnoPosible(partida)) {
	empezarLimpieza(partida);
	limpiarTodo(e.limpieza);
	for (const p of Object.values(e.limpieza.piezas)) Object.assign(p, { montada: true, arreglos: [], rota: false });
	assert.equal(revisar(partida), 'reluciente');
	return entregar(partida, '2026-12-17');
}

test('el cliente llega al azar: no siempre el mismo, aunque al principio solo se pueda terminar el teclado', () => {
	const p = nuevaPartida(5);
	assert.equal(sePuedeTerminar(p, objetoPorId('teclado')), true);
	assert.equal(sePuedeTerminar(p, objetoPorId('telefono')), false);
	assert.equal(sePuedeTerminar(p, objetoPorId('cajita')), false);
	const primeros = new Set();
	for (let semilla = 1; semilla <= 40; semilla++) primeros.add(elegirObjeto(nuevaPartida(semilla)).id);
	assert.ok(primeros.size >= 4, [...primeros].join(', '));
	assert.ok(primeros.has('teclado'));
	// Lo más barato para terminar algo nuevo: el saca brillo, que alcanza para la vajilla oxidada
	assert.deepEqual(productoQueFalta(p), { id: 'detergente', nombre: 'Saca brillo', precio: 15 });
});

test('si le falta algo, Keimy pide perdón, dice qué le falta y llega otro al azar sin repetir, hasta uno que se puede', () => {
	for (let semilla = 1; semilla <= 20; semilla++) {
		const p = nuevaPartida(semilla);
		const disculpas = [];
		let e = nuevoEncargo(p, disculpas);
		while (!sePuedeTerminar(p, objetoPorId(e.objeto), e.limpieza)) {
			const falta = faltaParaEncargo(p);
			assert.ok(falta.length > 0 && falta.every((x) => x.nombre && x.precio > 0));
			const objeto = disculparse(p);
			assert.equal(objeto, e.objeto);
			assert.equal(p.encargo, null);
			assert.ok(!disculpas.includes(objeto));
			disculpas.push(objeto);
			assert.ok(disculpas.length < jugables(p).length);
			e = nuevoEncargo(p, disculpas);
		}
		assert.equal(disculparse(p), null);
		assert.equal(p.encargo, e);
	}
	const p = nuevaPartida(1);
	encargar(p, 'telefonoAntiguo');
	assert.deepEqual(faltaParaEncargo(p).map((x) => x.id).sort(), ['aguaJabon', 'pinza']);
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

test('un encargo guardado vuelve primero apenas se tiene lo que le faltaba, ya empezado', () => {
	const p = nuevaPartida(5);
	atender(p, encargar(p, 'teclado'));
	const e = encargar(p, 'telefono');
	empezarLimpieza(p);
	const pieza = Object.keys(e.limpieza.piezas)[0];
	const mancha = Object.keys(e.limpieza.piezas[pieza].manchas)[0];
	if (mancha) e.limpieza.piezas[pieza].manchas[mancha][0] = 0;
	apartar(p);
	assert.notEqual(atender(p).objeto, 'telefono');
	p.herramientas.push('aguaJabon', 'detergente', 'quitamanchas', 'destornillador', 'pegamento', 'pinza', 'jabonPetalos', 'aguaPozo');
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
	encargar(p, 'teclado');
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

test(`se guardan hasta ${MAX_PENDIENTES} encargos`, () => {
	const p = nuevaPartida(5);
	for (const id of ['teclado', 'telefono', 'cajita']) {
		encargar(p, id);
		empezarLimpieza(p);
		assert.ok(apartar(p));
	}
	assert.equal(p.pendientes.length, MAX_PENDIENTES);
	encargar(p, 'platos');
	empezarLimpieza(p);
	assert.equal(puedeApartar(p), false);
	assert.equal(apartar(p), false);
	assert.equal(p.pendientes.length, MAX_PENDIENTES);
});

test('limpio pero desarmado todavía no está reluciente', () => {
	const p = nuevaPartida(1);
	const e = encargar(p, 'teclado');
	empezarLimpieza(p);
	sacar(e.limpieza, objetoPorId(e.objeto), 'tecla2_1');
	limpiarTodo(e.limpieza);
	assert.equal(revisar(p), 'limpiando');
	e.limpieza.piezas.tecla2_1.montada = true;
	assert.equal(revisar(p), 'reluciente');
});

test('el ciclo completo: limpiar, cobrar, guardar en la estantería y comprar', () => {
	const p = nuevaPartida(9);
	const r = atender(p, encargar(p, 'teclado'));
	assert.ok(r.piedras.length >= 3 && r.piedras.length <= 6);
	assert.equal(p.piedras.total, r.piedras.length);
	assert.equal(p.encargo, null);
	assert.deepEqual(p.estanteria.map((e) => [e.objeto, e.cliente, e.veces]), [['teclado', 'kiribiki', 1]]);
	p.herramientas.push('aguaJabon');
	atender(p, encargar(p, 'telefono'));
	assert.equal(p.atendidos, 2);
	assert.equal(p.estanteria.length, 2);
	sumarPiedras(p, Array(10).fill('verde'));
	assert.ok(comprar(p, 'plumero').ok);
});

test('el perfume solo se pone si se compró, una vez, y suma una piedra', () => {
	const p = nuevaPartida(2);
	const e = encargar(p, 'teclado');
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
