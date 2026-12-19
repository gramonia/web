// Crea un juego web nuevo desde la plantilla (plantillas/juego/), listo para iterar su mecánica.
//   node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]
// - Copia la plantilla a public/jugar/<slug>/ y su test a tests/<slug>.test.mjs.
// - Agrega la entrada a src/data/juegos.json con estado "Próximamente": se lista sin botón "Jugar", su página lleva
//   noindex y no va al sitemap. Al publicarlo se cambia el estado y se suma a customPages (ver su CLAUDE.md).
import { readFile, writeFile, readdir, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarCatalogo, leerCatalogo } from './validar-catalogo.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PLANTILLA = join(RAIZ, 'plantillas/juego');
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PORTADA = '/img/juegos/proximamente.webp';

const salir = (mensaje) => {
	console.error(mensaje);
	process.exit(1);
};
const existe = (ruta) => access(ruta).then(() => true, () => false);

const [slug, nombre, categoria, zona = 'gramonia-total'] = process.argv.slice(2);
if (!slug || !nombre || !categoria) salir('Uso: node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]');
if (!SLUG.test(slug)) salir(`Slug inválido: "${slug}" (minúsculas, números y guiones).`);

const catalogo = await leerCatalogo();
const cat = catalogo.categorias.find((c) => c.slug === categoria);
const zon = catalogo.zonas.find((z) => z.slug === zona);
if (!cat) salir(`Categoría desconocida: "${categoria}". Las que hay: ${catalogo.categorias.map((c) => c.slug).join(', ')}.`);
if (!zon) salir(`Zona desconocida: "${zona}". Las que hay: ${catalogo.zonas.map((z) => z.slug).join(', ')}.`);
if (catalogo.juegos.some((j) => j.slug === slug)) salir(`Ya hay un juego "${slug}" en juegos.json.`);
const carpeta = join(RAIZ, 'public/jugar', slug);
const test = join(RAIZ, 'tests', `${slug}.test.mjs`);
if (await existe(carpeta)) salir(`Ya existe public/jugar/${slug}/.`);

const reemplazar = (texto) =>
	texto.replaceAll('__SLUG__', slug).replaceAll('__NOMBRE__', nombre).replaceAll('__CATEGORIA__', cat.nombre).replaceAll('__ZONA__', zon.nombre);

const entrada = {
	nombre,
	slug,
	descripcion: `${nombre}: un juego nuevo de Gramonia. ¡Muy pronto!`,
	portada: PORTADA,
	tipo: cat.nombre,
	estado: 'Próximamente',
	categoria,
	tags: [],
	zona,
	personajes: [],
	plataformas: { local: `/jugar/${slug}/` },
};
const juegos = [...catalogo.juegos, entrada];
const errores = validarCatalogo({ ...catalogo, juegos });
if (errores.length) salir(`La entrada nueva no es válida:\n- ${errores.join('\n- ')}`);

await mkdir(carpeta, { recursive: true });
for (const archivo of await readdir(PLANTILLA)) {
	await writeFile(join(carpeta, archivo), reemplazar(await readFile(join(PLANTILLA, archivo), 'utf8')));
}
await writeFile(test, reemplazar(await readFile(join(RAIZ, 'plantillas/juego.test.mjs'), 'utf8')));
await writeFile(join(RAIZ, 'src/data/juegos.json'), `${JSON.stringify(juegos, null, 2)}\n`);

console.log(`Listo: ${nombre} (${slug}), categoría ${cat.nombre}, zona ${zon.nombre}.
  public/jugar/${slug}/       juego (plantilla) y su CLAUDE.md
  tests/${slug}.test.mjs      tests del modelo
  src/data/juegos.json        entrada con estado "Próximamente"
Siguen: completar descripción, tags y personajes en juegos.json, y correr npm test.`);
