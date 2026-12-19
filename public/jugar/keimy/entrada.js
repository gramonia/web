import { nuevoGiro, girar, nuevoApretar, apretar, nuevaLinea, trazar } from './gestos.js';

// Un solo dedo a la vez sobre el lienzo (dedo o mouse). Entrega posiciones en unidades del lienzo y la velocidad;
// `alPasar`, dónde está el mouse cuando no aprieta (null si sale del lienzo).
// Mientras el dedo está apretado puede seguir un gesto de arreglo (girar, mantener, trazar una línea): `convertir`
// pasa del lienzo al objeto y la cuenta la hace gestos.js. El gesto termina al soltar.
export function crearEntrada(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar = () => {} }) {
	let activo = null; // { id, x, y, t, vel }
	let gesto = null; // { estado, avanzar(p), quieto }

	const punto = (e) => ({ ...aMundo(e.clientX, e.clientY), t: performance.now() });

	lienzo.addEventListener('pointerdown', (e) => {
		if (activo || (e.pointerType === 'mouse' && e.button !== 0)) return;
		e.preventDefault();
		lienzo.setPointerCapture?.(e.pointerId);
		const p = punto(e);
		activo = { id: e.pointerId, ...p, vel: 0 };
		alApoyar(p);
	});
	lienzo.addEventListener('pointermove', (e) => {
		if (!activo && e.pointerType === 'mouse') return alPasar(punto(e));
		if (!activo || e.pointerId !== activo.id) return;
		const p = punto(e);
		const dt = Math.max(1, p.t - activo.t) / 1000;
		const vel = Math.hypot(p.x - activo.x, p.y - activo.y) / dt;
		activo.vel = activo.vel * 0.6 + vel * 0.4;
		Object.assign(activo, p);
		gesto?.avanzar(p);
		alMover(p, activo.vel);
	});
	const soltar = (e) => {
		if (!activo || e.pointerId !== activo.id) return;
		activo = null;
		gesto = null;
		alSoltar(punto(e));
		if (e.pointerType === 'mouse') alPasar(punto(e));
	};
	lienzo.addEventListener('pointerup', soltar);
	lienzo.addEventListener('pointercancel', soltar);
	lienzo.addEventListener('pointerleave', (e) => {
		if (e.pointerType === 'mouse') alPasar(null);
	});
	lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

	return {
		apretado: () => activo !== null,
		// Quieto, la velocidad se va apagando (no llegan eventos si el dedo no se mueve)
		velocidad(dt) {
			if (!activo) return 0;
			activo.vel *= Math.max(0, 1 - dt * 6);
			return activo.vel;
		},
		cancelar() {
			activo = null;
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
			if (activo) gesto.avanzar(activo);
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
			if (activo) gesto.avanzar(activo);
			return l;
		},
		// Se llama en cada cuadro: los gestos quietos (mantener) avanzan con el tiempo
		seguir() {
			if (activo && gesto?.quieto) gesto.avanzar({ x: activo.x, y: activo.y, t: performance.now() });
		},
		dejarGesto() {
			gesto = null;
		},
	};
}
