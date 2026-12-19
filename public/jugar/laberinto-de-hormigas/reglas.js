// Modelo de El laberinto de las hormigas: laberintos generados con semilla y hormigas guardianas que patrullan.
// Sin DOM: lo usan el juego y los tests (Node). Con la misma semilla y los mismos movimientos sale lo mismo.
import { LABERINTO, JUGADOR, HORMIGAS, VIDAS, INVULNERABLE, PUNTOS_POR_LABERINTO } from './config.js';
import { generadorDeSemilla, entero } from '../comun/azar.js';
import { nuevasVidas, perderVida, sinVidas, vidasPorPuntos } from '../comun/vidas.js';

// Paredes de cada celda, como bits
export const N = 1, E = 2, S = 4, O = 8;
export const DIRECCIONES = {
	arriba: { bit: N, dx: 0, dy: -1, opuesta: S },
	derecha: { bit: E, dx: 1, dy: 0, opuesta: O },
	abajo: { bit: S, dx: 0, dy: 1, opuesta: N },
	izquierda: { bit: O, dx: -1, dy: 0, opuesta: E },
};

/** Laberinto perfecto (un solo camino entre dos celdas) por "backtracking", con la semilla de `rng`. */
export function generarLaberinto(rng, n) {
	const paredes = new Uint8Array(n * n).fill(N | E | S | O);
	const visto = new Uint8Array(n * n);
	const pila = [0];
	visto[0] = 1;
	while (pila.length) {
		const celda = pila[pila.length - 1];
		const x = celda % n, y = Math.floor(celda / n);
		const vecinos = Object.values(DIRECCIONES).filter(({ dx, dy }) => {
			const vx = x + dx, vy = y + dy;
			return vx >= 0 && vy >= 0 && vx < n && vy < n && !visto[vy * n + vx];
		});
		if (!vecinos.length) {
			pila.pop();
			continue;
		}
		const d = vecinos[entero(rng, 0, vecinos.length - 1)];
		const otra = (y + d.dy) * n + x + d.dx;
		paredes[celda] &= ~d.bit;
		paredes[otra] &= ~d.opuesta;
		visto[otra] = 1;
		pila.push(otra);
	}
	return { n, paredes };
}

export const puedePasar = (lab, x, y, dir) => !(lab.paredes[y * lab.n + x] & DIRECCIONES[dir].bit);

/** Distancias (en pasos) desde una celda a todas: sirve para elegir pasillos y para los tests. */
export function distancias(lab, x0, y0) {
	const d = new Int16Array(lab.n * lab.n).fill(-1);
	const cola = [[x0, y0]];
	d[y0 * lab.n + x0] = 0;
	while (cola.length) {
		const [x, y] = cola.shift();
		for (const [nombre, { dx, dy }] of Object.entries(DIRECCIONES)) {
			const i = (y + dy) * lab.n + x + dx;
			if (puedePasar(lab, x, y, nombre) && d[i] < 0) {
				d[i] = d[y * lab.n + x] + 1;
				cola.push([x + dx, y + dy]);
			}
		}
	}
	return d;
}

// Un pasillo para patrullar: una caminata sin volver atrás, lejos de la entrada y de la salida.
// Toca el camino a la salida en una celda como mucho: la hormiga lo cruza pero no lo tapa (en un pasillo no se la
// puede pasar, así que si recorriera un tramo entero del único camino, el laberinto no tendría salida).
function pasillo(e, lab, lejos, deLaSalida) {
	const largoTotal = lejos[lab.n * lab.n - 1];
	const enCamino = (i) => lejos[i] + deLaSalida[i] === largoTotal;
	const permitida = (i) => lejos[i] >= HORMIGAS.lejosDelInicio && deLaSalida[i] >= HORMIGAS.lejosDeLaSalida;
	const delCamino = (lista) => lista.filter((c) => enCamino(c.y * lab.n + c.x)).length;
	// Arranca fuera del camino: una hormiga quieta (pasillo de una celda) nunca lo tapa
	const candidatas = [];
	for (let i = 0; i < lejos.length; i++) if (permitida(i) && !enCamino(i)) candidatas.push(i);
	if (!candidatas.length) return null;
	const inicio = candidatas[entero(e.rng, 0, candidatas.length - 1)];
	const camino = [{ x: inicio % lab.n, y: Math.floor(inicio / lab.n) }];
	const largo = entero(e.rng, HORMIGAS.largoMin, HORMIGAS.largoMax);
	while (camino.length < largo) {
		const { x, y } = camino[camino.length - 1];
		const opciones = Object.entries(DIRECCIONES)
			.filter(([nombre]) => puedePasar(lab, x, y, nombre))
			.map(([, { dx, dy }]) => ({ x: x + dx, y: y + dy }))
			.filter((c) => permitida(c.y * lab.n + c.x) && !camino.some((p) => p.x === c.x && p.y === c.y))
			.filter((c) => delCamino([...camino, c]) <= 1);
		if (!opciones.length) break;
		camino.push(opciones[entero(e.rng, 0, opciones.length - 1)]);
	}
	return camino;
}

function armarNivel(e) {
	const n = Math.min(LABERINTO.maximo, LABERINTO.inicial + (e.nivel - 1) * LABERINTO.crecePorNivel);
	e.lab = generarLaberinto(e.rng, n);
	e.jugador = { x: 0, y: 0 };
	e.salida = { x: n - 1, y: n - 1 };
	const lejos = distancias(e.lab, 0, 0);
	const deLaSalida = distancias(e.lab, n - 1, n - 1);
	e.hormigas = Array.from({ length: Math.min(HORMIGAS.maximo, e.nivel) }, () => pasillo(e, e.lab, lejos, deLaSalida))
		.filter(Boolean)
		.map((camino) => ({ camino, i: 0, sentido: 1, espera: HORMIGAS.paso }));
}

export function nuevoEstado({ semilla }) {
	const e = {
		rng: generadorDeSemilla(semilla),
		t: 0,
		nivel: 1,
		puntos: 0,
		direccion: null,
		espera: 0,
		vidas: nuevasVidas(VIDAS),
		invulnerable: 0,
		terminado: false,
	};
	armarNivel(e);
	return e;
}

export const dondeEsta = (h) => h.camino[h.i];

/** La celda adonde va a ir la hormiga en su próximo paso. */
export function dondeSigue(h) {
	if (h.camino.length < 2) return dondeEsta(h);
	const sentido = h.i + h.sentido < 0 || h.i + h.sentido >= h.camino.length ? -h.sentido : h.sentido;
	return h.camino[h.i + sentido];
}

/** La dirección que se mantiene apretada ('arriba', 'derecha', 'abajo', 'izquierda') o null. */
export function elegirDireccion(e, dir) {
	if (dir === e.direccion) return;
	e.direccion = dir;
	e.espera = 0; // al cambiar de dirección se mueve enseguida
}

function moverJugador(e) {
	const { x, y } = e.jugador;
	if (!puedePasar(e.lab, x, y, e.direccion)) return false;
	const { dx, dy } = DIRECCIONES[e.direccion];
	e.jugador = { x: x + dx, y: y + dy };
	return true;
}

function moverHormiga(h) {
	if (h.camino.length < 2) return;
	if (h.i + h.sentido < 0 || h.i + h.sentido >= h.camino.length) h.sentido *= -1;
	h.i += h.sentido;
}

const misma = (a, b) => a.x === b.x && a.y === b.y;

// Avanza dt segundos. Devuelve lo que pasó: { paso, golpe, salida, vidaExtra, fin }
export function avanzar(e, dt) {
	const pasa = { paso: false, golpe: false, salida: false, vidaExtra: false, fin: false };
	if (e.terminado) return pasa;
	e.t += dt;
	e.invulnerable = Math.max(0, e.invulnerable - dt);

	const antes = e.jugador;
	if (e.direccion) {
		e.espera -= dt;
		if (e.espera <= 0) {
			pasa.paso = moverJugador(e);
			e.espera = JUGADOR.paso;
		}
	}

	if (misma(e.jugador, e.salida)) {
		e.puntos += PUNTOS_POR_LABERINTO;
		if (vidasPorPuntos(e.vidas, e.nivel) > 0) pasa.vidaExtra = true;
		e.nivel++;
		armarNivel(e);
		pasa.salida = true;
		return pasa;
	}

	for (const h of e.hormigas) {
		const antesH = dondeEsta(h);
		h.espera -= dt;
		if (h.espera <= 0) {
			moverHormiga(h);
			h.espera = HORMIGAS.paso;
		}
		// También cuenta cruzarse: los dos cambian de celda en el mismo paso
		const cruce = misma(dondeEsta(h), antes) && misma(antesH, e.jugador);
		if (e.invulnerable <= 0 && (misma(dondeEsta(h), e.jugador) || cruce)) {
			perderVida(e.vidas);
			e.invulnerable = INVULNERABLE;
			e.jugador = { x: 0, y: 0 };
			pasa.golpe = true;
			break;
		}
	}

	if (sinVidas(e.vidas)) {
		e.terminado = true;
		pasa.fin = true;
	}
	return pasa;
}
