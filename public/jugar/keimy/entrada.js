// Un solo dedo a la vez sobre el lienzo (dedo o mouse). Entrega posiciones en unidades del lienzo y la velocidad.
export function crearEntrada(lienzo, aMundo, { alApoyar, alMover, alSoltar }) {
	let activo = null; // { id, x, y, t, vel }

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
		if (!activo || e.pointerId !== activo.id) return;
		const p = punto(e);
		const dt = Math.max(1, p.t - activo.t) / 1000;
		const vel = Math.hypot(p.x - activo.x, p.y - activo.y) / dt;
		activo.vel = activo.vel * 0.6 + vel * 0.4;
		Object.assign(activo, p);
		alMover(p, activo.vel);
	});
	const soltar = (e) => {
		if (!activo || e.pointerId !== activo.id) return;
		activo = null;
		alSoltar(punto(e));
	};
	lienzo.addEventListener('pointerup', soltar);
	lienzo.addEventListener('pointercancel', soltar);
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
		},
	};
}
