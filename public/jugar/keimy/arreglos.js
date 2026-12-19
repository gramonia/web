// Arreglos de las piezas rotas. En el catálogo, una pieza rota trae `rota: true` y su lista de `arreglos`:
// { id, tipo, herramienta, repuesto, vueltas, segundos, largo, zona, pedazos }. Las piezas con el mismo `id` de arreglo
// son un solo arreglo para el pago (los 4 tornillos flojos del celular).
// En la limpieza, cada pieza guarda los que le faltan: { id, paso, avance } (con la pinza, también `puestos`: qué
// pedazos ya están en su lugar). Al terminar uno, sale de la lista.
import { PIEDRAS_POR_ARREGLO } from './config.js';
import { sacar as sacarPieza, encastrar as encastrarPieza, montada } from './piezas.js';
import { progreso } from './limpieza.js';
import { usarRepuesto } from './tienda.js';

export const PASOS = {
	reemplazar: ['sacar', 'poner'],
	atornillar: ['girar'],
	pegar: ['trazar', 'poner', 'apretar'],
	dar_cuerda: ['poner', 'girar'],
	pinza: ['pinzar'],
};

const pieza = (objeto, id) => objeto.piezas.find((p) => p.id === id);
const definicion = (objeto, piezaId, arregloId) => pieza(objeto, piezaId)?.arreglos?.find((a) => a.id === arregloId) ?? null;

// El arreglo que toca en la pieza (de a uno: el primero que falta) y en qué paso va
export function actual(estado, objeto, piezaId) {
	const e = estado.piezas[piezaId]?.arreglos?.[0];
	const def = e && definicion(objeto, piezaId, e.id);
	return def ? { pieza: piezaId, def, estado: e, paso: PASOS[def.tipo][e.paso] } : null;
}

export const pendientes = (estado, objeto) => objeto.piezas.map((p) => actual(estado, objeto, p.id)).filter(Boolean);

export const arreglado = (estado) => Object.values(estado.piezas).every((p) => !p.arreglos?.length);

export const tieneArreglos = (objeto) => objeto.piezas.some((p) => p.arreglos?.length);

export const arreglosDistintos = (objeto) => new Set(objeto.piezas.flatMap((p) => (p.arreglos ?? []).map((a) => a.id))).size;

export const piedrasPorArreglos = (objeto) => arreglosDistintos(objeto) * PIEDRAS_POR_ARREGLO;

// El repuesto se pide hasta el paso en que se pone (ahí se gasta); la herramienta, siempre
const pideRepuesto = (def, paso) => Boolean(def.repuesto) && paso <= PASOS[def.tipo].indexOf('poner');

// Lo que falta para seguir con el arreglo: con esto se dibuja el candado. null = se puede seguir.
export function falta(partida, a) {
	if (a.def.herramienta && !partida.herramientas.includes(a.def.herramienta)) return { herramienta: a.def.herramienta };
	if (pideRepuesto(a.def, a.estado.paso) && !((partida.repuestos?.[a.def.repuesto] ?? 0) > 0)) return { repuesto: a.def.repuesto };
	return null;
}

// Herramientas y repuestos que piden todos los arreglos que le quedan al objeto
export function necesita(estado, objeto) {
	const herramientas = new Set();
	const repuestos = {};
	for (const p of objeto.piezas) {
		for (const e of estado.piezas[p.id].arreglos ?? []) {
			const def = definicion(objeto, p.id, e.id);
			if (!def) continue;
			if (def.herramienta) herramientas.add(def.herramienta);
			if (pideRepuesto(def, e.paso)) repuestos[def.repuesto] = (repuestos[def.repuesto] ?? 0) + 1;
		}
	}
	return { herramientas: [...herramientas], repuestos };
}

function terminar(estado, piezaId) {
	const e = estado.piezas[piezaId];
	const [hecho] = e.arreglos.splice(0, 1);
	if (!e.arreglos.length) e.rota = false;
	return { listo: true, arreglo: hecho.id };
}

function siguientePaso(a) {
	a.estado.paso++;
	a.estado.avance = 0;
}

const candado = (f, a) => ({ ok: false, motivo: 'candado', falta: f, arreglo: a.def.id });

// Sacar una pieza: si es la rota que hay que reemplazar, va a la bandeja y se guarda sin limpiar (el repuesto viene
// limpio). Sin repuesto no se saca: queda con candado.
export function sacar(partida, estado, objeto, id) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'sacar') return sacarPieza(estado, objeto, id);
	const f = falta(partida, a);
	if (f) return candado(f, a);
	const r = sacarPieza(estado, objeto, id);
	if (!r.ok) return r;
	const e = estado.piezas[id];
	e.guardada = true;
	for (const capas of Object.values(e.manchas)) capas.fill(0);
	siguientePaso(a);
	return { ok: true, guardada: true };
}

// Encastrar una pieza: el repuesto se gasta al entrar; lo que se pega necesita la línea de pegamento antes
export function encastrar(partida, estado, objeto, id) {
	const a = actual(estado, objeto, id);
	if (a?.paso === 'trazar') return { ok: false, motivo: 'pegamento', arreglo: a.def.id };
	if (a?.paso === 'poner' && a.def.repuesto) {
		const f = falta(partida, a);
		if (f) return candado(f, a);
	}
	const r = encastrarPieza(estado, objeto, id);
	if (!r.ok || a?.paso !== 'poner') return r;
	if (a.def.repuesto) usarRepuesto(partida, a.def.repuesto);
	if (a.def.tipo === 'reemplazar') return { ok: true, repuesto: a.def.repuesto, ...terminar(estado, id) };
	siguientePaso(a);
	return { ok: true };
}

// Un repuesto que no es una pieza (la cuerda nueva de la cajita): se pone sobre la pieza y se gasta
export function ponerRepuesto(partida, estado, objeto, id) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'poner' || !a.def.repuesto || a.def.tipo === 'reemplazar') return { ok: false, motivo: 'no-va' };
	const f = falta(partida, a);
	if (f) return candado(f, a);
	usarRepuesto(partida, a.def.repuesto);
	siguientePaso(a);
	return { ok: true, repuesto: a.def.repuesto };
}

// Una vuelta completa del gesto circular (gestos.js decide cuándo cuenta)
export function vuelta(partida, estado, objeto, id, herramienta) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'girar') return { ok: false, motivo: 'no-va' };
	const f = falta(partida, a);
	if (f) return candado(f, a);
	if (a.def.herramienta && herramienta !== a.def.herramienta) return { ok: false, motivo: 'herramienta', herramienta: a.def.herramienta };
	a.estado.avance++;
	if (a.estado.avance >= a.def.vueltas) return { ok: true, avance: a.def.vueltas, ...terminar(estado, id) };
	return { ok: true, avance: a.estado.avance, listo: false };
}

// La línea de pegamento sobre la base, antes de poner la pieza. `largo`: lo que se recorrió dentro de la zona.
export function trazar(partida, estado, objeto, id, largo) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'trazar') return { ok: false, motivo: 'no-va' };
	const f = falta(partida, a);
	if (f) return candado(f, a);
	const tapa = pieza(objeto, id).debajoDe;
	if (tapa && montada(estado, tapa)) return { ok: false, motivo: 'tapada', antes: tapa };
	a.estado.avance += largo;
	if (a.estado.avance < a.def.largo) return { ok: true, listo: false };
	siguientePaso(a);
	return { ok: true, listo: true, pegamento: true };
}

// Mantener apretada la pieza recién pegada: `segundos` seguidos, sin soltar
export function apretar(estado, objeto, id, segundos) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'apretar' || !montada(estado, id)) return { ok: false, motivo: 'no-va' };
	if (segundos < a.def.segundos) return { ok: true, listo: false, fraccion: segundos / a.def.segundos };
	return { ok: true, ...terminar(estado, id) };
}

// Con la pinza, un pedazo (`n`, de `pedazos`) en su lugar. Se arregla aparte: la pieza tiene que estar afuera.
export function pinzar(partida, estado, objeto, id, n) {
	const a = actual(estado, objeto, id);
	if (a?.paso !== 'pinzar') return { ok: false, motivo: 'no-va' };
	if (montada(estado, id)) return { ok: false, motivo: 'montada' };
	const f = falta(partida, a);
	if (f) return candado(f, a);
	const puestos = (a.estado.puestos ??= []);
	if (!a.def.pedazos[n] || puestos.includes(n)) return { ok: false, motivo: 'no-va' };
	puestos.push(n);
	a.estado.avance = puestos.length;
	if (puestos.length >= a.def.pedazos.length) return { ok: true, ...terminar(estado, id) };
	return { ok: true, listo: false, avance: puestos.length };
}

function avanceDe(def, e) {
	const pasos = PASOS[def.tipo];
	const paso = pasos[e.paso];
	const parcial = paso === 'girar' ? e.avance / def.vueltas : paso === 'trazar' ? e.avance / def.largo : paso === 'pinzar' ? e.avance / def.pedazos.length : 0;
	return (e.paso + Math.min(1, parcial)) / pasos.length;
}

export function progresoArreglos(estado, objeto) {
	let total = 0, hecho = 0;
	for (const p of objeto.piezas) {
		for (const def of p.arreglos ?? []) {
			total++;
			const e = estado.piezas[p.id].arreglos.find((x) => x.id === def.id);
			hecho += e ? avanceDe(def, e) : 1;
		}
	}
	return total ? hecho / total : 1;
}

// El medidor de burbujas: con arreglos, mitad la mugre y mitad los arreglos
export const avanceTotal = (estado, objeto) => (tieneArreglos(objeto) ? (progreso(estado, objeto) + progresoArreglos(estado, objeto)) / 2 : progreso(estado, objeto));
