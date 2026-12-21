// Subir al Árbol: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { PASO, METRO, MUNDO, PERSONAJE, ETAPAS, COPA } from './config.js';
import { nuevoEstado, avanzar, controlar, metros, puntaje, rescatar, ALTURA_COPA } from './reglas.js';
import { dibujar, cargarSprites } from './dibujo.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { mostrar, llenarFin } from '../comun/pantallas.js';
import { ofrecerCompartir } from '../comun/compartir.js';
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

// La misma de Los quesos de Kiribiki, desde su carpeta (no se copia)
const MUSICA = { tema: new URL('../quesos-de-kiribiki/musica/fichines.mp3', import.meta.url).href, volumen: 0.4 };

const sonidos = {
	salto: () => tono(330, 620, 0.1, 'sine', 0.05),
	pisar: () => tono(220, 160, 0.06, 'triangle', 0.06),
	quiebre: () => tono(700, 160, 0.15, 'square', 0.05),
	desaparece: () => tono(900, 400, 0.25, 'sine', 0.06),
	pluma: () => melodia([880, 1175], 0.06, 'sine', 0.15),
	estrella: () => melodia([1047, 1319, 1568, 2093], 0.05, 'sine', 0.14),
	casco: () => melodia([523, 784, 1047], 0.08, 'triangle', 0.18),
	caida: () => tono(220, 90, 0.3, 'sawtooth', 0.15),
	vida: () => melodia([523, 659, 784], 0.07, 'sine', 0.2),
	etapa: () => melodia([392, 523, 659, 784], 0.09, 'triangle', 0.18),
	copa: () => melodia([523, 659, 784, 1047, 784, 1047], 0.12, 'triangle', 0.22),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
};

// Todo es un sueño: al empezar, Sofía se duerme al pie del árbol y se despierta (en el sueño) para trepar. Al llegar
// a la copa se pone todo negro y se despierta de verdad, al pie del árbol, con la pluma en el regazo. Segundos de
// cada parte.
const SUENO = { duerme: 2, despierta: 1.4, oscurece: 1.6, negro: 0.8, aclara: 1.4, pluma: 3.2 };
const AL_PIE = MUNDO.ancho / 2; // donde se sienta Sofía: donde empieza a trepar

const juego = { estado: 'cargando', partida: null, aviso: null, sprites: null, verCajas: false, escena: null, reloj: 0, pasos: 0, registro: null, antesDelRanking: null };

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
		$('plumas').textContent = `🪶 ${p.plumas}`;
	}
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function avisar(texto, segundos = 1.8) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), segundos * 1000);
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
	// Espacio sobre un botón enfocado también hace clic: que no empiece dos veces
	if (!['presentacion', 'fin'].includes(juego.estado)) return;
	activarAudio();
	juego.estado = 'empezando';
	const abierta = await tomarPartida();
	juego.registro = { partida: abierta?.partida ?? null, nivelInicial: 0, eventos: [], prueba: DEBUG };
	juego.pasos = 0;
	juego.partida = nuevoEstado({ semilla: abierta?.semilla ?? semillaNueva() });
	juego.escena = { fase: 'duerme', t: 0, pose: 'duerme', x: AL_PIE };
	juego.estado = 'escena';
	soltarTodo();
	verJuego(true);
	$('controles').hidden = true;
	mostrar(null);
	actualizarHud();
	avisar('Sofía se quedó dormida al pie del Árbol Mágico…', SUENO.duerme);
	tocarMusica(MUSICA.tema, MUSICA.volumen);
	bucle.reiniciarReloj();
}

function trepar() {
	juego.escena = null;
	juego.estado = 'jugando';
	soltarTodo();
	$('controles').hidden = false;
	avisar('¡A trepar!');
}

// Antes de la partida, el cartel del campeonato (CATAM); "Jugar otra vez" no lo repite
function presentar() {
	if (juego.estado !== 'inicio') return;
	activarAudio();
	juego.estado = 'presentacion';
	mostrar('p-catam');
	$('b-empezar').focus();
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
	$('fin-vidas').textContent = p.vidas.quedan;
	$('fin-tiempo').textContent = reloj(p.t);
	pararMusica();
	if (!p.ganado) sonidos.fin();
	verJuego(false);
	mostrar('p-fin');
	if (puntos > 0) ofrecerCompartir($('fin-compartir'), { texto: p.ganado ? `🌳 Subir al Árbol: ¡llegué a la copa con ${puntos} puntos!` : `🌳 Subir al Árbol: subí ${metros(p)} m e hice ${puntos} puntos. ¿Me ganás?` });
	else $('fin-compartir').hidden = true;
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
	juego.estado = 'escena';
	soltarTodo();
	$('controles').hidden = true;
	$('aviso').hidden = true;
	juego.escena = { fase: 'oscurece', t: 0, pose: null, x: AL_PIE };
	sonidos.copa();
}

const SIGUIENTE = { duerme: 'despierta', despierta: null, oscurece: 'negro', negro: 'aclara', aclara: 'pluma', pluma: null };

// Avanza la escena del principio o del final (no se controla)
function pasoEscena(dt) {
	const f = juego.escena;
	f.t += dt;
	if (f.t < SUENO[f.fase]) return;
	const fase = SIGUIENTE[f.fase];
	if (!fase) return f.fase === 'despierta' ? trepar() : terminar();
	Object.assign(f, { fase, t: 0 });
	if (fase === 'despierta') f.pose = 'despierta';
	if (fase === 'aclara') Object.assign(f, { pose: 'pluma', sueno: false });
	if (fase === 'pluma') avisar('Sofía se despertó… ¡con una pluma en el regazo!', SUENO.pluma);
}

// Cuánto negro hay en la escena del final
function negroDe(f) {
	if (!f) return 0;
	if (f.fase === 'oscurece') return f.t / SUENO.oscurece;
	if (f.fase === 'negro') return 1;
	if (f.fase === 'aclara') return 1 - f.t / SUENO.aclara;
	return 0;
}

function paso(dt) {
	juego.reloj += dt;
	if (juego.estado === 'escena') return pasoEscena(dt);
	if (juego.estado !== 'jugando') return;
	const p = juego.partida;
	controlar(p, apretado('izquierda'), apretado('derecha'), apretado('saltar'));
	const antes = metros(p);
	const pasa = avanzar(p, dt);
	anotarPaso(juego.registro.eventos, pasa, p, ++juego.pasos);
	if (pasa.salto) sonidos.salto();
	else if (pasa.rama) sonidos.pisar();
	if (pasa.quiebre) sonidos.quiebre();
	if (pasa.desaparece) sonidos.desaparece();
	if (pasa.pluma) sonidos.pluma();
	if (pasa.estrella) {
		sonidos.estrella();
		avisar('¡+2 plumas!', 1.2);
	}
	if (pasa.casco) {
		sonidos.casco();
		avisar('¡Casco de astronauta!');
	}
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
	if (metros(p) !== antes || pasa.caida || pasa.vidaExtra || pasa.pluma || pasa.estrella) actualizarHud();
	if (pasa.copa) empezarFinal();
	else if (pasa.fin) terminar();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar() {
		if (!juego.sprites) return;
		const enJuego = ['escena', 'jugando', 'pausa', 'fin'].includes(juego.estado);
		const escena = juego.escena?.pose ? juego.escena : null;
		dibujar(ctx, vista, preparar, juego.sprites, enJuego ? juego.partida : null, { verCajas: juego.verCajas, escena, negro: negroDe(juego.escena), t: juego.reloj });
	},
});

// Atajos para probar (solo con ?debug=1): llevan a Sofía más arriba y la dejan parada en una rama de rescate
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
	if (e.code === 'Space' && !e.repeat && juego.estado === 'inicio') presentar();
	else if (e.code === 'Space' && !e.repeat && juego.estado === 'presentacion') {
		e.preventDefault();
		empezar();
	}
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

$('b-jugar').addEventListener('click', presentar);
$('b-empezar').addEventListener('click', empezar);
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
