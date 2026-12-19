// Sonido de Keimy. Cada sonido busca sus archivos en sonidos/ (ver sonidos/README.md); si no están, suena
// una versión sintética muy suave, así el juego nunca queda mudo ni se rompe.
// El motor (AudioContext, preferencias, archivos con variantes, música) es el común: ../comun/sonido.js.
import { MUSICA, HERRAMIENTAS } from './config.js';
import { existe } from './recursos.js';
import * as comun from '../comun/sonido.js';

export { vibrar } from '../comun/sonido.js';

// Tono de cada sonido sintético: [forma, frecuencia inicial, final, duración, volumen]
const SINTETICOS = {
	pop: ['sine', 520, 980, 0.09, 0.22],
	burbuja: ['sine', 480, 1150, 0.07, 0.12],
	clic: ['square', 1300, 900, 0.035, 0.08],
	tecla_chica: ['square', 1600, 1100, 0.03, 0.07],
	tecla_media_blanca: ['square', 1300, 900, 0.035, 0.07],
	tecla_media_rosa: ['square', 1200, 850, 0.035, 0.07],
	tecla_grande: ['square', 800, 560, 0.05, 0.07],
	tecla_enter: ['square', 950, 620, 0.06, 0.08],
	poner_tecla: ['triangle', 1400, 900, 0.05, 0.12],
	sacar_pieza: ['sine', 520, 980, 0.09, 0.22],
	pieza: ['triangle', 380, 300, 0.08, 0.18],
	pista: ['triangle', 240, 200, 0.14, 0.12],
	destello: ['sine', 1500, 2300, 0.25, 0.12],
	piedra: ['sine', 900, 1400, 0.11, 0.18],
	campanita: ['sine', 1560, 1540, 0.7, 0.12],
	compra: ['triangle', 660, 990, 0.22, 0.18],
	persiana: ['sawtooth', 90, 140, 0.9, 0.05],
	loza_clinc: ['triangle', 2600, 2300, 0.14, 0.12],
	chirrido_limpio: ['sine', 2400, 3600, 0.2, 0.07],
	destornillador_tric: ['square', 2200, 1600, 0.025, 0.07],
	pegamento_pomo: ['sine', 320, 170, 0.14, 0.16],
	pieza_encastra: ['triangle', 760, 520, 0.09, 0.18],
	pantalla_pling: ['sine', 1760, 1770, 0.5, 0.12],
	brillo_color: ['sine', 1900, 2800, 0.22, 0.07],
	telefono_ring: ['square', 1180, 1240, 0.9, 0.05],
};
const RELUCIENTE = [523, 659, 784, 1047];
// Cajita de música sin archivo: campanitas de una escala pentatónica, una melodía corta que sube y vuelve
const MELODIA_CAJITA = [784, 880, 1047, 1175, 1319, 1175, 1047, 880, 1047, 784];

// Banda de ruido de cada herramienta al frotar, si no hay archivo: [frecuencia, ancho (Q), entrecortado]. El cepillo
// suena más áspero que el trapo: más agudo y cortado al ritmo del movimiento, como cerdas que barren.
const RUIDO = {
	dedo: [700, 1.2], trapo: [1500, 0.8], cepillo: [4200, 1.6, true], plumero: [3200, 0.7], aguaJabon: [1100, 1.6], detergente: [1300, 1.4],
	quitamanchas: [1900, 1.2], repasador: [1700, 0.9], jabonPetalos: [1000, 1.4], aguaPozo: [2400, 1.1], cuerda: [3000, 2, true], aspiradora: [380, 0.6], cepilloAlfombras: [2600, 0.9], pincel: [3600, 1], gamuza: [1200, 0.9],
	manguera: [900, 0.5], canonEspuma: [700, 0.6], secadorGoma: [500, 1.5], ceraLustradora: [450, 0.9],
};
const VARIANTES = 4;

const cargar = (nombre) => comun.cargarSonido(nombre, { carpeta: 'sonidos/', existe });

export function configurar(nuevas) {
	comun.cambiarPreferencias(nuevas);
	const prefs = comun.preferencias();
	if (!prefs.efectos) pararFrotar();
	if (prefs.musica) tocarMusica();
	else comun.pausarMusica();
}

export function activar() {
	const recien = !comun.contexto();
	if (!comun.activarAudio()) return;
	if (recien) for (const nombre of [...Object.keys(SINTETICOS), 'reluciente', 'cajita_melodia']) cargar(nombre);
	if (comun.preferencias().musica) tocarMusica();
}

export function tocar(nombre, { volumen = 1, variacion = 0.08 } = {}) {
	if (!comun.efectosPrendidos()) return;
	const tono = 1 + (Math.random() * 2 - 1) * variacion;
	if (comun.tocarArchivo(nombre, { volumen, tono })) return;
	if (nombre === 'reluciente') {
		RELUCIENTE.forEach((f, i) => sintetizar(['sine', f, f, 0.32, 0.14], tono, volumen, i * 0.11));
		return;
	}
	if (nombre === 'cajita_melodia') {
		MELODIA_CAJITA.forEach((f, i) => {
			sintetizar(['sine', f, f, 0.6, 0.1], 1, volumen, i * 0.24);
			sintetizar(['sine', f * 2, f * 2, 0.3, 0.03], 1, volumen, i * 0.24);
		});
		return;
	}
	if (SINTETICOS[nombre]) sintetizar(SINTETICOS[nombre], tono, volumen);
}

function sintetizar([forma, f0, f1, dur, vol], tono, volumen, demora = 0) {
	comun.tono(f0 * tono, f1 * tono, dur, forma, vol * volumen, demora, { ataque: Math.min(0.015, dur / 3) });
}

let ruido = null;
function bufferDeRuido() {
	if (ruido) return ruido;
	const ctx = comun.contexto();
	ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
	const datos = ruido.getChannelData(0);
	let marron = 0;
	for (let i = 0; i < datos.length; i++) {
		marron = (marron + 0.04 * (Math.random() * 2 - 1)) / 1.04;
		datos[i] = (Math.random() * 2 - 1) * 0.6 + marron * 3;
	}
	return ruido;
}

// Loop de frotado: arranca con fundido al apoyar; el volumen y un poco el tono siguen la velocidad del dedo
let frote = null;

// `nombre`: otro loop que no es el de frotar con la herramienta (la llave de la cajita: cuerda_llave_loop)
export function empezarFrotar(herramienta, nombre = HERRAMIENTAS[herramienta]?.loop ?? `frotar_${herramienta}`) {
	if (!comun.efectosPrendidos()) return;
	const ctx = comun.contexto();
	const efectos = comun.salidaEfectos();
	pararFrotar();
	cargar(nombre);
	const archivo = comun.archivosDe(nombre)[0];
	const fuente = ctx.createBufferSource();
	fuente.buffer = archivo ?? bufferDeRuido();
	fuente.loop = true;
	const filtro = ctx.createBiquadFilter();
	const [frecuencia, q, entrecortado] = archivo ? [8000, 0.5, false] : RUIDO[herramienta] ?? [1200, 1, false];
	filtro.type = archivo ? 'lowpass' : 'bandpass';
	filtro.frequency.value = frecuencia;
	filtro.Q.value = q;
	const g = ctx.createGain();
	g.gain.value = 0;
	let corte = null;
	if (entrecortado) {
		const pulso = ctx.createGain();
		pulso.gain.value = 0.5;
		const ritmo = ctx.createOscillator();
		ritmo.type = 'triangle';
		ritmo.frequency.value = 4;
		const profundidad = ctx.createGain();
		profundidad.gain.value = 0.5;
		ritmo.connect(profundidad).connect(pulso.gain);
		ritmo.start();
		fuente.connect(filtro).connect(pulso).connect(g).connect(efectos);
		corte = ritmo;
	} else fuente.connect(filtro).connect(g).connect(efectos);
	fuente.start(0, Math.random() * fuente.buffer.duration);
	frote = { fuente, filtro, g, frecuencia, archivo: Boolean(archivo), corte };
}

export function velocidadFrotar(v) {
	if (!frote) return;
	const ctx = comun.contexto();
	const intensidad = Math.min(1, v / 900);
	const t = ctx.currentTime;
	frote.g.gain.setTargetAtTime((frote.archivo ? 0.7 : 0.16) * (0.15 + 0.85 * intensidad), t, 0.06);
	frote.fuente.playbackRate.setTargetAtTime(0.9 + 0.2 * intensidad, t, 0.08);
	if (!frote.archivo) frote.filtro.frequency.setTargetAtTime(frote.frecuencia * (0.85 + 0.3 * intensidad), t, 0.08);
	frote.corte?.frequency.setTargetAtTime(3 + 15 * intensidad, t, 0.08);
}

export function pararFrotar() {
	if (!frote) return;
	const ctx = comun.contexto();
	const { fuente, g, corte } = frote;
	frote = null;
	g.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
	fuente.stop(ctx.currentTime + 0.4);
	corte?.stop(ctx.currentTime + 0.4);
}

function tocarMusica() {
	if (!comun.contexto() || !existe(MUSICA)) return;
	comun.tocarMusica(MUSICA, 0.35);
}

export function pausarTodo() {
	pararFrotar();
	comun.pausarMusica();
}

export function seguirTodo() {
	const ctx = comun.contexto();
	if (ctx?.state === 'suspended') ctx.resume();
	if (comun.preferencias().musica) tocarMusica();
}
