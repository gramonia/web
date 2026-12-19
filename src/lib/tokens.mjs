// Lee public/jugar/comun/tokens.css para el muestrario /estetica/ (y su test): nombre, valor, uso, grupo y valor oscuro.

const LINEA = /^\s*--([\w-]+):\s*(.+?);\s*\/\*\s*(.+?)\s*\*\/\s*$/;
const GRUPO = /^\s*\/\*\s*(.+?)\s*\*\/\s*$/;
const OSCURO = /^\s*--([\w-]+):\s*(.+?);\s*$/;

export function leerTokens(css) {
	const raiz = css.slice(css.indexOf(':root {'), css.indexOf('\n}', css.indexOf(':root {')));
	const oscuro = new Map();
	const bloqueOscuro = css.slice(css.indexOf('.con-oscuro {'));
	for (const linea of bloqueOscuro.split('\n')) {
		const m = OSCURO.exec(linea);
		if (m) oscuro.set(m[1], m[2]);
	}
	const tokens = [];
	let grupo = '';
	for (const linea of raiz.split('\n')) {
		const m = LINEA.exec(linea);
		if (m) tokens.push({ nombre: m[1], valor: m[2], uso: m[3], grupo, oscuro: oscuro.get(m[1]) ?? null });
		else {
			const g = GRUPO.exec(linea);
			if (g) grupo = g[1].split(':')[0];
		}
	}
	return tokens;
}
