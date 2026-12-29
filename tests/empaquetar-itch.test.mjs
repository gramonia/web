import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, inflateRawSync } from 'node:zlib';
import { cadenasJs, HUECO } from '../scripts/cadenas-js.mjs';
import { armarPaquete, escribirZip, paraItch, referencias, resolver, revisarLimites, LIMITES } from '../scripts/empaquetar-itch.mjs';
import { leerCatalogo } from '../scripts/validar-catalogo.mjs';
import { crearRanking as crearOriginal } from '../public/jugar/comun/ranking.js';
import { crearRanking as crearDeItch, sinRanking } from '../plantillas/itch/ranking.js';

const { juegos } = await leerCatalogo();

// Lee el ZIP por su índice, como lo hace quien lo descomprime
function leerZip(zip) {
	const cierre = zip.lastIndexOf('PK\x05\x06', undefined, 'latin1');
	const archivos = new Map();
	let i = zip.readUInt32LE(cierre + 16);
	for (let n = zip.readUInt16LE(cierre + 10); n > 0; n--) {
		assert.equal(zip.toString('latin1', i, i + 4), 'PK\x01\x02');
		assert.ok(zip.readUInt16LE(i + 8) & 0x0800, 'nombre marcado como UTF-8');
		const [metodo, crc, comprimido, largoNombre] = [zip.readUInt16LE(i + 10), zip.readUInt32LE(i + 16), zip.readUInt32LE(i + 20), zip.readUInt16LE(i + 28)];
		const lugar = zip.readUInt32LE(i + 42);
		const nombre = zip.toString('utf8', i + 46, i + 46 + largoNombre);
		const desde = lugar + 30 + zip.readUInt16LE(lugar + 26) + zip.readUInt16LE(lugar + 28);
		const cuerpo = zip.subarray(desde, desde + comprimido);
		const datos = metodo === 8 ? inflateRawSync(cuerpo) : cuerpo;
		assert.equal(crc32(datos), crc, nombre);
		assert.ok(!archivos.has(nombre), `${nombre} repetido`);
		archivos.set(nombre, datos);
		i += 46 + largoNombre;
	}
	return archivos;
}

const sinComentariosHtml = (html) => html.replace(/<!--[\s\S]*?-->/g, '');
const sinComentariosCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
// Páginas y carpetas del sitio, escritas desde la raíz
const ABSOLUTA = /(?:^|["'(=\s,])\/(?:img|fuentes|jugar|juegos|mapa|cuentos|categorias|zonas|quienes-somos|api)\/|(?:^|["'(=\s,])\/favicon/;

for (const juego of juegos.filter((j) => j.plataformas.local)) {
	const carpeta = `jugar/${juego.slug}`;
	const zip = leerZip(escribirZip(await armarPaquete(juego)));
	const textos = [...zip].filter(([ruta]) => /\.(html|css|js|json)$/.test(ruta)).map(([ruta, datos]) => [ruta, datos.toString()]);
	const index = zip.get('index.html')?.toString() ?? '';

	test(`${juego.slug}: un solo index.html, en la raíz y con <base> antes de cualquier ruta`, () => {
		assert.deepEqual([...zip.keys()].filter((r) => /(^|\/)index\.html$/i.test(r)), ['index.html']);
		assert.match(index, new RegExp(`<head>\\s*<base href="${carpeta}/" />`));
		assert.ok(index.indexOf('<base') < index.search(/(?:src|href)="(?!jugar\/)/));
	});

	test(`${juego.slug}: sin rutas absolutas al sitio ni llamadas a /api/`, () => {
		for (const [ruta, texto] of textos) {
			if (ruta.endsWith('.html')) assert.doesNotMatch(sinComentariosHtml(texto), ABSOLUTA, ruta);
			else if (ruta.endsWith('.css')) assert.doesNotMatch(sinComentariosCss(texto), ABSOLUTA, ruta);
			else for (const c of cadenasJs(texto)) assert.doesNotMatch(c.texto, ABSOLUTA, ruta);
		}
	});

	test(`${juego.slug}: toda referencia existe dentro del ZIP`, () => {
		const existentes = new Set(zip.keys());
		const recursos = zip.has(`${carpeta}/recursos.json`) ? JSON.parse(zip.get(`${carpeta}/recursos.json`)) : null;
		// Con recursos.json, lo que no está en la lista no se pide
		const opcional = (valor) => recursos && /^(img|sonidos)\//.test(valor) && !recursos.includes(valor);
		let cuantas = 0;
		for (const [ruta, texto] of textos) {
			for (const ref of referencias(ruta, texto, carpeta)) {
				cuantas++;
				assert.ok(resolver(ref, existentes, carpeta).length || opcional(ref.valor), `${ruta} → ${ref.valor.replaceAll(HUECO, '${…}')}`);
			}
		}
		assert.ok(cuantas > 10, `solo ${cuantas} referencias`);
		for (const r of recursos ?? []) assert.ok(existentes.has(`${carpeta}/${r}`), r);
	});

	test(`${juego.slug}: van la licencia del juego y la de cada fuente`, () => {
		assert.match(zip.get('LICENSE.txt')?.toString() ?? '', /Todos los derechos reservados/);
		const fuentes = [...zip.keys()].filter((r) => r.endsWith('.ttf'));
		assert.ok(fuentes.length > 0);
		for (const f of fuentes) assert.ok([...zip.keys()].some((r) => r.startsWith(`${f.split('-')[0]}-`) && r.endsWith('.txt')), f);
	});

	test(`${juego.slug}: sin la parte instalable ni notas, con los links al sitio en otra pestaña y dentro de los límites`, () => {
		assert.deepEqual([...zip.keys()].filter((r) => /\.md$|(^|\/)(sw|sw-base|sin-conexion)\.js$|\.webmanifest$/.test(r)), []);
		assert.doesNotMatch(index, /rel="manifest"|sin-conexion/);
		for (const [a] of index.matchAll(/<a\b[^>]*>/g)) assert.match(a, /href="https:\/\/gramonia\.com\.ar\/[^"]*" target="_blank" rel="noopener"/);
		assert.doesNotMatch(index, /Volver (al mapa|a (la web de )?Gramonia)/);
		assert.match(index, /<a\b[^>]*>Más juegos en Gramonia<\/a>/);
		assert.match(index, new RegExp(`<link rel="canonical" href="https://gramonia\\.com\\.ar/${carpeta}/" />`));
		assert.deepEqual(revisarLimites([...zip].map(([ruta, datos]) => [ruta, datos.length])), []);
	});
}

test('--todos deja afuera los "Próximamente", los que no son web y los marcados con itch: false', () => {
	const elegidos = paraItch(juegos);
	assert.ok(elegidos.length > 0);
	assert.ok(elegidos.every((j) => j.plataformas.local && j.estado !== 'Próximamente'));
	const [uno] = elegidos;
	assert.deepEqual(paraItch([uno, { ...uno, itch: false }]), [uno]);
});

test('el ranking de itch devuelve las mismas funciones que el original', async () => {
	const original = crearOriginal({ juego: 'x' });
	const deItch = crearDeItch({ juego: 'x' });
	assert.deepEqual(Object.keys(deItch).sort(), Object.keys(original).sort());
	assert.equal(deItch.prepararPartida(), undefined);
	assert.equal(await deItch.tomarPartida(), null);
});

test('en itch, los textos no hablan de intentos ni partidas para el ranking', () => {
	const casos = {
		'2 intentos para el ranking': '',
		'Hoy: 1:42 · te queda 1 intento para el ranking': 'Hoy: 1:42',
		'Ya usaste tus intentos para el ranking': '',
		'Intento 1 de 2 para el ranking · ¡tu mejor tiempo de hoy!': '¡Tu mejor tiempo de hoy!',
		'Práctica, sin ranking · tu mejor de hoy: 1:42': 'Tu mejor de hoy: 1:42',
		'▶ Volver a jugar (sin ranking)': '▶ Volver a jugar',
		'Si volvés al menú, este intento para el ranking se pierde.': '',
	};
	for (const [antes, despues] of Object.entries(casos)) assert.equal(sinRanking(antes), despues);
	for (const igual of ['🏆 Ranking de hoy', '¿Querés estar en el ranking? Jugá en ', 'laberinto del día · 29/12']) assert.equal(sinRanking(igual), igual);
});

test('en itch, la pantalla del ranking deja solo el título y la invitación', async () => {
	const previo = globalThis.document;
	globalThis.document = { querySelector: () => null, createElement: () => ({ style: {} }) };
	try {
		const titulo = { tagName: 'H2' };
		const bajada = { tagName: 'P', previousElementSibling: titulo };
		const caja = {};
		const tabla = { closest: () => caja };
		const estado = { previousElementSibling: bajada, replaceChildren: (...hijos) => (estado.hijos = hijos) };
		await crearDeItch().mostrarTop({ tabla, estado });
		assert.deepEqual([titulo.hidden, bajada.hidden, tabla.hidden, caja.hidden], [undefined, true, true, true]);
		assert.match(estado.hijos[0], /¿Querés estar en el ranking\?/);
	} finally {
		if (previo) globalThis.document = previo;
		else delete globalThis.document;
	}
});

test('un juego puede usar un archivo de otro sin llevarse el juego entero', async () => {
	const paquete = await armarPaquete(juegos.find((j) => j.slug === 'subir-al-arbol'));
	assert.deepEqual([...paquete.keys()].filter((r) => r.startsWith('jugar/quesos-de-kiribiki/')), ['jugar/quesos-de-kiribiki/musica/fichines.mp3']);
	assert.throws(() => resolver({ valor: '../keimy/', desde: ['jugar/x'] }, new Set(['jugar/keimy/a.js']), 'jugar/x'), /juegos enteros/);
});

test('las referencias distinguen mayúsculas, plantillas y carpetas', () => {
	const hay = new Set(['img/a/Uno.webp', 'img/a/dos.webp', 'img/a/b/tres.webp']);
	const buscar = (valor) => resolver({ valor, desde: ['jugar/x'] }, hay, 'jugar/x');
	assert.deepEqual(buscar('../../img/a/uno.webp'), []);
	assert.deepEqual(buscar(`../../img/a/${HUECO}.webp`), ['img/a/Uno.webp', 'img/a/dos.webp']);
	assert.equal(buscar('../../img/a/').length, 3);
	assert.deepEqual(buscar('/img/a/dos.webp'), []);
});

test('cadenasJs no confunde comentarios, divisiones ni expresiones regulares con textos', () => {
	const leer = (codigo) => cadenasJs(codigo).map((c) => c.texto);
	assert.deepEqual(leer(`// '/img/a'\n/* "b" */ const c = 'c';`), ['c']);
	assert.deepEqual(leer(`t.replace(/c/g, 'k').replace(/["'/]/g, "s")`), ['k', 's']);
	assert.deepEqual(leer(`const m = a / 2 + b[0] / 3; f('x') / (1) / 2; 'y'`), ['x', 'y']);
	assert.deepEqual(leer('`/img/${v ? `d-${v}` : "n"}.webp`'), [`/img/${HUECO}.webp`, `d-${HUECO}`, 'n']);
	assert.throws(() => leer(`const a = 'sin cerrar\n`), /línea 1/);
});

test('revisarLimites avisa cada límite que se pasa', () => {
	assert.deepEqual(revisarLimites([['a', 1]]), []);
	assert.match(revisarLimites(Array.from({ length: LIMITES.archivos + 1 }, (_, i) => [`${i}`, 1])).join(), /1001 archivos/);
	assert.match(revisarLimites([['a', LIMITES.archivo + 1]]).join(), /a pesa/);
	assert.match(revisarLimites([['a', LIMITES.archivo], ['b', LIMITES.archivo], ['c', LIMITES.archivo]]).join(), /descomprimido/);
	assert.match(revisarLimites([['x'.repeat(LIMITES.ruta + 1), 1]]).join(), /241 caracteres/);
});
