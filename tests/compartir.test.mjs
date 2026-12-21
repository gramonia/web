import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksDeRedes } from '../public/jugar/comun/compartir.js';

test('los links de las redes llevan el texto y el link, codificados, y nada más', () => {
	const url = 'https://gramonia.com.ar/jugar/laberinto-de-hormigas/?modo=dia';
	const texto = '🐜 Pasé 3 laberintos & más. ¿Me ganás?';
	const links = Object.fromEntries(linksDeRedes(texto, url).map((r) => [r.nombre, new URL(r.href)]));
	assert.deepEqual(Object.keys(links), ['WhatsApp', 'Telegram', 'Facebook', 'X']);
	for (const link of Object.values(links)) assert.equal(link.protocol, 'https:');
	assert.equal(links.WhatsApp.searchParams.get('text'), `${texto}\n${url}`);
	assert.equal(links.Telegram.searchParams.get('url'), url);
	assert.equal(links.Telegram.searchParams.get('text'), texto);
	assert.deepEqual([...links.Facebook.searchParams.keys()], ['u']);
	assert.equal(links.Facebook.searchParams.get('u'), url);
	assert.equal(links.X.searchParams.get('text'), `${texto}\n${url}`);
});
