// Pasa los sonidos grabados de temp/sonidos/ a los del Taller de Keimy (public/jugar/keimy/sonidos/).
//
//   node scripts/sonidos-keimy.mjs [nombre…]   (sin nombres, todos los de GRABACIONES)
//
// Se corre a mano cuando cambia una grabación, no en el build. Necesita ffmpeg instalado. Cada grabación trae varios
// golpes seguidos (una tecla apretada varias veces): se corta cada golpe donde termina el silencio anterior (los muy
// bajos son ruido y se descartan), se nivela y se guarda en mono como <nombre>_1.mp3 … _4.mp3 (el juego elige uno al azar cada vez).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const origen = path.join(raiz, 'temp/sonidos');
const destino = path.join(raiz, 'public/jugar/keimy/sonidos');

// Cuánto dura cada golpe recortado (en segundos)
const GRABACIONES = {
	tecla_chica: 0.3,
	tecla_media_blanca: 0.35,
	tecla_media_rosa: 0.35,
	tecla_grande: 0.4,
	tecla_enter: 0.4,
	poner_tecla: 0.4,
	sacar_pieza: 0.4,
};
const VERSIONES = 4;
// Dos comienzos más cerca que esto son el mismo golpe (al apretar y al soltar la tecla)
const MISMO_GOLPE = 0.25;
const SILENCIO = { ruido: '-35dB', minimo: 0.08 };
const PICO = -3;
// Un golpe más bajo que esto respecto del más fuerte de la grabación es ruido o la cola del anterior (en dB)
const RUIDO = 12;

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { stdio: 'ignore' });
// Los análisis de ffmpeg (silencios, volumen) salen por stderr
const analizar = (...args) => spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;

function golpes(archivo) {
	const texto = analizar('-i', archivo, '-af', `silencedetect=noise=${SILENCIO.ruido}:d=${SILENCIO.minimo}`);
	const comienzos = [...texto.matchAll(/silence_end: ([0-9.]+)/g)].map((m) => Number(m[1]));
	const primero = texto.match(/silence_start: ([0-9.]+)/);
	if (!primero || Number(primero[1]) > 0.02) comienzos.unshift(0);
	const lista = [];
	for (const t of comienzos.sort((a, b) => a - b)) if (!lista.length || t - lista.at(-1) > MISMO_GOLPE) lista.push(t);
	return lista;
}

function picoDe(archivo, desde, dura) {
	const texto = analizar('-ss', String(desde), '-t', String(dura), '-i', archivo, '-af', 'volumedetect');
	return Number(texto.match(/max_volume: (-?[0-9.]+) dB/)?.[1] ?? 0);
}

const pedidos = process.argv.slice(2);
for (const [nombre, dura] of Object.entries(GRABACIONES)) {
	if (pedidos.length && !pedidos.includes(nombre)) continue;
	const archivo = path.join(origen, `${nombre}.m4a`);
	if (!existsSync(archivo)) {
		console.log(`✘ falta temp/sonidos/${nombre}.m4a: queda lo que había`);
		continue;
	}
	for (let i = 1; i <= VERSIONES; i++) rmSync(path.join(destino, `${nombre}_${i}.mp3`), { force: true });
	const medidos = golpes(archivo).map((t) => ({ desde: Math.max(0, t - 0.015), pico: picoDe(archivo, Math.max(0, t - 0.015), dura) }));
	const fuerte = Math.max(...medidos.map((g) => g.pico));
	const lista = medidos.filter((g) => g.pico >= fuerte - RUIDO).slice(0, VERSIONES);
	lista.forEach(({ desde, pico }, i) => {
		const ganancia = PICO - pico;
		const salida = path.join(destino, `${nombre}_${i + 1}.mp3`);
		ffmpeg('-y', '-ss', String(desde), '-t', String(dura), '-i', archivo, '-af', `volume=${ganancia.toFixed(1)}dB,afade=t=in:d=0.005,afade=t=out:st=${dura - 0.08}:d=0.08`, '-ac', '1', '-ar', '44100', '-b:a', '48k', salida);
	});
	console.log(`${nombre}: ${lista.length} golpes (${lista.map((g) => g.desde.toFixed(2)).join(', ')} s)`);
}
