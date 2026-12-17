// Corriendo, un solo botón: saltar. Teclado (Espacio, flecha arriba), mouse y toque.
// Volando (`direccion`): con teclado, Espacio / ↑ / W sube y ↓ / S baja. Sin tocar nada, el Rocanón se queda a
// la misma altura.
// En pantallas táctiles se juega con los botones ↑ y ↓ (`botones`): ↑ salta o sube, ↓ baja. Mientras se ven,
// tocar el resto de la pantalla no hace nada (con el dedo apoyado en cualquier lado se movía sin querer).
// Con mouse, toda la pantalla funciona como botón (volando: la mitad de arriba sube y la de abajo baja; el mundo
// va centrado en la ventana, así que su medio es el medio de la ventana).
export function crearEntrada(zona, { alApretar, alSoltar, alTecla, botones }) {
	const punteros = new Map(); // id → clientY
	const enArriba = new Set(); // punteros sobre ↑
	const enAbajo = new Set(); // punteros sobre ↓
	let teclas = 0;
	let apretado = false;

	const actualizar = () => {
		const ahora = punteros.size > 0 || teclas > 0 || enArriba.size > 0;
		if (ahora && !apretado) {
			apretado = true;
			alApretar();
		} else if (!ahora && apretado) {
			apretado = false;
			alSoltar();
		}
	};

	const esBoton = (e) => e.target.closest('button, a, [data-sin-salto], #controles');

	const botonesVisibles = () => botones && botones.arriba.getClientRects().length > 0;

	zona.addEventListener('pointerdown', (e) => {
		if (esBoton(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
		if (e.pointerType !== 'mouse' && botonesVisibles()) return;
		e.preventDefault();
		punteros.set(e.pointerId, e.clientY);
		actualizar();
	});
	window.addEventListener('pointermove', (e) => {
		if (punteros.has(e.pointerId)) punteros.set(e.pointerId, e.clientY);
	});
	if (botones) {
		// Todo el bloque escucha y decide por la altura: arriba del medio entre los dos botones es ↑, abajo es ↓.
		// Así no hay hueco muerto entre ellos.
		botones.contenedor.addEventListener('pointerdown', (e) => {
			if (e.pointerType === 'mouse' && e.button !== 0) return;
			e.preventDefault();
			const medio = (botones.arriba.getBoundingClientRect().bottom + botones.abajo.getBoundingClientRect().top) / 2;
			const [boton, lista] = e.clientY < medio ? [botones.arriba, enArriba] : [botones.abajo, enAbajo];
			lista.add(e.pointerId);
			boton.classList.add('apretado');
			actualizar();
		});
		botones.contenedor.addEventListener('contextmenu', (e) => e.preventDefault());
	}
	const soltarBotones = (id) => {
		const habia = enArriba.delete(id) | enAbajo.delete(id);
		if (botones) {
			botones.arriba.classList.toggle('apretado', enArriba.size > 0);
			botones.abajo.classList.toggle('apretado', enAbajo.size > 0);
		}
		return habia;
	};
	const soltar = (e) => {
		if (punteros.delete(e.pointerId) | soltarBotones(e.pointerId)) actualizar();
	};
	window.addEventListener('pointerup', soltar);
	window.addEventListener('pointercancel', soltar);
	zona.addEventListener('contextmenu', (e) => e.preventDefault());

	const SALTO = new Set(['Space', 'ArrowUp', 'KeyW']);
	const BAJAR = new Set(['ArrowDown', 'KeyS']);
	const abajo = new Set(); // teclas de SALTO apretadas
	const bajando = new Set(); // teclas de BAJAR apretadas
	// En los formularios (ranking) las teclas hacen lo de siempre: abrir un selector, apretar un botón…
	const enControl = () => document.activeElement?.closest?.('select, input, textarea');
	const enZonaLibre = () => document.activeElement?.closest?.('[data-sin-salto]');
	window.addEventListener('keydown', (e) => {
		if (enControl()) return;
		if (SALTO.has(e.code)) {
			if (enZonaLibre()) return;
			e.preventDefault();
			if (e.repeat || abajo.has(e.code)) return;
			// Si el foco está en un botón, Espacio lo "toca": eso lo maneja el botón
			if (document.activeElement && document.activeElement.matches('button, a')) document.activeElement.blur();
			abajo.add(e.code);
			teclas++;
			actualizar();
			return;
		}
		if (BAJAR.has(e.code) && !enZonaLibre()) {
			e.preventDefault();
			bajando.add(e.code);
			return;
		}
		if (!e.repeat) alTecla?.(e);
	});
	window.addEventListener('keyup', (e) => {
		bajando.delete(e.code);
		if (abajo.delete(e.code)) {
			teclas--;
			actualizar();
		}
	});
	window.addEventListener('blur', () => {
		punteros.clear();
		enArriba.clear();
		enAbajo.clear();
		soltarBotones(null);
		abajo.clear();
		bajando.clear();
		teclas = 0;
		actualizar();
	});

	return {
		get apretado() {
			return apretado;
		},
		// −1 sube, 1 baja, 0 nada (o arriba y abajo a la vez)
		get direccion() {
			let d = (teclas > 0 || enArriba.size > 0 ? -1 : 0) + (bajando.size > 0 || enAbajo.size > 0 ? 1 : 0);
			const mitad = window.innerHeight / 2;
			for (const y of punteros.values()) d += y < mitad ? -1 : 1;
			return Math.sign(d);
		},
	};
}
