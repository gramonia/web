// Entrada de los juegos: dos formas de jugar.
//
// crearBoton: toda la pantalla es un botón (saltar, subir, disparar). Teclado, mouse y toque.
//   Los menús no cuentan: se ignoran los toques sobre `ignorar` (botones, links y [data-sin-salto]), así deslizar
//   un cartel en el celu no arranca la partida. Opcional: dirección (↑/↓ con teclas o botones táctiles).
// crearArrastre: un solo dedo (o mouse) que se apoya y se mueve sobre el lienzo, con su velocidad.
// crearMandoHorizontal: mover algo de costado. El dedo marca adónde ir; en la compu, ← → (o A D). Más un "acción"
//   (dedo apoyado o Espacio) para tirar, atrapar, etc.
export const IGNORAR = 'button, a, [data-sin-salto]';

// `botones` (opcional): { contenedor, arriba, abajo } en pantallas táctiles. Mientras se ven, tocar el resto de la
// pantalla no hace nada (con el dedo apoyado en cualquier lado se movía sin querer).
// Con mouse, toda la pantalla funciona como botón (para `direccion`: la mitad de arriba sube y la de abajo baja).
export function crearBoton(zona, { alApretar, alSoltar = () => {}, alTecla, botones, ignorar = IGNORAR, teclasApretar = ['Space', 'ArrowUp', 'KeyW'], teclasBajar = ['ArrowDown', 'KeyS'] }) {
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

	const esBoton = (e) => e.target.closest(ignorar);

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

	const APRETAR = new Set(teclasApretar);
	const BAJAR = new Set(teclasBajar);
	const abajo = new Set(); // teclas de APRETAR apretadas
	const bajando = new Set(); // teclas de BAJAR apretadas
	// En los formularios (ranking) las teclas hacen lo de siempre: abrir un selector, apretar un botón…
	const enControl = () => document.activeElement?.closest?.('select, input, textarea');
	const enZonaLibre = () => document.activeElement?.closest?.('[data-sin-salto]');
	window.addEventListener('keydown', (e) => {
		if (enControl()) return;
		if (APRETAR.has(e.code)) {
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

// Un solo dedo a la vez sobre el lienzo. `aMundo(clientX, clientY)` pasa a unidades del juego.
// alApoyar(p), alMover(p, velocidad), alSoltar(p); `alPasar(p)` es el mouse sin apretar (null si sale del lienzo).
// Cada p es { x, y, t } (t en ms).
export function crearArrastre(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar = () => {} }) {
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
		if (!activo && e.pointerType === 'mouse') return alPasar(punto(e));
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
		// Dónde está el dedo apoyado ({ x, y, t }), o null
		posicion: () => (activo ? { x: activo.x, y: activo.y, t: activo.t } : null),
		// Quieto, la velocidad se va apagando (no llegan eventos si el dedo no se mueve)
		velocidad(dt) {
			if (!activo) return 0;
			activo.vel *= Math.max(0, 1 - dt * 6);
			return activo.vel;
		},
		// Olvida el dedo sin avisar (por ejemplo, al cambiar de pantalla)
		cancelar() {
			activo = null;
		},
	};
}

const IZQUIERDA = ['ArrowLeft', 'KeyA'];
const DERECHA = ['ArrowRight', 'KeyD'];

export function crearMandoHorizontal(lienzo, aMundo, { velocidadTeclas = 420, teclasAccion = ['Space'] } = {}) {
	let dedo = null;
	const apretadas = new Set();
	const arrastre = crearArrastre(lienzo, aMundo, {
		alApoyar: (p) => (dedo = p.x),
		alMover: (p) => (dedo = p.x),
		alSoltar: () => (dedo = null),
	});
	const vigiladas = [...IZQUIERDA, ...DERECHA, ...teclasAccion];
	addEventListener('keydown', (e) => {
		if (!vigiladas.includes(e.code)) return;
		e.preventDefault();
		apretadas.add(e.code);
	});
	addEventListener('keyup', (e) => apretadas.delete(e.code));
	addEventListener('blur', () => apretadas.clear());
	const algunaDe = (lista) => lista.some((c) => apretadas.has(c));

	return {
		/** Adónde tiene que ir lo que se mueve, en unidades del mundo, dado dónde está ahora. */
		objetivo(xActual, dt) {
			if (dedo !== null) return dedo;
			const dir = (algunaDe(DERECHA) ? 1 : 0) - (algunaDe(IZQUIERDA) ? 1 : 0);
			return xActual + dir * velocidadTeclas * dt;
		},
		accion: () => dedo !== null || algunaDe(teclasAccion),
		cancelar() {
			dedo = null;
			apretadas.clear();
			arrastre.cancelar();
		},
	};
}
