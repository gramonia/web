import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { idsDelMapa, enlazarZonas } from '../src/lib/mapa.mjs';

const svg = await readFile(new URL('../src/mapa/mapa.svg', import.meta.url), 'utf8');
const zonas = JSON.parse(await readFile(new URL('../src/data/zonas.json', import.meta.url), 'utf8'));

test('el dibujo del mapa tiene un elemento por cada idMapa de zonas.json', () => {
	const ids = idsDelMapa(svg);
	for (const z of zonas) assert.ok(ids.includes(z.idMapa), `falta ${z.idMapa} en src/mapa/mapa.svg`);
});

test('cada zona queda envuelta en un link a su página, con nombre y cantidad', () => {
	const html = enlazarZonas(svg, zonas.map((z) => ({ ...z, juegos: 2 })));
	for (const z of zonas) {
		assert.match(html, new RegExp(`<a href="/zonas/${z.slug}/"[^>]*aria-label="${z.nombre}: 2 juegos"><[a-z]+ [^>]*id="${z.idMapa}"`));
	}
});

test('si falta una zona en el dibujo, avisa cuál', () => {
	assert.throws(() => enlazarZonas('<svg></svg>', [{ slug: 'x', nombre: 'X', idMapa: 'zona-x', juegos: 0 }]), /zona-x/);
});
