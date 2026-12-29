import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarCatalogo, leerCatalogo } from '../scripts/validar-catalogo.mjs';

const catalogo = await leerCatalogo();
const conJuego = (cambios) => ({ ...catalogo, juegos: [{ ...catalogo.juegos[0], ...cambios }] });

test('el catálogo del repo es válido', () => {
	assert.deepEqual(validarCatalogo(catalogo), []);
});

test('cada zona del catálogo tiene un idMapa único', () => {
	const ids = catalogo.zonas.map((z) => z.idMapa);
	assert.equal(new Set(ids).size, ids.length);
});

test('rechaza categoría, zona o tag que no están en sus listas', () => {
	assert.match(validarCatalogo(conJuego({ categoria: 'volar' })).join(), /categoría "volar"/);
	assert.match(validarCatalogo(conJuego({ zona: 'luna' })).join(), /zona "luna"/);
	assert.match(validarCatalogo(conJuego({ tags: ['saltar', 'nadar'] })).join(), /"nadar" no está en la lista/);
});

test('rechaza campos desconocidos y faltantes', () => {
	assert.match(validarCatalogo(conJuego({ dificultad: 3 })).join(), /campo desconocido "dificultad"/);
	const { zona, ...sinZona } = catalogo.juegos[0];
	assert.match(validarCatalogo({ ...catalogo, juegos: [sinZona] }).join(), /falta "zona"/);
	assert.match(validarCatalogo(conJuego({ plataformas: { steam: 'x' } })).join(), /campo desconocido "steam"/);
});

test('itch solo puede ser false', () => {
	assert.deepEqual(validarCatalogo(conJuego({ itch: false })), []);
	assert.match(validarCatalogo(conJuego({ itch: true })).join(), /"itch" solo puede ser false/);
});

test('rechaza slugs inválidos o repetidos', () => {
	assert.match(validarCatalogo(conJuego({ slug: 'Mi Juego' })).join(), /slug inválido/);
	const j = catalogo.juegos[0];
	assert.match(validarCatalogo({ ...catalogo, juegos: [j, j] }).join(), /slug repetido/);
});

test('pwa sin local y tags repetidos son errores', () => {
	assert.match(validarCatalogo(conJuego({ plataformas: { pwa: '/jugar/x/manifest.webmanifest' } })).join(), /va junto con "local"/);
	assert.match(validarCatalogo(conJuego({ tags: ['saltar', 'saltar'] })).join(), /repetido/);
});
