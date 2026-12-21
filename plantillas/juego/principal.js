// __NOMBRE__: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO } from './config.js';
import { nuevoEstado, avanzar, saltar } from './reglas.js';
import { dibujar } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { crearBoton } from '../comun/entrada.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { ofrecerCompartir } from '../comun/compartir.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { vista, preparar } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });

const almacen = crearAlmacen('gramonia-__SLUG__');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const sonidos = {
	salto: () => tono(330, 620, 0.14, 'square', 0.08),
	punto: () => tono(660, 990, 0.08, 'sine', 0.18),
	golpe: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const juego = { estado: 'inicio', partida: null, t: 0 };

function actualizarHud() {
	const p = juego.partida;
	$('puntos').textContent = p ? p.puntos : 0;
	$('vidas').textContent = p ? '♥'.repeat(p.vidas.quedan) || '–' : '';
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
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
	mostrar(null);
	bucle.reiniciarReloj();
}

function terminar() {
	juego.estado = 'fin';
	const puntos = juego.partida.puntos;
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	if (puntos > 0) ofrecerCompartir($('fin-compartir'), { texto: `__NOMBRE__: hice ${puntos} puntos. ¿Me ganás?` });
	else $('fin-compartir').hidden = true;
	sonidos.fin();
	mostrar('p-fin');
}

function paso(dt) {
	juego.t += dt;
	if (juego.estado !== 'jugando') return;
	const pasa = avanzar(juego.partida, dt);
	if (pasa.punto) sonidos.punto();
	if (pasa.vidaExtra) sonidos.vida();
	if (pasa.golpe) sonidos.golpe();
	if (pasa.punto || pasa.golpe || pasa.vidaExtra) actualizarHud();
	if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		preparar(ctx);
		dibujar(ctx, vista, juego.partida, juego.t);
	},
});

crearBoton($('juego'), {
	alApretar() {
		if (juego.estado === 'inicio') return empezar();
		if (juego.estado === 'jugando' && saltar(juego.partida)) sonidos.salto();
	},
	alTecla(e) {
		if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
		else if (e.code === 'KeyM') {
			alternarSilencio();
			actualizarHud();
		}
	},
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
