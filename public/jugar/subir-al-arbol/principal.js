// Subir al Árbol: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { PASO, METRO, MUNDO, PERSONAJE, ETAPAS, COPA } from './config.js';
import { nuevoEstado, avanzar, controlar, metros, puntaje, rescatar, ALTURA_COPA } from './reglas.js';
import { dibujar, cargarSprites, ROCANON } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { anotarPaso } from './registro.js';
import { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } from './ranking.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia, tocarMusica, pausarMusica, seguirMusica, pararMusica } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d');
const { vista, preparar } = crearVista(lienzo, MUNDO);

// Botones en pantalla (◀ ▶ y Saltar) y, en la compu, ← → / A D para moverse y ↑ / W / Espacio para saltar
const apretados = new Map(); // dedo → acción
const teclas = new Set();
for (const boton of document.querySelectorAll('[data-control]')) {
	const accion = boton.dataset.control;
	boton.addEventListener('pointerdown', (ev) => {
		ev.preventDefault();
		boton.setPointerCapture?.(ev.pointerId);
		apretados.set(ev.pointerId, accion);
		boton.classList.add('apretado');
	});
	const soltar = (ev) => {
		apretados.delete(ev.pointerId);
		if (![...apretados.values()].includes(accion)) boton.classList.remove('apretado');
	};
	for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture']) boton.addEventListener(tipo, soltar);
	boton.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
const TECLAS = { ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha', ArrowUp: 'saltar', KeyW: 'saltar', Space: 'saltar' };
addEventListener('keydown', (ev) => {
	if (!TECLAS[ev.code] || juego.estado !== 'jugando') return;
	ev.preventDefault();
	if (!ev.repeat) teclas.add(TECLAS[ev.code]);
});
addEventListener('keyup', (ev) => teclas.delete(TECLAS[ev.code]));
const apretado = (accion) => teclas.has(accion) || [...apretados.values()].includes(accion);
function soltarTodo() {
	apretados.clear();
	teclas.clear();
	document.querySelectorAll('[data-control]').forEach((b) => b.classList.remove('apretado'));
}
addEventListener('blur', soltarTodo);

const almacen = crearAlmacen('gramonia-subir-al-arbol');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const MUSICA = { tema: new URL('./musica/juego.mp3', import.meta.url).href, volumen: 0.4 };

const sonidos = {
	salto: () => tono(330, 620, 0.1, 'sine', 0.05),
	pisar: () => tono(220, 160, 0.06, 'triangle', 0.06),
	quiebre: () => tono(700, 160, 0.15, 'square', 0.05),
	suelta: () => tono(500, 200, 0.25, 'triangle', 0.08),
	caida: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	etapa: () => melodia([392, 523, 659, 784], 0.09, 'triangle', 0.18),
	copa: () => melodia([523, 659, 784, 1047, 784, 1047], 0.12, 'triangle', 0.22),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

// Final en la copa: Regina va hasta donde la busca el Rocanón, él baja, se abrazan, ella se sube y se van volando.
// Tiempos de Regina y las flores; el vuelo, más largo para verlo irse.
const FINAL = { destino: 120, paso: 110, baja: 2.6, abrazo: 2.4, subida: 1.6, vuelo: 2.4 };

const juego = { estado: 'cargando', partida: null, aviso: null, sprites: null, verCajas: false, final: null, reloj: 0, pasos: 0, registro: null, antesDelRanking: null };

function vidasHtml(v) {
	return Array.from({ length: v.max }, (_, i) => `<span${i < v.quedan ? '' : ' class="vacia"'}>♥</span>`).join('');
}

function festejar(id) {
	const el = $(id);
	el.classList.remove('festeja');
	void el.offsetWidth;
	el.classList.add('festeja');
}

function actualizarHud() {
	const p = juego.partida;
	if (p) {
		$('vidas').innerHTML = vidasHtml(p.vidas);
		$('vidas').setAttribute('aria-label', `${p.vidas.quedan} vidas`);
		$('puntos').textContent = `${metros(p)} m`;
		$('plumas').textContent = `✦ ${p.plumas}`;
	}
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function avisar(texto) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), 1800);
}

function verJuego(enJuego) {
	$('hud').hidden = !enJuego;
	$('controles').hidden = !enJuego;
}

function irAlInicio() {
	juego.estado = 'inicio';
	$('record-inicio').textContent = almacen.leerRecord();
	verJuego(false);
	mostrar('p-inicio');
	prepararPartida();
}

// La semilla la da el servidor (para el ranking); sin red, se juega igual con una propia y esa partida no se guarda
async function empezar() {
	if (juego.estado === 'empezando') return;
	activarAudio();
	juego.estado = 'empezando';
	const abierta = await tomarPartida();
	juego.registro = { partida: abierta?.partida ?? null, nivelInicial: 0, eventos: [], prueba: DEBUG };
	juego.pasos = 0;
	juego.partida = nuevoEstado({ semilla: abierta?.semilla ?? semillaNueva() });
	juego.final = null;
	juego.estado = 'jugando';
	soltarTodo();
	verJuego(true);
	$('aviso').hidden = true;
	mostrar(null);
	actualizarHud();
	tocarMusica(MUSICA.tema, MUSICA.volumen);
	bucle.reiniciarReloj();
}

function pausar() {
	if (juego.estado !== 'jugando') return;
	juego.estado = 'pausa';
	pausarMusica();
	mostrar('p-pausa');
	$('b-seguir').focus();
}

function seguir() {
	if (juego.estado !== 'pausa') return;
	juego.estado = 'jugando';
	soltarTodo();
	mostrar(null);
	seguirMusica();
	bucle.reiniciarReloj();
}

const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function terminar() {
	const p = juego.partida;
	juego.estado = 'fin';
	const puntos = puntaje(p);
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	$('fin-titulo').textContent = p.ganado ? '¡Llegaste a la copa!' : '¡Se terminó!';
	$('fin-metros').textContent = metros(p);
	$('fin-plumas').textContent = p.plumas;
	$('fin-tiempo').textContent = reloj(p.t);
	pararMusica();
	if (!p.ganado) sonidos.fin();
	verJuego(false);
	mostrar('p-fin');
	ofrecerGuardado($('fin-ranking'), { registro: juego.registro, puntaje: puntos, alVerRanking: abrirRanking });
	prepararPartida();
	$('b-otra-vez').focus();
}

function abrirRanking(resaltar = null) {
	if (juego.estado === 'ranking') return;
	const pantalla = [...document.querySelectorAll('.pantalla')].find((p) => !p.hidden);
	juego.antesDelRanking = { estado: juego.estado, pantalla: pantalla?.id ?? null, foco: document.activeElement };
	juego.estado = 'ranking';
	mostrar('p-ranking');
	$('b-ranking-volver').focus();
	mostrarTop({ tabla: $('ranking-tabla'), estado: $('ranking-estado') }, resaltar);
}

function cerrarRanking() {
	if (juego.estado !== 'ranking') return;
	const { estado, pantalla, foco } = juego.antesDelRanking;
	juego.estado = estado;
	mostrar(pantalla);
	foco?.focus?.();
}

function empezarFinal() {
	const p = juego.partida;
	juego.estado = 'final';
	soltarTodo();
	$('controles').hidden = true;
	juego.final = { fase: 'camina', t: 0, x: p.x, y: p.y, destino: FINAL.destino, rx: 0, ry: 0, vx: 0 };
	sonidos.copa();
}

// Avanza la escena de la copa (no se controla); al terminar, la pantalla de victoria
function pasoFinal(dt) {
	const f = juego.final;
	f.t += dt;
	const destinoRocanon = { x: f.x + ROCANON.llegada.dx, y: f.y + ROCANON.llegada.dy };
	if (f.fase === 'camina') {
		const falta = f.destino - f.x;
		f.x += Math.sign(falta) * Math.min(Math.abs(falta), FINAL.paso * dt);
		if (Math.abs(falta) < 1) Object.assign(f, { fase: 'baja', t: 0, desde: { x: MUNDO.ancho + 160, y: f.y + 320 } });
	} else if (f.fase === 'baja') {
		const k = 1 - (1 - Math.min(1, f.t / FINAL.baja)) ** 3;
		f.rx = f.desde.x + (destinoRocanon.x - f.desde.x) * k;
		f.ry = f.desde.y + (destinoRocanon.y - f.desde.y) * k;
		if (f.t >= FINAL.baja) Object.assign(f, { fase: 'abrazo', t: 0 });
	} else if (f.fase === 'abrazo') {
		if (f.t >= FINAL.abrazo) Object.assign(f, { fase: 'subida', t: 0 });
	} else if (f.fase === 'subida') {
		if (f.t >= FINAL.subida) Object.assign(f, { fase: 'vuelo', t: 0, rx: f.x + ROCANON.montada.dx, ry: f.y + ROCANON.montada.dy, vx: 0 });
	} else {
		const k = f.t / FINAL.vuelo;
		if (k > 0.2) f.vx = Math.min(520, f.vx + 260 * dt);
		f.rx += f.vx * dt;
		f.ry += (60 + k * 90) * dt;
		if (f.t >= FINAL.vuelo) terminar();
	}
}

function paso(dt) {
	juego.reloj += dt;
	if (juego.estado === 'final') return pasoFinal(dt);
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	controlar(p, apretado('izquierda'), apretado('derecha'), apretado('saltar'));
	const antes = metros(p);
	const pasa = avanzar(p, dt);
	anotarPaso(juego.registro.eventos, pasa, p, ++juego.pasos);
	if (pasa.salto) sonidos.salto();
	else if (pasa.rama) sonidos.pisar();
	if (pasa.quiebre) sonidos.quiebre();
	if (pasa.suelta) sonidos.suelta();
	if (pasa.caida) {
		sonidos.caida();
		if (!pasa.fin) avisar('¡Tené más cuidado!');
	}
	if (pasa.vidaExtra) {
		sonidos.vida();
		avisar('¡Una vida más!');
		festejar('vidas');
	}
	if (pasa.etapa) {
		sonidos.etapa();
		avisar(pasa.etapa.nombre);
	}
	if (metros(p) !== antes || pasa.caida || pasa.vidaExtra) actualizarHud();
	if (pasa.copa) empezarFinal();
	else if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		if (!juego.sprites) return;
		const enJuego = ['jugando', 'pausa', 'final', 'fin'].includes(juego.estado);
		dibujar(ctx, vista, preparar, juego.sprites, enJuego ? juego.partida : null, { verCajas: juego.verCajas, final: juego.final, t: juego.reloj });
	},
});

// Atajos para probar (solo con ?debug=1): llevan a Regina más arriba y la dejan parada en una rama de rescate
function saltarA(metro) {
	const p = juego.partida;
	p.camara = Math.max(p.camara, Math.min(metro * METRO, ALTURA_COPA - 300));
	p.maxima = Math.max(p.maxima, p.camara + PERSONAJE.abajo);
	rescatar(p);
	p.triste = 0;
	p.invulnerable = 0;
	actualizarHud();
}

addEventListener('keydown', (e) => {
	if (juego.estado === 'ranking') {
		if (e.code === 'Escape') cerrarRanking();
		return;
	}
	if (e.code === 'Space' && juego.estado === 'inicio' && !e.repeat) empezar();
	else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	} else if (DEBUG && juego.estado === 'jugando') {
		const m = metros(juego.partida);
		if (e.code === 'KeyU') saltarA(m + 100);
		else if (e.code === 'KeyN') saltarA((ETAPAS.find((et) => et.desde > m)?.desde ?? COPA) + 1);
		else if (e.code === 'KeyK') saltarA(COPA);
		else if (e.code === 'KeyC') juego.verCajas = !juego.verCajas;
	}
});

$('b-jugar').addEventListener('click', empezar);
$('b-otra-vez').addEventListener('click', empezar);
$('b-seguir').addEventListener('click', seguir);
$('b-ranking').addEventListener('click', () => abrirRanking());
$('b-ranking-volver').addEventListener('click', cerrarRanking);
$('b-pausa').addEventListener('click', pausar);
$('b-sonido').addEventListener('click', () => {
	activarAudio();
	alternarSilencio();
	actualizarHud();
});
alOcultar(pausar);

if (DEBUG) window.juego = juego;
bucle.arrancar();
cargarSprites()
	.then((sprites) => {
		juego.sprites = sprites;
		irAlInicio();
	})
	.catch(() => ($('p-cargando').querySelector('p').textContent = 'No se pudo cargar el juego. Probá recargar la página.'));
