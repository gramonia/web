// Jugador perfecto de Subir al Árbol para los tests (no es un test: node --test solo corre *.test.mjs).
import { BORDE_TRONCO } from '../public/jugar/subir-al-arbol/reglas.js';
import { PERSONAJE } from '../public/jugar/subir-al-arbol/config.js';

// Conoce el camino: parada, va hasta donde conviene saltar hacia la rama del camino que sigue; en el aire, mantiene
// el salto mientras sube y va hacia el lugar donde caer
export function perfecto() {
	let meta = null;
	const hacia = (e, x) => {
		const falta = x - e.x;
		if (Math.abs(falta) < 2) return 0;
		if (Math.sign(falta) === Math.sign(e.vx) && Math.abs(falta) <= (e.vx * e.vx) / (2 * PERSONAJE.frenado)) return 0;
		return Math.sign(falta);
	};
	return (e) => {
		if (!e.apoyo) return [meta ? hacia(e, meta) : 0, e.vy > 0];
		const s = e.apoyo;
		const t = e.ramas.filter((r) => r.camino && !r.cae && r.y > s.y + 1).reduce((a, r) => (!a || r.y < a.y ? r : a), null);
		if (!t) return [0, false];
		const adentro = (r) => (r.lado === 0 ? e.x : BORDE_TRONCO[r.lado] + r.lado * 12);
		const cruza = s.lado !== 0 && t.lado !== 0 && s.lado !== t.lado;
		const desde = cruza ? BORDE_TRONCO[s.lado] - s.lado * 5 : t.lado === 0 ? e.x : adentro(t);
		meta = adentro(t);
		// En una seca o una nube no hay tiempo de acomodarse: salta ya y se acomoda en el aire
		const apurada = (s.tipo === 'seca' || s.tipo === 'nube') && !cruza;
		const listo = (apurada || Math.abs(e.x - desde) < 3) && !e.saltarAntes;
		return [listo ? 0 : hacia(e, desde), listo];
	};
}


// Como la perfecta, pero si hay una pluma cayendo cerca, se queda quieta en la rama esperándola si le va a caer encima
// (salvo en una seca o una nube, que no aguantan)
export function golosa() {
	const camino = perfecto();
	return (e) => {
		if (e.apoyo && e.apoyo.tipo !== 'seca' && e.apoyo.tipo !== 'nube') {
			const cerca = e.plumasEnElAire.find((p) => p.cayendo > 0 && p.y > e.y && p.y < e.y + 300 && Math.abs(p.x0 - e.x) < 30);
			if (cerca) return [0, false];
		}
		return camino(e);
	};
}
