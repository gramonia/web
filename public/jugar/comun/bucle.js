// Bucle del juego con requestAnimationFrame.
// Con `paso` (segundos), el modelo avanza en pasos fijos, acumulando el tiempo real: es obligatorio si hay ranking,
// porque el servidor repite la partida paso a paso y tiene que dar lo mismo. Sin `paso`, avanza una vez por cuadro.
// `maxDt` evita un salto enorme al volver de otra pestaña. `activo()` dice si el modelo avanza (no en pausa).
export function crearBucle({ paso = null, maxDt = 0.1, activo = () => true, actualizar, dibujar }) {
	let ultimo = performance.now();
	let acumulado = 0;
	let corriendo = false;

	function cuadro(ahora) {
		if (!corriendo) return;
		const dt = Math.min(maxDt, (ahora - ultimo) / 1000);
		ultimo = ahora;
		if (activo()) {
			if (paso) {
				acumulado += dt;
				while (acumulado >= paso) {
					actualizar(paso);
					acumulado -= paso;
				}
			} else actualizar(dt);
		}
		dibujar?.(dt, ahora);
		requestAnimationFrame(cuadro);
	}

	return {
		arrancar() {
			if (corriendo) return;
			corriendo = true;
			ultimo = performance.now();
			requestAnimationFrame(cuadro);
		},
		parar() {
			corriendo = false;
		},
		// Al salir de una pausa: que no cuente el tiempo que estuvo quieto
		reiniciarReloj() {
			ultimo = performance.now();
		},
	};
}

// Al ocultarse la pestaña (o cambiar de app en el celu), pausa
export function alOcultar(alIrse, alVolver) {
	document.addEventListener('visibilitychange', () => (document.hidden ? alIrse() : alVolver?.()));
}
