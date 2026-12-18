import { IMAN } from './config.js';
import { contiene, centro } from './formas.js';

const pieza = (objeto, id) => objeto.piezas.find((p) => p.id === id);

export const montada = (estado, id) => estado.piezas[id]?.montada === true;

export function visible(estado, objeto, id) {
	const p = pieza(objeto, id);
	return montada(estado, id) && !(p.debajoDe && montada(estado, p.debajoDe));
}

export const piezasVisibles = (estado, objeto) => objeto.piezas.filter((p) => visible(estado, objeto, p.id));

// Las que están en la bandeja: sacadas o ya tomadas de la pila
export const sueltas = (estado, objeto) => objeto.piezas.filter((p) => !montada(estado, p.id) && !estado.piezas[p.id].enPila);

// La pila sucia (el set de platos): lo que queda, de arriba hacia abajo. Se toma siempre la de arriba.
export const enLaPila = (estado, objeto) => (objeto.pila?.orden ?? []).filter((id) => estado.piezas[id]?.enPila);

export function tomarDeLaPila(estado, objeto) {
	const [arriba] = enLaPila(estado, objeto);
	if (arriba) estado.piezas[arriba].enPila = false;
	return arriba ?? null;
}

export const armado = (estado, objeto) => objeto.piezas.every((p) => montada(estado, p.id));

export const quitables = (objeto) => objeto.piezas.some((p) => p.quitable);

export function piezaEn(estado, objeto, x, y) {
	const arriba = piezasVisibles(estado, objeto).reverse();
	return arriba.find((p) => contiene(p.forma, x, y)) ?? null;
}

export function puedeSacar(estado, objeto, id) {
	const p = pieza(objeto, id);
	if (!p?.quitable) return { ok: false, motivo: 'fija' };
	if (!visible(estado, objeto, id)) return { ok: false, motivo: 'tapada' };
	return { ok: true };
}

export function sacar(estado, objeto, id) {
	const r = puedeSacar(estado, objeto, id);
	if (r.ok) estado.piezas[id].montada = false;
	return r;
}

export const piezaLimpia = (estado, id) => !Object.values(estado.piezas[id].manchas).some((capas) => capas.some((n) => n > 0));

// Lo que va adentro se pone primero (y arreglado): la tapa no cierra si la bailarina está en la bandeja o sin pegar.
// En un objeto `soloLimpias` (el escurridor), una pieza entra recién limpia y seca.
export function puedeEncastrar(estado, objeto, id) {
	if (montada(estado, id)) return { ok: false, motivo: 'puesta' };
	if (estado.piezas[id].enPila) return { ok: false, motivo: 'enPila' };
	const falta = objeto.piezas.find((p) => p.debajoDe === id && (!montada(estado, p.id) || estado.piezas[p.id].arreglos?.length));
	if (falta) return { ok: false, motivo: 'antes', antes: falta.id };
	if (objeto.soloLimpias && !piezaLimpia(estado, id)) return { ok: false, motivo: 'sucia' };
	return { ok: true };
}

export function cercaDeSuLugar(objeto, id, x, y) {
	const c = centro(pieza(objeto, id).forma);
	return Math.hypot(x - c.x, y - c.y) <= IMAN;
}

// Las piezas del mismo grupo son intercambiables: la que se suelta entra en el lugar libre de su grupo más cercano
export function lugarLibre(estado, objeto, id, x, y) {
	const grupo = pieza(objeto, id)?.grupo;
	let mejor = null;
	let distancia = IMAN;
	for (const p of objeto.piezas) {
		if (montada(estado, p.id) || (p.id !== id && (!grupo || p.grupo !== grupo))) continue;
		const c = centro(p.forma);
		const d = Math.hypot(x - c.x, y - c.y);
		if (d <= distancia) {
			mejor = p.id;
			distancia = d;
		}
	}
	return mejor;
}

export function encastrar(estado, objeto, id) {
	const r = puedeEncastrar(estado, objeto, id);
	if (r.ok) estado.piezas[id].montada = true;
	return r;
}
