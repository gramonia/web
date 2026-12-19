// Sonidos de Caperucita: tonos simples, sin archivos, y la música de cada tramo.
// El motor (AudioContext, silencio, música con fundido) es el común: ../comun/sonido.js.
import { configurarSonido, activarAudio, estaSilenciado, alternarSilencio, tono, melodia } from '../comun/sonido.js';
import { leerSilencio, guardarSilencio } from './guardado.js';

const silencioGuardado = leerSilencio();
configurarSonido({
	preferencias: { efectos: !silencioGuardado, musica: !silencioGuardado },
	volumen: 0.5,
	alCambiar: ({ efectos }) => guardarSilencio(!efectos),
});

export { activarAudio, estaSilenciado, alternarSilencio };
export { tocarMusica, ritmoMusica, pausarMusica, seguirMusica, pararMusica } from '../comun/sonido.js';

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
