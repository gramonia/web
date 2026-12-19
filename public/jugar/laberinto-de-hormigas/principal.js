// El laberinto de las hormigas: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO } from './config.js';
import { nuevoEstado, avanzar, elegirDireccion, puedePasar } from './reglas.js';
import { dibujar, geometria, centroDe } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { crearArrastre } from '../comun/entrada.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { vista, preparar, aMundo } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });
const dedo = crearArrastre(lienzo, aMundo, { alApoyar() {}, alMover() {}, alSoltar() {} });

const almacen = crearAlmacen('gramonia-laberinto-de-hormigas');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const sonidos = {
	paso: () => tono(520, 480, 0.03, 'sine', 0.03),
	golpe: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	salida: () => melodia([523, 659, 784, 1046], 0.08, 'triangle', 0.2),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const TECLAS = { ArrowUp: 'arriba', KeyW: 'arriba', ArrowDown: 'abajo', KeyS: 'abajo', ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha' };
const apretadas = []; // la última apretada manda

const juego = { estado: 'inicio', partida: null, t: 0, aviso: null };

// Con el dedo: hacia donde está el dedo, por el eje más largo; si ahí hay pared, por el otro
function direccionDelDedo(p) {
	const pos = dedo.posicion();
	if (!pos) return null;
	const g = geometria(vista, p.lab);
	const c = centroDe(g, p.jugador);
	const dx = pos.x - c.x, dy = pos.y - c.y;
	if (Math.max(Math.abs(dx), Math.abs(dy)) < g.celda * 0.5) return null;
	const horizontal = dx > 0 ? 'derecha' : 'izquierda';
	const vertical = dy > 0 ? 'abajo' : 'arriba';
	const [primera, segunda] = Math.abs(dx) > Math.abs(dy) ? [horizontal, vertical] : [vertical, horizontal];
	const { x, y } = p.jugador;
	if (puedePasar(p.lab, x, y, primera)) return primera;
	const chica = Math.min(Math.abs(dx), Math.abs(dy));
	return chica > g.celda * 0.25 && puedePasar(p.lab, x, y, segunda) ? segunda : primera;
}

function actualizarHud() {
	const p = juego.partida;
	$('puntos').textContent = p ? p.nivel : 1;
	$('vidas').textContent = p ? '♥'.repeat(p.vidas.quedan) || '–' : '';
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function avisar(texto) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), 1500);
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
	dedo.cancelar();
	apretadas.length = 0;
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
	dedo.cancelar();
	apretadas.length = 0;
	mostrar(null);
	bucle.reiniciarReloj();
}

function terminar() {
	juego.estado = 'fin';
	const puntos = juego.partida.nivel - 1;
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	sonidos.fin();
	mostrar('p-fin');
}

function paso(dt) {
	juego.t += dt;
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	elegirDireccion(p, direccionDelDedo(p) ?? apretadas[apretadas.length - 1] ?? null);
	const pasa = avanzar(p, dt);
	if (pasa.paso) sonidos.paso();
	if (pasa.golpe) {
		sonidos.golpe();
		avisar('¡Te vio una guardiana!');
	}
	if (pasa.salida) {
		sonidos.salida();
		avisar(`Laberinto ${p.nivel}`);
	}
	if (pasa.vidaExtra) sonidos.vida();
	if (pasa.golpe || pasa.salida) actualizarHud();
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
	const dir = TECLAS[e.code];
	if (dir) {
		e.preventDefault();
		if (!apretadas.includes(dir)) apretadas.push(dir);
	} else if (e.code === 'Space' && juego.estado === 'inicio' && !e.repeat) empezar();
	else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	}
});
addEventListener('keyup', (e) => {
	const i = apretadas.indexOf(TECLAS[e.code]);
	if (i >= 0) apretadas.splice(i, 1);
});
addEventListener('blur', () => (apretadas.length = 0));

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
