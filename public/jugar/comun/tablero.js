// Base de los juegos de pensar con tablero de casillas (sin canvas): cada casilla es un botón de HTML, así andan el
// teclado y los lectores de pantalla. Las reglas quedan en cada juego. Estilos: tablero.css.

const SVG = 'http://www.w3.org/2000/svg';

// Líneas gruesas entre las casillas vecinas a y b donde separa(a, b) es true.
function lineas(n, separa) {
	let d = '';
	for (let i = 0; i < n * n; i++) {
		const f = Math.floor(i / n), c = i % n;
		if (c < n - 1 && separa(i, i + 1)) d += `M${c + 1} ${f}v1`;
		if (f < n - 1 && separa(i, i + n)) d += `M${c} ${f + 1}h1`;
	}
	const svg = document.createElementNS(SVG, 'svg');
	svg.setAttribute('class', 'tablero-lineas');
	svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
	svg.setAttribute('aria-hidden', 'true');
	svg.innerHTML = `<path d="${d}"/>`;
	return svg;
}

// Tablero de n × n en `contenedor`. alTocar(i): toque, clic, Enter o Espacio. alMover(i): el foco llegó con las flechas.
export function crearTablero(contenedor, { n, separa, alTocar, alMover = () => {} }) {
	contenedor.classList.add('tablero');
	contenedor.style.setProperty('--n', n);
	const casillas = Array.from({ length: n * n }, (_, i) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'casilla';
		b.dataset.i = i;
		b.tabIndex = i ? -1 : 0; // una sola casilla en el orden del Tab; adentro se anda con las flechas
		return b;
	});
	contenedor.replaceChildren(...casillas, lineas(n, separa));

	const enfocable = (i) => casillas.forEach((b, j) => { b.tabIndex = j === i ? 0 : -1; });
	const casillaDe = (elemento) => {
		const b = elemento?.closest?.('.casilla');
		return b && contenedor.contains(b) ? Number(b.dataset.i) : null;
	};
	contenedor.onclick = (e) => {
		const i = casillaDe(e.target);
		if (i === null) return;
		enfocable(i);
		alTocar(i);
	};

	return {
		casillaDe,
		// `clases`: las del estado de la casilla. El contenido se toca solo si cambió, para no repetir su animación.
		pintar(i, { clases = '', contenido = '', etiqueta, fondo = '' }) {
			const b = casillas[i];
			b.className = `casilla ${clases}`;
			b.style.backgroundColor = fondo;
			if (b.dataset.contenido !== contenido) {
				b.innerHTML = contenido;
				b.dataset.contenido = contenido;
			}
			b.setAttribute('aria-label', `Fila ${Math.floor(i / n) + 1}, columna ${(i % n) + 1}: ${etiqueta}`);
		},
		animar(i, clase) {
			casillas[i].classList.remove(clase);
			void casillas[i].offsetWidth; // reinicia la animación
			casillas[i].classList.add(clase);
		},
		// Flechas: mueve el foco (o lo trae al tablero, a `desde`). Devuelve true si la tecla era una flecha.
		flecha(tecla, desde = 0) {
			const paso = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[tecla];
			if (!paso) return false;
			const actual = casillaDe(document.activeElement);
			let destino = desde;
			if (actual !== null) {
				const f = Math.floor(actual / n) + paso[0], c = (actual % n) + paso[1];
				if (f < 0 || f >= n || c < 0 || c >= n) return true;
				destino = f * n + c;
			}
			enfocable(destino);
			casillas[destino].focus();
			alMover(destino);
			return true;
		},
	};
}

// Nivel → el primero sin hacer, o null si están todos.
export const primerSinHacer = (total, hechos) => {
	for (let k = 0; k < total; k++) if (!hechos.includes(k)) return k;
	return null;
};

// Dentro de cada tramo se abren en orden; el primero está siempre abierto.
export const nivelAbierto = (nivel, tramo, hechos) => nivel === tramo.desde || hechos.includes(nivel) || hechos.includes(nivel - 1);

// Menú de niveles con los TRAMOS de config.js: { nombre, desde, hasta }.
export function pintarNiveles(contenedor, { tramos, hechos, alElegir, alAzar }) {
	contenedor.replaceChildren(...tramos.map((tramo, t) => {
		const fila = document.createElement('section');
		fila.className = 'tramo';
		const titulo = document.createElement('h3');
		titulo.textContent = tramo.nombre;
		const botones = document.createElement('div');
		botones.className = 'tramo-niveles';
		for (let k = tramo.desde; k < tramo.hasta; k++) {
			const b = document.createElement('button');
			const hecho = hechos.includes(k), abierto = nivelAbierto(k, tramo, hechos);
			b.type = 'button';
			b.className = `redondo nivel${hecho ? ' hecho' : ''}`;
			b.textContent = k + 1;
			b.disabled = !abierto;
			b.setAttribute('aria-label', `Nivel ${k + 1}${hecho ? ', hecho' : abierto ? '' : ', cerrado'}`);
			b.addEventListener('click', () => alElegir(k));
			botones.append(b);
		}
		const azar = document.createElement('button');
		azar.type = 'button';
		azar.className = 'boton claro';
		azar.textContent = 'Al azar';
		azar.setAttribute('aria-label', `Al azar, ${tramo.nombre}`);
		azar.addEventListener('click', () => alAzar(t));
		botones.append(azar);
		fila.append(titulo, botones);
		return fila;
	}));
}

// Teclas comunes: Espacio en el inicio (si el foco no está en un botón), P o Escape y M. El resto va a `alTecla`.
export function escucharTeclas({ alEspacio, alPausa, alSonido, alTecla = () => false }) {
	window.addEventListener('keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.code === 'Space') {
			if (!e.repeat && !e.target.closest?.('button, a')) {
				e.preventDefault();
				alEspacio();
			}
		} else if (e.code === 'KeyP' || e.code === 'Escape') {
			if (!e.repeat) alPausa();
		} else if (e.code === 'KeyM') {
			if (!e.repeat) alSonido();
		} else if (alTecla(e)) e.preventDefault();
	});
}
