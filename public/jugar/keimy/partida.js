import { HERRAMIENTAS_INICIALES, PIEDRAS, PRODUCTOS, EN_VENTA, REPUESTOS, MAX_PENDIENTES } from './config.js';
import { OBJETOS, objetoPorId } from './catalogo.js';
import { nuevaLimpieza, limpio, capasQueSaca } from './limpieza.js';
import { armado } from './piezas.js';
import { arreglado, necesita, piedrasPorArreglos } from './arreglos.js';
import { azar, pago, sumarPiedras, nombreDeProducto } from './tienda.js';

export const VERSION = 2;

export function nuevaPartida(semilla = 1) {
	return {
		version: VERSION,
		piedras: { total: 0, porColor: Object.fromEntries(PIEDRAS.map((c) => [c.id, 0])) },
		herramientas: [...HERRAMIENTAS_INICIALES],
		repuestos: Object.fromEntries(REPUESTOS.map((id) => [id, 0])),
		etapa: 1,
		estanteria: [],
		encargo: null,
		pendientes: [],
		sonido: { efectos: true, musica: true },
		azar: semilla >>> 0,
		atendidos: 0,
	};
}

// Las mugres que le quedan al objeto, cada una con la tela de su pieza
function mugresQueQuedan(objeto, limpieza) {
	const pares = new Map();
	for (const p of objeto.piezas) {
		for (const m of p.manchas) {
			if (limpieza.piezas[p.id].manchas[m.id].some((n) => n > 0)) pares.set(`${m.mugre}/${p.tela ?? ''}`, { mugre: m.mugre, tela: p.tela ?? null });
		}
	}
	return [...pares.values()];
}

const sirveAlguna = (herramientas, mugre, tela) => herramientas.some((h) => capasQueSaca(h, mugre, tela) > 0);

// Lo que le falta al taller para terminar el objeto (o el encargo ya empezado, con su `limpieza`). Cada necesidad es
// una lista de productos y alcanza con cualquiera (para una mugre, cualquier herramienta que la saque).
export function necesidades(partida, objeto, limpieza = nuevaLimpieza(objeto)) {
	const lista = [];
	for (const { mugre, tela } of mugresQueQuedan(objeto, limpieza)) {
		if (sirveAlguna(partida.herramientas, mugre, tela)) continue;
		lista.push({ opciones: PRODUCTOS.filter((p) => p.tipo === 'herramienta' && capasQueSaca(p.id, mugre, tela) > 0).map((p) => p.id) });
	}
	const { herramientas, repuestos } = necesita(limpieza, objeto);
	for (const h of herramientas) if (!partida.herramientas.includes(h)) lista.push({ opciones: [h] });
	for (const [id, cantidad] of Object.entries(repuestos)) {
		const faltan = cantidad - (partida.repuestos[id] ?? 0);
		if (faltan > 0) lista.push({ opciones: [id], cantidad: faltan });
	}
	return lista;
}

export const sePuedeTerminar = (partida, objeto, limpieza) => necesidades(partida, objeto, limpieza).length === 0;

const aLaVenta = (partida, id) => EN_VENTA.includes(id) && PRODUCTOS.some((p) => p.id === id && p.etapa <= partida.etapa);

// Llega al taller lo que se puede terminar con lo que hay o con algo que venden los enanitos: nunca un objeto imposible
export const alcanzable = (partida, objeto, limpieza) => necesidades(partida, objeto, limpieza).every((n) => n.opciones.some((id) => aLaVenta(partida, id)));

export const jugables = (partida) => OBJETOS.filter((o) => o.jugable && o.etapa <= partida.etapa);

export const enEstanteria = (partida, id) => partida.estanteria.some((e) => e.objeto === id);

const elegir = (partida, lista) => lista[Math.floor(azar(partida) * lista.length)];

const terminable = (partida, e) => sePuedeTerminar(partida, objetoPorId(e.objeto), e.limpieza);

// El cliente llega al azar entre todo lo que se puede terminar con lo que hay o con algo que venden los enanitos.
// `salvo`: a los que Keimy les acaba de pedir perdón, que no vuelven enseguida. Si ya no queda otro, llega algo que se
// pueda terminar ahora (siempre hay: el teclado sale con las herramientas iniciales).
export function elegirObjeto(partida, salvo = []) {
	const esperando = new Set(partida.pendientes.map((e) => e.objeto));
	const posibles = jugables(partida).filter((o) => !esperando.has(o.id) && alcanzable(partida, o));
	const otros = posibles.filter((o) => !salvo.includes(o.id));
	const terminables = posibles.filter((o) => sePuedeTerminar(partida, o));
	for (const lista of [otros, terminables]) if (lista.length) return elegir(partida, lista);
	return null;
}

const precio = (id) => PRODUCTOS.find((p) => p.id === id).precio;

// Lo que sale terminar un objeto: por cada necesidad, lo más barato que la resuelve
function costo(partida, lista) {
	let total = 0;
	for (const n of lista) {
		const opciones = n.opciones.filter((id) => aLaVenta(partida, id));
		if (!opciones.length) return Infinity;
		total += Math.min(...opciones.map(precio)) * (n.cantidad ?? 1);
	}
	return total;
}

// El consejo de los enanitos: lo más barato que le falta al objeto más barato de terminar. Primero cuentan el encargo de
// ahora y los guardados; si no les falta nada, los objetos que todavía no están en la estantería.
export function productoQueFalta(partida) {
	const empezados = [partida.encargo, ...partida.pendientes].filter(Boolean).map((e) => necesidades(partida, objetoPorId(e.objeto), e.limpieza));
	const nuevos = jugables(partida)
		.filter((o) => !enEstanteria(partida, o.id) && ![partida.encargo, ...partida.pendientes].some((e) => e?.objeto === o.id))
		.map((o) => necesidades(partida, o));
	for (const grupo of [empezados, nuevos]) {
		const lista = grupo.filter((n) => n.length && costo(partida, n) < Infinity).sort((a, b) => costo(partida, a) - costo(partida, b))[0];
		if (!lista) continue;
		const ids = lista.flatMap((n) => n.opciones).filter((id) => aLaVenta(partida, id));
		const p = PRODUCTOS.filter((x) => ids.includes(x.id)).sort((a, b) => a.precio - b.precio)[0];
		return { id: p.id, nombre: nombreDeProducto(p), precio: p.precio };
	}
	return null;
}

function retomar(partida, i) {
	const { apartado, ...e } = partida.pendientes.splice(i, 1)[0];
	partida.encargo = { ...e, fase: 'limpiando' };
	return partida.encargo;
}

// Un encargo guardado vuelve primero apenas se tiene lo que le faltaba (ya empezado: directo al taller), pero no
// antes de atender a otro cliente: guardar para después no lo trae de vuelta enseguida. Si no, llega un cliente al azar
// (ver elegirObjeto); si no queda ninguno, vuelve lo guardado igual: siempre hay algo para hacer.
export function nuevoEncargo(partida, salvo = []) {
	const listo = partida.pendientes.findIndex((e) => partida.atendidos > e.apartado && terminable(partida, e));
	if (listo >= 0) return retomar(partida, listo);
	const objeto = elegirObjeto(partida, salvo);
	if (!objeto) {
		if (!partida.pendientes.length) return null;
		const cualquiera = partida.pendientes.findIndex((e) => terminable(partida, e));
		return retomar(partida, Math.max(0, cualquiera));
	}
	partida.encargo = { objeto: objeto.id, cliente: objeto.cliente, fase: 'llega', perfume: false, limpieza: nuevaLimpieza(objeto) };
	return partida.encargo;
}

// Lo que le falta a Keimy para terminar el encargo que llega: por cada cosa, lo más barato de la tienda que sirve
export function faltaParaEncargo(partida) {
	const e = partida.encargo;
	if (!e) return [];
	return necesidades(partida, objetoPorId(e.objeto), e.limpieza).map((n) => {
		const p = PRODUCTOS.filter((x) => n.opciones.includes(x.id) && aLaVenta(partida, x.id)).sort((a, b) => a.precio - b.precio)[0];
		return { id: p.id, nombre: nombreDeProducto(p), precio: p.precio };
	});
}

// Si a Keimy le falta algo, pide perdón y el cliente se va con su objeto (no queda guardado). Devuelve el objeto
export function disculparse(partida) {
	const e = partida.encargo;
	if (e?.fase !== 'llega' || terminable(partida, e)) return null;
	partida.encargo = null;
	return e.objeto;
}

export const puedeApartar = (partida) => partida.encargo?.fase === 'limpiando' && partida.pendientes.length < MAX_PENDIENTES;

// Guardar para después: el objeto queda esperando, sin terminar, y no se pierde nada
export function apartar(partida) {
	if (!puedeApartar(partida)) return false;
	partida.pendientes.push({ ...partida.encargo, apartado: partida.atendidos });
	partida.encargo = null;
	return true;
}

export function empezarLimpieza(partida) {
	if (partida.encargo?.fase === 'llega') partida.encargo.fase = 'limpiando';
}

// Reluciente = sin mugre, con todas las piezas en su lugar y todo arreglado
export function revisar(partida) {
	const e = partida.encargo;
	if (!e || e.fase !== 'limpiando') return e?.fase ?? null;
	const objeto = objetoPorId(e.objeto);
	if (limpio(e.limpieza, objeto) && armado(e.limpieza, objeto) && arreglado(e.limpieza)) e.fase = 'reluciente';
	return e.fase;
}

export function perfumar(partida) {
	const e = partida.encargo;
	if (e?.fase !== 'reluciente' || e.perfume || !partida.herramientas.includes('perfume')) return false;
	e.perfume = true;
	return true;
}

export function entregar(partida, fecha) {
	const e = partida.encargo;
	if (e?.fase !== 'reluciente') return null;
	const objeto = objetoPorId(e.objeto);
	const piedras = pago(partida, objeto.etapa, e.perfume, piedrasPorArreglos(objeto));
	sumarPiedras(partida, piedras);
	const guardado = partida.estanteria.find((x) => x.objeto === e.objeto);
	if (guardado) guardado.veces++;
	else partida.estanteria.push({ objeto: e.objeto, cliente: e.cliente, etapa: objeto.etapa, veces: 1, fecha });
	partida.atendidos++;
	partida.encargo = null;
	return { piedras, objeto: e.objeto, cliente: e.cliente };
}
