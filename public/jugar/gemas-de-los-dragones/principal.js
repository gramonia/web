// Las gemas de los dragones: sus jugadas y su tablero. Los modos, el guardado y las pantallas, en ../comun/partidas.js.
import { NIVELES, TRAMOS, GEMAS } from './config.js';
import { candidatas, choques, deducir, forma } from './reglas.js';
import { armarPartida, dificultad, textoDelDia, textoDeSubida } from './modos.js';
import { crearTablero } from '../comun/tablero.js';
import { crearPartidas } from '../comun/partidas.js';

const $ = (id) => document.getElementById(id);
let tablero = null;

const juego = crearPartidas({
	slug: 'gemas-de-los-dragones',
	tramos: TRAMOS,
	niveles: NIVELES,
	armarPartida,
	dificultad,
	inicial: (p) => p.inicio.slice(),
	sirve: (p, t) => t.length === p.inicio.length && p.inicio.every((v, i) => !v || t[i] === v),
	resuelta: ({ t }) => !t.includes(0),
	alAbrir,
	pintar,
	alTecla,
	preferencias: { numeros: false },
	textos: {
		idea: 'Tocá un hueco y después la gema que va ahí. También podés arrastrarla.',
		dia: 'Gemas del día',
		resuelto: '¡Todas engarzadas!',
		final: 'Los dragones echaron humito de la sorpresa.',
		finalDia: 'Resolviste las gemas del día. ¡Mañana hay otras!',
		compartirDia: textoDelDia,
		compartirSubida: textoDeSubida,
	},
});
const { guardado, decir, sonar, jugando, terminada } = juego;

const mayuscula = (s) => s[0].toUpperCase() + s.slice(1);
const nombreDe = (v) => (guardado.numeros ? `el ${v}` : GEMAS[v - 1]);
const dibujoDe = (v) => (guardado.numeros ? `<span class="numero">${v}</span>` : `<img src="img/gema-${v}.webp" alt="" draggable="false">`);

// ---------- Tablero ----------
function alAbrir(partida) {
	const { n } = partida;
	Object.assign(partida, { elegida: null, activa: 0, anotando: false });
	const { bf, bc } = forma(n);
	const bloque = (i) => `${Math.floor(i / n / bf)}-${Math.floor((i % n) / bc)}`;
	tablero = crearTablero($('tablero'), { n, separa: (a, b) => bloque(a) !== bloque(b), alTocar: tocarCasilla, alMover: elegirCasilla });
	$('piezas').style.setProperty('--columnas', n === 6 ? 7 : 5);
	$('piezas').replaceChildren(...Array.from({ length: n + 1 }, (_, k) => {
		const v = k < n ? k + 1 : 0;
		const b = document.createElement('button');
		b.type = 'button';
		b.className = `pieza${v ? '' : ' sacar'}`;
		b.dataset.v = v;
		if (v) b.setAttribute('aria-label', mayuscula(GEMAS[v - 1]));
		else b.textContent = 'Sacar';
		return b;
	}));
}

function pintar() {
	const { p, n, t, notas, elegida, activa, pista, anotando } = juego.actual;
	const vecinas = new Set(elegida === null ? [] : forma(n).vecinas[elegida]);
	t.forEach((v, i) => {
		const anotadas = !v && notas[i]?.length ? notas[i] : null;
		const clases = [];
		if (p.inicio[i]) clases.push('fija');
		if (vecinas.has(i) || pista?.casillas.includes(i)) clases.push('grupo');
		if (i === elegida) clases.push('elegida');
		if (pista?.i === i) clases.push('mira');
		const nombre = (x) => (guardado.numeros ? x : GEMAS[x - 1]);
		tablero.pintar(i, {
			clases: clases.join(' '),
			contenido: v ? dibujoDe(v) : anotadas ? `<span class="notas">${anotadas.map(dibujoDe).join('')}</span>` : '',
			etiqueta: v ? `${nombre(v)}${p.inicio[i] ? ', fija' : ''}` : anotadas ? `vacía, anotaste ${anotadas.map(nombre).join(', ')}` : 'vacía',
		});
	});
	for (const b of $('piezas').children) {
		const v = Number(b.dataset.v);
		if (!v) continue;
		const dibujo = dibujoDe(v);
		if (b.dataset.dibujo !== dibujo) {
			b.innerHTML = dibujo;
			b.dataset.dibujo = dibujo;
		}
		b.classList.toggle('activa', activa === v);
		b.setAttribute('aria-pressed', activa === v);
		b.classList.toggle('completa', t.filter((x) => x === v).length === n);
	}
	$('b-anotar').setAttribute('aria-pressed', anotando);
	$('b-numeros').setAttribute('aria-pressed', guardado.numeros);
}

// ---------- Jugadas ----------
function borrarNotasVecinas(i, v) {
	const { notas, n } = juego.actual;
	for (const j of forma(n).vecinas[i]) if (notas[j]) notas[j] = notas[j].filter((x) => x !== v);
}

function anotar(i, v) {
	juego.recordar();
	const l = juego.actual.notas[i] ?? [];
	juego.actual.notas[i] = l.includes(v) ? l.filter((x) => x !== v) : [...l, v].sort();
	sonar(520);
	juego.guardar();
	juego.repintar();
}

function sacar(i) {
	const { t, notas } = juego.actual;
	if (!t[i] && !notas[i]) return;
	juego.recordar();
	t[i] = 0;
	delete notas[i];
	sonar(300);
	juego.guardar();
	juego.repintar();
}

function poner(i, v, { anotando = juego.actual.anotando } = {}) {
	const { p, t, n } = juego.actual;
	if (p.inicio[i]) return decir('Esa gema ya vino engarzada: no se mueve.');
	if (v && anotando && !t[i]) return anotar(i, v);
	if (!v || t[i] === v) return sacar(i);
	const repetidas = choques(t, n, i, v);
	if (repetidas.length) {
		const { tipo } = forma(n).grupos.find((g) => g.casillas.includes(i) && g.casillas.includes(repetidas[0]));
		decir(`${mayuscula(nombreDe(v))} ya está en ${tipo === 'bloque' ? 'este bloque' : `esta ${tipo}`}.`);
		sonar(220, 180);
		pintar();
		for (const j of repetidas) tablero.animar(j, 'choca');
		return;
	}
	juego.recordar();
	t[i] = v;
	delete juego.actual.notas[i];
	borrarNotasVecinas(i, v);
	sonar(520 + v * 40, 780 + v * 40);
	juego.guardar();
	juego.repintar();
	tablero.animar(i, 'nueva');
	if (terminada()) return ganar();
	const faltan = t.filter((x) => !x).length;
	if (t.some((x, j) => !x && !candidatas(t, n, j).length)) decir('Mmm, quedó un hueco donde no entra ninguna. Probá deshacer o pedí una pista.');
	else decir(faltan === 1 ? 'Falta 1 gema.' : `Faltan ${faltan} gemas.`);
}

function tocarCasilla(i) {
	if (!jugando()) return;
	if (juego.actual.activa && !juego.actual.p.inicio[i]) return poner(i, juego.actual.activa);
	juego.actual.pista = null;
	juego.actual.elegida = juego.actual.elegida === i ? null : i;
	juego.repintar();
}

function elegirCasilla(i) {
	juego.actual.elegida = i;
	juego.actual.pista = null;
	juego.repintar();
}

function elegirPieza(v) {
	if (!jugando()) return;
	const { elegida, p } = juego.actual;
	if (elegida !== null && !p.inicio[elegida]) return poner(elegida, v);
	juego.actual.elegida = null;
	juego.actual.activa = juego.actual.activa === v ? 0 : v;
	if (juego.actual.activa) decir('Ahora tocá los huecos donde va.');
	else decir(v ? 'Tocá un hueco y después la gema que va ahí.' : 'Tocá primero la gema que querés sacar.');
	juego.repintar();
}

// Primer toque: explica dónde mirar y por qué. Segundo: lo hace. Si hay algo mal puesto, lo señala antes.
function pedirPista() {
	if (!jugando()) return;
	const { p, t, n, notas, pista } = juego.actual;
	juego.actual.elegida = null;
	if (pista) {
		juego.recordar();
		t[pista.i] = pista.v;
		delete notas[pista.i];
		if (pista.v) borrarNotasVecinas(pista.i, pista.v);
		sonar(600, 800);
		juego.guardar();
		juego.repintar();
		tablero.animar(pista.i, 'nueva');
		decir('¡Listo! Seguí vos.');
		if (terminada()) ganar();
		return;
	}
	const mal = t.findIndex((v, i) => v && v !== p.solucion[i]);
	if (mal >= 0) return juego.mostrarPista({ i: mal, v: 0, casillas: [] }, 'Esta gema va en otro lado. ¿La sacamos?');
	const d = deducir(t, n);
	juego.mostrarPista(d, d.porque === 'unica'
		? 'Mirá este hueco: hay una sola gema que no choca con ninguna.'
		: `En ${d.porque === 'bloque' ? 'este bloque' : `esta ${d.porque}`} falta ${nombreDe(d.v)}, y hay un solo hueco donde entra.`);
}

function ganar() {
	Object.assign(juego.actual, { elegida: null, activa: 0 });
	juego.ganar();
}

// ---------- Arrastrar una gema al tablero ----------
$('piezas').addEventListener('pointerdown', (e) => {
	const b = e.target.closest('.pieza');
	if (!b || e.button || !jugando()) return;
	const v = Number(b.dataset.v);
	let llevada = null;
	b.setPointerCapture(e.pointerId);
	b.onpointermove = (m) => {
		if (!llevada && v && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 10) {
			llevada = new Image();
			llevada.src = `img/gema-${v}.webp`;
			llevada.alt = '';
			llevada.className = `gema-llevada${m.pointerType === 'touch' ? ' dedo' : ''}`;
			document.body.append(llevada);
		}
		if (llevada) Object.assign(llevada.style, { left: `${m.clientX}px`, top: `${m.clientY}px` });
	};
	b.onpointerup = b.onpointercancel = (m) => {
		b.onpointermove = b.onpointerup = b.onpointercancel = null;
		llevada?.remove();
		if (m.type === 'pointercancel' || !jugando()) return;
		if (!llevada) return elegirPieza(v);
		// Con el dedo, la gema se ve un poco más arriba: cae donde se la ve
		const i = tablero.casillaDe(document.elementFromPoint(m.clientX, m.clientY - (m.pointerType === 'touch' ? 20 : 0)));
		if (i === null) return;
		juego.actual.activa = 0;
		juego.actual.elegida = null;
		poner(i, v, { anotando: false });
	};
});
// Con el dedo o el mouse ya resolvió pointerup; acá, solo Enter, Espacio o un lector de pantalla (detail 0)
$('piezas').addEventListener('click', (e) => {
	const b = e.target.closest('.pieza');
	if (b && e.detail === 0) elegirPieza(Number(b.dataset.v));
});

// ---------- Botones y teclado ----------
$('b-pista').addEventListener('click', pedirPista);
$('b-numeros').addEventListener('click', () => {
	juego.preferir({ numeros: !guardado.numeros });
	juego.repintar();
});
$('b-anotar').addEventListener('click', () => {
	if (!jugando()) return;
	juego.actual.anotando = !juego.actual.anotando;
	decir(juego.actual.anotando ? 'Anotá en chiquito las gemas que podrían ir en un hueco.' : 'Ahora las gemas se engarzan de verdad.');
	juego.repintar();
});

function alTecla(e) {
	const { elegida, n } = juego.actual;
	if (tablero.flecha(e.key, elegida ?? 0)) return true;
	if (elegida === null) return false;
	const v = Number(e.key);
	if (v >= 1 && v <= n) poner(elegida, v);
	else if (e.key === 'Backspace' || e.key === 'Delete') poner(elegida, 0);
	else return false;
	return true;
}

juego.iniciar();
