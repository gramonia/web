// Arma el ZIP de un juego web para subirlo a itch.io como juego HTML.
//   node scripts/empaquetar-itch.mjs <slug>     → itch/<slug>.zip
//   node scripts/empaquetar-itch.mjs --todos    → todos los que tienen plataformas.local, salvo los "Próximamente" y los `itch: false`
// - El ZIP mantiene las carpetas del sitio (jugar/<slug>/, jugar/comun/, img/, fuentes/) y el index.html del juego va
//   en la raíz, con <base href="jugar/<slug>/">: así los imports y las rutas del juego valen sin cambiarlos.
// - Los archivos salen de la carpeta del juego y de seguir las referencias de cada HTML, CSS, JS y JSON.
// - Todo se adapta en la copia que va al ZIP: public/ no se toca.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { cadenasJs, HUECO } from './cadenas-js.mjs';
import { JUEGOS as INSTALABLES, archivos, listarRecursos } from './pwa-juegos.mjs';
import { leerCatalogo } from './validar-catalogo.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(RAIZ, 'public');
const SITIO = 'https://gramonia.com.ar';
// De jugar/<slug>/ (el <base>) a la raíz del ZIP
const A_LA_RAIZ = '../../';
const REEMPLAZOS = { 'jugar/comun/ranking.js': join(RAIZ, 'plantillas/itch/ranking.js') };
const LICENCIA = join(RAIZ, 'plantillas/itch/LICENSE.txt');
const AFUERA = /(^|\/)(\.[^/]*|[^/]+\.md|sw\.js|sw-base\.js|manifest\.webmanifest|index\.html)$/;

// https://itch.io/docs/creators/html5#zip-file-requirements
const MB = 1024 * 1024;
export const LIMITES = { archivos: 1000, total: 500 * MB, archivo: 200 * MB, ruta: 240 };

// ---------- Rutas ----------

const RUTA_DEL_SITIO = /(^|["'(=\s,])\/(?=(?:img|fuentes|jugar)\/|favicon\.)/g;
const EXTENSION = /\.(webp|png|jpe?g|gif|svg|avif|mp3|ogg|wav|m4a|json|ttf|otf|woff2?|m?js|css|html|wasm)$/i;
const ESQUEMA = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** ¿El texto lo resuelve el propio módulo (import, o `new URL(…, import.meta.url)`) y no la página? */
const esDelModulo = (codigo, { inicio, fin }) =>
	/(?:\bfrom|\bimport|\bimport\s*\()\s*$/.test(codigo.slice(Math.max(0, inicio - 40), inicio)) || /^\s*,\s*import\.meta\.url/.test(codigo.slice(fin, fin + 60));

const subirDesde = (ruta) => `${posix.relative(posix.dirname(ruta), '.')}/`;

// ---------- Adaptar ----------

function adaptarJs(ruta, codigo) {
	let salida = '';
	let hasta = 0;
	const trozos = cadenasJs(codigo).flatMap((c) => c.trozos.map((t, k) => ({ ...t, k, cadena: c })));
	for (const { inicio, fin, k, cadena } of trozos.sort((a, b) => a.inicio - b.inicio)) {
		let texto = codigo.slice(inicio, fin);
		if (texto === '/' && cadena.texto === '/' && /\.startsWith\(\s*$/.test(codigo.slice(Math.max(0, cadena.inicio - 30), cadena.inicio))) {
			// "¿Es una ruta del sitio?" (keimy/imagenes.js): en el ZIP esas rutas ya no empiezan con "/"
			texto = A_LA_RAIZ;
		} else {
			const subir = esDelModulo(codigo, cadena) ? subirDesde(ruta) : A_LA_RAIZ;
			texto = texto
				.replace(/(<a\b[^>]*?\s)href=(\\?["'])\/(?!\/)/g, `$1target="_blank" rel="noopener" href=$2${SITIO}/`)
				// Después de un `${…}`, la "/" sigue una ruta: no la empieza
				.replace(RUTA_DEL_SITIO, (todo, antes) => (k > 0 && antes === '' ? todo : antes + subir));
		}
		salida += codigo.slice(hasta, inicio) + texto;
		hasta = fin;
	}
	return salida + codigo.slice(hasta);
}

// Comentarios, url(…), @import "…" y textos, en ese orden, para no confundir unos con otros
const PIEZAS_CSS = /\/\*[\s\S]*?\*\/|(?<url>url\(\s*)(?:"(?<doble>[^"]*)"|'(?<simple>[^']*)'|(?<suelta>[^)"'\s]*))\s*\)|(?<import>@import\s+)(?:"(?<importDoble>[^"]*)"|'(?<importSimple>[^']*)')|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;
const valorCss = (g) => g.doble ?? g.simple ?? g.suelta ?? g.importDoble ?? g.importSimple;

function adaptarCss(css, subir) {
	return css.replace(PIEZAS_CSS, (pieza, ...resto) => {
		const g = resto.at(-1);
		if (!g.url && !g.import) return pieza;
		return pieza.replace(RUTA_DEL_SITIO, `$1${subir}`);
	});
}

const PIEZAS_HTML = /(?<margen>\n[ \t]*)?(?:(?<comentario><!--[\s\S]*?-->)|(?<etiqueta><(?<nombre>[a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*>)(?:(?<=<(?:script|style)\b(?:"[^"]*"|'[^']*'|[^'">])*>)(?<contenido>[\s\S]*?)(?<cierre><\/(?:script|style)>))?)/gi;
const atributo = (etiqueta, nombre) => {
	const m = etiqueta.match(new RegExp(`\\s${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'));
	return m ? m[1] ?? m[2] ?? m[3] : null;
};
const esModuloOJs = (etiqueta) => /^(?:module|text\/javascript)?$/i.test(atributo(etiqueta, 'type') ?? '');

function linkAlSitio(etiqueta, carpeta) {
	const href = atributo(etiqueta, 'href');
	if (href === null || href.startsWith('#') || ESQUEMA.test(href)) return etiqueta;
	return etiqueta
		.replace(/\s(?:target|rel)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+)/gi, '')
		.replace(/\shref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+)/i, () => ` href="${new URL(href, `${SITIO}/${carpeta}/`).href}" target="_blank" rel="noopener"`);
}

// En itch no se vuelve a ningún lado: se va al sitio por primera vez. Incluye `title` y `aria-label` (el botón ⌂)
const nombrarLinks = (html) =>
	html.replace(/<a\b[\s\S]*?<\/a>/gi, (link) => link.replace(/Volver (?:al mapa|a (?:la web de )?Gramonia)/g, 'Más juegos en Gramonia'));

function adaptarHtml(html, carpeta) {
	const adaptado = nombrarLinks(html).replace(PIEZAS_HTML, (pieza, ...resto) => {
		const { margen = '', comentario, etiqueta, nombre, contenido, cierre = '' } = resto.at(-1);
		if (comentario) return pieza;
		const tipo = nombre.toLowerCase();
		// Instalable y sin internet: en itch no va
		if (tipo === 'link' && atributo(etiqueta, 'rel') === 'manifest') return '';
		if (tipo === 'script' && /(^|\/)sin-conexion\.js$/.test(atributo(etiqueta, 'src') ?? '')) return '';
		if (tipo === 'a') return margen + linkAlSitio(etiqueta, carpeta);
		let adentro = contenido ?? '';
		if (tipo === 'style') adentro = adaptarCss(adentro, A_LA_RAIZ);
		if (tipo === 'script' && esModuloOJs(etiqueta)) adentro = adaptarJs(`${carpeta}/index.html`, adentro);
		return margen + etiqueta.replace(RUTA_DEL_SITIO, `$1${A_LA_RAIZ}`) + adentro + cierre;
	});
	const conBase = adaptado.replace(/<head\b[^>]*>/i, `$&\n\t<base href="${carpeta}/" />`);
	if (conBase === adaptado) throw new Error(`${carpeta}/index.html: no tiene <head>`);
	return conBase;
}

// ---------- Referencias ----------
// Cada una: { valor, desde } — `desde` son las carpetas contra las que se puede resolver, en orden. En `valor`, HUECO
// es una parte que se conoce recién al jugar. Se buscan en los archivos ya adaptados.

const PIDE_ARCHIVO = /(?:\bfetch\(|\bnew URL\(|\bnew Audio\(|\.src\s*=)\s*$/;

function referenciasDeEtiqueta(etiqueta) {
	const valores = ['src', 'href', 'poster', 'data-src'].map((a) => atributo(etiqueta, a));
	const varias = (atributo(etiqueta, 'srcset') ?? '').split(',').map((s) => s.trim().split(/\s+/)[0]);
	return [...valores, ...varias].filter(Boolean);
}

const referenciasCss = (css) =>
	[...css.matchAll(PIEZAS_CSS)].filter(({ groups: g }) => g.url || g.import).map(({ groups }) => valorCss(groups));

function referenciasJs(ruta, codigo, carpeta) {
	const suya = posix.dirname(ruta);
	const refs = [];
	for (const cadena of cadenasJs(codigo)) {
		const { texto, inicio, fin } = cadena;
		if (esDelModulo(codigo, cadena)) {
			refs.push({ valor: texto, desde: [suya] });
			continue;
		}
		const desde = ruta.endsWith('.json') ? [suya, carpeta] : [carpeta, suya];
		if (/[\s<>"'(){};,|]/.test(texto)) {
			for (const [etiqueta, nombre] of texto.matchAll(/<([a-z][\w-]*)[^<>]*/gi)) {
				if (nombre.toLowerCase() !== 'a') refs.push(...referenciasDeEtiqueta(etiqueta).map((valor) => ({ valor, desde: [carpeta] })));
			}
			refs.push(...referenciasCss(texto).map((valor) => ({ valor, desde: [carpeta] })));
			continue;
		}
		const relativa = /^\.\.?\//.test(texto) && !/^[./]+$/.test(texto);
		// Un nombre suelto ('juego.mp3') suele completarse después con su carpeta: solo cuenta si se pide así
		const archivo = EXTENSION.test(texto) && (texto.includes('/') || PIDE_ARCHIVO.test(codigo.slice(Math.max(0, inicio - 30), inicio)));
		if (!relativa && !archivo) continue;
		const sigue = !EXTENSION.test(texto) && !texto.endsWith('/') && /^\s*\+/.test(codigo.slice(fin, fin + 20));
		refs.push({ valor: sigue ? texto + HUECO : texto, desde });
	}
	return refs;
}

function referenciasHtml(html, carpeta) {
	const refs = [];
	for (const { groups: g } of html.matchAll(PIEZAS_HTML)) {
		const tipo = g.nombre?.toLowerCase();
		if (!tipo || tipo === 'a' || tipo === 'base') continue;
		const valores = [...referenciasDeEtiqueta(g.etiqueta), ...referenciasCss(atributo(g.etiqueta, 'style') ?? '')];
		if (tipo === 'style') valores.push(...referenciasCss(g.contenido ?? ''));
		refs.push(...valores.map((valor) => ({ valor, desde: [carpeta] })));
		if (tipo === 'script' && esModuloOJs(g.etiqueta)) refs.push(...referenciasJs(`${carpeta}/index.html`, g.contenido ?? '', carpeta));
	}
	return refs;
}

/** Lo que pide un archivo ya adaptado. `carpeta`: la del juego (jugar/<slug>), contra la que resuelve la página. */
export function referencias(ruta, texto, carpeta) {
	let refs = [];
	if (/\.html$/.test(ruta)) refs = referenciasHtml(texto, carpeta);
	else if (/\.css$/.test(ruta)) refs = referenciasCss(texto).map((valor) => ({ valor, desde: [posix.dirname(ruta)] }));
	else if (/\.(m?js|json)$/.test(ruta)) refs = referenciasJs(ruta, texto, carpeta);
	return refs
		.map((r) => ({ ...r, valor: r.valor.replace(/[?#].*$/s, '') }))
		.filter(({ valor }) => valor && !valor.startsWith(HUECO) && !ESQUEMA.test(valor));
}

const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Los archivos de `existentes` a los que apunta una referencia: uno, los de una carpeta o los que coinciden. */
export function resolver({ valor, desde }, existentes, carpeta) {
	if (valor.startsWith('/')) return [];
	for (const base of desde) {
		const ruta = posix.join(base, valor);
		if (existentes.has(ruta)) return [ruta];
		const [fijo, ...huecos] = ruta.split(HUECO);
		const otroJuego = /^jugar\/(?:([^/]*)\/?)?$/.exec(fijo);
		if (otroJuego && `jugar/${otroJuego[1]}` !== carpeta && otroJuego[1] !== 'comun' && (huecos.length || [...existentes].some((e) => e.startsWith(fijo)))) {
			throw new Error(`"${mostrar(valor)}" abarca juegos enteros: tiene que apuntar a los archivos que usa`);
		}
		const todos = [...existentes];
		const enCarpeta = !huecos.length && todos.filter((e) => e.startsWith(ruta.replace(/\/?$/, '/')));
		if (enCarpeta && enCarpeta.length) return enCarpeta;
		// Una parte variable es un nombre; si así no hay ninguno, puede traer subcarpetas (keimy: `img/${nombre}.webp`)
		for (const comodin of huecos.length ? ['[^/]*', '.*'] : []) {
			const regex = new RegExp(`^${ruta.split(HUECO).map(escapar).join(comodin)}${ruta.endsWith('/') ? '' : '$'}`);
			const coinciden = todos.filter((e) => regex.test(e));
			if (coinciden.length) return coinciden;
		}
	}
	return [];
}

const mostrar = (valor) => valor.replaceAll(HUECO, '${…}');

const conOtrasMayusculas = ({ valor, desde }, existentes) => {
	const buscadas = desde.map((d) => posix.join(d, valor).toLowerCase());
	return [...existentes].find((e) => buscadas.includes(e.toLowerCase()));
};

function noExiste(ruta, ref, existentes) {
	const buscada = posix.join(ref.desde[0], ref.valor);
	const parecida = conOtrasMayusculas(ref, existentes);
	const pista = parecida ? ` El archivo se llama "${parecida}": tienen que coincidir las mayúsculas.` : '';
	return new Error(`${ruta} apunta a "${mostrar(ref.valor)}" (${mostrar(buscada)}), que no existe o no va en el ZIP.${pista}`);
}

// ---------- Armar ----------

// Los íconos que solo nombra el manifest son para instalar la app
async function iconosDelManifest(carpeta) {
	const manifest = await readFile(join(PUBLIC, carpeta, 'manifest.webmanifest'), 'utf8').catch(() => null);
	return manifest ? (JSON.parse(manifest).icons ?? []).map((i) => posix.join(carpeta, i.src)) : [];
}

// Las licencias de las fuentes piden ir con ellas: fuentes/Nunito-Bold.ttf → fuentes/Nunito-OFL.txt
function licenciasDe(ruta, existentes) {
	const [, familia] = /^(.*\/[^/-]+)[^/]*\.(?:ttf|otf|woff2?)$/i.exec(ruta) ?? [];
	if (!familia) return [];
	const licencias = [...existentes].filter((r) => r.startsWith(`${familia}-`) && r.endsWith('.txt'));
	if (!licencias.length) throw new Error(`${ruta} no tiene su licencia al lado (${familia}-….txt)`);
	return licencias;
}

/** Los archivos del ZIP de un juego del catálogo, ya adaptados: Map de ruta → Buffer. */
export async function armarPaquete(juego) {
	const carpeta = juego.plataformas.local.replace(/^\/|\/$/g, '');
	const existentes = new Set((await archivos(PUBLIC, '.')).filter((r) => !AFUERA.test(r)));
	const generados = new Map();
	const opcionales = INSTALABLES.find((j) => j.carpeta === carpeta)?.recursos ?? [];
	if (opcionales.length) {
		generados.set(`${carpeta}/recursos.json`, Buffer.from(JSON.stringify(await listarRecursos(PUBLIC, carpeta, opcionales))));
		existentes.add(`${carpeta}/recursos.json`);
	}
	// Los dibujos y sonidos opcionales pueden faltar: el juego lo sabe por recursos.json
	const esOpcional = (ref) =>
		opcionales.some((r) => posix.join(carpeta, ref.valor).startsWith(`${carpeta}/${r}/`)) && !conOtrasMayusculas(ref, existentes);

	const paquete = new Map();
	const iconos = new Set(await iconosDelManifest(carpeta));
	const pendientes = [...existentes].filter((r) => r.startsWith(`${carpeta}/`) && !iconos.has(r));
	const vistos = new Set(pendientes);
	const seguir = (ruta, texto) => {
		for (const ref of referencias(ruta, texto, carpeta)) {
			let hallados;
			try {
				hallados = resolver(ref, existentes, carpeta);
			} catch (error) {
				throw new Error(`${ruta}: ${error.message}`);
			}
			if (!hallados.length && !esOpcional(ref)) throw noExiste(ruta, ref, existentes);
			for (const r of hallados) if (!vistos.has(r)) vistos.add(r), pendientes.push(r);
		}
	};

	const index = adaptarHtml(await readFile(join(PUBLIC, carpeta, 'index.html'), 'utf8'), carpeta);
	paquete.set('index.html', Buffer.from(index));
	paquete.set('LICENSE.txt', await readFile(LICENCIA));
	seguir('index.html', index);
	while (pendientes.length) {
		const ruta = pendientes.pop();
		const original = generados.get(ruta) ?? (await readFile(REEMPLAZOS[ruta] ?? join(PUBLIC, ruta)));
		if (!/\.(m?js|json|css)$/.test(ruta)) {
			paquete.set(ruta, original);
			for (const r of licenciasDe(ruta, existentes)) if (!vistos.has(r)) vistos.add(r), pendientes.push(r);
			continue;
		}
		let texto;
		try {
			texto = ruta.endsWith('.css') ? adaptarCss(original.toString(), subirDesde(ruta)) : adaptarJs(ruta, original.toString());
		} catch (error) {
			throw new Error(`${ruta}, ${error.message}`);
		}
		paquete.set(ruta, Buffer.from(texto));
		seguir(ruta, texto);
	}
	return new Map([...paquete].sort(([a], [b]) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a < b ? -1 : 1)));
}

/** Los límites de itch que no se cumplen. `pesos`: [[ruta, bytes], …] */
export function revisarLimites(pesos) {
	const errores = [];
	const total = pesos.reduce((suma, [, bytes]) => suma + bytes, 0);
	if (pesos.length > LIMITES.archivos) errores.push(`${pesos.length} archivos (máximo ${LIMITES.archivos})`);
	if (total > LIMITES.total) errores.push(`${peso(total)} descomprimido (máximo ${peso(LIMITES.total)})`);
	for (const [ruta, bytes] of pesos) {
		if (bytes > LIMITES.archivo) errores.push(`${ruta} pesa ${peso(bytes)} (máximo ${peso(LIMITES.archivo)})`);
		if (ruta.length > LIMITES.ruta) errores.push(`${ruta} tiene ${ruta.length} caracteres (máximo ${LIMITES.ruta})`);
	}
	return errores;
}

// ---------- ZIP ----------

const NOMBRE_UTF8 = 0x0800;
const FECHA = 0x0021; // 1/1/1980: con los mismos archivos sale el mismo ZIP

export function escribirZip(paquete) {
	const partes = [];
	const indice = [];
	let lugar = 0;
	for (const [ruta, datos] of paquete) {
		const nombre = Buffer.from(ruta, 'utf8');
		const comprimido = deflateRawSync(datos, { level: 9 });
		const conviene = comprimido.length < datos.length;
		const cuerpo = conviene ? comprimido : datos;
		// Lo que comparten el encabezado de cada archivo y su entrada en el índice
		const comunes = Buffer.alloc(26);
		comunes.writeUInt16LE(20, 0); // versión 2.0
		comunes.writeUInt16LE(NOMBRE_UTF8, 2);
		comunes.writeUInt16LE(conviene ? 8 : 0, 4);
		comunes.writeUInt16LE(0, 6);
		comunes.writeUInt16LE(FECHA, 8);
		comunes.writeUInt32LE(crc32(datos), 10);
		comunes.writeUInt32LE(cuerpo.length, 14);
		comunes.writeUInt32LE(datos.length, 18);
		comunes.writeUInt16LE(nombre.length, 22);
		partes.push(Buffer.from('PK\x03\x04', 'latin1'), comunes, nombre, cuerpo);

		const final = Buffer.alloc(14); // sin comentario ni atributos
		final.writeUInt32LE(lugar, 10);
		indice.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comunes, final, nombre);
		lugar += 4 + comunes.length + nombre.length + cuerpo.length;
	}
	const largoIndice = indice.reduce((suma, b) => suma + b.length, 0);
	const cierre = Buffer.alloc(22);
	cierre.write('PK\x05\x06', 'latin1');
	cierre.writeUInt16LE(paquete.size, 8);
	cierre.writeUInt16LE(paquete.size, 10);
	cierre.writeUInt32LE(largoIndice, 12);
	cierre.writeUInt32LE(lugar, 16);
	return Buffer.concat([...partes, ...indice, cierre]);
}

// ---------- Comando ----------

const peso = (bytes) => (bytes < MB ? `${Math.round(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`);

/** Los juegos web hechos acá que se suben a itch. */
export const paraItch = (juegos) => juegos.filter((j) => j.plataformas.local && j.estado !== 'Próximamente' && j.itch !== false);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const salir = (mensaje) => {
		console.error(mensaje);
		process.exit(1);
	};
	const [cual, ...sobra] = process.argv.slice(2);
	if (!cual || sobra.length) salir('Uso: node scripts/empaquetar-itch.mjs <slug> | --todos');
	const { juegos } = await leerCatalogo();
	const conCarpeta = juegos.filter((j) => j.plataformas.local);
	const elegidos = cual === '--todos' ? paraItch(juegos) : conCarpeta.filter((j) => j.slug === cual);
	if (!elegidos.length) salir(`No hay un juego web "${cual}". Los que hay: ${conCarpeta.map((j) => j.slug).join(', ')}.`);

	await mkdir(join(RAIZ, 'itch'), { recursive: true });
	for (const juego of elegidos) {
		try {
			const paquete = await armarPaquete(juego);
			const pesos = [...paquete].map(([ruta, datos]) => [ruta, datos.length]);
			const errores = revisarLimites(pesos);
			if (errores.length) throw new Error(`no entra en itch:\n- ${errores.join('\n- ')}`);
			const zip = escribirZip(paquete);
			await writeFile(join(RAIZ, 'itch', `${juego.slug}.zip`), zip);
			const total = pesos.reduce((suma, [, bytes]) => suma + bytes, 0);
			console.log(`itch/${juego.slug}.zip: ${paquete.size} archivos, ${peso(zip.length)} (${peso(total)} descomprimido)`);
		} catch (error) {
			salir(`${juego.slug}: ${error.message}`);
		}
	}
}
