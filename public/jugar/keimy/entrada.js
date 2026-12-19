import { crearArrastre } from '../comun/entrada.js';
import { nuevoGiro, girar, nuevoApretar, apretar, nuevaLinea, trazar } from './gestos.js';

// Un solo dedo a la vez sobre el lienzo (el arrastre común, ../comun/entrada.js), más los gestos de arreglo:
// mientras el dedo está apretado puede seguir un gesto (girar, mantener, trazar una línea). `convertir` pasa del
// lienzo al objeto y la cuenta la hace gestos.js. El gesto termina al soltar.
export function crearEntrada(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar = () => {} }) {
	let gesto = null; // { estado, avanzar(p), quieto }

	const base = crearArrastre(lienzo, aMundo, {
		alApoyar,
		alPasar,
		alMover(p, vel) {
			gesto?.avanzar(p);
			alMover(p, vel);
		},
		alSoltar(p) {
			gesto = null;
			alSoltar(p);
		},
	});

	return {
		apretado: base.apretado,
		velocidad: base.velocidad,
		cancelar() {
			base.cancelar();
			gesto = null;
		},
		// Giro alrededor de `centro`: llama a alVuelta() por cada vuelta completa
		seguirGiro(centro, convertir, alVuelta, opciones) {
			const g = nuevoGiro(centro, opciones);
			gesto = {
				estado: g,
				avanzar(p) {
					const q = convertir(p);
					for (let n = girar(g, q.x, q.y); n > 0; n--) alVuelta();
				},
			};
			const p = base.posicion();
			if (p) gesto.avanzar(p);
			return g;
		},
		// Mantener apretado dentro de `forma`: alAvanzar(segundos) en cada cuadro, aunque el dedo no se mueva
		seguirApretado(forma, convertir, alAvanzar) {
			const m = nuevoApretar(forma);
			gesto = {
				estado: m,
				quieto: true,
				avanzar(p) {
					const q = convertir(p);
					alAvanzar(apretar(m, q.x, q.y, p.t));
				},
			};
			return m;
		},
		// Línea dentro de `forma`: alAvanzar(largo) con lo recorrido adentro
		seguirLinea(forma, convertir, alAvanzar) {
			const l = nuevaLinea(forma);
			gesto = {
				estado: l,
				avanzar(p) {
					const q = convertir(p);
					const d = trazar(l, q.x, q.y);
					if (d > 0) alAvanzar(d);
				},
			};
			const p = base.posicion();
			if (p) gesto.avanzar(p);
			return l;
		},
		// Se llama en cada cuadro: los gestos quietos (mantener) avanzan con el tiempo
		seguir() {
			const p = base.posicion();
			if (p && gesto?.quieto) gesto.avanzar({ x: p.x, y: p.y, t: performance.now() });
		},
		dejarGesto() {
			gesto = null;
		},
	};
}
