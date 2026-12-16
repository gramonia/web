// Un solo botón: saltar. Teclado (Espacio, flecha arriba), mouse y toque.
// Toda la pantalla funciona como botón, salvo los botones de la interfaz.
export function crearEntrada(zona, { alApretar, alSoltar, alTecla }) {
	const punteros = new Set();
	let teclas = 0;
	let apretado = false;

	const actualizar = () => {
		const ahora = punteros.size > 0 || teclas > 0;
		if (ahora && !apretado) {
			apretado = true;
			alApretar();
		} else if (!ahora && apretado) {
			apretado = false;
			alSoltar();
		}
	};

	const esBoton = (e) => e.target.closest('button, a, [data-sin-salto]');

	zona.addEventListener('pointerdown', (e) => {
		if (esBoton(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
		e.preventDefault();
		punteros.add(e.pointerId);
		actualizar();
	});
	const soltar = (e) => {
		if (punteros.delete(e.pointerId)) actualizar();
	};
	window.addEventListener('pointerup', soltar);
	window.addEventListener('pointercancel', soltar);
	// Sin menú contextual con toque largo
	zona.addEventListener('contextmenu', (e) => e.preventDefault());

	const SALTO = new Set(['Space', 'ArrowUp', 'KeyW']);
	const abajo = new Set();
	window.addEventListener('keydown', (e) => {
		if (SALTO.has(e.code)) {
			e.preventDefault();
			if (e.repeat || abajo.has(e.code)) return;
			// Si el foco está en un botón, Espacio lo "toca": eso lo maneja el botón
			if (document.activeElement && document.activeElement.matches('button, a')) document.activeElement.blur();
			abajo.add(e.code);
			teclas++;
			actualizar();
			return;
		}
		if (!e.repeat) alTecla?.(e);
	});
	window.addEventListener('keyup', (e) => {
		if (abajo.delete(e.code)) {
			teclas--;
			actualizar();
		}
	});
	// Si la ventana pierde el foco con algo apretado, se suelta
	window.addEventListener('blur', () => {
		punteros.clear();
		abajo.clear();
		teclas = 0;
		actualizar();
	});

	return { get apretado() { return apretado; } };
}
