// Los quesos de Kiribiki: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO, QUESOS } from './config.js';
import { nuevoEstado, avanzar, controlar, kilos } from './reglas.js';
import { dibujar, textoDePeso } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { crearArrastre } from '../comun/entrada.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { paleta } from '../comun/estetica.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia, vibrar } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { preparar, aMundo } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });
const { fuego, lila } = paleta();

// El dedo (o el mouse apretado) en cualquier parte de la pantalla marca la x adonde ir: no hace falta tocar a
// Kiribiki, así el dedo no lo tapa
const dedo = crearArrastre(lienzo, aMundo, { alApoyar() {}, alMover() {}, alSoltar() {} });
const teclas = new Set();
const IZQUIERDA = ['ArrowLeft', 'KeyA'];
const DERECHA = ['ArrowRight', 'KeyD'];
addEventListener('keydown', (e) => {
	if (![...IZQUIERDA, ...DERECHA].includes(e.code)) return;
	e.preventDefault();
	teclas.add(e.code);
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

const almacen = crearAlmacen('gramonia-quesos-de-kiribiki');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

// Provisorios hasta la fase de sonido: más pesado el queso, más grave
const sonidos = {
	queso: (tipo) => tono(1100 - Math.min(700, QUESOS[tipo].gramos / 8), 1300, 0.08, 'sine', 0.18),
	chocolate: () => melodia([660, 880, 1046, 1318], 0.06, 'triangle', 0.2),
	sucio: () => tono(200, 70, 0.35, 'sawtooth', 0.15),
	plaf: () => tono(260, 160, 0.07, 'triangle', 0.05),
	aviso: () => [0, 0.12, 0.24].forEach((d) => tono(880, 880, 0.05, 'square', 0.05, d)),
	nivel: () => melodia([392, 523, 659, 784], 0.08, 'square', 0.12),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const nuevosEfectos = () => ({ manchas: [], textos: [], vapor: 0, destello: 0, temblor: 0, mira: 1, andar: 0, festeja: false });
const juego = { estado: 'inicio', partida: null, t: 0, ef: nuevosEfectos(), aviso: null, haciaFin: 0, ultimaDir: 0 };

function actualizarHud() {
	const p = juego.partida;
	$('puntos').textContent = `${kilos(p ? p.gramos : 0)} kg`;
	$('vidas').textContent = p ? '♥'.repeat(p.vidas.quedan) + '♡'.repeat(p.vidas.max - p.vidas.quedan) : '';
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function festejar(id) {
	const el = $(id);
	el.classList.remove('festeja');
	void el.offsetWidth;
	el.classList.add('festeja');
}

function avisar(texto) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), 1600);
}

function irAlInicio() {
	juego.estado = 'inicio';
	$('record-inicio').textContent = kilos(almacen.leerRecord());
	$('hud').hidden = true;
	mostrar('p-inicio');
}

function empezar() {
	activarAudio();
	juego.partida = nuevoEstado({ semilla: semillaNueva() });
	juego.ef = nuevosEfectos();
	juego.estado = 'jugando';
	juego.ultimaDir = 0;
	dedo.cancelar();
	$('hud').hidden = false;
	$('aviso').hidden = true;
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
	mostrar(null);
	bucle.reiniciarReloj();
}

// Sin vidas: primero se ve a Kiribiki sentado, triste (o festejando si es récord), y después el cartel
function terminar() {
	const gramos = juego.partida.gramos;
	const nuevoRecord = almacen.guardarRecord(gramos);
	juego.ef.festeja = nuevoRecord && gramos > 0;
	llenarFin($('p-fin'), { puntos: kilos(gramos), record: kilos(almacen.leerRecord()), nuevoRecord: juego.ef.festeja });
	juego.estado = 'final';
	juego.haciaFin = 1.4;
	$('aviso').hidden = true;
	sonidos.fin();
}

// Con el dedo, adonde está el dedo; con las flechas, hacia la pared, y al soltarlas, se queda donde está.
// Así el objetivo cambia poco (el ranking anota solo los cambios).
function objetivo(p) {
	const apoyado = dedo.posicion();
	if (apoyado) return apoyado.x;
	const dir = (DERECHA.some((c) => teclas.has(c)) ? 1 : 0) - (IZQUIERDA.some((c) => teclas.has(c)) ? 1 : 0);
	const antes = juego.ultimaDir;
	juego.ultimaDir = dir;
	if (dir) return dir > 0 ? MUNDO.ancho : 0;
	return antes ? p.x : p.objetivo;
}

function efectos(dt) {
	const ef = juego.ef;
	ef.vapor = Math.max(0, ef.vapor - dt);
	ef.destello = Math.max(0, ef.destello - dt * 2.5);
	ef.temblor = Math.max(0, ef.temblor - dt);
	for (const t of ef.textos) t.vida -= dt;
	ef.textos = ef.textos.filter((t) => t.vida > 0);
}

function paso(dt) {
	juego.t += dt;
	efectos(dt);
	if (juego.estado === 'final' && (juego.haciaFin -= dt) <= 0) {
		juego.estado = 'fin';
		mostrar('p-fin');
		$('b-otra-vez').focus();
	}
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	const ef = juego.ef;
	const antes = p.x;
	controlar(p, objetivo(p));
	const pasa = avanzar(p);
	ef.andar += Math.abs(p.x - antes);
	if (Math.abs(p.v) > 20) ef.mira = Math.sign(p.v);

	for (const c of pasa.atrapados) {
		ef.textos.push({ texto: textoDePeso(c.tipo), x: p.x, y: 470, vida: 1, color: c.tipo === 'chocolate' ? lila : fuego });
		sonidos.queso(c.tipo);
	}
	if (pasa.atrapados.length) {
		festejar('puntos');
		actualizarHud();
	}
	if (pasa.iman) {
		sonidos.chocolate();
		avisar('¡Imán de queso!');
	}
	if (pasa.sucio) {
		sonidos.sucio();
		vibrar(80);
		ef.destello = 0.35;
		ef.temblor = 0.3;
		actualizarHud();
		if (!pasa.fin) avisar('¡Puaj!');
	}
	for (const c of pasa.aplastados) {
		ef.manchas.push({ x: c.x, r: c.r, tipo: c.tipo, vida: 8 });
		sonidos.plaf();
	}
	ef.manchas = ef.manchas.slice(-20);
	for (const m of ef.manchas) m.vida -= dt;
	if (pasa.aviso) sonidos.aviso();
	if (pasa.nivel) {
		sonidos.nivel();
		ef.vapor = 1.2;
		ef.temblor = Math.max(ef.temblor, 0.25);
		if (!pasa.sucio) avisar('¡Más rápido!');
	}
	if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		preparar(ctx);
		const ef = juego.ef;
		// El temblor es solo del dibujo: no toca el modelo
		if (ef.temblor > 0) ctx.translate((Math.random() - 0.5) * 10 * ef.temblor * 3, (Math.random() - 0.5) * 8 * ef.temblor * 3);
		dibujar(ctx, juego.partida, ef, juego.t);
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
