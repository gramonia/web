// Números al azar con semilla (mulberry32): rápido, 32 bits, igual en todos los navegadores y en el Worker.
// En el modelo de un juego, nunca Math.random: con la misma semilla tiene que salir lo mismo (tests y ranking).
export const PASO_AZAR = 0x6d2b79f5;

// El número en [0, 1) que corresponde a un estado ya avanzado (sirve para guardar el estado en una partida)
export function mezclar(estado) {
	let t = estado >>> 0;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function generadorDeSemilla(semilla) {
	let a = semilla >>> 0;
	return () => {
		a = (a + PASO_AZAR) >>> 0;
		return mezclar(a);
	};
}

export const entre = (rng, min, max) => min + rng() * (max - min);
export const entero = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
export const elegir = (rng, lista) => lista[Math.floor(rng() * lista.length)];

// Semilla para una partida sin ranking (con ranking, la semilla la da el servidor)
export const semillaNueva = () => ((Date.now() ^ (Math.random() * 0x100000000)) >>> 0) || 1;
