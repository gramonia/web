// Sonidos con Web Audio: tonos simples, sin archivos.
// El AudioContext se crea con el primer toque/tecla (los navegadores lo exigen).
import { leerSilencio, guardarSilencio } from './guardado.js';

let ctx = null;
let maestro = null;
let silencio = leerSilencio();

export function activarAudio() {
	if (!ctx) {
		const AC = window.AudioContext || window.webkitAudioContext;
		if (!AC) return;
		ctx = new AC();
		maestro = ctx.createGain();
		maestro.gain.value = silencio ? 0 : 0.5;
		maestro.connect(ctx.destination);
	}
	if (ctx.state === 'suspended') ctx.resume();
}

export function estaSilenciado() {
	return silencio;
}

export function alternarSilencio() {
	silencio = !silencio;
	guardarSilencio(silencio);
	if (maestro) maestro.gain.setTargetAtTime(silencio ? 0 : 0.5, ctx.currentTime, 0.02);
	for (const t of temas.values()) t.audio.muted = silencio;
	return silencio;
}

// Música: un <audio> por tema, cada uno con su volumen propio en Web Audio (en iPhone, `audio.volume` no hace
// nada: sin esto el fundido sería un corte). Al cambiar de tema se encadenan: el nuevo entra mientras el
// anterior se apaga, en FUNDIDO segundos.
const FUNDIDO = 1.6;
const temas = new Map(); // url → { audio, ganancia, volumen, apagando }
let actual = null;
let ritmo = 1;

function tema(url) {
	let t = temas.get(url);
	if (t) return t;
	const audio = new Audio(url);
	audio.loop = true;
	audio.preload = 'auto';
	t = { audio, ganancia: null, volumen: 0.45, apagando: null };
	if (ctx) {
		try {
			t.ganancia = ctx.createGain();
			ctx.createMediaElementSource(audio).connect(t.ganancia).connect(ctx.destination);
		} catch {
			t.ganancia = null;
		}
	}
	temas.set(url, t);
	return t;
}

// Lleva el volumen de un tema a `v` en `seg` segundos (con Web Audio, o paso a paso con audio.volume)
function llevarVolumen(t, v, seg) {
	if (t.ganancia) {
		const g = t.ganancia.gain, ahora = ctx.currentTime;
		g.cancelScheduledValues(ahora);
		g.setValueAtTime(g.value, ahora);
		g.linearRampToValueAtTime(v, ahora + seg);
		t.audio.volume = 1;
		return;
	}
	clearInterval(t.rampa);
	const desde = t.audio.volume, inicio = performance.now();
	if (seg <= 0) return void (t.audio.volume = v);
	t.rampa = setInterval(() => {
		const k = Math.min(1, (performance.now() - inicio) / 1000 / seg);
		t.audio.volume = desde + (v - desde) * k;
		if (k >= 1) clearInterval(t.rampa);
	}, 30);
}

function apagar(t, seg) {
	clearTimeout(t.apagando);
	llevarVolumen(t, 0, seg);
	t.apagando = setTimeout(() => {
		t.apagando = null;
		t.audio.pause();
		t.audio.currentTime = 0;
	}, seg * 1000 + 50);
}

function aplicarRitmo(audio) {
	// Más rápido y más agudo, como un disco acelerado
	audio.preservesPitch = audio.mozPreservesPitch = audio.webkitPreservesPitch = false;
	audio.playbackRate = ritmo;
}

export function tocarMusica(url, volumen = 0.45) {
	const t = tema(url);
	t.volumen = volumen;
	t.audio.muted = silencio;
	aplicarRitmo(t.audio);
	if (actual === t) {
		if (t.audio.paused) t.audio.play().catch(() => {});
		return;
	}
	const anterior = actual;
	actual = t;
	clearTimeout(t.apagando);
	t.apagando = null;
	// Si no venía sonando nada, entra enseguida; si había otro tema, se cruzan
	const seg = anterior && !anterior.audio.paused ? FUNDIDO : 0.05;
	if (anterior) apagar(anterior, seg);
	if (t.audio.paused) llevarVolumen(t, 0, 0);
	llevarVolumen(t, volumen, seg);
	// play() puede fallar si el navegador todavía no dejó reproducir: no es grave
	t.audio.play().catch(() => {});
}

// Flor de fuego: la música se acelera mientras dura (1 = normal)
export function ritmoMusica(r) {
	ritmo = r;
	if (actual) aplicarRitmo(actual.audio);
}

// Los temas que se estaban apagando se cortan: no siguen sonando en la pausa ni en el game over
function cortarFundidos() {
	for (const t of temas.values()) {
		if (!t.apagando) continue;
		clearTimeout(t.apagando);
		t.apagando = null;
		t.audio.pause();
		t.audio.currentTime = 0;
	}
}

export function pausarMusica() {
	cortarFundidos();
	actual?.audio.pause();
}

export function seguirMusica() {
	actual?.audio.play().catch(() => {});
}

export function pararMusica() {
	cortarFundidos();
	if (!actual) return;
	actual.audio.pause();
	actual.audio.currentTime = 0;
	actual = null;
	ritmoMusica(1);
}

function tono(f0, f1, dur, tipo = 'sine', vol = 0.3, demora = 0) {
	if (!ctx || silencio) return;
	const t = ctx.currentTime + demora;
	const osc = ctx.createOscillator();
	const g = ctx.createGain();
	osc.type = tipo;
	osc.frequency.setValueAtTime(f0, t);
	if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	osc.connect(g).connect(maestro);
	osc.start(t);
	osc.stop(t + dur + 0.02);
}

function melodia(notas, paso, tipo = 'triangle', vol = 0.25) {
	notas.forEach((f, i) => f && tono(f, f, paso * 1.6, tipo, vol, i * paso));
}

// Notas de la escala de do mayor, una por color (para que cada flor "suene" a su color)
const ESCALA = [523, 587, 659, 698, 784, 880, 988, 1047];

export const sonidos = {
	salto: () => tono(330, 620, 0.16, 'square', 0.08),
	flor: (i = 0) => tono(ESCALA[i % 8], ESCALA[i % 8] * 1.5, 0.12, 'sine', 0.22),
	otraFlor: () => tono(440, 520, 0.08, 'sine', 0.12),
	tela: () => { tono(660, 990, 0.1, 'triangle', 0.2); tono(990, 1320, 0.1, 'triangle', 0.15, 0.06); },
	corazon: () => melodia([523, 659, 784, 1047], 0.07, 'sine', 0.2),
	dano: () => { tono(220, 90, 0.3, 'sawtooth', 0.15); tono(180, 70, 0.3, 'square', 0.08, 0.02); },
	festejo: () => melodia([523, 659, 784, 1047, 784, 1047, 1319], 0.11, 'triangle', 0.22),
	pluma: () => melodia([784, 988, 1175, 1568, 1976], 0.08, 'sine', 0.2),
	final: () => melodia([523, 523, 784, 784, 880, 880, 784, 0, 698, 698, 659, 659, 587, 587, 523], 0.22, 'triangle', 0.2),
	boton: () => tono(600, 600, 0.05, 'sine', 0.12),
	viga: () => tono(200, 140, 0.12, 'square', 0.12),
	poder: () => melodia([523, 659, 784, 1047, 1319, 1568, 2093], 0.06, 'square', 0.1),
	llanto: () => melodia([392, 370, 349, 330, 311, 294], 0.2, 'sine', 0.2),
};
