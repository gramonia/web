import { HERRAMIENTAS_INICIALES, PIEDRAS, PRODUCTOS } from './config.js';
import { OBJETOS, objetoPorId } from './catalogo.js';
import { nuevaLimpieza, limpio, capasQueSaca } from './limpieza.js';
import { armado } from './piezas.js';
import { azar, pago, sumarPiedras, nombreDeProducto } from './tienda.js';

export const VERSION = 1;

export function nuevaPartida(semilla = 1) {
	return {
		version: VERSION,
		piedras: { total: 0, porColor: Object.fromEntries(PIEDRAS.map((c) => [c.id, 0])) },
		herramientas: [...HERRAMIENTAS_INICIALES],
		etapa: 1,
		estanteria: [],
		encargo: null,
		sonido: { efectos: true, musica: true },
		azar: semilla >>> 0,
		atendidos: 0,
	};
}

const mugresDe = (objeto) => [...new Set(objeto.piezas.flatMap((p) => p.manchas.map((m) => m.mugre)))];

const sirveAlgo = (herramientas, mugre) => herramientas.some((h) => capasQueSaca(h, mugre) > 0);

// Solo llegan objetos que se pueden dejar relucientes con lo que hay en el taller: no hay forma de quedar trabado
export const sePuedeLimpiar = (partida, objeto) => mugresDe(objeto).every((m) => sirveAlgo(partida.herramientas, m));

export const jugables = (partida) => OBJETOS.filter((o) => o.jugable && o.etapa <= partida.etapa);

export const enEstanteria = (partida, id) => partida.estanteria.some((e) => e.objeto === id);

export function elegirObjeto(partida) {
	const posibles = jugables(partida).filter((o) => sePuedeLimpiar(partida, o));
	const nuevos = posibles.filter((o) => !enEstanteria(partida, o.id));
	const lista = nuevos.length ? nuevos : posibles;
	return lista[Math.floor(azar(partida) * lista.length)];
}

// La herramienta más barata que abre un objeto nuevo: el consejo del Lobo
export function herramientaQueFalta(partida) {
	const pendientes = jugables(partida).filter((o) => !sePuedeLimpiar(partida, o));
	const candidatas = PRODUCTOS.filter((p) => p.tipo === 'herramienta' && p.etapa <= partida.etapa && !partida.herramientas.includes(p.id))
		.filter((p) => pendientes.some((o) => sePuedeLimpiar({ herramientas: [...partida.herramientas, p.id] }, o)))
		.sort((a, b) => a.precio - b.precio);
	return candidatas[0] ? { id: candidatas[0].id, nombre: nombreDeProducto(candidatas[0]), precio: candidatas[0].precio } : null;
}

export function nuevoEncargo(partida) {
	const objeto = elegirObjeto(partida);
	partida.encargo = { objeto: objeto.id, cliente: objeto.cliente, fase: 'llega', perfume: false, limpieza: nuevaLimpieza(objeto) };
	return partida.encargo;
}

export function empezarLimpieza(partida) {
	if (partida.encargo?.fase === 'llega') partida.encargo.fase = 'limpiando';
}

// Reluciente = sin mugre y con todas las piezas en su lugar
export function revisar(partida) {
	const e = partida.encargo;
	if (!e || e.fase !== 'limpiando') return e?.fase ?? null;
	const objeto = objetoPorId(e.objeto);
	if (limpio(e.limpieza, objeto) && armado(e.limpieza, objeto)) e.fase = 'reluciente';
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
	const piedras = pago(partida, objeto.etapa, e.perfume);
	sumarPiedras(partida, piedras);
	const guardado = partida.estanteria.find((x) => x.objeto === e.objeto);
	if (guardado) guardado.veces++;
	else partida.estanteria.push({ objeto: e.objeto, cliente: e.cliente, etapa: objeto.etapa, veces: 1, fecha });
	partida.atendidos++;
	partida.encargo = null;
	return { piedras, objeto: e.objeto, cliente: e.cliente };
}
