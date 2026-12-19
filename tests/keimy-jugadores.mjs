// Jugador simulado del Taller de Keimy: atiende encargos con las mismas funciones del modelo que usa el juego
// (limpiar, sacar, limpiar lo de abajo con la mejor herramienta que tiene, arreglar, encastrar) y compra lo que aconsejan los enanitos.
import { nuevoEncargo, empezarLimpieza, revisar, entregar, disculparse, sePuedeTerminar, productoQueFalta } from '../public/jugar/keimy/partida.js';
import { comprar } from '../public/jugar/keimy/tienda.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { capasQueSaca, aLaVista } from '../public/jugar/keimy/limpieza.js';
import { montada, puedeSacar, tomarDeLaPila } from '../public/jugar/keimy/piezas.js';
import * as arreglos from '../public/jugar/keimy/arreglos.js';

const mejor = (partida, mugre, tela) => Math.max(0, ...partida.herramientas.map((h) => capasQueSaca(h, mugre, tela)));

// Limpia las manchas a la vista con la mejor herramienta que hay; lo mojado sale al final, como en el juego
function limpiar(partida, estado, objeto) {
	for (let vuelta = 0; vuelta < 2; vuelta++) {
		for (const p of objeto.piezas) {
			for (const m of p.manchas) {
				if (!aLaVista(estado, p, m)) continue;
				const capas = estado.piezas[p.id].manchas[m.id];
				if (!capas.some((n) => n > 0)) continue;
				const saca = mejor(partida, m.mugre, p.tela);
				if (!saca) throw new Error(`${objeto.id}: nada saca ${m.mugre}`);
				for (let i = 0; i < capas.length; i++) capas[i] = Math.max(0, capas[i] - saca * Math.ceil(capas[i] / saca));
			}
		}
	}
}

function exigir(r, que) {
	if (!r.ok) throw new Error(`${que}: ${r.motivo}`);
	return r;
}

// Deja el encargo de ahora reluciente: desarma todo lo que se saca, limpia, arregla y vuelve a armar
export function terminarEncargo(partida) {
	const e = partida.encargo;
	const objeto = objetoPorId(e.objeto);
	const estado = e.limpieza;
	empezarLimpieza(partida);
	while (tomarDeLaPila(estado, objeto));
	// Algunos objetos (el teléfono antiguo) se desarman recién limpios: primero se limpia lo que está a la vista
	limpiar(partida, estado, objeto);
	for (let i = 0; i < objeto.piezas.length; i++) {
		for (const p of [...objeto.piezas].reverse()) if (montada(estado, p.id) && puedeSacar(estado, objeto, p.id).ok) exigir(arreglos.sacar(partida, estado, objeto, p.id), `sacar ${p.id}`);
	}
	limpiar(partida, estado, objeto);
	for (const a of arreglos.pendientes(estado, objeto)) {
		if (a.paso === 'poner' && a.def.tipo === 'dar_cuerda') exigir(arreglos.ponerRepuesto(partida, estado, objeto, a.pieza), `cuerda ${a.pieza}`);
		if (a.paso === 'trazar') exigir(arreglos.trazar(partida, estado, objeto, a.pieza, a.def.largo), `pegamento ${a.pieza}`);
		if (a.paso === 'pinzar') a.def.pedazos.forEach((_, n) => exigir(arreglos.pinzar(partida, estado, objeto, a.pieza, n), `pinza ${a.pieza}`));
	}
	for (const a of arreglos.pendientes(estado, objeto)) {
		if (a.paso !== 'girar') continue;
		for (let i = 0; i < a.def.vueltas; i++) exigir(arreglos.vuelta(partida, estado, objeto, a.pieza, a.def.herramienta ?? 'dedo'), `vuelta ${a.pieza}`);
	}
	for (let i = 0; i < objeto.piezas.length && !objeto.piezas.every((p) => montada(estado, p.id)); i++) {
		for (const p of objeto.piezas) {
			if (montada(estado, p.id)) continue;
			if (!arreglos.encastrar(partida, estado, objeto, p.id).ok) continue;
			if (arreglos.actual(estado, objeto, p.id)?.paso === 'apretar') exigir(arreglos.apretar(estado, objeto, p.id, 1), `apretar ${p.id}`);
		}
	}
	if (revisar(partida) !== 'reluciente') throw new Error(`${objeto.id} no quedó reluciente`);
	return entregar(partida, '2026-12-18');
}

// Juega desde una partida nueva: termina lo que puede, pide perdón a lo que no (y pasa otro) y compra lo que aconsejan
// los enanitos. Devuelve los objetos entregados en orden.
export function jugar(partida, { hasta, clientes = 400 }) {
	const entregados = [];
	const disculpas = [];
	for (let n = 0; n < clientes && !hasta.every((id) => entregados.includes(id)); n++) {
		const e = nuevoEncargo(partida, disculpas);
		if (!e) throw new Error('no llegó nadie');
		const objeto = objetoPorId(e.objeto);
		if (!sePuedeTerminar(partida, objeto, e.limpieza)) {
			disculpas.push(disculparse(partida));
			continue;
		}
		disculpas.length = 0;
		entregados.push(terminarEncargo(partida).objeto);
		for (let consejo = productoQueFalta(partida); consejo && partida.piedras.total >= consejo.precio; consejo = productoQueFalta(partida)) comprar(partida, consejo.id);
	}
	return entregados;
}
