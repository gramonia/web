import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida } from '../public/jugar/keimy/partida.js';
import { comprar, vidriera, pago, sumarPiedras, gastar, azar, usarRepuesto } from '../public/jugar/keimy/tienda.js';
import { PRODUCTOS, HERRAMIENTAS, EN_VENTA } from '../public/jugar/keimy/config.js';

const suma = (p) => Object.values(p.piedras.porColor).reduce((a, b) => a + b, 0);
const conPiedras = (n) => {
	const p = nuevaPartida(7);
	sumarPiedras(p, Array.from({ length: n }, (_, i) => ['rojo', 'azul', 'verde'][i % 3]));
	return p;
};

test('el dedo, el trapo y el repasador vienen con la tienda', () => {
	assert.deepEqual(nuevaPartida().herramientas, ['dedo', 'trapo', 'repasador']);
	assert.equal(vidriera(conPiedras(100)).some((x) => x.id === 'repasador'), false);
});

test('comprar descuenta piedras y la cuenta por color sigue sumando el total', () => {
	const p = conPiedras(20);
	assert.ok(comprar(p, 'detergente').ok);
	assert.equal(p.piedras.total, 5);
	assert.equal(suma(p), 5);
	assert.ok(p.herramientas.includes('detergente'));
	assert.equal(comprar(p, 'detergente').motivo, 'comprado');
});

test('sin piedras suficientes no se compra', () => {
	const p = conPiedras(4);
	const r = comprar(p, 'plumero');
	assert.equal(r.ok, false);
	assert.equal(r.faltan, 1);
	assert.equal(p.piedras.total, 4);
});

test('lo de la etapa siguiente va con candado hasta comprar la ampliación', () => {
	const p = conPiedras(100);
	assert.equal(vidriera(p).find((x) => x.id === 'aspiradora').estado, 'candado');
	assert.equal(vidriera(p).some((x) => x.id === 'manguera'), false);
	assert.equal(comprar(p, 'aspiradora').motivo, 'candado');
	assert.ok(comprar(p, 'etapa2').ok);
	assert.equal(p.etapa, 2);
	assert.equal(vidriera(p).find((x) => x.id === 'aspiradora').estado, 'disponible');
	assert.equal(vidriera(p).find((x) => x.id === 'manguera').estado, 'candado');
});

test('el destornillador, el pegamento y la pinza se venden; la lija sigue oculta', () => {
	const p = conPiedras(100);
	assert.deepEqual(vidriera(p).filter((x) => x.tipo === 'arreglo').map((x) => [x.id, x.precio]), [['destornillador', 20], ['pegamento', 15], ['pinza', 10]]);
	assert.equal(comprar(p, 'lijaPinturas').ok, false);
	assert.ok(comprar(p, 'destornillador').ok);
	assert.ok(p.herramientas.includes('destornillador'));
});

test('el pago respeta el rango de cada etapa y el perfume suma una piedra', () => {
	const p = nuevaPartida(3);
	for (let i = 0; i < 200; i++) {
		const n1 = pago(p, 1).length, n2 = pago(p, 2).length, n3 = pago(p, 3).length;
		assert.ok(n1 >= 3 && n1 <= 6);
		assert.ok(n2 >= 8 && n2 <= 12);
		assert.ok(n3 >= 15 && n3 <= 25);
		const conPerfume = pago(p, 1, true).length;
		assert.ok(conPerfume >= 4 && conPerfume <= 7);
	}
});

test('cada arreglo suma 2 piedras al pago', () => {
	for (let i = 0; i < 50; i++) {
		const n = pago(nuevaPartida(i + 1), 1, false, 4).length;
		assert.ok(n >= 7 && n <= 10);
	}
	assert.equal(pago(nuevaPartida(5), 1, true, 4).length, pago(nuevaPartida(5), 1).length + 5);
});

test('los repuestos se compran de a uno, todas las veces que se quiera, y se ve cuántos hay', () => {
	const p = conPiedras(30);
	assert.ok(comprar(p, 'pantallaRepuesto').ok);
	assert.ok(comprar(p, 'pantallaRepuesto').ok);
	assert.ok(comprar(p, 'cuerdaRepuesto').ok);
	assert.equal(p.piedras.total, 30 - 8 - 8 - 5);
	assert.deepEqual(p.repuestos, { pantallaRepuesto: 2, cuerdaRepuesto: 1 });
	assert.equal(p.herramientas.includes('pantallaRepuesto'), false);
	const vista = vidriera(p).find((x) => x.id === 'pantallaRepuesto');
	assert.equal(vista.cantidad, 2);
	assert.equal(vista.estado, 'disponible');
	usarRepuesto(p, 'pantallaRepuesto');
	assert.equal(p.repuestos.pantallaRepuesto, 1);
});

test('precios de lo nuevo de los enanitos', () => {
	const precio = (id) => PRODUCTOS.find((x) => x.id === id).precio;
	assert.deepEqual(
		['destornillador', 'pegamento', 'pantallaRepuesto', 'cuerdaRepuesto', 'jabonPetalos', 'aguaPozo', 'aguaJabon', 'detergente', 'quitamanchas'].map(precio),
		[20, 15, 8, 5, 20, 30, 8, 15, 25],
	);
	for (const id of ['aguaJabon', 'detergente', 'quitamanchas', 'destornillador', 'pegamento', 'pantallaRepuesto', 'cuerdaRepuesto', 'jabonPetalos', 'aguaPozo']) assert.ok(EN_VENTA.includes(id), id);
});

test('con la misma semilla sale el mismo pago', () => {
	assert.deepEqual(pago(nuevaPartida(42), 2), pago(nuevaPartida(42), 2));
	const p = nuevaPartida(1);
	const valores = Array.from({ length: 50 }, () => azar(p));
	assert.ok(valores.every((v) => v >= 0 && v < 1));
});

test('gastar saca del color del que hay más', () => {
	const p = nuevaPartida();
	sumarPiedras(p, ['rojo', 'azul', 'azul', 'azul']);
	gastar(p, 2);
	assert.equal(p.piedras.porColor.azul, 1);
	assert.equal(p.piedras.porColor.rojo, 1);
});

test('una partida nueva arranca solo con el trapo, el dedo y el repasador: el cepillo chico hay que comprarlo', () => {
	const p = nuevaPartida(3);
	assert.deepEqual([...p.herramientas].sort(), ['dedo', 'repasador', 'trapo']);
	assert.equal(p.herramientas.includes('cepillo'), false);
	assert.equal(vidriera(p).filter((x) => x.tipo === 'herramienta')[0].id, 'cepillo');
});

test('comprar el cepillo chico descuenta 4 piedras y lo habilita', () => {
	const p = conPiedras(6);
	assert.ok(comprar(p, 'cepillo').ok);
	assert.equal(p.piedras.total, 2);
	assert.equal(suma(p), 2);
	assert.ok(p.herramientas.includes('cepillo'));
	assert.deepEqual(HERRAMIENTAS.cepillo.saca, { tierra: 2, migas: 2, arenaAlgas: 2, telarana: 1 });
});
