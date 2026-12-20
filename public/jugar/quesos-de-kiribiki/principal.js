// Los quesos de Kiribiki: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { MUNDO, PASO, QUESOS } from './config.js';
import { nuevoEstado, avanzar, controlar, kilos } from './reglas.js';
import { dibujar, textoDePeso, cargarDibujos, BOTON, ANCHO_FONDO, X0_FONDO } from './dibujo.js';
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
const { vista, preparar, aMundo } = crearVista(lienzo, { alto: MUNDO.alto, anchoMin: MUNDO.anchoMin, anchoMax: MUNDO.anchoMax });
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
	pasito: (k) => tono(k % 2 ? 1300 : 1000, 800, 0.04, 'sine', 0.08),
	boton: () => {
		tono(180, 60, 0.25, 'square', 0.18);
		tono(70, 40, 0.8, 'sawtooth', 0.1, 0.1);
	},
};

const nuevosEfectos = () => ({ manchas: [], textos: [], vapor: 0, destello: 0, temblor: 0, mira: 1, andar: 0, festeja: false, oscuro: 0, ojos: null, boton: false });
// estado: cargando → inicio → intro (ojitos en lo oscuro, solo la primera vez) → boton → luz → jugando → final → fin
const juego = { estado: 'cargando', partida: null, t: 0, ef: nuevosEfectos(), aviso: null, haciaFin: 0, ultimaDir: 0, camara: 0, intro: { t: 0, desde: 0, pasos: 0 } };
const INTRO = { caminata: 2.4, apagar: 0.5, paneo: 1.2, esperaPaneo: 0.5 };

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
	juego.camara = 0;
	$('record-inicio').textContent = kilos(almacen.leerRecord());
	$('hud').hidden = true;
	mostrar('p-inicio');
}

// La cámara mira el botón rojo, sin mostrar más allá del borde del dibujo
function camaraDelBoton() {
	const visible = vista.cssAncho / vista.escala;
	if (visible >= ANCHO_FONDO) return 0;
	const izquierda = -vista.offX / vista.escala;
	return Math.max(BOTON.x - MUNDO.ancho / 2, X0_FONDO - izquierda);
}

// "Jugar": a oscuras frente al botón rojo. La primera vez, antes, los ojitos de Kiribiki cruzan el tambo
function empezar() {
	activarAudio();
	juego.partida = null;
	juego.ef = nuevosEfectos();
	juego.ef.oscuro = 1;
	juego.camara = camaraDelBoton();
	juego.ultimaDir = 0;
	dedo.cancelar();
	$('hud').hidden = true;
	$('aviso').hidden = true;
	mostrar(null);
	juego.intro = { t: 0, desde: juego.camara, pasos: 0 };
	if (almacen.leer().introVista) esperarBoton();
	else {
		juego.estado = 'intro';
		juego.ef.ojos = { x: BOTON.x - 170, y: 520 };
	}
	bucle.reiniciarReloj();
}

function esperarBoton() {
	juego.estado = 'boton';
	juego.ef.ojos = { x: BOTON.x + 40, y: 520 };
	juego.ef.boton = true;
	$('b-presiona').hidden = false;
	$('b-presiona').focus();
}

// Kiribiki aprieta el botón: se prende la luz, tiembla todo, la cámara va hasta los estantes y arranca la máquina
function presionar() {
	if (juego.estado !== 'boton') return;
	activarAudio();
	almacen.escribir({ introVista: true });
	$('b-presiona').hidden = true;
	sonidos.boton();
	vibrar(60);
	juego.ef.boton = false;
	juego.ef.ojos = null;
	juego.ef.temblor = 0.5;
	juego.partida = nuevoEstado({ semilla: semillaNueva() });
	juego.intro = { t: 0, desde: juego.camara, pasos: 0 };
	juego.estado = 'luz';
}

function arrancar() {
	juego.estado = 'jugando';
	juego.camara = 0;
	juego.ef.oscuro = 0;
	dedo.cancelar();
	$('hud').hidden = false;
	actualizarHud();
}

function intro(dt) {
	const it = juego.intro;
	it.t += dt;
	if (juego.estado === 'intro') {
		const ojos = juego.ef.ojos;
		ojos.x = BOTON.x - 170 + Math.min(1, it.t / INTRO.caminata) * 210;
		ojos.y = 520 - Math.abs(Math.sin(it.t * 8)) * 3;
		const pasos = Math.floor(it.t / 0.3);
		if (pasos > it.pasos && it.t < INTRO.caminata) sonidos.pasito((it.pasos = pasos));
		if (it.t >= INTRO.caminata + 0.4) esperarBoton();
	} else if (juego.estado === 'luz') {
		juego.ef.oscuro = Math.max(0, 1 - it.t / INTRO.apagar);
		const k = Math.min(1, Math.max(0, (it.t - INTRO.esperaPaneo) / INTRO.paneo));
		const suave = k * k * (3 - 2 * k);
		juego.camara = it.desde * (1 - suave);
		if (k >= 1) arrancar();
	}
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
	if (juego.estado === 'intro' || juego.estado === 'luz') intro(dt);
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
		if (juego.estado === 'cargando') return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		preparar(ctx);
		const ef = juego.ef;
		// El temblor es solo del dibujo: no toca el modelo
		if (ef.temblor > 0) ctx.translate((Math.random() - 0.5) * 10 * ef.temblor * 3, (Math.random() - 0.5) * 8 * ef.temblor * 3);
		dibujar(ctx, juego.partida, ef, juego.t, juego.camara);
		if (juego.estado === 'boton') ubicarCartel();
	},
});

// El cartel "apretá el botón" va arriba del botón rojo del dibujo
// Sin salirse de la pantalla: si hay que correrlo, la flechita sigue apuntando al botón
function ubicarCartel() {
	const cartel = $('b-presiona');
	const x = vista.offX + (BOTON.x - juego.camara) * vista.escala;
	const medio = cartel.offsetWidth / 2 + 8;
	const centro = Math.max(medio, Math.min(vista.cssAncho - medio, x));
	cartel.style.left = `${centro}px`;
	cartel.style.top = `${vista.offY + (BOTON.y - 26) * vista.escala}px`;
	cartel.style.setProperty('--flecha', `${x - centro}px`);
}

// En la intro, un toque saltea los ojitos; tocar el botón rojo del dibujo también lo aprieta
lienzo.addEventListener('pointerdown', (e) => {
	if (juego.estado === 'intro') esperarBoton();
	else if (juego.estado === 'boton') {
		const p = aMundo(e.clientX, e.clientY);
		if (Math.hypot(p.x + juego.camara - BOTON.x, p.y - BOTON.y) < 45) presionar();
	}
});

addEventListener('keydown', (e) => {
	if (e.code === 'Space' && !e.repeat && juego.estado === 'inicio') empezar();
	else if (e.code === 'Space' && !e.repeat && juego.estado === 'intro') esperarBoton();
	else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	}
});

$('b-jugar').addEventListener('click', empezar);
$('b-presiona').addEventListener('click', presionar);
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
cargarDibujos().then(irAlInicio, () => {
	$('p-cargando').querySelector('p').textContent = 'No se pudieron cargar los dibujos. Probá recargar la página.';
});
