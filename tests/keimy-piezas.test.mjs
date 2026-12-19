import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLimpieza } from '../public/jugar/keimy/limpieza.js';
import { sacar, encastrar, puedeSacar, armado, sueltas, piezaEn, cercaDeSuLugar, visible, lugarLibre, lugarPropio } from '../public/jugar/keimy/piezas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { centro, caja } from '../public/jugar/keimy/formas.js';
import { IMAN } from '../public/jugar/keimy/config.js';

const cajita = objetoPorId('cajita');
const telefono = objetoPorId('telefono');
const teclado = objetoPorId('teclado');

test('las piezas fijas no se sacan', () => {
	const e = nuevaLimpieza(telefono);
	assert.equal(puedeSacar(e, telefono, 'tapa').motivo, 'fija');
	assert.equal(puedeSacar(e, telefono, 'tornillo1').motivo, 'fija');
	assert.ok(sacar(e, telefono, 'funda').ok);
	assert.deepEqual(sueltas(e, telefono).map((p) => p.id), ['funda']);
	assert.equal(armado(e, telefono), false);
});

test('la bailarina despegada arranca en la bandeja y no se ve con la tapa puesta', () => {
	const e = nuevaLimpieza(cajita);
	assert.deepEqual(sueltas(e, cajita).map((p) => p.id), ['bailarina']);
	assert.equal(visible(e, cajita, 'bailarina'), false);
	assert.equal(puedeSacar(e, cajita, 'tapa').ok, true);
});

test('lo de adentro se pone primero: la tapa no cierra sin la bailarina, ni con la bailarina sin pegar', () => {
	const e = nuevaLimpieza(cajita);
	sacar(e, cajita, 'tapa');
	assert.equal(encastrar(e, cajita, 'tapa').antes, 'bailarina');
	e.piezas.bailarina.montada = true;
	assert.equal(encastrar(e, cajita, 'tapa').antes, 'bailarina');
	e.piezas.bailarina.arreglos = [];
	assert.ok(encastrar(e, cajita, 'tapa').ok);
	assert.equal(visible(e, cajita, 'bailarina'), false);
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

test('en un objeto solo para limpias (el escurridor), una pieza entra recién limpia y seca', () => {
	const forma = { tipo: 'rect', x: 0, y: 0, ancho: 40, alto: 40, radio: 0 };
	const escurridor = {
		id: 'prueba',
		soloLimpias: true,
		piezas: [{ id: 'taza', forma, empiezaSuelta: true, manchas: [{ id: 'grasa', mugre: 'grasa', forma }, { id: 'mojado', mugre: 'mojado', alFinal: true, forma }] }],
	};
	const e = nuevaLimpieza(escurridor);
	assert.equal(encastrar(e, escurridor, 'taza').motivo, 'sucia');
	e.piezas.taza.manchas.grasa.fill(0);
	assert.equal(encastrar(e, escurridor, 'taza').motivo, 'sucia');
	e.piezas.taza.manchas.mojado.fill(0);
	assert.ok(encastrar(e, escurridor, 'taza').ok);
});

test('una tecla entra en el hueco libre de su tipo más cercano, y en ninguno de otro tipo', () => {
	const e = nuevaLimpieza(teclado);
	const [a, b] = teclado.piezas.filter((p) => p.grupo === 'tecla_chica_blanca');
	const otra = teclado.piezas.find((p) => p.grupo && p.grupo !== a.grupo);
	for (const p of [a, b, otra]) sacar(e, teclado, p.id);
	const cb = centro(b.forma);
	assert.equal(lugarLibre(e, teclado, a.id, cb.x, cb.y), b.id);
	const co = centro(otra.forma);
	assert.notEqual(lugarLibre(e, teclado, a.id, co.x, co.y), otra.id);
	assert.equal(lugarLibre(e, teclado, a.id, -200, -200), null);
	encastrar(e, teclado, b.id);
	const ca = centro(a.forma);
	assert.equal(lugarLibre(e, teclado, a.id, cb.x, cb.y), Math.hypot(ca.x - cb.x, ca.y - cb.y) <= IMAN ? a.id : null);
});

test('un toque con «Desarmar» devuelve la pieza a su lugar, o al primero libre de su grupo', () => {
	const e = nuevaLimpieza(teclado);
	const [a, b] = teclado.piezas.filter((p) => p.grupo);
	const sola = telefono.piezas.find((p) => p.id === 'funda');
	sacar(e, teclado, a.id);
	sacar(e, teclado, b.id);
	assert.equal(lugarPropio(e, teclado, a.id), a.id);
	encastrar(e, teclado, a.id);
	assert.equal(lugarPropio(e, teclado, a.id), b.id);
	encastrar(e, teclado, b.id);
	assert.equal(lugarPropio(e, teclado, a.id), null);
	const t = nuevaLimpieza(telefono);
	sacar(t, telefono, sola.id);
	assert.equal(lugarPropio(t, telefono, sola.id), sola.id);
});

test('las teclas caen dentro de la carcasa y no se pisan entre sí', () => {
	const carcasa = caja(teclado.piezas[0].forma);
	const teclas = teclado.piezas.filter((p) => p.grupo).map((p) => ({ id: p.id, ...caja(p.forma) }));
	for (const t of teclas) {
		assert.ok(t.x >= carcasa.x && t.y >= carcasa.y && t.x + t.ancho <= carcasa.x + carcasa.ancho && t.y + t.alto <= carcasa.y + carcasa.alto, t.id);
		for (const u of teclas) {
			if (u === t) continue;
			const pisa = t.x < u.x + u.ancho && u.x < t.x + t.ancho && t.y < u.y + u.alto && u.y < t.y + t.alto;
			assert.ok(!pisa, `${t.id} pisa ${u.id}`);
		}
	}
});
