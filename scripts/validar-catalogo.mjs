// Valida src/data/juegos.json contra sus listas cerradas (categorias.json, tags.json, zonas.json).
// Se usa desde npm test (tests/catalogo.test.mjs) y desde el build (integración de Astro): si hay un error, el build falla.
// Se rechazan los campos desconocidos para que no aparezcan campos sin documentar en CLAUDE.md.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const DATOS = new URL('../src/data/', import.meta.url);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const CAMPOS_JUEGO = ['nombre', 'slug', 'descripcion', 'portada', 'tipo', 'requisitos', 'estado', 'categoria', 'tags', 'zona', 'personajes', 'plataformas', 'itch'];
const OBLIGATORIOS_JUEGO = ['nombre', 'slug', 'descripcion', 'portada', 'categoria', 'tags', 'zona', 'personajes', 'plataformas'];
const PLATAFORMAS = ['web', 'local', 'pwa', 'playStore', 'apk'];
const CAMPOS_ZONA = ['slug', 'nombre', 'descripcion', 'idMapa'];
const CAMPOS_LISTA = ['slug', 'nombre'];

const esTexto = (v) => typeof v === 'string' && v.trim() !== '';
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function revisarCampos(obj, permitidos, obligatorios, donde, errores) {
	if (!esObjeto(obj)) return errores.push(`${donde}: tiene que ser un objeto`);
	for (const k of Object.keys(obj)) if (!permitidos.includes(k)) errores.push(`${donde}: campo desconocido "${k}"`);
	for (const k of obligatorios) if (!(k in obj)) errores.push(`${donde}: falta "${k}"`);
}

function revisarLista(lista, campos, nombre, errores) {
	if (!Array.isArray(lista)) return errores.push(`${nombre}: tiene que ser una lista`), [];
	const slugs = new Set();
	lista.forEach((item, i) => {
		const donde = `${nombre}[${item?.slug ?? i}]`;
		revisarCampos(item, campos, campos, donde, errores);
		for (const k of campos) if (k in (item ?? {}) && !esTexto(item[k])) errores.push(`${donde}: "${k}" tiene que ser texto`);
		if (!SLUG.test(item?.slug ?? '')) errores.push(`${donde}: slug inválido`);
		if (slugs.has(item?.slug)) errores.push(`${donde}: slug repetido`);
		slugs.add(item?.slug);
	});
	return slugs;
}

function revisarPlataformas(p, donde, errores) {
	revisarCampos(p, PLATAFORMAS, [], donde, errores);
	if (!esObjeto(p)) return;
	for (const k of ['web', 'local', 'pwa', 'playStore']) if (k in p && !esTexto(p[k])) errores.push(`${donde}.${k}: tiene que ser texto`);
	if (p.local && !/^\/jugar\/[a-z0-9-]+\/$/.test(p.local)) errores.push(`${donde}.local: tiene que ser /jugar/<slug>/`);
	if (p.pwa && !p.local) errores.push(`${donde}.pwa: va junto con "local"`);
	if ('apk' in p) {
		if (!Array.isArray(p.apk) || p.apk.length === 0) errores.push(`${donde}.apk: tiene que ser una lista no vacía`);
		else p.apk.forEach((a, i) => {
			revisarCampos(a, ['etiqueta', 'url'], ['etiqueta', 'url'], `${donde}.apk[${i}]`, errores);
			if (esObjeto(a) && (!esTexto(a.etiqueta) || !esTexto(a.url))) errores.push(`${donde}.apk[${i}]: etiqueta y url tienen que ser texto`);
		});
	}
}

function revisarTextos(lista, donde, errores, { permitidos } = {}) {
	if (!Array.isArray(lista)) return errores.push(`${donde}: tiene que ser una lista`);
	const vistos = new Set();
	for (const v of lista) {
		if (!esTexto(v)) errores.push(`${donde}: "${v}" tiene que ser texto`);
		else if (permitidos && !permitidos.has(v)) errores.push(`${donde}: "${v}" no está en la lista`);
		if (vistos.has(v)) errores.push(`${donde}: "${v}" repetido`);
		vistos.add(v);
	}
}

export function validarCatalogo({ juegos, zonas, categorias, tags }) {
	const errores = [];
	const slugsCategorias = revisarLista(categorias, CAMPOS_LISTA, 'categorias.json', errores);
	const slugsTags = revisarLista(tags, CAMPOS_LISTA, 'tags.json', errores);
	const slugsZonas = revisarLista(zonas, CAMPOS_ZONA, 'zonas.json', errores);
	if (Array.isArray(zonas)) {
		const ids = zonas.map((z) => z?.idMapa);
		ids.forEach((id, i) => ids.indexOf(id) !== i && errores.push(`zonas.json: idMapa "${id}" repetido`));
	}

	if (!Array.isArray(juegos)) return [...errores, 'juegos.json: tiene que ser una lista'];
	const slugs = new Set();
	juegos.forEach((j, i) => {
		const donde = `juegos.json[${j?.slug ?? i}]`;
		revisarCampos(j, CAMPOS_JUEGO, OBLIGATORIOS_JUEGO, donde, errores);
		if (!esObjeto(j)) return;
		for (const k of ['nombre', 'slug', 'descripcion', 'portada', 'tipo', 'requisitos', 'estado', 'categoria', 'zona'])
			if (k in j && !esTexto(j[k])) errores.push(`${donde}: "${k}" tiene que ser texto`);
		if ('itch' in j && j.itch !== false) errores.push(`${donde}: "itch" solo puede ser false (si va a itch.io, no se pone)`);
		if (!SLUG.test(j.slug ?? '')) errores.push(`${donde}: slug inválido (minúsculas, números y guiones)`);
		if (slugs.has(j.slug)) errores.push(`${donde}: slug repetido`);
		slugs.add(j.slug);
		if ('categoria' in j && !slugsCategorias.has(j.categoria)) errores.push(`${donde}: categoría "${j.categoria}" no está en categorias.json`);
		if ('zona' in j && !slugsZonas.has(j.zona)) errores.push(`${donde}: zona "${j.zona}" no está en zonas.json`);
		if ('tags' in j) revisarTextos(j.tags, `${donde}.tags`, errores, { permitidos: slugsTags });
		if ('personajes' in j) revisarTextos(j.personajes, `${donde}.personajes`, errores);
		if ('plataformas' in j) revisarPlataformas(j.plataformas, `${donde}.plataformas`, errores);
	});
	return errores;
}

export async function leerCatalogo() {
	const leer = async (archivo) => JSON.parse(await readFile(new URL(archivo, DATOS), 'utf8'));
	const [juegos, zonas, categorias, tags] = await Promise.all(['juegos.json', 'zonas.json', 'categorias.json', 'tags.json'].map(leer));
	return { juegos, zonas, categorias, tags };
}

// Integración de Astro: en el build un catálogo inválido corta; en dev solo avisa, para no frenar mientras se edita.
export default function validarCatalogoAstro() {
	return {
		name: 'validar-catalogo',
		hooks: {
			'astro:config:setup': async ({ command, logger }) => {
				const errores = validarCatalogo(await leerCatalogo());
				if (errores.length === 0) return;
				const texto = `Catálogo inválido:\n- ${errores.join('\n- ')}`;
				if (command === 'build') throw new Error(texto);
				logger.warn(texto);
			},
		},
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const errores = validarCatalogo(await leerCatalogo());
	if (errores.length) {
		console.error(`Catálogo inválido:\n- ${errores.join('\n- ')}`);
		process.exit(1);
	}
	console.log('Catálogo válido.');
}
