// El laberinto de un nivel, todo de la semilla: la grilla con sus vueltas, la entrada y la salida, las rutas de las
// hormigas y los arbustos. Sin DOM: lo usan el juego, los tests y (con el ranking) el Worker.
//
// Casillas numeradas `i = y * ancho + x`, con y = 0 arriba: la entrada está en la fila de abajo y la salida en la de
// arriba. Cada casilla guarda sus paredes como bits.
import { CASILLA, TOMAS, DIFICULTAD, SEGURO, HORMIGAS } from './config.js';
import { generadorDeSemilla, entero, mezclar } from '../comun/azar.js';

export const N = 1, E = 2, S = 4, O = 8;
export const DIRECCIONES = {
	arriba: { bit: N, dx: 0, dy: -1, opuesta: 'abajo' },
	derecha: { bit: E, dx: 1, dy: 0, opuesta: 'izquierda' },
	abajo: { bit: S, dx: 0, dy: 1, opuesta: 'arriba' },
	izquierda: { bit: O, dx: -1, dy: 0, opuesta: 'derecha' },
};
export const NOMBRES = ['arriba', 'derecha', 'abajo', 'izquierda'];

// Casillas especiales: lo que tiene cada una y qué hace. Para sumar otras (ramas que crujen, migas), una entrada acá
// y lo que hagan en reglas.js.
export const ESPECIALES = {
	arbusto: { esconde: true }, // quieto adentro, no lo ven; una hormiga que lo persigue lo pierde
};

export const filaDe = (nivel) => DIFICULTAD.findLast((f) => nivel >= f.desde);

export const puedePasar = (lab, i, dir) => !(lab.paredes[i] & DIRECCIONES[dir].bit);
export const vecina = (lab, i, dir) => i + DIRECCIONES[dir].dx + DIRECCIONES[dir].dy * lab.ancho;
export const abiertas = (lab, i) => NOMBRES.filter((d) => puedePasar(lab, i, d));
export const esconde = (lab, i) => !!ESPECIALES[lab.casillas[i]]?.esconde;

/** Hacia dónde se va de la casilla `a` a la de al lado `b`. */
export function direccionEntre(lab, a, b) {
	return NOMBRES.find((d) => vecina(lab, a, d) === b && puedePasar(lab, a, d)) ?? null;
}

/** Distancias (en casillas) desde `i0` a todas; -1 si no se llega. `evitar(i)`: casillas por las que no pasa. */
export function distancias(lab, i0, evitar = null) {
	const d = new Int16Array(lab.ancho * lab.alto).fill(-1);
	const cola = [i0];
	d[i0] = 0;
	for (let k = 0; k < cola.length; k++) {
		const i = cola[k];
		for (const dir of NOMBRES) {
			if (!puedePasar(lab, i, dir)) continue;
			const j = vecina(lab, i, dir);
			if (d[j] >= 0 || (evitar && evitar(j))) continue;
			d[j] = d[i] + 1;
			cola.push(j);
		}
	}
	return d;
}

/** Las casillas que ve una hormiga desde `i` mirando a `dir`: la suya y hasta `n` más, hasta la primera pared. */
export function vista(lab, i, dir, n) {
	const celdas = [i];
	for (let k = 0; k < n && dir && puedePasar(lab, i, dir); k++) {
		i = vecina(lab, i, dir);
		celdas.push(i);
	}
	return celdas;
}

function mezclarLista(rng, lista) {
	for (let k = lista.length - 1; k > 0; k--) {
		const j = entero(rng, 0, k);
		const t = lista[k];
		lista[k] = lista[j];
		lista[j] = t;
	}
	return lista;
}

// Laberinto perfecto por "backtracking" y después, para que nunca haya un camino único, se abre `lazos` de las paredes
// de adentro que quedaron. `arbol` guarda las paredes de antes (sirve para armar rutas en lazo).
// Escrita con cuentas planas (sin listas ni funciones por casilla): el Worker la corre por cada laberinto de una partida
// del ranking. Saca del azar exactamente lo mismo, en el mismo orden, que con NOMBRES.
function generarGrilla(rng, ancho, alto, lazos) {
	const n = ancho * alto;
	const lab = { ancho, alto, paredes: new Uint8Array(n).fill(N | E | S | O), casillas: new Array(n).fill(null) };
	const { paredes } = lab;
	// En el orden de NOMBRES: arriba, derecha, abajo, izquierda
	const BITS = [N, E, S, O], OPUESTOS = [S, O, N, E], PASO = [-ancho, 1, ancho, -1];
	const visto = new Uint8Array(n);
	const pila = new Int32Array(n);
	const opciones = new Int8Array(4);
	let tope = 0;
	pila[tope++] = entero(rng, 0, n - 1);
	visto[pila[0]] = 1;
	while (tope) {
		const i = pila[tope - 1];
		const x = i % ancho, y = (i - x) / ancho;
		let k = 0;
		if (y > 0 && !visto[i - ancho]) opciones[k++] = 0;
		if (x < ancho - 1 && !visto[i + 1]) opciones[k++] = 1;
		if (y < alto - 1 && !visto[i + ancho]) opciones[k++] = 2;
		if (x > 0 && !visto[i - 1]) opciones[k++] = 3;
		if (!k) {
			tope--;
			continue;
		}
		const d = opciones[entero(rng, 0, k - 1)];
		const j = i + PASO[d];
		paredes[i] &= ~BITS[d];
		paredes[j] &= ~OPUESTOS[d];
		visto[j] = 1;
		pila[tope++] = j;
	}
	lab.arbol = { ...lab, paredes: paredes.slice() };
	// Paredes de adentro que quedaron, como [casilla, 1 = derecha | 2 = abajo]
	const cerradas = [];
	for (let i = 0; i < n; i++) {
		const x = i % ancho;
		if (x < ancho - 1 && paredes[i] & E) cerradas.push(i * 4 + 1);
		if (i + ancho < n && paredes[i] & S) cerradas.push(i * 4 + 2);
	}
	mezclarLista(rng, cerradas);
	lab.lazos = cerradas.slice(0, Math.round(cerradas.length * lazos)).map((c) => {
		const i = c >> 2, d = c & 3, j = i + PASO[d];
		paredes[i] &= ~BITS[d];
		paredes[j] &= ~OPUESTOS[d];
		return [i, j];
	});
	return lab;
}

// El camino de `a` a `b` por el laberinto sin las vueltas (único): con la pared abierta entre los dos, es un lazo
function caminoEnElArbol(lab, a, b) {
	const d = distancias(lab.arbol, b);
	const camino = [a];
	while (camino[camino.length - 1] !== b) {
		const i = camino[camino.length - 1];
		const dir = NOMBRES.find((x) => puedePasar(lab.arbol, i, x) && d[vecina(lab, i, x)] === d[i] - 1);
		camino.push(vecina(lab, i, dir));
	}
	return camino;
}

// Lo más que puede llegar a ver una hormiga desde su ruta: desde cada casilla, para los cuatro lados
function vigiladas(lab, ciclo, n) {
	const s = new Set();
	for (const i of ciclo) for (const d of NOMBRES) for (const j of vista(lab, i, d, n)) s.add(j);
	return s;
}

// Una ruta de patrulla, como ciclo: la hormiga va de cada casilla a la siguiente y de la última vuelve a la primera.
// En lazo (por una de las paredes que se abrieron) o de ida y vuelta por un pasillo. Una sola casilla: no se mueve.
function nuevaRuta(rng, lab, fila, libre, enLazo) {
	const [min, max] = fila.ruta;
	if (enLazo) {
		const lazos = lab.lazos
			.map(([a, b]) => caminoEnElArbol(lab, a, b))
			.filter((c) => c.length >= Math.max(4, min) && c.length <= max && c.every(libre));
		if (lazos.length) return lazos[entero(rng, 0, lazos.length - 1)];
	}
	const candidatas = [];
	// La que no se mueve, donde tenga para dónde mirar (no en un callejón)
	for (let i = 0; i < lab.ancho * lab.alto; i++) if (libre(i) && (max > 1 || abiertas(lab, i).length > 1)) candidatas.push(i);
	if (!candidatas.length) return null;
	const camino = [candidatas[entero(rng, 0, candidatas.length - 1)]];
	const largo = entero(rng, min, max);
	while (camino.length < largo) {
		const i = camino[camino.length - 1];
		const opciones = abiertas(lab, i).map((d) => vecina(lab, i, d)).filter((j) => libre(j) && !camino.includes(j));
		if (!opciones.length) break;
		camino.push(opciones[entero(rng, 0, opciones.length - 1)]);
	}
	if (camino.length < min) return null;
	return [...camino, ...camino.slice(1, -1).reverse()];
}

function nuevaHormiga(rng, fila, ciclo) {
	return {
		ciclo,
		vision: entero(rng, ...fila.vision),
		fase: entero(rng, 0, ciclo.length * CASILLA - 1),
		patrulla: fila.patrulla,
		persigue: fila.persigue,
		memoria: fila.memoria,
		guardia: ciclo.length === 1,
	};
}

/**
 * Dónde está una hormiga de patrulla que lleva `recorrido` unidades de su ruta (desde la primera casilla) y `giros`
 * pasos (la que no se mueve mira para otro lado cada HORMIGAS.giroGuardia).
 */
export function enRuta(lab, h, recorrido, giros) {
	const k = Math.floor(recorrido / CASILLA) % h.ciclo.length;
	const desde = h.ciclo[k];
	if (h.guardia) {
		const lados = abiertas(lab, desde);
		return { desde, hacia: desde, avance: 0, mira: lados[Math.floor(giros / HORMIGAS.giroGuardia) % lados.length] };
	}
	const hacia = h.ciclo[(k + 1) % h.ciclo.length];
	return { desde, hacia, avance: recorrido % CASILLA, mira: direccionEntre(lab, desde, hacia) };
}

/** Dónde está una hormiga `pasos` después de empezar el laberinto, si nadie la interrumpió. */
export const enPatrulla = (lab, h, pasos) => enRuta(lab, h, (h.fase + pasos * h.patrulla) % (h.ciclo.length * CASILLA), pasos);

export const celdaDe = (p) => (p.avance * 2 < CASILLA ? p.desde : p.hacia);

/**
 * Un camino desde la entrada hasta la salida sin que lo vea ni lo toque ninguna hormiga, con las hormigas patrullando
 * (como juegan si no lo ven nunca). Va de a una casilla por "turno" (lo que tarda Tomás en cruzarla) y en cada turno
 * avanza o espera. Esperar quieto en un arbusto lo esconde. Devuelve las órdenes de cada turno (una dirección o
 * 'parar') o null si no hay.
 */
export function caminoSigiloso(lab, hormigas, maxTurnos = 4 * lab.ancho * lab.alto) {
	const turno = CASILLA / TOMAS.velocidad;
	const mitad = Math.ceil(CASILLA / 2 / TOMAS.velocidad); // desde este paso del turno, ya está en la casilla de destino
	const total = lab.ancho * lab.alto;
	let alcanza = new Uint8Array(total);
	alcanza[lab.entrada] = 1;
	const desdeDonde = [];
	for (let t = 0; t < maxTurnos; t++) {
		// Lo que ven y ocupan las hormigas en la primera y en la segunda mitad del turno
		const ve1 = new Uint8Array(total), ve2 = new Uint8Array(total), ocupa = new Uint8Array(total);
		for (let p = 1; p <= turno; p++) {
			const ve = p < mitad ? ve1 : ve2;
			for (const h of hormigas) {
				const e = enPatrulla(lab, h, t * turno + p);
				for (const i of vista(lab, celdaDe(e), e.mira, h.vision)) ve[i] = 1;
				ocupa[e.desde] = ocupa[e.hacia] = 1;
			}
		}
		const sigue = new Uint8Array(total);
		const anterior = new Int32Array(total).fill(-1);
		for (let a = 0; a < total; a++) {
			if (!alcanza[a] || ocupa[a]) continue;
			if (esconde(lab, a) || (!ve1[a] && !ve2[a])) {
				sigue[a] = 1;
				anterior[a] = a;
			}
			for (const d of abiertas(lab, a)) {
				const b = vecina(lab, a, d);
				if (ocupa[b] || ve1[a] || ve2[b]) continue;
				sigue[b] = 1;
				anterior[b] = a;
			}
		}
		desdeDonde.push(anterior);
		alcanza = sigue;
		if (alcanza[lab.salida]) {
			const ordenes = [];
			for (let k = desdeDonde.length - 1, i = lab.salida; k >= 0; k--) {
				const a = desdeDonde[k][i];
				ordenes.unshift(a === i ? 'parar' : direccionEntre(lab, a, i));
				i = a;
			}
			return ordenes;
		}
	}
	return null;
}

/** Semilla de cada laberinto de una partida (el 0, el 1…). */
export const semillaDeNivel = (semilla, nivel) => Math.floor(mezclar((semilla + Math.imul(nivel + 1, 0x9e3779b9)) >>> 0) * 4294967296) >>> 0 || 1;

// Cada tantos intentos sin camino para pasar sin ser visto, una hormiga menos
const INTENTOS_POR_HORMIGA = 6;
// Rutas que prueba por hormiga hasta encontrar una que no vea el principio
const RUTAS_POR_HORMIGA = 12;

/**
 * Las paredes, la entrada y la salida del laberinto `nivel` con la semilla: lo primero que sale de ella, antes de
 * las hormigas y los arbustos. Es lo único que necesita el Worker para verificar el camino de Tomás (armar el resto
 * es mucho más caro). Devuelve también `rng`, para seguir armando el resto igual que `armarLaberinto`.
 */
export function armarGrilla(semilla, nivel) {
	const rng = generadorDeSemilla(semilla);
	const fila = filaDe(nivel);
	const lab = generarGrilla(rng, fila.ancho, fila.alto, fila.lazos);
	const { ancho, alto } = lab;
	const xEntrada = entero(rng, 0, ancho - 1);
	const lejos = Array.from({ length: ancho }, (_, x) => x).filter((x) => Math.abs(x - xEntrada) >= Math.floor(ancho / 3));
	lab.entrada = (alto - 1) * ancho + xEntrada;
	lab.salida = lejos[entero(rng, 0, lejos.length - 1)];
	lab.nivel = nivel;
	return { lab, rng, fila };
}

/**
 * El laberinto `nivel` (de la tabla DIFICULTAD) con la semilla. Las hormigas no ven ni pisan el principio y no
 * patrullan pegadas a la salida; los arbustos van al lado de sus rutas. Si no hay un camino para pasar sin que lo
 * vean (`caminoSigiloso`), prueba otras rutas, y cada tantos intentos, una hormiga menos.
 */
export function armarLaberinto(semilla, nivel) {
	const { lab, rng, fila } = armarGrilla(semilla, nivel);
	const deLaEntrada = distancias(lab, lab.entrada);
	const deLaSalida = distancias(lab, lab.salida);
	const segura = (i) => deLaEntrada[i] <= SEGURO.entrada;
	const cantidad = entero(rng, ...fila.hormigas);
	for (let intento = 0; ; intento++) {
		lab.casillas.fill(null);
		const cuantas = Math.max(0, cantidad - Math.floor(intento / INTENTOS_POR_HORMIGA));
		const hormigas = [];
		const usadas = new Set();
		const libre = (i) => !segura(i) && deLaSalida[i] >= SEGURO.salida && !usadas.has(i);
		for (let k = 0; k < cuantas * RUTAS_POR_HORMIGA && hormigas.length < cuantas; k++) {
			const ciclo = nuevaRuta(rng, lab, fila, libre, rng() < 0.5);
			if (!ciclo) continue;
			const h = nuevaHormiga(rng, fila, ciclo);
			if ([...vigiladas(lab, ciclo, h.vision)].some(segura)) continue;
			ciclo.forEach((i) => usadas.add(i));
			hormigas.push(h);
		}
		ponerArbustos(rng, lab, fila, usadas, deLaEntrada, deLaSalida);
		if (!hormigas.length || caminoSigiloso(lab, hormigas)) {
			lab.hormigas = hormigas;
			lab.intentos = intento + 1;
			return lab;
		}
	}
}

// Los arbustos, en casillas de pasillo al lado de las rutas (desde ahí se las deja pasar): nunca sobre una ruta, ni
// en la entrada ni en la salida
function ponerArbustos(rng, lab, fila, rutas, deLaEntrada, deLaSalida) {
	const cuantos = entero(rng, ...fila.arbustos);
	if (!cuantos) return;
	const sirve = (i) => !rutas.has(i) && deLaEntrada[i] > 1 && deLaSalida[i] > 1;
	const cerca = new Set();
	for (const i of rutas) for (const d of abiertas(lab, i)) if (sirve(vecina(lab, i, d))) cerca.add(vecina(lab, i, d));
	const lejos = [];
	for (let i = 0; i < lab.ancho * lab.alto; i++) if (sirve(i) && !cerca.has(i)) lejos.push(i);
	const opciones = [...mezclarLista(rng, [...cerca].sort((a, b) => a - b)), ...mezclarLista(rng, lejos)];
	for (const i of opciones.slice(0, cuantos)) lab.casillas[i] = 'arbusto';
}
