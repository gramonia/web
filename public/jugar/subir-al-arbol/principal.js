// Subir al Árbol: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { PASO, METRO, PERSONAJE, FISICA } from './config.js';
import { nuevoEstado, avanzar, controlar, metros } from './reglas.js';
import { dibujar, cargarSprites } from './dibujo.js';
import { crearPixeles } from './pixeles.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia } from '../comun/sonido.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const pixeles = crearPixeles(lienzo);

// Tocar o mantener la mitad izquierda o derecha de la pantalla; en la compu, flechas o A/D
const dedos = new Map();
const teclas = new Set();
const lado = (ev) => (ev.clientX < innerWidth / 2 ? 'izquierda' : 'derecha');
lienzo.addEventListener('pointerdown', (ev) => {
	lienzo.setPointerCapture?.(ev.pointerId);
	dedos.set(ev.pointerId, lado(ev));
});
lienzo.addEventListener('pointermove', (ev) => dedos.has(ev.pointerId) && dedos.set(ev.pointerId, lado(ev)));
for (const tipo of ['pointerup', 'pointercancel']) lienzo.addEventListener(tipo, (ev) => dedos.delete(ev.pointerId));
const TECLAS = { ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha' };
addEventListener('keydown', (ev) => TECLAS[ev.code] && teclas.add(TECLAS[ev.code]));
addEventListener('keyup', (ev) => teclas.delete(TECLAS[ev.code]));
const apretado = (l) => teclas.has(l) || [...dedos.values()].includes(l);
const soltarTodo = () => (dedos.clear(), teclas.clear());
addEventListener('blur', soltarTodo);

const almacen = crearAlmacen('gramonia-subir-al-arbol');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const sonidos = {
	rebote: () => tono(300, 520, 0.08, 'sine', 0.06),
	quiebre: () => tono(700, 160, 0.15, 'square', 0.05),
	hoja: () => tono(500, 200, 0.25, 'triangle', 0.08),
	caida: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	etapa: () => melodia([392, 523, 659, 784], 0.09, 'triangle', 0.18),
	copa: () => melodia([523, 659, 784, 1047, 784, 1047], 0.12, 'triangle', 0.22),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

const juego = { estado: 'cargando', partida: null, aviso: null, sprites: null, verCajas: false };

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
	soltarTodo();
	mostrar(null);
	bucle.reiniciarReloj();
}

const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function terminar() {
	const p = juego.partida;
	juego.estado = 'fin';
	const puntos = metros(p);
	const nuevoRecord = almacen.guardarRecord(puntos);
	llenarFin($('p-fin'), { puntos, record: almacen.leerRecord(), nuevoRecord });
	$('fin-titulo').textContent = p.ganado ? '¡Llegaste a la copa!' : '¡Se terminó!';
	$('fin-plumas').textContent = p.plumas;
	$('fin-tiempo').textContent = reloj(p.t);
	(p.ganado ? sonidos.copa : sonidos.fin)();
	$('hud').hidden = true;
	mostrar('p-fin');
	$('b-otra-vez').focus();
}

function paso(dt) {
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	controlar(p, apretado('izquierda'), apretado('derecha'));
	const antes = metros(p);
	const pasa = avanzar(p, dt);
	if (pasa.rebote) sonidos.rebote();
	if (pasa.quiebre) sonidos.quiebre();
	if (pasa.hoja) sonidos.hoja();
	if (pasa.caida) sonidos.caida();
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
	if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		if (!juego.sprites) return;
		const enJuego = juego.estado === 'jugando' || juego.estado === 'pausa' || juego.estado === 'fin';
		pixeles.presentar(dibujar(pixeles.ctx, pixeles.vista, juego.sprites, enJuego ? juego.partida : null, { verCajas: juego.verCajas }));
	},
});

addEventListener('keydown', (e) => {
	if (e.code === 'Space' && juego.estado === 'inicio' && !e.repeat) empezar();
	else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	} else if (DEBUG && e.code === 'KeyU' && juego.estado === 'jugando') {
		// Atajo para probar las etapas de arriba: 100 m más, cayendo sobre lo que haya
		const p = juego.partida;
		p.y += 100 * METRO;
		p.vy = FISICA.rebote;
		p.apoyo = null;
		p.camara = Math.max(p.camara, p.y - PERSONAJE.abajo);
	} else if (DEBUG && e.code === 'KeyC') juego.verCajas = !juego.verCajas;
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
bucle.arrancar();
cargarSprites()
	.then((sprites) => {
		juego.sprites = sprites;
		irAlInicio();
	})
	.catch(() => ($('p-cargando').querySelector('p').textContent = 'No se pudo cargar el juego. Probá recargar la página.'));
