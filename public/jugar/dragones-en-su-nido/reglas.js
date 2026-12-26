// Modelo de Cada dragón en su nido: un dragón por fila, columna y nido, sin tocarse ni en diagonal.
// Sin DOM: lo usan el juego y los tests (Node). La misma semilla arma siempre el mismo tablero.
import { NIVELES } from './config.js';
import { elegir, generadorDeSemilla } from '../comun/azar.js';

const lados = (n, i) => {
	const f = Math.floor(i / n), c = i % n;
	const l = [];
	if (f > 0) l.push(i - n);
	if (f < n - 1) l.push(i + n);
	if (c > 0) l.push(i - 1);
	if (c < n - 1) l.push(i + 1);
	return l;
};

// zonas[i] = número de nido de la casilla i.
function grupos(n, zonas) {
	const r = [...Array(n).keys()];
	return [
		...r.map(z => ({ tipo: 'nido', casillas: [...zonas.keys()].filter(i => zonas[i] === z) })),
		...r.map(f => ({ tipo: 'fila', casillas: r.map(c => f * n + c) })),
		...r.map(c => ({ tipo: 'columna', casillas: r.map(f => f * n + c) })),
	];
}

// Por qué un dragón en a no deja poner otro en b (o null si pueden estar los dos).
export function choca(n, zonas, a, b) {
	const fa = Math.floor(a / n), fb = Math.floor(b / n), ca = a % n, cb = b % n;
	if (fa === fb) return 'fila';
	if (ca === cb) return 'columna';
	if (zonas[a] === zonas[b]) return 'nido';
	if (Math.abs(fa - fb) <= 1 && Math.abs(ca - cb) <= 1) return 'pegado';
	return null;
}

// El primer nido, fila o columna que se quedó sin dragón y sin dónde ponerlo (o null).
export function sinLugar(p, dragones, fuera = new Set()) {
	const { n, zonas } = p;
	return (p.grupos ||= grupos(n, zonas)).find(g => !g.casillas.some(i => dragones.includes(i))
		&& g.casillas.every(i => fuera.has(i) || dragones.some(d => choca(n, zonas, d, i)))) ?? null;
}

// Por qué no va un dragón en i, aunque nada lo choque: el grupo que se queda sin lugar, enseguida o más adelante.
export function porQueNo(p, i, buenos = []) {
	const dragones = [...buenos, i], fuera = new Set();
	for (let enseguida = true; ; enseguida = false) {
		const g = sinLugar(p, dragones, fuera);
		if (g) return { ...g, enseguida };
		const d = deducir(p, dragones, fuera);
		if (!d) return null;
		d.poner ? dragones.push(d.i) : fuera.add(d.i);
	}
}

// Próximo paso deducible: un grupo con un solo lugar, o una casilla que dejaría a otro grupo sin lugar.
export function deducir(p, dragones, fuera) {
	const { n, zonas } = p;
	const libre = i => !fuera.has(i) && !dragones.includes(i) && !dragones.some(d => choca(n, zonas, d, i));
	const cand = [...zonas.keys()].filter(libre);
	const faltan = (p.grupos ||= grupos(n, zonas)).filter(g => !g.casillas.some(i => dragones.includes(i)))
		.map(g => ({ ...g, quedan: g.casillas.filter(i => cand.includes(i)) }));
	const uno = faltan.find(g => g.quedan.length === 1);
	if (uno) return { i: uno.quedan[0], poner: true, tipo: uno.tipo, casillas: uno.casillas };
	for (const g of faltan.slice().sort((a, b) => a.quedan.length - b.quedan.length)) {
		const i = cand.find(c => !g.casillas.includes(c) && g.quedan.every(q => choca(n, zonas, c, q)));
		if (i !== undefined) return { i, poner: false, tipo: g.tipo, casillas: g.quedan };
	}
	return null;
}
function deducible(p) {
	const dragones = [], fuera = new Set();
	for (let d; (d = deducir(p, dragones, fuera));) d.poner ? dragones.push(d.i) : fuera.add(d.i);
	return dragones.length === p.n;
}

// Todas las formas de ubicar los dragones (hasta "tope").
export function soluciones(n, zonas, tope) {
	const res = [], cols = [], usadaC = new Set(), usadaZ = new Set();
	const bajar = f => {
		if (f === n) return void res.push(cols.map((c, k) => k * n + c));
		for (let c = 0; c < n && res.length < tope; c++) {
			const z = zonas[f * n + c];
			if (usadaC.has(c) || usadaZ.has(z) || (f && Math.abs(cols[f - 1] - c) < 2)) continue;
			cols.push(c); usadaC.add(c); usadaZ.add(z);
			bajar(f + 1);
			cols.pop(); usadaC.delete(c); usadaZ.delete(z);
		}
	};
	bajar(0);
	return res;
}
export function conectada(n, zonas, z) {
	const todas = [...zonas.keys()].filter(i => zonas[i] === z);
	const vistas = new Set([todas[0]]), cola = [todas[0]];
	while (cola.length) for (const j of lados(n, cola.pop())) if (zonas[j] === z && !vistas.has(j)) { vistas.add(j); cola.push(j); }
	return vistas.size === todas.length;
}

function intentar(n, azar) {
	let cols;
	do { cols = [...Array(n).keys()].map(c => [azar(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
	while (cols.some((c, f) => f && Math.abs(c - cols[f - 1]) < 2));
	const solucion = cols.map((c, f) => f * n + c);
	const zonas = Array(n * n).fill(-1);
	solucion.forEach((i, z) => { zonas[i] = z; });
	while (zonas.includes(-1)) {
		const borde = [...zonas.keys()].filter(i => zonas[i] < 0 && lados(n, i).some(j => zonas[j] >= 0));
		const i = elegir(azar, borde);
		zonas[i] = zonas[elegir(azar, lados(n, i).filter(j => zonas[j] >= 0))];
	}
	// Mientras haya otra solución, se le saca una casilla pasándola al nido de al lado.
	for (let k = 0; k < 60; k++) {
		const otra = soluciones(n, zonas, 2).find(s => s.some((i, f) => i !== solucion[f]));
		if (!otra) {
			const p = { n, zonas, solucion };
			return deducible(p) ? p : null;
		}
		const cambios = otra.filter(i => !solucion.includes(i)).flatMap(i =>
			lados(n, i).filter(j => zonas[j] !== zonas[i]).map(j => [i, zonas[j]]));
		let hecho = false;
		while (cambios.length && !hecho) {
			const [[i, z]] = cambios.splice(Math.floor(azar() * cambios.length), 1);
			const antes = zonas[i];
			zonas[i] = z;
			hecho = conectada(n, zonas, antes);
			if (!hecho) zonas[i] = antes;
		}
		if (!hecho) return null;
	}
	return null;
}

export function armar(n, semilla) {
	const azar = generadorDeSemilla(semilla);
	for (;;) {
		const p = intentar(n, azar);
		if (p) return p;
	}
}
export const armarNivel = k => armar(NIVELES[k], 501 + k * 31);
