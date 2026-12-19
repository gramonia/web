import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLimpieza, pasada, nuevoTrazo, levantar, progreso, celdas, capasQueSaca } from '../public/jugar/keimy/limpieza.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { contiene } from '../public/jugar/keimy/formas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { REINGRESO_MS, MUGRES, HERRAMIENTAS } from '../public/jugar/keimy/config.js';

const telefono = objetoPorId('telefono');
const teclado = objetoPorId('teclado');
const pantalla = telefono.piezas.find((p) => p.id === 'pantalla');
const huellas = pantalla.manchas.find((m) => m.id === 'huellas');
const [hx, hy] = celdas(pantalla, huellas)[0];
const enHuella = { x: hx, y: hy };

const frotar = (estado, objeto, trazo, herramienta, punto, ahora, suelta = null) =>
	pasada(estado, objeto, trazo, { herramienta, desde: punto, hasta: punto, ahora, suelta });

test('la tabla de capas está completa y el dedo sirve para tierra pero no para barro', () => {
	assert.equal(MUGRES.barro.capas, 10);
	assert.equal(capasQueSaca('dedo', 'tierra'), 1);
	assert.equal(capasQueSaca('trapo', 'tierra'), 2);
	assert.equal(capasQueSaca('dedo', 'barro'), 0);
	assert.equal(capasQueSaca('quitamanchas', 'barro'), 3);
	assert.equal(capasQueSaca('manguera', 'barro'), 3);
	assert.equal(capasQueSaca('aspiradora', 'migas'), 3);
	for (const h of Object.values(HERRAMIENTAS)) for (const n of Object.values(h.saca)) assert.ok(n > 0);
});

test('frotar quieto en un punto no limpia al instante: la celda vuelve a contar recién pasados los 150 ms', () => {
	const estado = nuevaLimpieza(telefono);
	const trazo = nuevoTrazo();
	assert.ok(frotar(estado, telefono, trazo, 'dedo', enHuella, 0).sacadas > 0);
	assert.equal(frotar(estado, telefono, trazo, 'dedo', enHuella, 16).sacadas, 0);
	assert.equal(frotar(estado, telefono, trazo, 'dedo', enHuella, REINGRESO_MS - 1).sacadas, 0);
	assert.ok(frotar(estado, telefono, trazo, 'dedo', enHuella, REINGRESO_MS).sacadas > 0);
});

test('salir de la celda y volver a entrar cuenta enseguida', () => {
	const estado = nuevaLimpieza(telefono);
	const trazo = nuevoTrazo();
	const afuera = { x: -500, y: -500 };
	const primera = frotar(estado, telefono, trazo, 'dedo', enHuella, 0).sacadas;
	frotar(estado, telefono, trazo, 'dedo', afuera, 10);
	assert.equal(frotar(estado, telefono, trazo, 'dedo', enHuella, 20).sacadas, primera);
});

test('levantar el dedo y volver a apoyarlo también es volver a entrar', () => {
	const estado = nuevaLimpieza(telefono);
	const trazo = nuevoTrazo();
	frotar(estado, telefono, trazo, 'dedo', enHuella, 0);
	levantar(trazo);
	assert.ok(frotar(estado, telefono, trazo, 'dedo', enHuella, 30).sacadas > 0);
});

test('cada pasada saca las capas de la tabla y la celda nunca queda en negativo', () => {
	const estado = nuevaLimpieza(telefono);
	const trazo = nuevoTrazo();
	const capas = estado.piezas.pantalla.manchas.huellas;
	frotar(estado, telefono, trazo, 'trapo', enHuella, 0);
	assert.equal(capas[0], MUGRES.tierra.capas - 2);
	for (let t = 1; t < 10; t++) frotar(estado, telefono, trazo, 'trapo', enHuella, t * REINGRESO_MS);
	assert.equal(capas[0], 0);
});

test('una herramienta que no sirve no saca nada y avisa', () => {
	const estado = nuevaLimpieza(telefono);
	const mermelada = pantalla.manchas.find((m) => m.id === 'mermelada');
	const [x, y] = celdas(pantalla, mermelada)[0];
	const r = frotar(estado, telefono, nuevoTrazo(), 'dedo', { x, y }, 0);
	assert.equal(r.sacadas, 0);
	assert.equal(r.noSirve, true);
	const bien = frotar(estado, telefono, nuevoTrazo(), 'aguaJabon', { x, y }, 0);
	assert.ok(bien.sacadas > 0);
	assert.equal(bien.noSirve, false);
});

test('las migas de abajo de una tecla no se alcanzan hasta sacarla', () => {
	const estado = nuevaLimpieza(teclado);
	const carcasa = teclado.piezas[0];
	const migas = carcasa.manchas.find((m) => m.id === 'migas');
	const centros = celdas(carcasa, migas);
	const i = centros.findIndex(([x, y]) => teclado.piezas.some((p) => p.grupo && contiene(p.forma, x, y)));
	const [x, y] = centros[i];
	const tecla = teclado.piezas.find((p) => p.grupo && contiene(p.forma, x, y));
	frotar(estado, teclado, nuevoTrazo(), 'plumero', { x, y }, 0);
	assert.equal(estado.piezas.carcasa.manchas.migas[i], MUGRES.migas.capas);
	assert.ok(sacar(estado, teclado, tecla.id).ok);
	frotar(estado, teclado, nuevoTrazo(), 'plumero', { x, y }, 0);
	assert.ok(estado.piezas.carcasa.manchas.migas[i] < MUGRES.migas.capas);
});

test('una pieza suelta se limpia sola, sin tocar lo que queda en el objeto', () => {
	const estado = nuevaLimpieza(teclado);
	const tecla = teclado.piezas.find((p) => p.grupo && p.manchas.length);
	sacar(estado, teclado, tecla.id);
	const [x, y] = celdas(tecla, tecla.manchas[0])[0];
	const r = frotar(estado, teclado, nuevoTrazo(), 'trapo', { x, y }, 0, tecla.id);
	assert.ok(r.tocadas.length > 0);
	assert.ok(r.tocadas.every((t) => t.pieza === tecla.id));
});

test('el progreso va de 0 a 1 y termina cuando no queda ninguna capa', () => {
	const estado = nuevaLimpieza(telefono);
	assert.equal(progreso(estado, telefono), 0);
	for (const p of Object.values(estado.piezas)) for (const c of Object.values(p.manchas)) c.fill(0);
	assert.equal(progreso(estado, telefono), 1);
});

test('los tres objetos del prototipo tienen celdas en todas sus manchas', () => {
	for (const id of ['teclado', 'telefono', 'cajita']) {
		const o = objetoPorId(id);
		for (const p of o.piezas) for (const m of p.manchas) assert.ok(celdas(p, m).length > 0, `${id}/${p.id}/${m.id}`);
	}
});
