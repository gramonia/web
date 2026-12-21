// Tests del modelo de Tomás y el Laberinto del Bosque (public/jugar/laberinto-de-hormigas/: laberinto.js y reglas.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, posicion, escondido, segundos, fechaArgentina, semillaDelDia } from '../public/jugar/laberinto-de-hormigas/reglas.js';
import { armarLaberinto, semillaDeNivel, caminoSigiloso, enPatrulla, celdaDe, vista, distancias, puedePasar, vecina, filaDe, direccionEntre, NOMBRES, DIRECCIONES, N, E, S, O } from '../public/jugar/laberinto-de-hormigas/laberinto.js';
import { CASILLA, TOMAS, DIFICULTAD, HORMIGAS, ATRAPADA, ATRAPADAS, SEGURO, NIVEL_DEL_DIA } from '../public/jugar/laberinto-de-hormigas/config.js';

const TURNO = CASILLA / TOMAS.velocidad; // pasos que tarda Tomás en cruzar una casilla

// Un laberinto a mano: `ancho` × `alto` con todas las paredes de adentro cerradas, salvo los pasos de `abiertos`
// ([casilla, dirección]). Sin hormigas ni arbustos (se agregan en cada test).
function aMano(ancho, alto, abiertos, { entrada = 0, salida = ancho * alto - 1 } = {}) {
	const lab = { ancho, alto, paredes: new Uint8Array(ancho * alto).fill(N | E | S | O), casillas: new Array(ancho * alto).fill(null), entrada, salida, hormigas: [] };
	for (const [i, d] of abiertos) {
		lab.paredes[i] &= ~DIRECCIONES[d].bit;
		lab.paredes[vecina(lab, i, d)] &= ~DIRECCIONES[DIRECCIONES[d].opuesta].bit;
	}
	return lab;
}
// Un pasillo de izquierda a derecha
const pasillo = (largo, opciones) => aMano(largo, 1, Array.from({ length: largo - 1 }, (_, i) => [i, 'derecha']), opciones);
const hormiga = (ciclo, extra = {}) => ({ ciclo, vision: 3, fase: 0, patrulla: 4, persigue: 5, memoria: 60, guardia: ciclo.length === 1, ...extra });

function correr(e, pasos, alPaso = () => {}) {
	const visto = [], pierde = [];
	let atrapado = 0;
	for (let k = 0; k < pasos && !e.terminado; k++) {
		const pasa = avanzar(e);
		visto.push(...pasa.visto);
		pierde.push(...pasa.pierde);
		if (pasa.atrapado) atrapado++;
		alPaso(pasa, k);
	}
	return { visto, pierde, atrapado };
}

// Juega un laberinto con las órdenes de caminoSigiloso (una por turno), como un jugador que conoce las patrullas
function seguirPlan(e, ordenes) {
	let vistos = 0, atrapado = false;
	for (const orden of ordenes) {
		controlar(e, orden);
		for (let p = 0; p < TURNO; p++) {
			const pasa = avanzar(e);
			vistos += pasa.visto.length;
			atrapado ||= pasa.atrapado;
			if (pasa.salida) return { vistos, atrapado, salio: true };
		}
	}
	return { vistos, atrapado, salio: false };
}

test('la tabla de dificultad: Tomás es el más rápido y las casillas se cruzan en pasos enteros', () => {
	assert.equal(CASILLA % TOMAS.velocidad, 0);
	for (const f of DIFICULTAD) {
		assert.ok(f.patrulla < f.persigue && f.persigue < TOMAS.velocidad, `fila ${f.desde}`);
		assert.ok(f.hormigas[0] <= f.hormigas[1] && f.vision[0] <= f.vision[1] && f.arbustos[0] <= f.arbustos[1]);
	}
	assert.equal(filaDe(0).ancho, 5);
	assert.equal(filaDe(2).ancho, 7);
	assert.equal(filaDe(5).ancho, 9);
	assert.equal(filaDe(30).ancho, 15);
});

test('con la misma semilla sale el mismo laberinto', () => {
	for (const nivel of [0, 4, 12]) {
		const a = armarLaberinto(semillaDeNivel(7, nivel), nivel), b = armarLaberinto(semillaDeNivel(7, nivel), nivel);
		assert.deepEqual(a.paredes, b.paredes);
		assert.deepEqual(a.casillas, b.casillas);
		assert.deepEqual(a.hormigas, b.hormigas);
		assert.notDeepEqual(armarLaberinto(semillaDeNivel(8, nivel), nivel).paredes, a.paredes);
	}
});

test('el laberinto tiene vueltas, se llega a todos lados, y la entrada está abajo y la salida arriba', () => {
	for (const nivel of [0, 1, 3, 6, 11, 15]) {
		for (let s = 1; s <= 20; s++) {
			const lab = armarLaberinto(semillaDeNivel(s, nivel), nivel);
			const { ancho, alto } = lab;
			assert.ok(distancias(lab, lab.entrada).every((d) => d >= 0), 'hay casillas sin llegar');
			let pasos = 0;
			for (let i = 0; i < ancho * alto; i++) {
				for (const d of NOMBRES) {
					if (!puedePasar(lab, i, d)) continue;
					const j = vecina(lab, i, d);
					assert.ok(j >= 0 && j < ancho * alto && puedePasar(lab, j, DIRECCIONES[d].opuesta), 'paredes de los dos lados');
					if (d === 'derecha' || d === 'abajo') pasos++;
				}
			}
			assert.ok(pasos > ancho * alto - 1, `nivel ${nivel}: un laberinto perfecto tiene ${ancho * alto - 1} pasos; este, ${pasos}`);
			assert.equal(Math.floor(lab.entrada / ancho), alto - 1);
			assert.equal(Math.floor(lab.salida / ancho), 0);
		}
	}
});

test('hormigas y arbustos según la tabla; los arbustos, fuera de las rutas, la entrada y la salida', () => {
	for (const nivel of [0, 1, 3, 6, 10, 11, 15]) {
		const f = filaDe(nivel);
		let completas = 0;
		for (let s = 1; s <= 40; s++) {
			const lab = armarLaberinto(semillaDeNivel(s, nivel), nivel);
			if (lab.hormigas.length >= f.hormigas[0]) completas++;
			assert.ok(lab.hormigas.length <= f.hormigas[1]);
			for (const h of lab.hormigas) {
				assert.ok(h.vision >= f.vision[0] && h.vision <= f.vision[1]);
				assert.equal(h.guardia, !!f.guardia);
				// Cada casilla de la ruta, al lado de la que sigue
				h.ciclo.forEach((c, k) => assert.ok(h.ciclo.length === 1 || direccionEntre(lab, c, h.ciclo[(k + 1) % h.ciclo.length])));
			}
			const arbustos = lab.casillas.map((c, i) => (c === 'arbusto' ? i : -1)).filter((i) => i >= 0);
			assert.ok(arbustos.length >= f.arbustos[0] && arbustos.length <= f.arbustos[1], `nivel ${nivel}: ${arbustos.length} arbustos`);
			const rutas = new Set(lab.hormigas.flatMap((h) => h.ciclo));
			for (const i of arbustos) assert.ok(!rutas.has(i) && i !== lab.entrada && i !== lab.salida);
		}
		assert.ok(completas >= 38, `nivel ${nivel}: ${completas} de 40 con todas sus hormigas`);
	}
	assert.ok(armarLaberinto(1, 2).casillas.every((c) => c === null), 'antes del laberinto 3, sin arbustos');
});

test('regla de justicia: el principio no lo ve nadie y siempre se puede pasar sin que te vean', () => {
	const casos = [];
	for (const nivel of [0, 1, 2, 3, 5, 6, 8, 10, 11, 13, 15, 18]) for (let s = 1; s <= 25; s++) casos.push(['infinito', s, nivel]);
	for (let d = 1; d <= 31; d++) casos.push(['dia', `2026-12-${String(d).padStart(2, '0')}`]);
	for (const [modo, semilla, nivel] of casos) {
		const e = modo === 'dia' ? nuevoEstado({ modo, fecha: semilla }) : nuevoEstado({ semilla: 1, lab: armarLaberinto(semillaDeNivel(semilla, nivel), nivel) });
		const { lab } = e;
		const caso = `${modo} ${semilla} ${nivel ?? ''}`;
		// Lo que ven las hormigas en toda su ruta no toca el principio
		const cerca = distancias(lab, lab.entrada);
		for (const h of lab.hormigas) {
			for (let p = 0; p < h.ciclo.length * CASILLA + HORMIGAS.giroGuardia * 4; p++) {
				const en = enPatrulla(lab, h, p);
				for (const i of vista(lab, celdaDe(en), en.mira, h.vision)) assert.ok(cerca[i] > SEGURO.entrada, `${caso}: una hormiga ve el principio`);
			}
			assert.ok(h.ciclo.every((i) => distancias(lab, lab.salida)[i] >= SEGURO.salida), `${caso}: una hormiga pegada a la salida`);
		}
		// Hay un camino y, jugado de verdad, llega sin que lo vean ni lo atrapen
		const ordenes = caminoSigiloso(lab, lab.hormigas);
		assert.ok(ordenes, `${caso}: no hay camino sin ser visto`);
		const r = seguirPlan(e, ordenes);
		assert.deepEqual(r, { vistos: 0, atrapado: false, salio: true }, caso);
	}
});

test('quien conoce las patrullas pasa muchos laberintos seguidos sin que lo vean', () => {
	for (const semilla of [1, 2, 3]) {
		const e = nuevoEstado({ semilla });
		while (e.pasados < 16) {
			const r = seguirPlan(e, caminoSigiloso(e.lab, e.lab.hormigas));
			assert.ok(r.salio && !r.vistos && !r.atrapado, `semilla ${semilla}, laberinto ${e.nivel}`);
		}
		assert.equal(e.nivel, 16);
		assert.equal(e.atrapadas, 0);
	}
});

test('las hormigas patrullan su ruta igual que enPatrulla (lo que usa el buscador de caminos)', () => {
	for (const nivel of [0, 3, 10]) {
		const e = nuevoEstado({ semilla: 5, lab: armarLaberinto(semillaDeNivel(5, nivel), nivel) });
		for (let p = 1; p <= 3000; p++) {
			avanzar(e); // Tomás quieto en la entrada: no lo ve nadie
			for (const h of e.hormigas) {
				const en = enPatrulla(e.lab, h.r, p);
				assert.deepEqual({ desde: h.desde, hacia: h.hacia, avance: h.avance, mira: h.mira, estado: h.estado }, { ...en, estado: 'patrulla' });
			}
		}
	}
});

test('en el primer laberinto la hormiga no se mueve: solo mira para un lado y para el otro', () => {
	for (let s = 1; s <= 20; s++) {
		const e = nuevoEstado({ semilla: s });
		const [h] = e.hormigas;
		const donde = h.desde, miradas = new Set();
		correr(e, HORMIGAS.giroGuardia * 4, () => miradas.add(h.mira));
		assert.equal(h.desde, donde);
		assert.equal(h.avance, 0);
		assert.ok(miradas.size >= 2);
	}
});

test('la vista se corta en las paredes', () => {
	const lab = pasillo(8);
	assert.deepEqual(vista(lab, 0, 'derecha', 3), [0, 1, 2, 3]);
	assert.deepEqual(vista(lab, 5, 'derecha', 4), [5, 6, 7]);
	lab.paredes[1] |= E;
	lab.paredes[2] |= O;
	assert.deepEqual(vista(lab, 0, 'derecha', 3), [0, 1]);
});

test('Tomás camina hasta una pared; el giro queda anotado hasta el primer cruce; para atrás, enseguida', () => {
	// Pasillo de 5 arriba y, desde el del medio, una casilla abajo
	const lab = aMano(5, 2, [[0, 'derecha'], [1, 'derecha'], [2, 'derecha'], [3, 'derecha'], [2, 'abajo']], { entrada: 0, salida: 9 });
	let e = nuevoEstado({ lab });
	controlar(e, 'derecha');
	correr(e, TURNO / 2);
	controlar(e, 'abajo'); // en la casilla 1 no se puede: lo hace en la 2
	correr(e, TURNO * 6);
	assert.deepEqual([e.tomas.desde, e.tomas.dir], [7, null], 'dobló en el cruce y paró contra la pared');

	e = nuevoEstado({ lab });
	controlar(e, 'derecha');
	correr(e, TURNO * 10);
	assert.equal(e.tomas.desde, 4, 'hasta la pared');
	controlar(e, 'izquierda');
	correr(e, TURNO / 2);
	const x = posicion(lab, e.tomas).x;
	controlar(e, 'derecha');
	avanzar(e);
	assert.ok(posicion(lab, e.tomas).x > x, 'se da vuelta sin esperar a llegar a una casilla');
});

test('"parar" lo frena en la próxima casilla', () => {
	const e = nuevoEstado({ lab: pasillo(10, { salida: 9 }) });
	controlar(e, 'derecha');
	correr(e, TURNO + TURNO / 3);
	controlar(e, 'parar');
	correr(e, TURNO * 3);
	assert.deepEqual([e.tomas.desde, e.tomas.avance, e.tomas.dir], [2, 0, null]);
});

test('al llegar a un arbusto se frena y se esconde, salvo que ya tenga anotado para dónde seguir', () => {
	const lab = aMano(5, 2, [[0, 'derecha'], [1, 'derecha'], [2, 'derecha'], [3, 'derecha'], [2, 'abajo']], { salida: 9 });
	lab.casillas[2] = 'arbusto';
	let e = nuevoEstado({ lab });
	controlar(e, 'derecha');
	correr(e, TURNO * 4);
	assert.equal(e.tomas.desde, 2);
	assert.ok(escondido(e));
	e = nuevoEstado({ lab });
	controlar(e, 'derecha');
	correr(e, TURNO + 5);
	controlar(e, 'abajo');
	correr(e, TURNO * 4);
	assert.equal(e.tomas.desde, 7, 'pasó por el arbusto y dobló');
});

test('si lo ve: "!", se frena, lo persigue más lento que él, lo pierde, busca con "?" y vuelve a su ruta', () => {
	// Hormiga quieta en la 5 mirando a la derecha; Tomás en la 8, a la vista. La salida, a la izquierda de todo.
	const lab = pasillo(30, { entrada: 8, salida: 0 });
	lab.hormigas = [hormiga([5])];
	const e = nuevoEstado({ lab });
	const [h] = e.hormigas;
	const estados = [];
	const primero = avanzar(e);
	assert.deepEqual(primero.visto, [h]);
	assert.equal(h.estado, 'alerta');
	controlar(e, 'derecha');
	correr(e, HORMIGAS.alerta - 2);
	assert.deepEqual([h.desde, h.avance], [5, 0], 'se frena con el "!"');
	let maximo = 0, distancia = 0;
	const r = correr(e, 3000, () => {
		if (estados.at(-1) !== h.estado) estados.push(h.estado);
		const d = posicion(lab, e.tomas).x - posicion(lab, h).x;
		if (h.estado === 'persigue') assert.ok(d >= distancia - 1e-9, 'no lo alcanza');
		distancia = d;
		maximo = Math.max(maximo, h.desde);
	});
	assert.equal(r.atrapado, 0);
	assert.deepEqual(estados, ['alerta', 'persigue', 'busca', 'vuelve', 'patrulla']);
	assert.ok(maximo > 6, 'lo persiguió');
	assert.deepEqual([h.desde, h.estado], [5, 'patrulla'], 'volvió a su lugar');
});

test('si lo toca, lo atrapa: un momento quieto, Tomás al inicio y las hormigas en sus rutas', () => {
	const lab = pasillo(12, { entrada: 8, salida: 0 });
	lab.hormigas = [hormiga([5])];
	const e = nuevoEstado({ lab });
	const [h] = e.hormigas;
	let cuando = -1;
	correr(e, 1000, (pasa, k) => {
		if (pasa.atrapado && cuando < 0) cuando = k;
	});
	assert.ok(cuando > HORMIGAS.alerta);
	// Repetido, para mirar lo que pasa justo después
	const f = nuevoEstado({ lab });
	correr(f, cuando + 1);
	assert.equal(f.atrapadas, 1);
	const quieta = { ...f.hormigas[0] };
	correr(f, ATRAPADA.pasos - 1);
	assert.equal(f.hormigas[0].desde, quieta.desde, 'todo quieto');
	avanzar(f);
	assert.deepEqual([f.tomas.desde, f.hormigas[0].estado, f.hormigas[0].desde], [8, 'patrulla', 5], 'de vuelta al inicio');
	assert.ok(segundos(f) > (cuando + ATRAPADA.pasos) / 120 - 0.01, 'el reloj siguió');
	assert.equal(h.estado !== undefined, true);
});

test('infinito: a la tercera atrapada se termina; del día: sin límite', () => {
	const lab = pasillo(12, { entrada: 8, salida: 0 });
	lab.hormigas = [hormiga([5])];
	const inf = nuevoEstado({ lab });
	correr(inf, 20000);
	assert.ok(inf.terminado && !inf.ganado);
	assert.equal(inf.atrapadas, ATRAPADAS);
	const dia = nuevoEstado({ modo: 'dia', fecha: '2026-12-21', lab });
	correr(dia, 20000);
	assert.ok(!dia.terminado && dia.atrapadas > ATRAPADAS);
});

test('quieto en un arbusto no lo ven, aunque esté en su vista; si se mueve, sí', () => {
	const lab = pasillo(12, { entrada: 5, salida: 11 });
	lab.casillas[5] = 'arbusto';
	lab.hormigas = [hormiga([2], { vision: 5 })]; // mira a la derecha: ve de la 2 a la 7
	const e = nuevoEstado({ lab });
	assert.equal(correr(e, HORMIGAS.giroGuardia - 40).visto.length, 0);
	controlar(e, 'derecha');
	assert.equal(correr(e, TURNO / 2).visto.length, 1, 'el arbusto se sacude');
});

test('si lo persigue y se mete en un arbusto, lo pierde ("?") y vuelve a su ruta sin entrar al arbusto', () => {
	const lab = pasillo(20, { entrada: 4, salida: 19 });
	lab.casillas[8] = 'arbusto';
	lab.hormigas = [hormiga([2], { memoria: 600 })];
	const e = nuevoEstado({ lab });
	const [h] = e.hormigas;
	controlar(e, 'derecha');
	const r = correr(e, 2000);
	assert.equal(r.visto.length, 1);
	assert.deepEqual(r.pierde, [h]);
	assert.equal(r.atrapado, 0);
	assert.deepEqual([e.tomas.desde, escondido(e)], [8, true]);
	assert.deepEqual([h.desde, h.estado], [2, 'patrulla']);
});

test('escondido en un arbusto que está en el camino de una hormiga, igual lo atrapa', () => {
	const lab = pasillo(12, { entrada: 5, salida: 11 });
	lab.casillas[5] = 'arbusto';
	lab.hormigas = [hormiga([2, 3, 4, 5, 6, 7, 6, 5, 4, 3], { vision: 1 })];
	const e = nuevoEstado({ lab });
	const r = correr(e, 2000);
	assert.equal(r.visto.length, 0);
	assert.ok(r.atrapado > 0);
});

test('infinito: al salir, el laberinto siguiente; del día: termina con el tiempo', () => {
	const lab = pasillo(5, { entrada: 0, salida: 4 });
	const inf = nuevoEstado({ semilla: 3, lab });
	controlar(inf, 'derecha');
	const r = correr(inf, TURNO * 4);
	assert.equal(inf.pasados, 1);
	assert.equal(inf.nivel, 1);
	assert.equal(inf.lab.ancho, filaDe(1).ancho);
	assert.deepEqual(inf.lab.paredes, armarLaberinto(semillaDeNivel(3, 1), 1).paredes);
	assert.equal(r.atrapado, 0);
	const dia = nuevoEstado({ modo: 'dia', fecha: '2026-12-21', lab });
	controlar(dia, 'derecha');
	correr(dia, TURNO * 10);
	assert.ok(dia.terminado && dia.ganado);
	assert.equal(segundos(dia), (TURNO * 4) / 120);
});

test('el laberinto del día: el mismo para todos ese día, con la fecha de Argentina', () => {
	assert.equal(fechaArgentina(Date.parse('2026-12-22T02:59:00Z')), '2026-12-21');
	assert.equal(fechaArgentina(Date.parse('2026-12-22T03:00:00Z')), '2026-12-22');
	assert.equal(semillaDelDia('2026-12-21'), semillaDelDia('2026-12-21'));
	assert.notEqual(semillaDelDia('2026-12-21'), semillaDelDia('2026-12-22'));
	const a = nuevoEstado({ modo: 'dia', fecha: '2026-12-21' }), b = nuevoEstado({ modo: 'dia', fecha: '2026-12-21' });
	assert.deepEqual(a.lab.paredes, b.lab.paredes);
	assert.deepEqual(a.lab.hormigas, b.lab.hormigas);
	assert.notDeepEqual(nuevoEstado({ modo: 'dia', fecha: '2026-12-22' }).lab.paredes, a.lab.paredes);
	assert.equal(a.nivel, NIVEL_DEL_DIA);
	assert.ok(a.lab.casillas.some((c) => c === 'arbusto'), 'siempre con arbustos');
});
