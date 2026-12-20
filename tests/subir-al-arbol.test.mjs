// Tests del modelo de Subir al Árbol (public/jugar/subir-al-arbol/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, metros, puntaje, etapaDe, alturaDeSalto, maximoParaCruzar, BORDE_TRONCO, ALTURA_COPA } from '../public/jugar/subir-al-arbol/reglas.js';
import { PASO, FISICA, METRO, COPA, PERSONAJE, CAMINO, TIPOS, VIDAS, PUNTAJE, MUNDO } from '../public/jugar/subir-al-arbol/config.js';

// Juega hasta `segundos`; `decidir(estado)` devuelve [dirección (-1, 0, 1), saltar]
function jugar(semilla, segundos, decidir = () => [0, false]) {
	const e = nuevoEstado({ semilla });
	const perdidas = [];
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		const [dir, salta] = decidir(e);
		controlar(e, dir < 0, dir > 0, salta);
		if (avanzar(e, PASO).caida) perdidas.push(metros(e));
	}
	return { e, perdidas };
}

// Conoce el camino: parada, va hasta donde conviene saltar hacia la rama del camino que sigue; en el aire, mantiene
// el salto mientras sube y va hacia el lugar donde caer
function perfecto() {
	let meta = null;
	const hacia = (e, x) => {
		const falta = x - e.x;
		if (Math.abs(falta) < 2) return 0;
		if (Math.sign(falta) === Math.sign(e.vx) && Math.abs(falta) <= (e.vx * e.vx) / (2 * PERSONAJE.frenado)) return 0;
		return Math.sign(falta);
	};
	return (e) => {
		if (!e.apoyo) return [meta ? hacia(e, meta) : 0, e.vy > 0];
		const s = e.apoyo;
		const t = e.ramas.filter((r) => r.camino && !r.cae && r.y > s.y + 1).reduce((a, r) => (!a || r.y < a.y ? r : a), null);
		if (!t) return [0, false];
		const adentro = (r) => (r.lado === 0 ? e.x : BORDE_TRONCO[r.lado] + r.lado * 12);
		const cruza = s.lado !== 0 && t.lado !== 0 && s.lado !== t.lado;
		const desde = cruza ? BORDE_TRONCO[s.lado] - s.lado * 5 : t.lado === 0 ? e.x : adentro(t);
		meta = adentro(t);
		const listo = Math.abs(e.x - desde) < 3 && !e.saltarAntes;
		return [listo ? 0 : hacia(e, desde), listo];
	};
}

// Todas las ramas que se generan hasta la copa, subiendo la cámara de a saltos
function arbolEntero(semilla) {
	const e = nuevoEstado({ semilla });
	const vistas = new Set();
	const juntar = () => e.ramas.forEach((r) => vistas.add(r));
	while (!e.copaPuesta) {
		juntar();
		e.camara += 300;
		Object.assign(e, { apoyo: null, y: e.camara + 300, vy: 0, x: MUNDO.ancho / 2 });
		avanzar(e, PASO);
	}
	juntar();
	return [...vistas].sort((a, b) => a.y - b.y);
}

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 40, perfecto()).e;
	const b = jugar(42, 40, perfecto()).e;
	assert.equal(a.maxima, b.maxima);
	assert.deepEqual(a.ramas.map((r) => [r.x, r.y, r.tipo]), b.ramas.map((r) => [r.x, r.y, r.tipo]));
});

test('sin tocar nada se queda parada en el piso: ni rebota ni se mueve la cámara', () => {
	const { e } = jugar(7, 10);
	assert.equal(e.y, 0);
	assert.equal(e.camara, -PERSONAJE.abajo);
	assert.equal(e.vidas.quedan, VIDAS.inicio);
	assert.ok(e.apoyo?.piso);
});

test('un jugador perfecto llega a la copa con 100 semillas, sin perder vidas y en 1 a 4 minutos', () => {
	const tiempos = [];
	for (let semilla = 1; semilla <= 100; semilla++) {
		const { e, perdidas } = jugar(semilla, 600, perfecto());
		assert.ok(e.ganado, `semilla ${semilla}: se quedó en ${metros(e)} m`);
		assert.deepEqual(perdidas, [], `semilla ${semilla}: se cayó en ${perdidas.join(', ')} m`);
		assert.equal(metros(e), COPA);
		tiempos.push(e.t);
	}
	assert.ok(Math.min(...tiempos) >= 60 && Math.max(...tiempos) <= 240, `tiempos de ${Math.min(...tiempos).toFixed(0)} a ${Math.max(...tiempos).toFixed(0)} s`);
});

test('el árbol: las ramas salen del tronco, lo que se rompe va en la punta y el camino respeta la regla de oro', () => {
	for (const semilla of [3, 9, 27]) {
		const ramas = arbolEntero(semilla);
		for (const r of ramas) {
			const izquierda = r.x - r.ancho / 2, derecha = r.x + r.ancho / 2;
			assert.ok(izquierda >= -0.001 && derecha <= MUNDO.ancho + 0.001, `rama fuera de la pantalla en ${r.y}`);
			if (r.lado === 0) continue;
			const base = r.lado < 0 ? derecha : izquierda;
			if (r.tipo === 'ramita' || r.tipo === 'hoja') {
				assert.ok(r.padre, `${r.tipo} suelta en ${r.y}`);
				assert.equal(r.y, r.padre.y);
				assert.ok(Math.abs(base - (r.padre.x + (r.lado * r.padre.ancho) / 2)) < 1e-6, 'la punta empieza donde termina la rama');
			} else if (!r.rescate) assert.ok(Math.abs(base - BORDE_TRONCO[r.lado]) < 1e-6, `rama que no sale del tronco en ${r.y}`);
		}
		const camino = ramas.filter((r) => r.camino);
		assert.equal(camino.at(-1).tipo, 'copa');
		assert.equal(camino.at(-1).y, ALTURA_COPA);
		for (let i = 1; i < camino.length; i++) {
			const [u, r] = [camino[i - 1], camino[i]];
			assert.notEqual(r.tipo, 'hoja');
			assert.notEqual(r.tipo, 'ramita');
			const dy = r.y - u.y;
			assert.ok(dy > 0 && dy <= alturaDeSalto(u.y) * CAMINO.margenSalto + 1e-6, `salto de ${dy.toFixed(0)} en ${u.y.toFixed(0)}`);
			if (u.lado !== 0 && r.lado !== 0 && u.lado !== r.lado) assert.ok(dy <= maximoParaCruzar(u.y) + 1e-6, `cruce de ${dy.toFixed(0)} en ${u.y.toFixed(0)}`);
		}
	}
});

// Estado de prueba: parada en el medio de una rama propia, lejos del piso
function enRama(tipo, largo = 100) {
	const e = nuevoEstado({ semilla: 5 });
	const lado = -1;
	const rama = { lado, x: BORDE_TRONCO[lado] - largo / 2, ancho: largo, y: 600, tipo, cae: false, vy: 0, giro: 0, golpe: 0, pisada: undefined };
	e.ramas = [rama];
	Object.assign(e, { x: rama.x, y: 620, vy: 0, apoyo: null, camara: 400, copaPuesta: true });
	for (let i = 0; i < 60 && !e.apoyo; i++) avanzar(e, PASO);
	return { e, rama };
}

const pasos = (e, segundos, izq = false, der = false, salta = false) => {
	const lista = [];
	for (let t = 0; t < segundos - 1e-9; t += PASO) {
		controlar(e, izq, der, salta);
		lista.push(avanzar(e, PASO));
	}
	return lista;
};

test('al caer sobre una rama se queda parada y salta solo al apretar', () => {
	const { e, rama } = enRama('gruesa');
	assert.equal(e.apoyo, rama);
	pasos(e, 1);
	assert.equal(e.apoyo, rama);
	assert.equal(e.y, 600);
	const p = pasos(e, PASO, false, false, true);
	assert.equal(p[0].salto, true);
	assert.ok(e.vy > 0);
});

test('no hay doble salto: en el aire, apretar de nuevo no hace nada', () => {
	const { e } = enRama('gruesa');
	pasos(e, PASO, false, false, true);
	pasos(e, 0.15);
	const vy = e.vy;
	const p = pasos(e, PASO, false, false, true);
	assert.equal(p[0].salto, false);
	assert.ok(e.vy < vy);
});

test('salto variable: soltar antes corta la subida', () => {
	const alto = (sostener) => {
		const { e } = enRama('gruesa');
		let max = e.y;
		for (let t = 0; t < 1; t += PASO) {
			pasos(e, PASO, false, false, t < sostener);
			max = Math.max(max, e.y);
		}
		return max - 600;
	};
	const largo = alto(0.5), corto = alto(0.05);
	assert.ok(Math.abs(largo - alturaDeSalto(600)) < 8, `salto largo de ${largo}`);
	assert.ok(corto < largo * 0.5, `salto corto de ${corto}`);
});

test('tiempo de coyote: se puede saltar un ratito después de salir del borde', () => {
	const sale = () => {
		const { e } = enRama('gruesa', 60);
		while (e.apoyo) pasos(e, PASO, true);
		return e;
	};
	const a = sale();
	pasos(a, FISICA.coyote * 0.5);
	assert.equal(pasos(a, PASO, false, false, true)[0].salto, true);
	const b = sale();
	pasos(b, FISICA.coyote * 2);
	assert.equal(pasos(b, PASO, false, false, true)[0].salto, false);
});

test('salto anticipado: apretar justo antes de apoyarse salta al apoyarse', () => {
	const e = nuevoEstado({ semilla: 5 });
	Object.assign(e, { y: 30, vy: -400, apoyo: null });
	const lista = pasos(e, 0.08, false, false, true);
	assert.ok(lista.some((p) => p.salto), 'saltó al tocar el piso');
	assert.ok(e.vy > 0);
});

test('la ramita se quiebra un momento después de pisarla', () => {
	const { e, rama } = enRama('ramita');
	pasos(e, TIPOS.ramita.quiebre - 0.05);
	assert.equal(rama.cae, false);
	const lista = pasos(e, 0.1);
	assert.ok(lista.some((p) => p.quiebre));
	assert.equal(rama.cae, true);
	assert.equal(e.apoyo, null);
});

test('la ramita también se quiebra al saltar desde ella', () => {
	const { e, rama } = enRama('ramita');
	const p = pasos(e, PASO, false, false, true);
	assert.equal(p[0].salto, true);
	assert.equal(rama.cae, true);
});

test('la hoja se suelta a los 0,4 s y cae con Regina, que puede saltar antes', () => {
	const { e, rama } = enRama('hoja');
	pasos(e, TIPOS.hoja.suelta - 0.05);
	assert.equal(rama.cae, false);
	assert.ok(e.y < 600, 'se hunde un poco');
	pasos(e, 0.1);
	assert.equal(rama.cae, true);
	assert.equal(e.apoyo, null);
	const otra = enRama('hoja');
	pasos(otra.e, 0.2);
	assert.equal(pasos(otra.e, PASO, false, false, true)[0].salto, true);
});

test('salirse por un costado es caerse del árbol: vida menos y rama de rescate', () => {
	const { e } = enRama('gruesa', 120);
	let p;
	for (let i = 0; i < 240; i++) if ((p = pasos(e, PASO, true)[0]).caida) break;
	assert.equal(p.caida, true);
	assert.equal(e.vidas.quedan, VIDAS.inicio - 1);
	assert.ok(e.apoyo?.rescate);
	assert.ok(e.x > 0 && e.x < MUNDO.ancho);
});

test('caerse de la pantalla cuesta una vida, se pone triste y aparece la rama de rescate', () => {
	const e = nuevoEstado({ semilla: 5 });
	Object.assign(e, { camara: 500, y: 100, vy: 0, apoyo: null });
	const p = avanzar(e, PASO);
	assert.equal(p.caida, true);
	assert.equal(e.vidas.quedan, VIDAS.inicio - 1);
	assert.ok(e.apoyo?.rescate && e.apoyo.y > e.camara);
	assert.ok(e.invulnerable > 0 && e.triste > 0);
});

test('sin vidas se termina la partida', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.vidas.quedan = 1;
	Object.assign(e, { camara: 500, y: 100, apoyo: null });
	assert.equal(avanzar(e, PASO).fin, true);
	assert.equal(e.terminado, true);
	assert.equal(e.ganado, false);
});

test('en el espacio se salta más alto', () => {
	assert.ok(alturaDeSalto(1800 * METRO) > alturaDeSalto(1799 * METRO) * 1.3);
});

test('las etapas: mañana, tarde, noche, nubes de noche y espacio', () => {
	assert.deepEqual([0, 300, 700, 1200, 1800].map((m) => etapaDe(m).id), ['manana', 'tarde', 'noche', 'nubes', 'espacio']);
	assert.equal(etapaDe(COPA).id, 'espacio');
});

test('cada 250 metros, una vida más (hasta 5)', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 2;
	Object.assign(e, { y: 250 * METRO - 1, maxima: 250 * METRO - 1, camara: 250 * METRO - 200, vy: 500, apoyo: null });
	assert.equal(avanzar(e, PASO).vidaExtra, true);
	assert.equal(e.vidas.quedan, 3);
});

test('puntaje: metros, plumas y bonus por llegar rápido a la copa', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.maxima = 100 * METRO;
	e.plumas = 4;
	assert.equal(puntaje(e), 100 + 4 * PUNTAJE.pluma);
	const llego = jugar(1, 600, perfecto()).e;
	assert.ok(llego.ganado);
	assert.equal(puntaje(llego), COPA + Math.max(0, PUNTAJE.bonusCopa - Math.floor(llego.t) * PUNTAJE.bonusMenosPorSegundo));
});
