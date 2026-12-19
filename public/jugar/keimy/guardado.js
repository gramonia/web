import { HERRAMIENTAS, HERRAMIENTAS_INICIALES, PIEDRAS, PRODUCTOS, ETAPAS, REPUESTOS, MAX_PENDIENTES } from './config.js';
import { objetoPorId } from './catalogo.js';
import { nuevaLimpieza } from './limpieza.js';
import { PASOS } from './arreglos.js';
import { nuevaPartida, VERSION } from './partida.js';
import { crearAlmacen } from '../comun/guardado.js';

export const CLAVE = 'gramonia_keimy';

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const natural = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const conocida = (id) => id in HERRAMIENTAS || PRODUCTOS.some((p) => p.id === id && !['ampliacion', 'repuesto'].includes(p.tipo));

// Desde la v2 se guardan los arreglos que faltan ({ id, paso, avance }); en la v1 eran siempre una lista vacía, y
// entonces valen los del catálogo. Uno que ya no está en la lista guardada es uno terminado.
function arreglosValidos(pieza, guardados, version) {
	const nuevos = (pieza.arreglos ?? []).map((a) => ({ id: a.id, paso: 0, avance: 0 }));
	if (version < 2 || !Array.isArray(guardados)) return nuevos;
	return guardados
		.filter((a) => esObjeto(a) && pieza.arreglos?.some((d) => d.id === a.id))
		.map((a) => {
			const def = pieza.arreglos.find((d) => d.id === a.id);
			const valido = { id: a.id, paso: Math.min(natural(a.paso), PASOS[def.tipo].length - 1), avance: Number.isFinite(a.avance) && a.avance > 0 ? a.avance : 0 };
			// Con la pinza, los pedazos ya puestos (sin repetir) y el avance que sale de ellos
			if (def.pedazos) {
				valido.puestos = Array.isArray(a.puestos) ? [...new Set(a.puestos.filter((n) => Number.isInteger(n) && n >= 0 && n < def.pedazos.length))] : [];
				valido.avance = valido.puestos.length;
			}
			return valido;
		});
}

// Si el objeto cambió en el catálogo (otras piezas o manchas), el encargo vuelve a empezar sucio
function encargoValido(e, version) {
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
			const pieza = objeto.piezas.find((x) => x.id === id);
			p.montada = typeof v.montada === 'boolean' ? v.montada : !pieza.empiezaSuelta;
			p.arreglos = arreglosValidos(pieza, v.arreglos, version);
			p.rota = p.arreglos.length > 0;
			if (v.guardada === true) p.guardada = true;
			if ('enPila' in p) p.enPila = v.enPila !== false && !p.montada;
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
		partida.encargo = encargoValido(datos.encargo, datos.version);
		partida.sonido = { efectos: datos.sonido?.efectos !== false, musica: datos.sonido?.musica !== false };
		partida.atendidos = natural(datos.atendidos);
	}
	if (datos.version >= 2) {
		const repuestos = esObjeto(datos.repuestos) ? datos.repuestos : {};
		for (const id of REPUESTOS) partida.repuestos[id] = natural(repuestos[id]);
		partida.pendientes = (Array.isArray(datos.pendientes) ? datos.pendientes : [])
			.map((e) => ({ encargo: encargoValido(e, datos.version), apartado: Math.min(natural(e?.apartado), partida.atendidos) }))
			.filter(({ encargo }) => encargo && encargo.objeto !== partida.encargo?.objeto)
			.slice(0, MAX_PENDIENTES)
			.map(({ encargo, apartado }) => ({ ...encargo, fase: 'limpiando', apartado }));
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

// Sin almacenamiento (modo privado), el almacén común devuelve null y no guarda: se juega igual, sin guardar
const almacen = crearAlmacen(CLAVE);

export const cargar = () => deserializar(almacen.leerTexto());

export const guardar = (partida) => almacen.escribirTexto(serializar(partida));
