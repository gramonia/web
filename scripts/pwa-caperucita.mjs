// Integración de Astro: al terminar el build completa el service worker del juego Caperucita
// (dist/jugar/caperucita/sw.js) con la lista de archivos a guardar y un número de versión.
//
// La versión es un hash del contenido de esos archivos: si cambia cualquiera (js, css, imágenes, música),
// cambia sw.js, el navegador lo nota en la próxima visita y baja la versión nueva. No hay que subirla a mano.
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const JUEGO = 'jugar/caperucita';
// Lo que el juego usa desde fuera de su carpeta (ver config.js y estilos.css)
const DE_AFUERA = [
	'img/personajes/regina',
	'img/personajes/rocanon',
	'fuentes/LuckiestGuy-Regular.ttf',
	'fuentes/Nunito-Bold.ttf',
	'fuentes/Nunito-ExtraBold.ttf',
	'favicon.svg',
];
// El propio sw.js no se guarda, y los íconos solo los usa el sistema al instalar
const AFUERA_DEL_CACHE = [`${JUEGO}/sw.js`, `${JUEGO}/iconos/`];

async function archivos(raiz, ruta) {
	const completa = join(raiz, ruta);
	if (!(await stat(completa)).isDirectory()) return [ruta];
	const entradas = await readdir(completa, { recursive: true, withFileTypes: true });
	return entradas.filter((e) => e.isFile()).map((e) => relative(raiz, join(e.parentPath, e.name)).split(sep).join('/'));
}

export async function completarServiceWorker(dist) {
	const lista = (await Promise.all([JUEGO, ...DE_AFUERA].map((r) => archivos(dist, r))))
		.flat()
		.filter((r) => !AFUERA_DEL_CACHE.some((fuera) => r === fuera || r.startsWith(fuera)))
		.sort();
	const hash = createHash('sha256');
	for (const ruta of lista) hash.update(ruta).update(await readFile(join(dist, ruta)));
	const version = hash.digest('hex').slice(0, 12);
	// La página del juego se pide como /jugar/caperucita/ (index.html redirige a esa dirección)
	const urls = lista.map((r) => '/' + r.replace(/(^|\/)index\.html$/, '$1'));

	const sw = join(dist, JUEGO, 'sw.js');
	const fuente = await readFile(sw, 'utf8');
	const completo = fuente
		.replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`)
		.replace(/^const ARCHIVOS = .*$/m, `const ARCHIVOS = ${JSON.stringify(urls)};`);
	if (completo === fuente) throw new Error('sw.js: no se encontraron las líneas de VERSION y ARCHIVOS');
	await writeFile(sw, completo);
	return { version, urls };
}

export default function pwaCaperucita() {
	return {
		name: 'pwa-caperucita',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const { version, urls } = await completarServiceWorker(fileURLToPath(dir));
				logger.info(`sw.js del juego Caperucita: versión ${version}, ${urls.length} archivos`);
			},
		},
	};
}
