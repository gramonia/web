import { HERRAMIENTAS, HERRAMIENTAS_INICIALES, PIEDRAS, PRODUCTOS, ETAPAS } from './config.js';
import { objetoPorId } from './catalogo.js';
import { nuevaLimpieza } from './limpieza.js';
import { nuevaPartida, VERSION } from './partida.js';

export const CLAVE = 'gramonia_keimy';

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const natural = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const conocida = (id) => id in HERRAMIENTAS || PRODUCTOS.some((p) => p.id === id && p.tipo !== 'ampliacion');

// Si el objeto cambió en el catálogo (otras piezas o manchas), el encargo vuelve a empezar sucio
function encargoValido(e) {
	if (!esObjeto(e)) return null;
	const objeto = objetoPorId(e.objeto);
	if (!objeto?.jugable) return null;
	const limpieza = nuevaLimpieza(objeto);
	const viejo = esObjeto(e.limpieza) && esObjeto(e.limpieza.piezas) ? e.limpieza.piezas : null;
	const coincide =
		viejo &&
		Object.entries(limpieza.piezas).every(([id, p]) => {
			const v = viejo[id];
			return esObjeto(v) && esObjeto(v.manchas) && Object.entries(p.manchas).every(([m, capas]) => Array.isArray(v.manchas[m]) && v.manchas[m].length === capas.length);
		});
	if (coincide) {
		for (const [id, p] of Object.entries(limpieza.piezas)) {
			const v = viejo[id];
			p.montada = v.montada !== false;
			p.rota = v.rota === true;
			p.arreglos = Array.isArray(v.arreglos) ? v.arreglos.filter((a) => typeof a === 'string') : [];
			for (const [m, capas] of Object.entries(p.manchas)) v.manchas[m].forEach((n, i) => (capas[i] = Math.min(capas[i], natural(n))));
		}
	}
	const fase = ['llega', 'limpiando', 'reluciente'].includes(e.fase) ? e.fase : 'llega';
	return { objeto: objeto.id, cliente: objeto.cliente, fase: coincide ? fase : 'llega', perfume: e.perfume === true, limpieza };
}

// Lee cualquier versión conocida (>=, nunca ==): una partida de una versión más nueva se abre con lo que se entiende
export function migrar(datos) {
	if (!esObjeto(datos) || !(natural(datos.version) >= 1)) return nuevaPartida(semillaNueva());
	const partida = nuevaPartida(natural(datos.azar) || semillaNueva());
	if (datos.version >= 1) {
		const porColor = esObjeto(datos.piedras?.porColor) ? datos.piedras.porColor : {};
		for (const c of PIEDRAS) partida.piedras.porColor[c.id] = natural(porColor[c.id]);
		const suma = Object.values(partida.piedras.porColor).reduce((a, b) => a + b, 0);
		const total = natural(datos.piedras?.total);
		partida.piedras.total = total;
		if (suma !== total) {
			for (const c of PIEDRAS) partida.piedras.porColor[c.id] = 0;
			partida.piedras.porColor[PIEDRAS[0].id] = total;
		}
		const herramientas = Array.isArray(datos.herramientas) ? datos.herramientas.filter((h) => typeof h === 'string' && conocida(h)) : [];
		partida.herramientas = [...new Set([...HERRAMIENTAS_INICIALES, ...herramientas])];
		partida.etapa = Math.min(Math.max(1, natural(datos.etapa)), Object.keys(ETAPAS).length);
		partida.estanteria = (Array.isArray(datos.estanteria) ? datos.estanteria : [])
			.filter((e) => esObjeto(e) && objetoPorId(e.objeto))
			.map((e) => ({ objeto: e.objeto, cliente: objetoPorId(e.objeto).cliente, etapa: objetoPorId(e.objeto).etapa, veces: Math.max(1, natural(e.veces)), fecha: typeof e.fecha === 'string' ? e.fecha : null }));
		partida.encargo = encargoValido(datos.encargo);
		partida.sonido = { efectos: datos.sonido?.efectos !== false, musica: datos.sonido?.musica !== false };
		partida.atendidos = natural(datos.atendidos);
	}
	partida.version = VERSION;
	return partida;
}

function semillaNueva() {
	return (Date.now() ^ (Math.random() * 0x100000000)) >>> 0 || 1;
}

export function deserializar(texto) {
	try {
		return migrar(JSON.parse(texto));
	} catch {
		return migrar(null);
	}
}

export const serializar = (partida) => JSON.stringify(partida);

export function cargar() {
	try {
		return deserializar(localStorage.getItem(CLAVE));
	} catch {
		return migrar(null);
	}
}

export function guardar(partida) {
	try {
		localStorage.setItem(CLAVE, serializar(partida));
	} catch {
		/* sin almacenamiento (modo privado): se juega igual, sin guardar */
	}
}
