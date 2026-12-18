// Gestos de los arreglos, sin DOM: entrada.js les pasa los puntos del dedo (en coordenadas del objeto) y estos
// deciden si una vuelta cuenta, cuánto se recorrió o cuánto tiempo se mantuvo apretado.
import { contiene } from './formas.js';

const VUELTA = Math.PI * 2;
// Entre dos puntos seguidos, un salto de más de un cuarto de vuelta no cuenta: el dedo pasó lejos o por el centro
const SALTO_MAXIMO = Math.PI / 2;
const REDONDEO = 1e-9;

// Giro alrededor de un centro. Solo cuentan los puntos entre `radioMin` y `radioMax` (ni encima del centro, donde el
// ángulo salta, ni lejos de la pieza).
export function nuevoGiro(centro, { radioMin = 4, radioMax = 60 } = {}) {
	return { cx: centro.x, cy: centro.y, radioMin, radioMax, angulo: null, parcial: 0, vueltas: 0 };
}

// Suma el ángulo recorrido y devuelve cuántas vueltas completas se cerraron con este punto. Vale en los dos
// sentidos; ir y volver no suma.
export function girar(g, x, y) {
	const r = Math.hypot(x - g.cx, y - g.cy);
	if (r < g.radioMin || r > g.radioMax) {
		g.angulo = null;
		return 0;
	}
	const a = Math.atan2(y - g.cy, x - g.cx);
	let nuevas = 0;
	if (g.angulo !== null) {
		let d = a - g.angulo;
		if (d > Math.PI) d -= VUELTA;
		else if (d < -Math.PI) d += VUELTA;
		if (Math.abs(d) <= SALTO_MAXIMO) g.parcial += d;
		while (Math.abs(g.parcial) >= VUELTA - REDONDEO) {
			g.parcial -= Math.sign(g.parcial) * VUELTA;
			nuevas++;
		}
	}
	g.angulo = a;
	g.vueltas += nuevas;
	return nuevas;
}

// Fracción de la vuelta en curso (para dibujar cuánto falta)
export const fraccionDeVuelta = (g) => Math.abs(g.parcial) / VUELTA;

// Mantener apretado: tiempo con el dedo quieto dentro de la forma. Si sale o se corre más de `tolerancia`,
// vuelve a empezar.
export function nuevoApretar(forma, tolerancia = 12) {
	return { forma, tolerancia, desde: null, x: 0, y: 0 };
}

export function apretar(m, x, y, ahora) {
	if (!contiene(m.forma, x, y)) {
		m.desde = null;
		return 0;
	}
	if (m.desde === null || Math.hypot(x - m.x, y - m.y) > m.tolerancia) Object.assign(m, { desde: ahora, x, y });
	return (ahora - m.desde) / 1000;
}

// Una línea dentro de una forma (el pegamento sobre la base): devuelve lo que se recorrió adentro con este punto
export function nuevaLinea(forma) {
	return { forma, largo: 0, ultimo: null, puntos: [] };
}

export function trazar(l, x, y) {
	if (!contiene(l.forma, x, y)) {
		l.ultimo = null;
		return 0;
	}
	const d = l.ultimo ? Math.hypot(x - l.ultimo.x, y - l.ultimo.y) : 0;
	l.largo += d;
	l.ultimo = { x, y };
	l.puntos.push([x, y]);
	return d;
}
