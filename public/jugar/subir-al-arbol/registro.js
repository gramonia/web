// Lo que se anota de una partida para el ranking (ver verificar-partida.js). Lo usan principal.js y los tests.
import { metros } from './reglas.js';

/** Anota lo que pasó en el paso `paso` (lo que devolvió avanzar) en la lista `eventos`. */
export function anotarPaso(eventos, pasa, e, paso) {
	if (pasa.apoyo) eventos.push(pasa.apoyo.id === undefined ? ['r', paso] : ['a', paso, pasa.apoyo.id]);
	if (pasa.pluma) eventos.push(['p', paso, pasa.pluma.id]);
	if (pasa.estrella) eventos.push(['e', paso, pasa.estrella.id]);
	if (pasa.caida) eventos.push(['v', paso]);
	if (pasa.fin) eventos.push(['f', paso, metros(e)]);
}
