// Encuentra los textos ('…', "…" y `…`) de un archivo JS o JSON, sin confundirlos con comentarios ni expresiones
// regulares. No es un parser: alcanza para leer y cambiar rutas (scripts/empaquetar-itch.mjs) sin sumar dependencias.

/** Ocupa el lugar de cada `${…}` en el `texto` de una plantilla. */
export const HUECO = '\0';

const PALABRA = /[\w$\u00a1-\uffff]+/y;
const REGEX = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;
// Después de estas palabras, "/" empieza una expresión regular; después de cualquier otra, divide
const ANTES_DE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'await', 'yield']);
const VALOR = 'valor';

const divide = (previo) => previo === VALOR || previo === ')' || previo === ']' || (/[\w$]$/.test(previo) && !ANTES_DE_REGEX.has(previo));

/**
 * Devuelve [{ inicio, fin, trozos, texto }] en orden de aparición: `inicio` y `fin` incluyen las comillas, `trozos`
 * son los pedazos literales ({ inicio, fin }; uno solo salvo en las plantillas) y `texto`, los trozos unidos con HUECO.
 */
export function cadenasJs(codigo) {
	const cadenas = [];
	let i = 0;

	const fallar = (que, donde) => {
		throw new Error(`línea ${codigo.slice(0, donde).split('\n').length}: ${que} sin cerrar`);
	};
	const probar = (regex) => {
		regex.lastIndex = i;
		return regex.exec(codigo)?.[0] ?? null;
	};
	const anotar = (inicio, trozos) => {
		cadenas.push({ inicio, fin: i, trozos, texto: trozos.map((t) => codigo.slice(t.inicio, t.fin)).join(HUECO) });
	};

	function leerTexto(comilla) {
		const inicio = i++;
		while (codigo[i] !== comilla) {
			if (i >= codigo.length || codigo[i] === '\n') fallar('texto', inicio);
			i += codigo[i] === '\\' ? 2 : 1;
		}
		i++;
		anotar(inicio, [{ inicio: inicio + 1, fin: i - 1 }]);
	}

	function leerPlantilla() {
		const inicio = i++;
		const trozos = [];
		let desde = i;
		while (codigo[i] !== '`') {
			if (i >= codigo.length) fallar('plantilla', inicio);
			if (codigo[i] === '\\') i += 2;
			else if (codigo.startsWith('${', i)) {
				trozos.push({ inicio: desde, fin: i });
				i += 2;
				leerCodigo(true);
				desde = i;
			} else i++;
		}
		trozos.push({ inicio: desde, fin: i });
		i++;
		anotar(inicio, trozos);
	}

	function leerCodigo(enPlantilla) {
		const inicio = i;
		let previo = '';
		let llaves = 0;
		while (i < codigo.length) {
			const c = codigo[i];
			if (/\s/.test(c)) i++;
			else if (codigo.startsWith('//', i)) i = (codigo.indexOf('\n', i) + 1 || codigo.length + 1) - 1;
			else if (codigo.startsWith('/*', i)) {
				const cierre = codigo.indexOf('*/', i + 2);
				if (cierre < 0) fallar('comentario', i);
				i = cierre + 2;
			} else if (c === "'" || c === '"') leerTexto(c), (previo = VALOR);
			else if (c === '`') leerPlantilla(), (previo = VALOR);
			else {
				const palabra = probar(PALABRA);
				const regex = !palabra && c === '/' && !divide(previo) ? probar(REGEX) : null;
				if (palabra || regex) {
					// En `algo.return`, la palabra es un nombre y no una orden
					previo = regex || previo === '.' ? VALOR : palabra;
					i += (palabra ?? regex).length;
					continue;
				}
				if (c === '{') llaves++;
				if (c === '}' && llaves-- === 0 && enPlantilla) return void i++;
				previo = c;
				i++;
			}
		}
		if (enPlantilla) fallar('plantilla', inicio);
	}

	leerCodigo(false);
	return cadenas.sort((a, b) => a.inicio - b.inicio);
}
