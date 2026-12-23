// Las gemas de los dragones: une el modelo (reglas.js), el tablero de botones y la base común (../comun/).
import { NIVELES, TRAMOS, GEMAS } from './config.js';
import { candidatas, choques, deducir, forma } from './reglas.js';
import { anotarDia, armarPartida, conAyudas, resueltoHoy, textoDelDia, textoDeSubida } from './modos.js';
import { crearTablero, escucharTeclas, pintarNiveles } from '../comun/tablero.js';
import { mostrar, pantallaVisible } from '../comun/pantallas.js';
import { fechaArgentina, fechaCorta } from '../comun/dia.js';
import { ofrecerCompartir, linkDelJuego } from '../comun/compartir.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, melodia } from '../comun/sonido.js';

const PARAMETROS = new URLSearchParams(location.search);
const DEBUG = PARAMETROS.get('debug') === '1';
const $ = (id) => document.getElementById(id);

const almacen = crearAlmacen('gramonia-gemas-de-los-dragones');
// `subida`: tableros resueltos subiendo. `dia`: { fecha, ayudas } del último día resuelto. `partidas`: la empezada de
// cada modo, así jugar el del día no pisa la subida.
const guardado = { hechos: [], subida: 0, dia: null, partidas: {}, numeros: false, silencio: false, ...almacen.leer() };
const hoy = () => fechaArgentina(Date.now());
configurarSonido({
	preferencias: { efectos: !guardado.silencio, musica: !guardado.silencio },
	volumen: 0.5,
	alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }),
});
const sonar = (...notas) => melodia(notas, 0.11, 'triangle', 0.18);

const IDEA = 'Tocá un hueco y después la gema que va ahí. También podés arrastrarla.';

let tablero = null;
// { que ({ modo, … }: qué tablero es, ver armarPartida), p (tablero armado), n, t (lo puesto), notas, ayudas (pistas
// pedidas), elegida, activa, anotando, pasos, pista }
let partida = null;

const mayuscula = (s) => s[0].toUpperCase() + s.slice(1);
const nombreDe = (v) => (guardado.numeros ? `el ${v}` : GEMAS[v - 1]);
const dibujoDe = (v) => (guardado.numeros ? `<span class="numero">${v}</span>` : `<img src="img/gema-${v}.webp" alt="" draggable="false">`);
const decir = (texto) => { $('globo').textContent = texto; };
const terminada = () => !partida || !partida.t.includes(0);
const jugando = () => partida && pantallaVisible() === null && !terminada();

// ---------- Partida ----------
function guardarPartida() {
	const { que, t, notas, ayudas } = partida;
	if (terminada()) delete guardado.partidas[que.modo];
	else guardado.partidas[que.modo] = { que, t, notas, ayudas };
	almacen.escribir({ partidas: guardado.partidas });
}

const titulo = ({ modo, paso, fecha, nivel }) => {
	if (modo === 'subida') return `Tablero ${paso + 1}`;
	if (modo === 'dia') return `Del día · ${fechaCorta(fecha)}`;
	return nivel == null ? 'Al azar' : `Nivel ${nivel + 1}`;
};

function abrir(que, { t, notas = {}, ayudas = 0 } = {}) {
	activarAudio();
	const p = armarPartida(que);
	const { n } = p;
	partida = { que, p, n, t: t ?? p.inicio.slice(), notas, ayudas, elegida: null, activa: 0, anotando: false, pasos: [], pista: null };
	const { bf, bc } = forma(n);
	const bloque = (i) => `${Math.floor(i / n / bf)}-${Math.floor((i % n) / bc)}`;
	tablero = crearTablero($('tablero'), { n, separa: (a, b) => bloque(a) !== bloque(b), alTocar: tocarCasilla, alMover: elegirCasilla });
	$('nivel').textContent = titulo(que);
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
	$('mesa').hidden = false;
	mostrar(null);
	decir(t ? 'Seguimos donde estabas.' : IDEA);
	guardarPartida();
	pintar();
}

// La partida empezada de un modo, si sirve: la del día, solo hoy; y si no se puede leer (otra versión, datos rotos),
// se empieza de nuevo en vez de trabar el juego.
function empezada(modo) {
	const g = guardado.partidas[modo];
	if (!g || !Array.isArray(g.t) || g.que?.modo !== modo) return null;
	if (modo === 'dia' && g.que.fecha !== hoy()) return null;
	if (modo === 'subida' && g.que.paso !== guardado.subida) return null;
	if (modo === 'niveles' && !NIVELES[g.que.nivel] && !TRAMOS[g.que.tramo]) return null;
	const { inicio } = armarPartida(g.que);
	return g.t.length === inicio.length && inicio.every((v, i) => !v || g.t[i] === v) ? g : null;
}
const seguirOAbrir = (modo, nueva) => {
	const g = empezada(modo);
	if (g) abrir(g.que, g);
	else abrir({ modo, ...nueva() });
};

const jugarSubida = () => seguirOAbrir('subida', () => ({ paso: guardado.subida, semilla: semillaNueva() }));
const jugarDia = () => seguirOAbrir('dia', () => ({ fecha: hoy() }));
const jugarNivel = (nivel) => abrir({ modo: 'niveles', nivel });
const jugarAlAzar = (tramo) => abrir({ modo: 'niveles', tramo, semilla: semillaNueva() });

// ---------- Pantalla ----------
function pintar({ nueva = -1, repetidas = [] } = {}) {
	const { p, n, t, notas, elegida, activa, pista } = partida;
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
	if (nueva >= 0) tablero.animar(nueva, 'nueva');
	for (const i of repetidas) tablero.animar(i, 'choca');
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
	$('b-anotar').setAttribute('aria-pressed', partida.anotando);
	$('b-deshacer').disabled = !partida.pasos.length;
}

function pintarHud() {
	$('b-numeros').setAttribute('aria-pressed', guardado.numeros);
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function irAlInicio() {
	$('mesa').hidden = true;
	const { subida } = guardado;
	$('b-dia').textContent = `📅 Gemas del día · ${fechaCorta(hoy())}`;
	$('inicio-estado').textContent = subida ? `Subiendo la montaña, vas por el tablero ${subida + 1}.` : 'Subiendo la montaña, cada tablero es un poco más difícil.';
	mostrar('p-inicio');
}

const compartirDia = (contenedor, dia) => ofrecerCompartir(contenedor, { texto: textoDelDia(dia), url: linkDelJuego('?modo=dia') });

function irAlDia() {
	$('mesa').hidden = true;
	const resuelto = resueltoHoy(guardado.dia, hoy()), aMedias = empezada('dia');
	$('dia-fecha').textContent = fechaCorta(hoy());
	$('dia-estado').textContent = resuelto ? `Hoy ya lo resolviste: ${conAyudas(resuelto.ayudas)} · Mañana hay otro` : aMedias ? 'Lo dejaste empezado.' : 'Mañana hay otro.';
	$('b-dia-jugar').textContent = aMedias ? '▶ Seguir' : resuelto ? '▶ Volver a jugar' : '▶ Jugar';
	if (resuelto) compartirDia($('dia-compartir'), resuelto);
	else $('dia-compartir').hidden = true;
	mostrar('p-dia');
	$('b-dia-jugar').focus();
}

function irANiveles() {
	$('mesa').hidden = true;
	pintarNiveles($('niveles'), { tramos: TRAMOS, hechos: guardado.hechos, alElegir: jugarNivel, alAzar: jugarAlAzar });
	const g = empezada('niveles');
	$('b-seguir-nivel').hidden = !g;
	if (g) {
		$('b-seguir-nivel').textContent = `▶ Seguir: ${titulo(g.que)}`;
		$('b-seguir-nivel').onclick = () => abrir(g.que, g);
	}
	mostrar('p-niveles');
}

function pausar() {
	if (!jugando()) return;
	mostrar('p-pausa');
	$('b-seguir').focus();
}
const seguir = () => mostrar(null);

// ---------- Jugadas ----------
const recordar = () => {
	partida.pasos.push([partida.t.slice(), structuredClone(partida.notas)]);
	partida.pista = null;
};

function borrarNotasVecinas(i, v) {
	const { notas, n } = partida;
	for (const j of forma(n).vecinas[i]) if (notas[j]) notas[j] = notas[j].filter((x) => x !== v);
}

function anotar(i, v) {
	recordar();
	const l = partida.notas[i] ?? [];
	partida.notas[i] = l.includes(v) ? l.filter((x) => x !== v) : [...l, v].sort();
	sonar(520);
	guardarPartida();
	pintar();
}

function sacar(i) {
	const { t, notas } = partida;
	if (!t[i] && !notas[i]) return;
	recordar();
	t[i] = 0;
	delete notas[i];
	sonar(300);
	guardarPartida();
	pintar();
}

function poner(i, v, { anotando = partida.anotando } = {}) {
	const { p, t, n } = partida;
	if (p.inicio[i]) return decir('Esa gema ya vino engarzada: no se mueve.');
	if (v && anotando && !t[i]) return anotar(i, v);
	if (!v || t[i] === v) return sacar(i);
	const repetidas = choques(t, n, i, v);
	if (repetidas.length) {
		const { tipo } = forma(n).grupos.find((g) => g.casillas.includes(i) && g.casillas.includes(repetidas[0]));
		decir(`${mayuscula(nombreDe(v))} ya está en ${tipo === 'bloque' ? 'este bloque' : `esta ${tipo}`}.`);
		sonar(220, 180);
		return pintar({ repetidas });
	}
	recordar();
	t[i] = v;
	delete partida.notas[i];
	borrarNotasVecinas(i, v);
	sonar(520 + v * 40, 780 + v * 40);
	guardarPartida();
	pintar({ nueva: i });
	if (terminada()) return ganar();
	const faltan = t.filter((x) => !x).length;
	if (t.some((x, j) => !x && !candidatas(t, n, j).length)) decir('Mmm, quedó un hueco donde no entra ninguna. Probá deshacer o pedí una pista.');
	else decir(faltan === 1 ? 'Falta 1 gema.' : `Faltan ${faltan} gemas.`);
}

function tocarCasilla(i) {
	if (!jugando()) return;
	if (partida.activa && !partida.p.inicio[i]) return poner(i, partida.activa);
	partida.pista = null;
	partida.elegida = partida.elegida === i ? null : i;
	pintar();
}

function elegirCasilla(i) {
	partida.elegida = i;
	partida.pista = null;
	pintar();
}

function elegirPieza(v) {
	if (!jugando()) return;
	const { elegida, p } = partida;
	if (elegida !== null && !p.inicio[elegida]) return poner(elegida, v);
	partida.elegida = null;
	partida.activa = partida.activa === v ? 0 : v;
	if (partida.activa) decir('Ahora tocá los huecos donde va.');
	else decir(v ? 'Tocá un hueco y después la gema que va ahí.' : 'Tocá primero la gema que querés sacar.');
	pintar();
}

// Primer toque: explica dónde mirar y por qué. Segundo: lo hace. Si hay algo mal puesto, lo señala antes.
function pedirPista() {
	if (!jugando()) return;
	const { p, t, n, pista } = partida;
	partida.elegida = null;
	if (pista) {
		recordar();
		t[pista.i] = pista.v;
		delete partida.notas[pista.i];
		if (pista.v) borrarNotasVecinas(pista.i, pista.v);
		sonar(600, 800);
		guardarPartida();
		pintar({ nueva: pista.i });
		decir('¡Listo! Seguí vos.');
		if (terminada()) ganar();
		return;
	}
	const mal = t.findIndex((v, i) => v && v !== p.solucion[i]);
	if (mal >= 0) {
		partida.pista = { i: mal, v: 0, casillas: [] };
		decir('Esta gema va en otro lado. ¿La sacamos?');
	} else {
		const d = deducir(t, n);
		partida.pista = d;
		if (d.porque === 'unica') decir('Mirá este hueco: hay una sola gema que no choca con ninguna.');
		else decir(`En ${d.porque === 'bloque' ? 'este bloque' : `esta ${d.porque}`} falta ${nombreDe(d.v)}, y hay un solo hueco donde entra.`);
	}
	partida.ayudas++;
	guardarPartida();
	sonar(660);
	pintar();
}

function deshacer() {
	if (!jugando() || !partida.pasos.length) return;
	[partida.t, partida.notas] = partida.pasos.pop();
	partida.pista = null;
	sonar(300);
	guardarPartida();
	pintar();
	decir('Un paso para atrás.');
}

// Guarda lo logrado y prepara el cartel del final. Devuelve [texto, acción] del botón para seguir, o null.
function anotarResultado({ modo, fecha, nivel, tramo }, ayudas) {
	const compartir = $('fin-compartir');
	compartir.hidden = true;
	$('fin-texto').textContent = 'Los dragones echaron humito de la sorpresa.';
	if (modo === 'subida') {
		guardado.subida++;
		almacen.escribir({ subida: guardado.subida });
		$('fin-texto').textContent = `Ya subiste ${guardado.subida} ${guardado.subida === 1 ? 'tablero' : 'tableros'} de la montaña. El que sigue es un poco más difícil.`;
		ofrecerCompartir(compartir, { texto: textoDeSubida(guardado.subida) });
		return ['Seguir subiendo', jugarSubida];
	}
	if (modo === 'dia') {
		guardado.dia = anotarDia(guardado.dia, fecha, ayudas);
		almacen.escribir({ dia: guardado.dia });
		$('fin-texto').textContent = 'Resolviste las gemas del día. ¡Mañana hay otras!';
		compartirDia(compartir, guardado.dia);
		return null;
	}
	if (nivel == null) return ['Otro al azar', () => jugarAlAzar(tramo)];
	if (!guardado.hechos.includes(nivel)) {
		guardado.hechos.push(nivel);
		almacen.escribir({ hechos: guardado.hechos });
	}
	return nivel + 1 < NIVELES.length ? ['Siguiente', () => jugarNivel(nivel + 1)] : null;
}

function ganar() {
	const esta = partida, { que, ayudas } = partida;
	const siguiente = anotarResultado(que, ayudas);
	partida.elegida = null;
	partida.activa = 0;
	partida.pasos = [];
	pintar();
	decir('¡Todas engarzadas!');
	sonar(523, 659, 784, 1047);
	$('b-siguiente').hidden = !siguiente;
	if (siguiente) [$('b-siguiente').textContent, $('b-siguiente').onclick] = siguiente;
	$('b-fin-niveles').hidden = que.modo !== 'niveles';
	setTimeout(() => {
		if (partida !== esta) return;
		mostrar('p-fin');
		$('p-fin').querySelector('button:not([hidden])').focus();
	}, 700);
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
		partida.activa = 0;
		partida.elegida = null;
		poner(i, v, { anotando: false });
	};
});
// Con el dedo o el mouse ya resolvió pointerup; acá, solo Enter, Espacio o un lector de pantalla (detail 0)
$('piezas').addEventListener('click', (e) => {
	const b = e.target.closest('.pieza');
	if (b && e.detail === 0) elegirPieza(Number(b.dataset.v));
});

// ---------- Botones y teclado ----------
function cambiarSonido() {
	activarAudio();
	alternarSilencio();
	pintarHud();
}
$('b-subida').addEventListener('click', jugarSubida);
$('b-dia').addEventListener('click', irAlDia);
$('b-dia-jugar').addEventListener('click', jugarDia);
$('b-pausa').addEventListener('click', pausar);
$('b-seguir').addEventListener('click', seguir);
$('b-sonido').addEventListener('click', cambiarSonido);
$('b-deshacer').addEventListener('click', deshacer);
$('b-pista').addEventListener('click', pedirPista);
$('b-numeros').addEventListener('click', () => {
	guardado.numeros = !guardado.numeros;
	almacen.escribir({ numeros: guardado.numeros });
	pintarHud();
	pintar();
});
$('b-anotar').addEventListener('click', () => {
	if (!jugando()) return;
	partida.anotando = !partida.anotando;
	decir(partida.anotando ? 'Anotá en chiquito las gemas que podrían ir en un hueco.' : 'Ahora las gemas se engarzan de verdad.');
	pintar();
});
for (const b of document.querySelectorAll('[data-ir]')) b.addEventListener('click', b.dataset.ir === 'niveles' ? irANiveles : irAlInicio);

escucharTeclas({
	alEspacio() {
		if (pantallaVisible() === 'p-inicio') jugarSubida();
		else if (pantallaVisible() === 'p-dia') jugarDia();
	},
	alPausa: () => (pantallaVisible() === 'p-pausa' ? seguir() : pausar()),
	alSonido: cambiarSonido,
	alTecla(e) {
		if (!jugando()) return false;
		if (tablero.flecha(e.key, partida.elegida ?? 0)) return true;
		if (partida.elegida === null) return false;
		const v = Number(e.key);
		if (v >= 1 && v <= partida.n) poner(partida.elegida, v);
		else if (e.key === 'Backspace' || e.key === 'Delete') poner(partida.elegida, 0);
		else return false;
		return true;
	},
});

if (DEBUG) window.juego = { get partida() { return partida; }, abrir };
pintarHud();
if (PARAMETROS.get('modo') === 'dia') irAlDia(); // el link que se comparte
else irAlInicio();
