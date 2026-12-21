// Modelo de Tomás y el Laberinto del Bosque: Tomás cruza laberintos sin que lo vean las hormigas que patrullan. Sin
// DOM: lo usan el juego, los tests y (con el ranking) el Worker. Avanza de a un paso fijo (`avanzar(e)`) y solo
// recibe `controlar(e, orden)`: con la misma semilla y las mismas órdenes en los mismos pasos sale siempre lo mismo.
//
// Dos modos: 'infinito' (un laberinto tras otro, cada vez más difícil, hasta la tercera atrapada) y 'dia' (un solo
// laberinto difícil, igual para todos ese día; se compite por tiempo).
import { CASILLA, TOMAS, HORMIGAS, ATRAPADA, ATRAPADAS, NIVEL_DEL_DIA, HUSO_ARGENTINA, PASOS_POR_SEGUNDO } from './config.js';
import { armarLaberinto, semillaDeNivel, enRuta, celdaDe, vista, distancias, puedePasar, vecina, abiertas, esconde, direccionEntre, DIRECCIONES } from './laberinto.js';

export { celdaDe };

/** La fecha ('AAAA-MM-DD') en Argentina en el instante `ms`. */
export const fechaArgentina = (ms) => new Date(ms + HUSO_ARGENTINA * 3600000).toISOString().slice(0, 10);

/** La semilla del laberinto del día: la misma para todos, sale de la fecha (FNV-1a). */
export function semillaDelDia(fecha) {
	let h = 0x811c9dc5;
	for (const c of `laberinto-del-dia:${fecha}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
	return h >>> 0 || 1;
}

/** `lab`: un laberinto ya armado (para los tests); si no, sale de la semilla (o de la fecha, en el del día). */
export function nuevoEstado({ modo = 'infinito', semilla = 1, fecha = null, lab = null }) {
	const e = {
		modo,
		semilla: modo === 'dia' ? semillaDelDia(fecha) : semilla,
		fecha,
		nivel: modo === 'dia' ? NIVEL_DEL_DIA : 0,
		pasados: 0,
		atrapadas: 0,
		pasos: 0,
		terminado: false,
		ganado: false,
	};
	if (lab) {
		e.lab = lab;
		volverAlInicio(e);
	} else empezarLaberinto(e);
	return e;
}

/** Pasa al laberinto `nivel` del infinito (solo para probar, con ?debug=1). */
export function irAlLaberinto(e, nivel) {
	e.nivel = nivel;
	empezarLaberinto(e);
}

function empezarLaberinto(e) {
	e.lab = armarLaberinto(e.modo === 'dia' ? e.semilla : semillaDeNivel(e.semilla, e.nivel), e.nivel);
	volverAlInicio(e);
}

// Al empezar y después de cada atrapada: Tomás en la entrada y las hormigas en sus rutas, como al principio
function volverAlInicio(e) {
	const { lab } = e;
	e.pasosLab = 0;
	e.atrapada = 0;
	e.tomas = { desde: lab.entrada, hacia: lab.entrada, avance: 0, dir: null, mira: 'arriba', orden: null, llego: false };
	e.hormigas = lab.hormigas.map((r) => ({ r, estado: 'patrulla', recorrido: r.fase, giros: 0, espera: 0, memoria: 0, ultima: -1, vuelta: -1, mapa: null, ...enRuta(lab, r, r.fase, 0) }));
}

/** La orden de quien juega: una dirección ('arriba', 'derecha', 'abajo', 'izquierda') o 'parar'. */
export function controlar(e, orden) {
	e.tomas.orden = orden;
}

/** La posición en casillas (x, y con decimales) de Tomás o de una hormiga. */
export function posicion(lab, p) {
	const f = p.avance / CASILLA;
	const xa = p.desde % lab.ancho, ya = Math.floor(p.desde / lab.ancho);
	const xb = p.hacia % lab.ancho, yb = Math.floor(p.hacia / lab.ancho);
	return { x: xa + (xb - xa) * f, y: ya + (yb - ya) * f };
}

/** Tomás quieto en un arbusto: no lo ve nadie. */
export const escondido = (e) => e.tomas.dir === null && e.tomas.avance === 0 && esconde(e.lab, e.tomas.desde);

/** Lo que ve una hormiga ahora (para dibujar su vista en el piso). */
export const vistaDe = (e, h) => vista(e.lab, celdaDe(h), h.mira, h.r.vision);

export const segundos = (e) => e.pasos / PASOS_POR_SEGUNDO;

// Tomás camina como en los juegos de laberinto: sigue para su lado hasta una pared. Una orden para un costado queda
// anotada y se cumple en la primera casilla donde se pueda; para atrás, enseguida; 'parar', en la próxima casilla.
// Al llegar a un arbusto se frena solo (para esconderse), salvo que ya tenga anotado para dónde seguir.
function moverTomas(e) {
	const t = e.tomas, lab = e.lab;
	if (t.avance === 0) {
		if (t.orden === 'parar') {
			t.dir = null;
			t.orden = null;
		} else if (t.orden && puedePasar(lab, t.desde, t.orden)) {
			t.dir = t.orden;
			t.orden = null;
		} else if (t.llego && esconde(lab, t.desde)) t.dir = null;
		else if (t.dir && !puedePasar(lab, t.desde, t.dir)) t.dir = null;
		t.llego = false;
		if (!t.dir) return false;
		t.hacia = vecina(lab, t.desde, t.dir);
		t.mira = t.dir;
	} else if (t.orden && t.orden === DIRECCIONES[t.dir].opuesta) {
		[t.desde, t.hacia] = [t.hacia, t.desde];
		t.avance = CASILLA - t.avance;
		t.dir = t.mira = t.orden;
		t.orden = null;
	}
	t.avance += TOMAS.velocidad;
	if (t.avance >= CASILLA) {
		t.desde = t.hacia;
		t.avance = 0;
		t.llego = true;
		return true;
	}
	return false;
}

// Una hormiga que va por su cuenta (persiguiendo, buscando o volviendo a su ruta) hacia la casilla `objetivo`, por
// el camino más corto. Devuelve true cuando está parada en el objetivo.
function irHacia(e, h, objetivo, velocidad, evitarArbustos = false) {
	const lab = e.lab;
	if (!h.mapa || h.mapa.objetivo !== objetivo) {
		let d = distancias(lab, objetivo, evitarArbustos ? (i) => esconde(lab, i) : null);
		if (d[h.desde] < 0 || (h.avance && d[h.hacia] < 0)) d = distancias(lab, objetivo);
		h.mapa = { objetivo, d };
	}
	const { d } = h.mapa;
	if (h.avance === 0) {
		if (h.desde === objetivo) return true;
		const dir = abiertas(lab, h.desde).find((x) => d[vecina(lab, h.desde, x)] === d[h.desde] - 1 && d[h.desde] > 0);
		if (!dir) return true;
		h.hacia = vecina(lab, h.desde, dir);
		h.mira = dir;
	} else if (d[h.desde] >= 0 && d[h.desde] < d[h.hacia]) {
		[h.desde, h.hacia] = [h.hacia, h.desde];
		h.avance = CASILLA - h.avance;
		h.mira = direccionEntre(lab, h.desde, h.hacia);
	}
	h.avance = Math.min(CASILLA, h.avance + velocidad);
	if (h.avance === CASILLA) {
		h.desde = h.hacia;
		h.avance = 0;
	}
	return false;
}

// Termina de cruzar la casilla en la que está, si estaba cruzando una; si iba a un arbusto, vuelve para atrás (no
// entra donde se escondió Tomás)
function terminarDeCruzar(e, h, velocidad) {
	if (h.avance === 0) return true;
	return irHacia(e, h, esconde(e.lab, h.hacia) ? h.desde : h.hacia, velocidad);
}

function moverHormiga(e, h) {
	const { lab } = e, r = h.r;
	switch (h.estado) {
		case 'patrulla':
			h.giros++;
			h.recorrido = (h.recorrido + r.patrulla) % (r.ciclo.length * CASILLA);
			Object.assign(h, enRuta(lab, r, h.recorrido, h.giros));
			break;
		case 'alerta':
			if (--h.espera <= 0) {
				h.estado = 'persigue';
				h.memoria = r.memoria;
			}
			break;
		case 'persigue':
			// Mientras se acuerda, lo sigue aunque no lo vea; después va hasta donde lo vio por última vez
			if (--h.memoria > 0) h.ultima = celdaDe(e.tomas);
			if (irHacia(e, h, h.ultima, r.persigue) && h.memoria <= 0) empezarABuscar(h);
			break;
		case 'busca':
			if (!terminarDeCruzar(e, h, r.persigue)) break;
			if (--h.espera <= 0) {
				volverALaRuta(e, h);
				break;
			}
			if (h.espera % HORMIGAS.giroBusca === 0) {
				const lados = abiertas(lab, h.desde);
				h.mira = lados[(lados.indexOf(h.mira) + 1) % lados.length];
			}
			break;
		case 'vuelve':
			if (irHacia(e, h, r.ciclo[h.vuelta], r.patrulla, true)) {
				h.estado = 'patrulla';
				h.recorrido = h.vuelta * CASILLA;
				Object.assign(h, enRuta(lab, r, h.recorrido, h.giros));
			}
			break;
	}
}

function empezarABuscar(h) {
	h.estado = 'busca';
	h.espera = HORMIGAS.busca;
}

// Vuelve a la casilla más cercana de su ruta, sin pasar por los arbustos (ahí puede estar Tomás escondido)
function volverALaRuta(e, h) {
	const d = distancias(e.lab, h.desde, (i) => esconde(e.lab, i));
	let mejor = 0;
	h.r.ciclo.forEach((i, k) => {
		if (d[i] >= 0 && (d[h.r.ciclo[mejor]] < 0 || d[i] < d[h.r.ciclo[mejor]])) mejor = k;
	});
	h.estado = 'vuelve';
	h.vuelta = mejor;
}

function atrapar(e, pasa) {
	e.atrapadas++;
	pasa.atrapado = true;
	if (e.modo === 'infinito' && e.atrapadas >= ATRAPADAS) {
		e.terminado = true;
		pasa.fin = true;
		return;
	}
	e.atrapada = ATRAPADA.pasos;
}

/**
 * Avanza un paso. Devuelve lo que pasó: { llega (la casilla a la que llegó Tomás, o -1), visto (hormigas que lo
 * vieron recién), pierde (las que lo perdieron por un arbusto), atrapado, salida, fin }.
 */
export function avanzar(e) {
	const pasa = { llega: -1, visto: [], pierde: [], atrapado: false, salida: false, fin: false };
	if (e.terminado) return pasa;
	e.pasos++;
	// Atrapado: todo quieto un momento (el reloj sigue) y después de vuelta al inicio
	if (e.atrapada > 0) {
		if (--e.atrapada === 0) volverAlInicio(e);
		return pasa;
	}
	e.pasosLab++;
	const { lab, tomas } = e;
	if (moverTomas(e)) pasa.llega = tomas.desde;
	if (tomas.desde === lab.salida && tomas.avance === 0) {
		e.pasados++;
		pasa.salida = true;
		if (e.modo === 'dia') {
			e.terminado = e.ganado = true;
			pasa.fin = true;
		} else {
			e.nivel++;
			empezarLaberinto(e);
		}
		return pasa;
	}
	for (const h of e.hormigas) moverHormiga(e, h);

	const pt = posicion(lab, tomas);
	for (const h of e.hormigas) {
		const ph = posicion(lab, h);
		if (Math.abs(ph.x - pt.x) + Math.abs(ph.y - pt.y) < HORMIGAS.atrapa) {
			atrapar(e, pasa);
			return pasa;
		}
	}

	const celda = celdaDe(tomas);
	const enArbusto = esconde(lab, celda);
	const oculto = escondido(e);
	for (const h of e.hormigas) {
		if (h.estado === 'persigue' && enArbusto) {
			empezarABuscar(h);
			pasa.pierde.push(h);
		} else if (h.estado === 'persigue') {
			if (vistaDe(e, h).includes(celda)) {
				h.memoria = h.r.memoria;
				h.ultima = celda;
			}
		} else if (h.estado !== 'alerta' && !oculto && vistaDe(e, h).includes(celda)) {
			h.estado = 'alerta';
			h.espera = HORMIGAS.alerta;
			h.ultima = celda;
			pasa.visto.push(h);
		}
	}
	return pasa;
}
