// Integración de Astro: al terminar el build completa el service worker de cada juego instalable
// (dist/jugar/<juego>/sw.js) con la lista de archivos a guardar y un número de versión.
//
// La versión es un hash del contenido de esos archivos: si cambia cualquiera (js, css, imágenes, música),
// cambia sw.js, el navegador lo nota en la próxima visita y baja la versión nueva. No hay que subirla a mano.
import { createHash } from 'node:crypto';
import { readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const FUENTES = ['fuentes/LuckiestGuy-Regular.ttf', 'fuentes/Nunito-Bold.ttf', 'fuentes/Nunito-ExtraBold.ttf'];
// Base común de los juegos (sw-base.js, sin-conexion.js, entrada, sonido…): la usan todos los instalables
const COMUN = 'jugar/comun';

// `deAfuera`: lo que el juego usa desde fuera de su carpeta (ver su config.js, catalogo.js y estilos.css).
// Si falta algo acá, ese archivo no anda sin conexión.
// `recursos`: carpetas de dibujos y sonidos opcionales. El build escribe recursos.json con los que existen, así el
// juego no pide archivos que todavía no se hicieron (y sin conexión no falla ninguno).
export const JUEGOS = [
	{
		nombre: 'Caperucita',
		carpeta: 'jugar/caperucita',
		deAfuera: [COMUN, 'img/personajes/regina', 'img/personajes/rocanon', ...FUENTES, 'favicon.svg'],
	},
	{
		nombre: 'Keimy',
		carpeta: 'jugar/keimy',
		recursos: ['img', 'sonidos'],
		deAfuera: [
			COMUN,
			...['kiribiki', 'papa', 'anita', 'lobo', 'dragones', 'sirenhadas', 'cleo', 'hada_madrina', 'gobi'].map((p) => `img/personajes/${p}.webp`),
			...FUENTES,
			'favicon.svg',
		],
	},
	{
		nombre: 'Tomás y el Laberinto del Bosque',
		carpeta: 'jugar/laberinto-de-hormigas',
		deAfuera: [COMUN, ...FUENTES, 'favicon.svg'],
	},
];

export async function archivos(raiz, ruta) {
	const completa = join(raiz, ruta);
	if (!(await stat(completa)).isDirectory()) return [ruta];
	const entradas = await readdir(completa, { recursive: true, withFileTypes: true });
	return entradas.filter((e) => e.isFile()).map((e) => relative(raiz, join(e.parentPath, e.name)).split(sep).join('/'));
}

// Lo que va en recursos.json (también lo usa scripts/empaquetar-itch.mjs)
export async function listarRecursos(raiz, carpeta, recursos) {
	const base = join(raiz, carpeta);
	return (await Promise.all(recursos.map((r) => archivos(base, r).catch(() => []))))
		.flat()
		.filter((r) => !r.endsWith('.md'))
		.sort();
}

async function escribirRecursos(dist, carpeta, recursos) {
	const existentes = await listarRecursos(dist, carpeta, recursos);
	await writeFile(join(dist, carpeta, 'recursos.json'), JSON.stringify(existentes));
	return existentes.length;
}

export async function completarServiceWorker(dist, { carpeta, deAfuera, recursos = [] }) {
	if (recursos.length) await escribirRecursos(dist, carpeta, recursos);
	// El propio sw.js no se guarda y los íconos solo los usa el sistema al instalar
	const fuera = (r) => r === `${carpeta}/sw.js` || r.startsWith(`${carpeta}/iconos/`);
	const lista = (await Promise.all([carpeta, ...deAfuera].map((r) => archivos(dist, r))))
		.flat()
		.filter((r) => !fuera(r))
		.sort();
	const hash = createHash('sha256');
	for (const ruta of lista) hash.update(ruta).update(await readFile(join(dist, ruta)));
	const version = hash.digest('hex').slice(0, 12);
	// La página del juego se pide como /jugar/<juego>/ (index.html redirige a esa dirección)
	const urls = lista.map((r) => '/' + r.replace(/(^|\/)index\.html$/, '$1'));

	const sw = join(dist, carpeta, 'sw.js');
	const fuente = await readFile(sw, 'utf8');
	const completo = fuente
		.replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`)
		.replace(/^const ARCHIVOS = .*$/m, `const ARCHIVOS = ${JSON.stringify(urls)};`);
	if (completo === fuente) throw new Error(`${carpeta}/sw.js: no se encontraron las líneas de VERSION y ARCHIVOS`);
	await writeFile(sw, completo);
	return { version, urls };
}

// Los .md de public/jugar/ (CLAUDE.md, README de dibujos y sonidos) son para quien trabaja en el repo: no se publican
export async function sacarNotas(dist) {
	const notas = (await archivos(dist, 'jugar')).filter((r) => r.endsWith('.md'));
	await Promise.all(notas.map((r) => rm(join(dist, r))));
	return notas.length;
}

export default function pwaJuegos() {
	return {
		name: 'pwa-juegos',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const notas = await sacarNotas(fileURLToPath(dir));
				logger.info(`${notas} notas .md sacadas de jugar/`);
				for (const juego of JUEGOS) {
					const { version, urls } = await completarServiceWorker(fileURLToPath(dir), juego);
					logger.info(`sw.js del juego ${juego.nombre}: versión ${version}, ${urls.length} archivos`);
				}
			},
		},
	};
}
