// Tests del modelo de Subir al Árbol (public/jugar/subir-al-arbol/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, metros, puntaje, etapaDe, alturaDeSalto, alcanceDeCostado, medidas } from '../public/jugar/subir-al-arbol/reglas.js';
import { PASO, FISICA, METRO, COPA, PERSONAJE, CAMINO, TIPOS, VIDAS, PUNTAJE, PIEZAS, UNIDADES_POR_PIXEL } from '../public/jugar/subir-al-arbol/config.js';

// Juega hasta `segundos`; `decidir(estado, pasa)` devuelve -1, 0 o 1 (izquierda, quieta, derecha)
function jugar(semilla, segundos, decidir = () => 0) {
	const e = nuevoEstado({ semilla });
	let pasa = null;
	const perdidas = [];
	for (let i = 0; i < segundos / PASO && !e.terminado; i++) {
		const dir = decidir(e, pasa);
		controlar(e, dir < 0, dir > 0);
		pasa = avanzar(e, PASO);
		if (pasa.caida) perdidas.push(metros(e));
	}
	return { e, perdidas };
}

// Conoce el camino: después de cada rebote va derecho al centro de la rama del camino que sigue
function perfecto() {
	let suelo = 0;
	return (e, pasa) => {
		if (pasa?.rebote) suelo = pasa.rama.y;
		const meta = e.ramas.filter((r) => r.camino && !r.cae && r.y > suelo + 1).reduce((a, r) => (!a || r.y < a.y ? r : a), null);
		if (!meta) return 0;
		const falta = meta.x - e.x;
		const frenar = (e.vx * e.vx) / (2 * PERSONAJE.frenado);
		if (Math.abs(falta) < 2) return 0;
		if (Math.sign(falta) === Math.sign(e.vx) && Math.abs(falta) <= frenar) return 0;
		return Math.sign(falta);
	};
}

test('con la misma semilla sale la misma partida', () => {
	const a = jugar(42, 40, perfecto()).e;
	const b = jugar(42, 40, perfecto()).e;
	assert.equal(a.maxima, b.maxima);
	assert.equal(a.vidas.quedan, b.vidas.quedan);
	assert.deepEqual(a.ramas.map((r) => [r.x, r.y, r.tipo]), b.ramas.map((r) => [r.x, r.y, r.tipo]));
});

test('sin moverse rebota en el piso y no pierde vidas', () => {
	const { e } = jugar(7, 20);
	assert.equal(e.terminado, false);
	assert.equal(e.vidas.quedan, VIDAS.inicio);
	assert.equal(metros(e), Math.floor(e.maxima / METRO));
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

test('el camino respeta la regla de oro hasta la copa', () => {
	const e = nuevoEstado({ semilla: 9 });
	const camino = [e.ramas[0]];
	const vistas = new Set(camino);
	while (!e.copaPuesta) {
		e.camara += 200;
		avanzar(e, PASO);
		e.terminado = false;
		e.vidas.quedan = 3;
		for (const r of e.ramas) if (r.camino && !vistas.has(r)) vistas.add(r) && camino.push(r);
	}
	assert.equal(camino.at(-1).tipo, 'copa');
	assert.equal(camino.at(-1).y, COPA * METRO);
	for (let i = 1; i < camino.length; i++) {
		const [u, r] = [camino[i - 1], camino[i]];
		assert.notEqual(r.tipo, 'hoja');
		const dy = r.y - u.y;
		assert.ok(dy > 0 && dy <= alturaDeSalto(u.tipo, u.y) * CAMINO.margenSalto + 1e-6, `salto de ${dy.toFixed(0)} en ${u.y.toFixed(0)}`);
		assert.ok(Math.abs(r.x - u.x) <= alcanceDeCostado(u.tipo, u.y, dy) * CAMINO.margenCostado + 1e-6);
	}
});

test('caerse de la pantalla cuesta una vida, se pone triste y aparece una rama de rescate', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.camara = 500;
	e.y = 100;
	e.vy = 0;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.caida, true);
	assert.equal(e.vidas.quedan, VIDAS.inicio - 1);
	assert.ok(e.ramas.some((r) => r.rescate && r.y > e.camara));
	assert.ok(e.invulnerable > 0 && e.triste > 0);
});

test('sin vidas se termina la partida', () => {
	const e = nuevoEstado({ semilla: 5 });
	e.vidas.quedan = 1;
	e.camara = 500;
	e.y = 100;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.fin, true);
	assert.equal(e.terminado, true);
	assert.equal(e.ganado, false);
});

function caerSobre(tipo, y = 50) {
	const e = nuevoEstado({ semilla: 5 });
	const rama = { x: e.x, base: e.x, y, ancho: 80, tipo, cae: false, vy: 0, giro: 0, golpe: 0, fase: 0 };
	e.ramas.push(rama);
	e.y = y + 0.5;
	e.vy = -100;
	return { e, rama, pasa: avanzar(e, PASO) };
}

test('la ramita aguanta un rebote, se parte y después cae', () => {
	const { e, rama, pasa } = caerSobre('ramita', 600);
	assert.equal(pasa.rebote, true);
	assert.equal(pasa.quiebre, true);
	assert.equal(rama.cae, true);
	for (let t = 0; t < TIPOS.ramita.quiebre - 0.02; t += PASO) avanzar(e, PASO);
	assert.equal(rama.y, 600);
	for (let t = 0; t < 0.1; t += PASO) avanzar(e, PASO);
	assert.ok(rama.y < 600);
});

test('las medidas de las ramas salen del arte (img/ramas.json)', () => {
	const arte = JSON.parse(readFileSync(new URL('../public/jugar/subir-al-arbol/img/ramas.json', import.meta.url)));
	const { tramo, sinPisarEnPunta } = PIEZAS;
	assert.equal(arte.ramaGruesaCentro.w, tramo);
	assert.deepEqual([arte.ramaGruesaCentro.pisableDesde, arte.ramaGruesaCentro.pisableHasta], [0, tramo]);
	assert.equal(arte.ramaGruesaBase.pisableDesde, sinPisarEnPunta);
	assert.equal(tramo - arte.ramaGruesaPunta.pisableHasta, sinPisarEnPunta);
	assert.equal(tramo - arte.ramaFinaPunta.pisableHasta, sinPisarEnPunta);
	for (const tipo of ['ramita', 'hoja']) {
		const { ancho, pisableDesde, pisableHasta } = arte[`${tipo}1`];
		assert.deepEqual(PIEZAS[tipo], { ancho: arte[`${tipo}1`].w, pisableDesde, pisableHasta }, tipo);
		assert.equal(ancho, undefined);
	}
	const g = medidas('gruesa', 100);
	assert.equal(g.visual, (g.tramos + 2) * tramo * UNIDADES_POR_PIXEL);
	assert.equal(g.ancho, g.visual - 2 * sinPisarEnPunta * UNIDADES_POR_PIXEL);
	assert.equal(medidas('hoja', 999).ancho, 40);
});

test('la fina rebota menos y se dobla', () => {
	const { e, rama, pasa } = caerSobre('fina');
	assert.equal(pasa.rebote, true);
	assert.ok(rama.golpe > 0);
	assert.ok(alturaDeSalto('fina', 0) < alturaDeSalto('gruesa', 0));
	assert.ok(e.vy < FISICA.rebote);
});

test('la hoja no rebota: aguanta un ratito y se cae con ella', () => {
	const { e, rama, pasa } = caerSobre('hoja', 600);
	assert.equal(pasa.hoja, true);
	assert.equal(pasa.rebote, false);
	assert.equal(e.apoyo, rama);
	for (let t = 0; t < TIPOS.hoja.aguante - 0.05; t += PASO) avanzar(e, PASO);
	assert.equal(rama.cae, false);
	assert.equal(e.vy, 0);
	for (let t = 0; t < 0.1; t += PASO) avanzar(e, PASO);
	assert.equal(rama.cae, true);
	assert.equal(e.apoyo, null);
	assert.ok(e.vy < 0);
});

test('los bordes frenan: no se pasa al otro lado', () => {
	const e = nuevoEstado({ semilla: 3 });
	controlar(e, true, false);
	for (let i = 0; i < 240; i++) avanzar(e, PASO);
	assert.equal(e.x, PERSONAJE.ancho / 2);
});

test('en el espacio se salta más alto', () => {
	assert.ok(alturaDeSalto('gruesa', 1800 * METRO) > alturaDeSalto('gruesa', 1799 * METRO) * 1.3);
});

test('las etapas van de la mañana al espacio', () => {
	assert.equal(etapaDe(0).id, 'manana');
	assert.equal(etapaDe(700).id, 'noche');
	assert.equal(etapaDe(COPA).id, 'espacio');
});

test('cada 250 metros, una vida más (hasta 5)', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 2;
	e.y = 250 * METRO - 1;
	e.maxima = e.y;
	e.vy = 500;
	const pasa = avanzar(e, PASO);
	assert.equal(pasa.vidaExtra, true);
	assert.equal(e.vidas.quedan, 3);
});

test('puntaje: metros, plumas y bonus por llegar rápido a la copa', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.maxima = 100 * METRO;
	e.plumas = 4;
	assert.equal(puntaje(e), 100 + 4 * PUNTAJE.pluma);
	const lento = jugar(1, 600, perfecto()).e;
	assert.equal(puntaje(lento), COPA + Math.max(0, PUNTAJE.bonusCopa - Math.floor(lento.t) * PUNTAJE.bonusMenosPorSegundo));
});
