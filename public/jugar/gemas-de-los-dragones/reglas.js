// Modelo de Las gemas de los dragones: armar, revisar y deducir tableros. Sin DOM: lo usan el juego y los tests (Node).
// Un tablero es una lista de n × n: las gemas van de 1 a n y 0 es un hueco. La misma semilla arma siempre el mismo.
import { FORMAS, NIVELES } from './config.js';
import { generadorDeSemilla } from '../comun/azar.js';

function barajar(lista, azar) {
	const l = lista.slice();
	for (let i = l.length - 1; i > 0; i--) {
		const j = Math.floor(azar() * (i + 1));
		[l[i], l[j]] = [l[j], l[i]];
	}
	return l;
}

const cache = {};
// Los grupos (filas, columnas y bloques) y, por casilla, sus vecinas.
export function forma(n) {
	if (cache[n]) return cache[n];
	const [bf, bc] = FORMAS[n];
	const grupos = [];
	const r = [...Array(n).keys()];
	for (const f of r) grupos.push({ tipo: 'fila', casillas: r.map(c => f * n + c) });
	for (const c of r) grupos.push({ tipo: 'columna', casillas: r.map(f => f * n + c) });
	for (const b of r) {
		const f0 = Math.floor(b / (n / bc)) * bf, c0 = (b % (n / bc)) * bc;
		grupos.push({ tipo: 'bloque', casillas: r.map(i => (f0 + Math.floor(i / bc)) * n + c0 + (i % bc)) });
	}
	const vecinas = [...Array(n * n).keys()].map(i =>
		[...new Set(grupos.filter(g => g.casillas.includes(i)).flatMap(g => g.casillas))].filter(j => j !== i));
	return (cache[n] = { n, bf, bc, grupos, vecinas });
}

export function candidatas(t, n, i) {
	if (t[i]) return [];
	const usadas = new Set(forma(n).vecinas[i].map(j => t[j]));
	const l = [];
	for (let v = 1; v <= n; v++) if (!usadas.has(v)) l.push(v);
	return l;
}

// Casillas que ya tienen esa pieza y chocan con ponerla en i.
export const choques = (t, n, i, v) => forma(n).vecinas[i].filter(j => t[j] === v);

// Próximo paso que se puede deducir mirando: primero "en este grupo solo entra acá", después "acá solo entra esta".
export function deducir(t, n) {
	const cand = t.map((_, i) => candidatas(t, n, i));
	const { grupos } = forma(n);
	for (const g of [...grupos.slice(2 * n), ...grupos.slice(0, 2 * n)]) {
		for (let v = 1; v <= n; v++) {
			if (g.casillas.some(i => t[i] === v)) continue;
			const donde = g.casillas.filter(i => cand[i].includes(v));
			if (donde.length === 1) return { i: donde[0], v, porque: g.tipo, casillas: g.casillas };
		}
	}
	const i = cand.findIndex(c => c.length === 1);
	return i < 0 ? null : { i, v: cand[i][0], porque: 'unica', casillas: forma(n).vecinas[i] };
}

// Si sale solo deduciendo, la solución es una sola y nunca hay que adivinar.
export function resolver(tablero, n) {
	const t = tablero.slice();
	for (let p; (p = deducir(t, n));) t[p.i] = p.v;
	return t.includes(0) ? null : t;
}

function completo(n, azar) {
	const t = Array(n * n).fill(0);
	const llenar = () => {
		let mejor = -1, c = null;
		for (let i = 0; i < t.length; i++) {
			if (t[i]) continue;
			const l = candidatas(t, n, i);
			if (!c || l.length < c.length) { mejor = i; c = l; }
		}
		if (!c) return true;
		for (const v of barajar(c, azar)) {
			t[mejor] = v;
			if (llenar()) return true;
		}
		t[mejor] = 0;
		return false;
	};
	llenar();
	return t;
}

export function armar(n, pistas, semilla) {
	const azar = generadorDeSemilla(semilla);
	let mejor = null;
	for (let intento = 0; intento < 12; intento++) {
		const solucion = completo(n, azar);
		const inicio = solucion.slice();
		let quedan = n * n;
		for (const i of barajar([...inicio.keys()], azar)) {
			if (quedan <= pistas) break;
			const v = inicio[i];
			inicio[i] = 0;
			if (resolver(inicio, n)) quedan--; else inicio[i] = v;
		}
		if (!mejor || quedan < mejor.quedan) mejor = { n, inicio, solucion, quedan };
		if (quedan <= pistas) break;
	}
	return mejor;
}

export const armarNivel = k => armar(NIVELES[k].n, NIVELES[k].pistas, 7001 + k * 97);
