import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { COLORES, paleta } from '../public/jugar/comun/estetica.js';
import { leerTokens } from '../src/lib/tokens.mjs';
import { COLORES as ARCOIRIS_CAPERUCITA } from '../public/jugar/caperucita/config.js';

const leer = (ruta) => readFile(new URL(`../${ruta}`, import.meta.url), 'utf8');
const tokensCss = await leer('public/jugar/comun/tokens.css');
const tokens = leerTokens(tokensCss);
const nombres = new Set(tokens.map((t) => t.nombre));

test('cada token tiene valor y un comentario de uso', () => {
	assert.ok(tokens.length > 20);
	for (const t of tokens) {
		assert.ok(t.valor, t.nombre);
		assert.ok(t.uso, `--${t.nombre} sin comentario de uso`);
	}
});

test('los colores que lee el canvas existen en tokens.css', () => {
	for (const nombre of COLORES) assert.ok(nombres.has(nombre), `--${nombre}`);
});

test('fuera del navegador la paleta queda vacía (los tests del modelo no la usan)', () => {
	assert.deepEqual(paleta(), {});
});

test('las hojas del sitio y de los juegos llegan a los tokens (directo o por juego.css) y no los redefinen', async () => {
	const hojas = {
		'src/styles/global.css': null,
		'public/jugar/comun/juego.css': './tokens.css',
		'public/jugar/caperucita/estilos.css': '../comun/juego.css',
		'public/jugar/keimy/estilos.css': '../comun/juego.css',
		'plantillas/juego/estilos.css': '../comun/juego.css',
	};
	for (const [ruta, importa] of Object.entries(hojas)) {
		const css = await leer(ruta);
		if (importa) assert.ok(css.includes(`@import url("${importa}")`), `${ruta} no importa ${importa}`);
		assert.ok(!css.includes('@font-face'), `${ruta} declara fuentes (van en tokens.css)`);
		for (const nombre of nombres) assert.ok(!new RegExp(`--${nombre}\\s*:`).test(css), `${ruta} redefine --${nombre}`);
	}
	assert.match(await leer('src/layouts/Base.astro'), /import '\.\.\/\.\.\/public\/jugar\/comun\/tokens\.css';/);
});

// El modelo de Caperucita no puede leer CSS (corre en el Worker) ni cambiar (ranking): tiene su copia del arcoíris
test('el arcoíris de Caperucita coincide con los tokens --arcoiris-*', () => {
	const valor = Object.fromEntries(tokens.map((t) => [t.nombre, t.valor]));
	for (const color of ARCOIRIS_CAPERUCITA) assert.equal(color.css, valor[`arcoiris-${color.id}`], color.id);
});
