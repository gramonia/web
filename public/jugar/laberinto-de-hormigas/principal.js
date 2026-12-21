// El laberinto de las hormigas: une el modelo (reglas.js), el dibujo (dibujo.js) y la base común (../comun/).
import { PASO, PANTALLA, ATRAPADAS } from './config.js';
import { nuevoEstado, avanzar, controlar, fechaArgentina, irAlLaberinto } from './reglas.js';
import { INTENTOS_DEL_DIA, delDia, empezarIntento, anotarJugada, mejorDelDia, tiempo, fechaCorta, textoParaCompartir } from './dia.js';
import { dibujar, camaraPara } from './dibujo.js';
import { rankingInfinito, rankingDia } from './ranking.js';
import { crearVista } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { mostrar, llenarFin, pantallaVisible } from '../comun/pantallas.js';
import { crearAlmacen } from '../comun/guardado.js';
import { semillaNueva } from '../comun/azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, tono, melodia, tocarMusica, pausarMusica, seguirMusica, pararMusica } from '../comun/sonido.js';

const PARAMETROS = new URLSearchParams(location.search);
const DEBUG = PARAMETROS.get('debug') === '1';
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });
const { vista, preparar } = crearVista(lienzo, PANTALLA);

const almacen = crearAlmacen('gramonia-laberinto-de-hormigas');
const silencio = Boolean(almacen.leer().silencio);
configurarSonido({ preferencias: { efectos: !silencio, musica: !silencio }, volumen: 0.5, alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }) });

const MUSICA = { archivo: 'musica/bosque.mp3', volumen: 0.42 };

const sonidos = {
	visto: () => melodia([880, 1175], 0.07, 'square', 0.08),
	pierde: () => melodia([660, 523], 0.09, 'sine', 0.12),
	atrapado: () => melodia([523, 440, 349], 0.1, 'triangle', 0.18),
	salida: () => melodia([523, 659, 784, 1046], 0.08, 'triangle', 0.2),
	fin: () => melodia([523, 440, 349, 262], 0.16, 'triangle', 0.2),
	frena: () => tono(330, 300, 0.04, 'sine', 0.05),
	// Un paso por casilla, bajito y alternando, como pisando hojas
	paso: (n) => tono(n % 2 ? 190 : 160, n % 2 ? 150 : 125, 0.035, 'triangle', 0.04),
};

// `conRanking`: la partida del día gasta uno de los intentos del día (va al ranking); `ultima`: la última jugada del
// día terminada, para compartirla; `registro`: lo que se manda al ranking ({ partida, nivelInicial, eventos }, ver
// verificar-partida.js); `verRanking`: qué ranking muestra la tabla ('infinito' o 'dia') y `volverA`, a qué pantalla
const juego = { estado: 'inicio', modo: 'infinito', partida: null, reloj: 0, previa: 0, terminaEn: 0, camara: null, aviso: null, marcador: '', conRanking: false, ultima: null, registro: null, verRanking: 'infinito', volverA: null, pisadas: 0 };

const hoy = () => fechaArgentina(Date.now());
const diaGuardado = (fecha = hoy()) => delDia(almacen.leer().dia, fecha);
// El link que se comparte: el de siempre del juego (no el de la página abierta), directo al laberinto del día
const LINK_DEL_DIA = `${document.querySelector('link[rel="canonical"]').href}?modo=dia`;
const enJuego = () => juego.estado === 'jugando' && juego.previa <= 0 && juego.terminaEn <= 0;

// La orden de quien juega (deslizar, tocar o teclas): solo con la partida en marcha
function ordenar(orden) {
	if (!enJuego()) return;
	controlar(juego.partida, orden);
}

function actualizarHud() {
	const p = juego.partida;
	if (!p) return;
	const marcador = p.modo === 'dia' ? tiempo(p.pasos) : `Laberinto ${p.nivel + 1}`;
	if (marcador !== juego.marcador) {
		juego.marcador = marcador;
		$('marcador').textContent = marcador;
	}
	$('marcador').setAttribute('aria-label', p.modo === 'dia' ? 'Tiempo' : 'Laberinto');
	$('atrapadas').textContent = p.modo === 'dia' ? `🐜 ${p.atrapadas}` : '♥'.repeat(Math.max(0, ATRAPADAS - p.atrapadas)) || '–';
	$('atrapadas').setAttribute('aria-label', p.modo === 'dia' ? 'Veces que te atraparon' : 'Intentos que quedan');
	$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
	$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

function avisar(texto, segundosVisible = 1.5) {
	clearTimeout(juego.aviso);
	$('aviso').textContent = texto;
	$('aviso').hidden = false;
	juego.aviso = setTimeout(() => ($('aviso').hidden = true), segundosVisible * 1000);
}

// Cómo va el día: "2 intentos para el ranking", "Hoy: 1:42 · te queda 1 intento"…
function estadoDelDia(dia) {
	const mejor = mejorDelDia(dia);
	const quedan = INTENTOS_DEL_DIA - dia.intentos;
	const intentos = quedan > 0 ? `${quedan === INTENTOS_DEL_DIA ? '' : 'te '}${quedan === 1 ? 'queda 1 intento' : `${quedan} intentos`} para el ranking` : 'ya usaste tus intentos para el ranking';
	return mejor ? `Hoy: ${tiempo(mejor.pasos)} · ${intentos}` : intentos[0].toUpperCase() + intentos.slice(1);
}

function salirDeLaPartida() {
	pararMusica();
	juego.partida = null;
	$('hud').hidden = true;
	$('aviso').hidden = true;
}

function irAlMenu() {
	juego.estado = 'inicio';
	salirDeLaPartida();
	$('record-inicio').textContent = almacen.leerRecord();
	$('b-dia').textContent = `📅 Laberinto del día · ${fechaCorta(hoy())}`;
	const mejor = mejorDelDia(diaGuardado());
	$('menu-dia').hidden = !mejor;
	if (mejor) $('menu-dia').textContent = `Laberinto del día: hoy lo hiciste en ${tiempo(mejor.pasos)}`;
	rankingInfinito.prepararPartida();
	mostrar('p-inicio');
}

// La pantalla del laberinto del día: la fecha, cómo te fue hoy y Jugar (o volver a jugar, sin ranking)
function abrirDia() {
	juego.estado = 'dia';
	salirDeLaPartida();
	const dia = diaGuardado();
	const mejor = mejorDelDia(dia);
	$('dia-fecha').textContent = fechaCorta(dia.fecha);
	$('dia-estado').textContent = estadoDelDia(dia);
	$('b-dia-jugar').textContent = dia.intentos >= INTENTOS_DEL_DIA ? '▶ Volver a jugar (sin ranking)' : dia.intentos ? '▶ Segundo intento' : '▶ Jugar';
	$('b-dia-compartir').hidden = !mejor;
	juego.ultima = mejor && { fecha: dia.fecha, ...mejor };
	if (dia.intentos < INTENTOS_DEL_DIA) rankingDia.prepararPartida();
	mostrar('p-dia');
	$('b-dia-jugar').focus();
}

async function compartir() {
	if (!juego.ultima) return;
	const texto = textoParaCompartir({ ...juego.ultima, url: LINK_DEL_DIA });
	if (navigator.share) {
		try {
			await navigator.share({ text: texto });
			return;
		} catch (error) {
			if (error.name === 'AbortError') return;
		}
	}
	try {
		await navigator.clipboard.writeText(texto);
		avisar('¡Copiado!');
	} catch {
		avisar('No se pudo copiar');
	}
}

// Al empezar cada laberinto, se lo ve entero un momento para ubicarse
function verLaberinto() {
	const p = juego.partida;
	juego.previa = PANTALLA.previa;
	juego.camara = camaraPara(vista, p, true);
	avisar(p.modo === 'dia' ? `Laberinto del día · ${fechaCorta(p.fecha)}` : `Laberinto ${p.nivel + 1}`, PANTALLA.previa);
}

// La partida del servidor (para el ranking): ya está pedida desde el menú, así que casi nunca se espera. Sin red, se
// juega igual (con una semilla propia o la fecha del celu) y esa partida no va al ranking.
async function pedirPartida(modo) {
	if (modo === 'infinito') return rankingInfinito.tomarPartida();
	if (diaGuardado().intentos >= INTENTOS_DEL_DIA) return null;
	const partida = await rankingDia.tomarPartida();
	// Pedida antes de la medianoche: es la de ayer, mejor una nueva (si el reloj del celu anda mal, vale la del servidor)
	if (partida && partida.dia !== hoy()) return (await rankingDia.tomarPartida()) ?? partida;
	return partida;
}

async function empezar(modo) {
	if (!['inicio', 'dia', 'fin'].includes(juego.estado)) return;
	activarAudio();
	// Antes de esperar al servidor: en el toque mismo, para que el navegador la deje sonar
	tocarMusica(MUSICA.archivo, MUSICA.volumen);
	juego.estado = 'abriendo';
	const servidor = await pedirPartida(modo);
	// Mientras esperaba, fue a otra pantalla
	if (juego.estado !== 'abriendo') return;
	juego.modo = modo;
	juego.conRanking = false;
	if (modo === 'dia') {
		// El día lo decide el servidor: la partida va al ranking de ese día
		const fecha = servidor?.dia ?? hoy();
		const intento = empezarIntento(almacen.leer().dia, fecha);
		almacen.escribir({ dia: intento.dia });
		juego.conRanking = intento.conRanking;
		juego.partida = nuevoEstado({ modo, fecha });
	} else juego.partida = nuevoEstado({ modo, semilla: servidor?.semilla ?? semillaNueva() });
	juego.registro = { partida: servidor?.partida ?? null, nivelInicial: 0, eventos: [] };
	$('pausa-aviso').hidden = !juego.conRanking;
	juego.estado = 'jugando';
	juego.terminaEn = 0;
	juego.marcador = '';
	teclas.length = 0;
	toque = null;
	$('hud').hidden = false;
	mostrar(null);
	actualizarHud();
	verLaberinto();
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
	seguirMusica();
	teclas.length = 0;
	toque = null;
	mostrar(null);
	bucle.reiniciarReloj();
}

function terminar() {
	const p = juego.partida;
	juego.estado = 'fin';
	pararMusica();
	$('hud').hidden = true;
	$('aviso').hidden = true;
	if (p.modo === 'dia') {
		const jugada = { pasos: p.pasos, atrapadas: p.atrapadas, conRanking: juego.conRanking };
		const antes = mejorDelDia(diaGuardado(p.fecha));
		const dia = anotarJugada(almacen.leer().dia, p.fecha, jugada);
		almacen.escribir({ dia });
		juego.ultima = { fecha: p.fecha, ...jugada };
		$('dia-tiempo').textContent = tiempo(p.pasos);
		$('dia-atrapadas').textContent = p.atrapadas === 0 ? '¡Sin que te atrapen!' : `Te atraparon ${p.atrapadas} ${p.atrapadas === 1 ? 'vez' : 'veces'}`;
		const mejora = !antes ? '' : p.pasos < antes.pasos ? ' · ¡tu mejor tiempo de hoy!' : ` · tu mejor de hoy: ${tiempo(antes.pasos)}`;
		$('dia-intento').textContent = (juego.conRanking ? `Intento ${dia.intentos} de ${INTENTOS_DEL_DIA} para el ranking` : 'Práctica, sin ranking') + mejora;
		$('b-dia-otra-vez').textContent = dia.intentos >= INTENTOS_DEL_DIA ? 'Volver a jugar (sin ranking)' : 'Segundo intento';
		if (juego.conRanking) rankingDia.ofrecerGuardado($('fin-dia-ranking'), { registro: juego.registro, puntaje: p.pasos, alVerRanking: (posicion) => abrirRanking('dia', posicion) });
		else $('fin-dia-ranking').hidden = true;
		if (dia.intentos < INTENTOS_DEL_DIA) rankingDia.prepararPartida();
		mostrar('p-fin-dia');
		return;
	}
	const nuevoRecord = almacen.guardarRecord(p.pasados);
	llenarFin($('p-fin'), { puntos: p.pasados, record: almacen.leerRecord(), nuevoRecord });
	$('fin-laberintos').textContent = p.pasados === 1 ? 'laberinto' : 'laberintos';
	rankingInfinito.ofrecerGuardado($('fin-ranking'), { registro: juego.registro, puntaje: p.pasados, alVerRanking: (posicion) => abrirRanking('infinito', posicion) });
	rankingInfinito.prepararPartida();
	mostrar('p-fin');
}

function paso(dt) {
	juego.reloj += dt;
	if (juego.estado !== 'jugando') return;
	if (juego.previa > 0) {
		juego.previa -= dt;
		return;
	}
	if (juego.terminaEn > 0) {
		juego.terminaEn -= dt;
		if (juego.terminaEn <= 0) terminar();
		return;
	}
	const p = juego.partida;
	const pasa = avanzar(p);
	if (pasa.llega >= 0) juego.registro.eventos.push(['c', p.pasos, pasa.llega]);
	if (pasa.atrapado) juego.registro.eventos.push(['a', p.pasos]);
	if (pasa.llega >= 0 && !pasa.salida) sonidos.paso(juego.pisadas++);
	if (pasa.visto.length) sonidos.visto();
	if (pasa.pierde.length) sonidos.pierde();
	if (pasa.atrapado) {
		sonidos.atrapado();
		if (!pasa.fin) avisar('¡Te encontraron!', 1.6);
	}
	if (pasa.salida) {
		sonidos.salida();
		if (!pasa.fin) verLaberinto();
	}
	if (pasa.fin) {
		if (!p.ganado) sonidos.fin();
		juego.terminaEn = 1;
	}
	actualizarHud();
}

const bucle = crearBucle({
	paso: PASO,
	activo: () => juego.estado !== 'pausa',
	actualizar: paso,
	dibujar(dt) {
		const p = juego.estado === 'inicio' ? null : juego.partida;
		if (p) {
			const meta = camaraPara(vista, p, juego.previa > 0.4);
			juego.camara ??= meta;
			const k = 1 - Math.exp(-Math.min(dt, 0.1) * 8);
			for (const c of ['cx', 'cy', 'celda']) juego.camara[c] += (meta[c] - juego.camara[c]) * k;
		}
		dibujar(ctx, vista, preparar, p, { camara: juego.camara, t: juego.reloj });
	},
});

// Deslizar el dedo: camina para ese lado (se puede seguir deslizando sin levantarlo). Tocar sin deslizar: frena.
const DESLIZAR = 18; // px de pantalla
const TOQUE = { px: 10, ms: 350 };
let toque = null;
lienzo.addEventListener('pointerdown', (e) => {
	if (juego.estado !== 'jugando' || (e.pointerType === 'mouse' && e.button !== 0)) return;
	e.preventDefault();
	lienzo.setPointerCapture?.(e.pointerId);
	toque = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), deslizo: false };
});
lienzo.addEventListener('pointermove', (e) => {
	if (!toque || e.pointerId !== toque.id) return;
	const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
	if (Math.hypot(dx, dy) < DESLIZAR) return;
	ordenar(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : dy > 0 ? 'abajo' : 'arriba');
	Object.assign(toque, { x: e.clientX, y: e.clientY, deslizo: true });
});
const soltar = (e) => {
	if (!toque || e.pointerId !== toque.id) return;
	const quieto = !toque.deslizo && Math.hypot(e.clientX - toque.x0, e.clientY - toque.y0) < TOQUE.px && performance.now() - toque.t0 < TOQUE.ms;
	toque = null;
	if (quieto && e.type === 'pointerup') {
		ordenar('parar');
		sonidos.frena();
	}
};
lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointercancel', soltar);
lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

// Teclado: la última flecha apretada manda; al soltar todas, frena en la próxima casilla
const TECLAS = { ArrowUp: 'arriba', KeyW: 'arriba', ArrowDown: 'abajo', KeyS: 'abajo', ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha' };
const teclas = [];
addEventListener('keydown', (e) => {
	const dir = TECLAS[e.code];
	if (dir && juego.estado === 'jugando') {
		e.preventDefault();
		if (e.repeat || teclas.includes(dir)) return;
		teclas.push(dir);
		ordenar(dir);
	} else if (e.code === 'Escape' && juego.estado === 'ranking') cerrarRanking();
	else if (e.code === 'Space' && ['inicio', 'dia'].includes(juego.estado) && !e.repeat) {
		e.preventDefault();
		empezar(juego.estado === 'dia' ? 'dia' : 'infinito');
	} else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
	else if (e.code === 'KeyM') {
		alternarSilencio();
		actualizarHud();
	} else if (DEBUG && e.code === 'KeyN' && juego.estado === 'jugando' && juego.partida.modo === 'infinito') {
		irAlLaberinto(juego.partida, juego.partida.nivel + 1);
		juego.registro.prueba = true;
		verLaberinto();
		actualizarHud();
	}
});
addEventListener('keyup', (e) => {
	const i = teclas.indexOf(TECLAS[e.code]);
	if (i < 0) return;
	teclas.splice(i, 1);
	ordenar(teclas.at(-1) ?? 'parar');
});
addEventListener('blur', () => (teclas.length = 0));

// El top: el infinito o el del día (solo el de hoy). `resaltar`: el puesto recién guardado
const RANKINGS = {
	infinito: { ranking: rankingInfinito, bajada: 'Los 20 que más laberintos pasaron.', nivel: 'Tiempo', puntaje: 'Laberintos' },
	dia: { ranking: rankingDia, bajada: '', nivel: '🐜', puntaje: 'Tiempo' },
};
function abrirRanking(cual, resaltar = null) {
	if (juego.estado !== 'ranking') juego.volverA = { estado: juego.estado, pantalla: pantallaVisible() };
	juego.estado = 'ranking';
	juego.verRanking = cual;
	const r = RANKINGS[cual];
	$('ranking-titulo').textContent = cual === 'dia' ? `Ranking del día · ${fechaCorta(hoy())}` : 'Ranking del infinito';
	$('ranking-bajada').textContent = cual === 'dia' ? 'Los 20 que salieron más rápido hoy.' : r.bajada;
	$('ranking-col-nivel').textContent = r.nivel;
	$('ranking-col-puntaje').textContent = r.puntaje;
	$('ranking-col-nivel').setAttribute('aria-label', cual === 'dia' ? 'Veces que lo atraparon' : 'Tiempo');
	$('b-ver-infinito').setAttribute('aria-pressed', String(cual === 'infinito'));
	$('b-ver-dia').setAttribute('aria-pressed', String(cual === 'dia'));
	mostrar('p-ranking');
	r.ranking.mostrarTop({ tabla: $('ranking-tabla'), estado: $('ranking-estado') }, resaltar);
}
function cerrarRanking() {
	const { estado, pantalla } = juego.volverA ?? { estado: 'inicio', pantalla: 'p-inicio' };
	juego.estado = estado;
	mostrar(pantalla);
}

$('b-infinito').addEventListener('click', () => empezar('infinito'));
$('b-ranking').addEventListener('click', () => abrirRanking('infinito'));
$('b-dia-ranking').addEventListener('click', () => abrirRanking('dia'));
$('b-ver-infinito').addEventListener('click', () => abrirRanking('infinito'));
$('b-ver-dia').addEventListener('click', () => abrirRanking('dia'));
$('b-ranking-volver').addEventListener('click', cerrarRanking);
$('b-dia').addEventListener('click', abrirDia);
$('b-dia-jugar').addEventListener('click', () => empezar('dia'));
$('b-menu-desde-dia').addEventListener('click', irAlMenu);
$('b-dia-compartir').addEventListener('click', compartir);
$('b-fin-compartir').addEventListener('click', compartir);
$('b-otra-vez').addEventListener('click', () => empezar('infinito'));
$('b-dia-otra-vez').addEventListener('click', () => empezar('dia'));
for (const id of ['b-menu-pausa', 'b-menu-fin', 'b-menu-dia']) $(id).addEventListener('click', irAlMenu);
$('b-seguir').addEventListener('click', seguir);
$('b-pausa').addEventListener('click', pausar);
$('b-sonido').addEventListener('click', () => {
	activarAudio();
	alternarSilencio();
	actualizarHud();
});
alOcultar(pausar);

if (DEBUG) window.juego = juego;
// ?modo=dia (el link que se comparte) abre directo el laberinto del día
if (PARAMETROS.get('modo') === 'dia') abrirDia();
else irAlMenu();
bucle.arrancar();
