// Batalla de Caperucitas: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO } from './config.js';
import { nuevoEstado, avanzar, apuntar, tirar } from './reglas.js';
import { dibujar } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { crearMandoHorizontal } from '../comun/entrada.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { ofrecerCompartir } from '../comun/compartir.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { vista, preparar, aMundo } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });
const mando = crearMandoHorizontal(lienzo, aMundo);

const almacen = crearAlmacen('gramonia-batalla-de-caperucitas');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const sonidos = {
	tiro: () => tono(700, 900, 0.05, 'sine', 0.04),
	acierto: () => tono(400, 200, 0.12, 'triangle', 0.12),
	empapada: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	mojada: () => tono(300, 120, 0.25, 'sawtooth', 0.12),
	ronda: () => melodia([392, 523, 659, 784], 0.09, 'triangle', 0.18),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const juego = { estado: 'inicio', partida: null, t: 0, aviso: null };

function actualizarHud() {
	const p = juego.partida;
	$('puntos').textContent = p ? p.empapadas : 0;
	$('vidas').textContent = `💧 ${p ? p.mojado : 0}%`;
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
	mando.cancelar();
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
	mando.cancelar();
	mostrar(null);
	bucle.reiniciarReloj();
}

function terminar() {
	juego.estado = 'fin';
	const puntos = juego.partida.empapadas;
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	if (puntos > 0) ofrecerCompartir($('fin-compartir'), { texto: `💦 Batalla de Caperucitas: empapé a ${puntos}. ¿Me ganás?` });
	else $('fin-compartir').hidden = true;
	sonidos.fin();
	mostrar('p-fin');
}

function paso(dt) {
	juego.t += dt;
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	apuntar(p, mando.objetivo(p.x, dt));
	tirar(p, mando.accion());
	const pasa = avanzar(p, dt);
	if (pasa.tiro) sonidos.tiro();
	if (pasa.acierto && !pasa.empapada) sonidos.acierto();
	if (pasa.empapada) {
		sonidos.empapada();
		avisar('¡Empapada! Se va a secarse');
	}
	if (pasa.mojada) sonidos.mojada();
	if (pasa.ronda) {
		sonidos.ronda();
		avisar(`Ronda ${p.ronda}`);
	}
	if (pasa.empapada || pasa.mojada || pasa.ronda) actualizarHud();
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
