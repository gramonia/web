// Sonido de los juegos con Web Audio.
// - El AudioContext se crea con el primer toque o tecla (los navegadores lo exigen): llamar a activarAudio() ahí.
// - Preferencias { efectos, musica }: el juego las guarda donde quiera (alCambiar) y las pasa al arrancar.
// - Efectos: tonos sintéticos (tono, melodia) o archivos con variantes (cargarSonido + tocarArchivo).
// - Música: un <audio> por tema, con fundido al cambiar de tema.

let ctx = null;
let efectos = null; // ganancia de todos los efectos
let volumenEfectos = 1;
let prefs = { efectos: true, musica: true };
let alCambiar = () => {};

export function configurarSonido({ preferencias, volumen = 1, alCambiar: avisar } = {}) {
	if (preferencias) prefs = { ...prefs, ...preferencias };
	volumenEfectos = volumen;
	if (avisar) alCambiar = avisar;
}

export function activarAudio() {
	if (!ctx) {
		const AC = window.AudioContext || window.webkitAudioContext;
		if (!AC) return false;
		ctx = new AC();
		efectos = ctx.createGain();
		efectos.gain.value = prefs.efectos ? volumenEfectos : 0;
		efectos.connect(ctx.destination);
	}
	if (ctx.state === 'suspended') ctx.resume();
	return true;
}

export const contexto = () => ctx;
export const salidaEfectos = () => efectos;
export const preferencias = () => ({ ...prefs });
export const efectosPrendidos = () => Boolean(ctx) && prefs.efectos;

export function cambiarPreferencias(nuevas) {
	prefs = { ...prefs, ...nuevas };
	if (efectos) efectos.gain.setTargetAtTime(prefs.efectos ? volumenEfectos : 0, ctx.currentTime, 0.02);
	for (const t of temas.values()) t.audio.muted = !prefs.musica;
	alCambiar(preferencias());
	return preferencias();
}

// Un solo botón de sonido: apaga o prende efectos y música juntos
export const estaSilenciado = () => !prefs.efectos && !prefs.musica;
export function alternarSilencio() {
	const silencio = !estaSilenciado();
	cambiarPreferencias({ efectos: !silencio, musica: !silencio });
	return silencio;
}

// ---------- Efectos sintéticos ----------

// Un tono de f0 a f1 Hz. `ataque`: segundos que tarda en llegar al volumen.
export function tono(f0, f1, dur, tipo = 'sine', vol = 0.3, demora = 0, { ataque = 0.01 } = {}) {
	if (!ctx || !prefs.efectos) return;
	const t = ctx.currentTime + demora;
	const osc = ctx.createOscillator();
	const g = ctx.createGain();
	osc.type = tipo;
	osc.frequency.setValueAtTime(f0, t);
	if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(vol, t + ataque);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
	osc.connect(g).connect(efectos);
	osc.start(t);
	osc.stop(t + dur + 0.02);
}

// Notas seguidas (0 = silencio)
export function melodia(notas, paso, tipo = 'triangle', vol = 0.25) {
	notas.forEach((f, i) => f && tono(f, f, paso * 1.6, tipo, vol, i * paso));
}

// ---------- Efectos desde archivos ----------

const buffers = new Map(); // nombre → AudioBuffer[] (vacío = falta)

async function bajar(url, existe) {
	if (existe && !existe(url)) throw new Error(url);
	const r = await fetch(url);
	if (!r.ok) throw new Error(url);
	return ctx.decodeAudioData(await r.arrayBuffer());
}

// Varias versiones por sonido (pop_1.mp3, pop_2.mp3…) o un solo pop.mp3. `existe(url)` (opcional) evita pedir
// archivos que se sabe que no están. Si no hay ninguno, la lista queda vacía y el juego usa su sonido sintético.
export async function cargarSonido(nombre, { carpeta = 'sonidos/', variantes = 4, existe } = {}) {
	if (!ctx || buffers.has(nombre)) return;
	const lista = [];
	buffers.set(nombre, lista);
	for (let i = 1; i <= variantes; i++) {
		try {
			lista.push(await bajar(`${carpeta}${nombre}_${i}.mp3`, existe));
		} catch {
			break;
		}
	}
	if (!lista.length) {
		try {
			lista.push(await bajar(`${carpeta}${nombre}.mp3`, existe));
		} catch {
			/* falta: el juego lo sintetiza */
		}
	}
}

export const archivosDe = (nombre) => buffers.get(nombre) ?? [];

// Toca una variante al azar. Devuelve false si no hay archivo (para que el juego use el sintético).
export function tocarArchivo(nombre, { volumen = 1, tono: velocidad = 1 } = {}) {
	if (!ctx || !prefs.efectos) return true;
	const lista = buffers.get(nombre);
	if (!lista?.length) return false;
	const fuente = ctx.createBufferSource();
	fuente.buffer = lista[Math.floor(Math.random() * lista.length)];
	fuente.playbackRate.value = velocidad;
	const g = ctx.createGain();
	g.gain.value = volumen;
	fuente.connect(g).connect(efectos);
	fuente.start();
	return true;
}

let ultimaVibracion = 0;
export function vibrar(ms = 6) {
	if (!prefs.efectos || !navigator.vibrate) return;
	const ahora = performance.now();
	if (ahora - ultimaVibracion < 110) return;
	ultimaVibracion = ahora;
	navigator.vibrate(ms);
}

// ---------- Música ----------
// Cada tema tiene su volumen propio en Web Audio (en iPhone, `audio.volume` no hace nada: sin esto el fundido
// sería un corte). Al cambiar de tema se encadenan: el nuevo entra mientras el anterior se apaga, en FUNDIDO segundos.
const FUNDIDO = 1.6;
const temas = new Map(); // url → { audio, ganancia, volumen, apagando, roto }
let actual = null;
let ritmo = 1;

function tema(url) {
	let t = temas.get(url);
	if (t) return t;
	const audio = new Audio(url);
	audio.loop = true;
	audio.preload = 'auto';
	t = { audio, ganancia: null, volumen: 0.45, apagando: null, roto: false };
	audio.addEventListener('error', () => (t.roto = true), { once: true });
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
		const g = t.ganancia.gain,
			ahora = ctx.currentTime;
		g.cancelScheduledValues(ahora);
		g.setValueAtTime(g.value, ahora);
		g.linearRampToValueAtTime(v, ahora + seg);
		t.audio.volume = 1;
		return;
	}
	clearInterval(t.rampa);
	const desde = t.audio.volume,
		inicio = performance.now();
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
	if (t.roto) return;
	t.volumen = volumen;
	t.audio.muted = !prefs.musica;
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

// 1 = normal; más, más rápido y agudo
export function ritmoMusica(r) {
	ritmo = r;
	if (actual) aplicarRitmo(actual.audio);
}

// Los temas que se estaban apagando se cortan: no siguen sonando en la pausa ni en el fin de la partida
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
	if (ctx?.state === 'suspended') ctx.resume();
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
