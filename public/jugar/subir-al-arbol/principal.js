// Subir al Árbol: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO } from './config.js';
import { nuevoEstado, avanzar, controlar, metros } from './reglas.js';
import { dibujar } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { vista, preparar } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });

// Tocar o mantener la mitad izquierda o derecha de la pantalla; en la compu, flechas o A/D
const dedos = new Map();
const teclas = new Set();
const lado = (ev) => (ev.clientX < innerWidth / 2 ? 'izquierda' : 'derecha');
lienzo.addEventListener('pointerdown', (ev) => dedos.set(ev.pointerId, lado(ev)));
lienzo.addEventListener('pointermove', (ev) => dedos.has(ev.pointerId) && dedos.set(ev.pointerId, lado(ev)));
for (const tipo of ['pointerup', 'pointercancel', 'pointerleave']) lienzo.addEventListener(tipo, (ev) => dedos.delete(ev.pointerId));
const TECLAS = { ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha' };
addEventListener('keydown', (ev) => TECLAS[ev.code] && teclas.add(TECLAS[ev.code]));
addEventListener('keyup', (ev) => teclas.delete(TECLAS[ev.code]));
const apretado = (l) => teclas.has(l) || [...dedos.values()].includes(l);
const soltarTodo = () => (dedos.clear(), teclas.clear());

const almacen = crearAlmacen('gramonia-subir-al-arbol');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const sonidos = {
	rebote: () => tono(300, 520, 0.08, 'sine', 0.06),
	hoja: () => tono(500, 200, 0.2, 'triangle', 0.08),
	golpe: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	etapa: () => melodia([392, 523, 659, 784], 0.09, 'triangle', 0.18),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const juego = { estado: 'inicio', partida: null, t: 0, aviso: null };

function actualizarHud() {
	const p = juego.partida;
	$('puntos').textContent = `${p ? metros(p) : 0} m`;
	$('vidas').textContent = p ? '♥'.repeat(p.vidas.quedan) || '–' : '';
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function avisar(texto) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), 1800);
}

function irAlInicio() {
	juego.estado = 'inicio';
	$('record-inicio').textContent = almacen.leerRecord();
	$('hud').hidden = true;
	mostrar('p-inicio');
}

function empezar() {
	activarAudio();
	juego.partida = nuevoEstado({ semilla: semillaNueva() });
	juego.estado = 'jugando';
	soltarTodo();
	$('hud').hidden = false;
	mostrar(null);
	actualizarHud();
	bucle.reiniciarReloj();
}

function pausar() {
	if (juego.estado !== 'jugando') return;
	juego.estado = 'pausa';
	mostrar('p-pausa');
	$('b-seguir').focus();
}

function seguir() {
	if (juego.estado !== 'pausa') return;
	juego.estado = 'jugando';
	soltarTodo();
	mostrar(null);
	bucle.reiniciarReloj();
}

function terminar() {
	juego.estado = 'fin';
	const puntos = metros(juego.partida);
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	$('p-fin').querySelector('h2').textContent = juego.partida.ganado ? '¡Llegaste a la copa!' : '¡Se terminó!';
	sonidos.fin();
	mostrar('p-fin');
}

function paso(dt) {
	juego.t += dt;
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	controlar(p, apretado('izquierda'), apretado('derecha'));
	const antes = metros(p);
	const pasa = avanzar(p, dt);
	if (pasa.rebote) sonidos.rebote();
	if (pasa.hoja || pasa.quiebre) sonidos.hoja();
	if (pasa.vidaExtra) sonidos.vida();
	if (pasa.caida) sonidos.golpe();
	if (pasa.copa) avisar('¡Llegaste a la copa!');
	if (pasa.etapa) {
		sonidos.etapa();
		avisar(pasa.etapa.nombre);
	}
	if (metros(p) !== antes || pasa.caida || pasa.vidaExtra) actualizarHud();
	if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		preparar(ctx);
		dibujar(ctx, vista, juego.partida);
	},
});

addEventListener('keydown', (e) => {
	if (e.code === 'Space' && juego.estado === 'inicio' && !e.repeat) empezar();
	else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	}
});

$('b-jugar').addEventListener('click', empezar);
$('b-otra-vez').addEventListener('click', empezar);
$('b-seguir').addEventListener('click', seguir);
$('b-pausa').addEventListener('click', pausar);
$('b-sonido').addEventListener('click', () => {
	activarAudio();
	alternarSilencio();
	actualizarHud();
});
alOcultar(pausar);

if (DEBUG) window.juego = juego;
irAlInicio();
bucle.arrancar();
