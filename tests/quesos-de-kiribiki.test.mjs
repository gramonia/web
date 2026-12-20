// Tests del modelo de Los quesos de Kiribiki (public/jugar/quesos-de-kiribiki/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	nuevoEstado, avanzar, controlar, esQueso, esSucio, esJusta, avisando, kilos, tiempo, quesosQueVienen,
	velocidadCaida, cadaCuanto, probSucio, probDoble, BOLSO_MIN, bolsoMax, anchoValido, colocar, ubicar,
} from '../public/jugar/quesos-de-kiribiki/reglas.js';
import { PASO, MUNDO, BOLSO, KIRIBIKI, QUESOS, SUCIOS, NIVEL, IMAN, VIDAS, MAQUINA, JUSTICIA } from '../public/jugar/quesos-de-kiribiki/config.js';

const segundos = (s) => Math.round(s / PASO);

// Juega con un jugador (función que devuelve el xObjetivo o null) y anota todo lo que soltó la máquina
function jugar(semilla, s, jugador = () => null, { inmortal = false, ancho } = {}) {
	const e = nuevoEstado({ semilla, ancho });
	const soltadas = [];
	const encuentros = []; // cada cosa que sale, con cada una de las que ya caían
	let dobles = 0;
	for (let i = 0; i < segundos(s) && !e.terminado; i++) {
		const x = jugador(e);
		if (x !== null) controlar(e, x);
		if (inmortal) e.vidas.quedan = 3;
		const pasa = avanzar(e);
		ubicar(e);
		soltadas.push(...pasa.soltadas.map((c) => ({ ...c }))); // como salieron: después el imán las corre
		for (const n of pasa.soltadas) for (const c of e.cosas) if (c !== n) encuentros.push([{ ...n }, { ...c }]);
		if (pasa.soltadas.length === 2) dobles++;
	}
	return { e, soltadas, dobles, encuentros };
}

// Si yendo derecho hasta x (a velocidad máxima) el bolso está debajo de c cuando c llega al bolso
function choca(e, c, x, falta) {
	const r = BOLSO.ancho / 2 + SUCIOS[c.tipo].radio / 2 + (SUCIOS[c.tipo].hamaca ?? 0) + 4;
	const dir = Math.sign(x - e.x);
	const posicion = (t) => e.x + dir * Math.min(Math.abs(x - e.x), KIRIBIKI.velocidadMax * t);
	for (const t of [falta - 0.08, falta, falta + 0.08]) if (Math.abs(posicion(Math.max(0, t)) - c.x) < r) return true;
	return false;
}

// Jugador "bueno": prueba posiciones y elige la que atrapa los quesos que llegan pronto sin tocar nada sucio
const bueno = (e) => {
	let mejor = e.x;
	let puntaje = -Infinity;
	for (let x = BOLSO_MIN; x <= bolsoMax(e); x += 5) {
		let p = -Math.abs(x - e.x) * 0.02;
		for (const c of e.cosas) {
			const falta = (BOLSO.y - c.y) / c.v;
			if (falta < 0) continue;
			const llega = Math.abs(x - e.x) / KIRIBIKI.velocidadMax <= falta + 0.05;
			if (esSucio(c) && falta < 1 && choca(e, c, x, falta)) p -= 1e6;
			else if (esQueso(c) && llega && Math.abs(c.x - x) < BOLSO.ancho / 2) p += c.gramos / (falta + 0.3);
		}
		if (p > puntaje) [puntaje, mejor] = [p, x];
	}
	return mejor;
};

// Jugador "goloso": va al queso más bajo, sin mirar lo sucio (barato, para las pruebas largas)
const goloso = (e) => e.cosas.filter((c) => esQueso(c) && c.y < BOLSO.y).sort((a, b) => b.y - a.y)[0]?.x ?? null;

// Jugador "malo": se queda quieto en el medio
const malo = (e) => e.ancho / 2;

test('con la misma semilla y los mismos movimientos sale la misma partida', () => {
	const a = jugar(42, 90, bueno);
	const b = jugar(42, 90, bueno);
	assert.equal(a.e.gramos, b.e.gramos);
	assert.equal(a.e.nivel, b.e.nivel);
	assert.equal(a.e.vidas.quedan, b.e.vidas.quedan);
	assert.deepEqual(a.soltadas.map((c) => [c.tipo, c.x0]), b.soltadas.map((c) => [c.tipo, c.x0]));
	const c = jugar(43, 90, bueno);
	assert.notDeepEqual(a.soltadas.map((c) => c.tipo), c.soltadas.map((c) => c.tipo));
});

test('los quesos salen con su frecuencia: el roquefort es el más común y el de chocolate el más raro', () => {
	const cuenta = {};
	for (const semilla of [1, 2, 3, 4]) {
		for (const c of jugar(semilla, 400, malo, { inmortal: true }).soltadas) cuenta[c.tipo] = (cuenta[c.tipo] ?? 0) + 1;
	}
	const orden = ['roquefort', 'mardelplata', 'gruyere', 'sardo', 'chocolate'];
	for (let i = 1; i < orden.length; i++) assert.ok(cuenta[orden[i - 1]] > cuenta[orden[i]], JSON.stringify(cuenta));
	assert.ok(cuenta.chocolate > 0);
	for (const t of Object.keys(SUCIOS)) assert.ok(cuenta[t] > 0, `nunca cayó ${t}`);
});

// Con el bolso centrado en el queso, lo sucio (en el peor punto de su hamaca y ya abierto) no entra; o llegan
// al bolso con al menos JUSTICIA.tiempo de diferencia. Cuenta propia, sin usar esJusta; a y b, vistas en el mismo instante.
function separables(a, b) {
	const [q, s] = esQueso(a) ? [a, b] : [b, a];
	const f = SUCIOS[s.tipo];
	const falta = (c) => (BOLSO.y - c.y) / c.v;
	const deCostado = Math.abs(q.x - s.x0) - (f.hamaca ?? 0) >= BOLSO.ancho / 2 + f.radio / 2 + JUSTICIA.margen;
	// El cruce de la boca pasa en un paso entero: un paso de tolerancia
	return deCostado || Math.abs(falta(q) - falta(s)) >= JUSTICIA.tiempo - PASO;
}

test('regla de justicia: nunca un queso y una cosa sucia imposibles de separar (muchas semillas)', () => {
	let pares = 0;
	let dobles = 0;
	for (let semilla = 1; semilla <= 120; semilla++) {
		const r = jugar(semilla, 150, semilla % 2 ? goloso : malo, { inmortal: true });
		dobles += r.dobles;
		for (const [n, c] of r.encuentros) {
			if (esQueso(n) === esQueso(c)) continue;
			pares++;
			assert.ok(separables(n, c), `semilla ${semilla}: ${n.tipo} (x ${n.x0}) y ${c.tipo} (x ${c.x0}) pegados`);
		}
	}
	assert.ok(pares > 1000, `pocos pares revisados: ${pares}`);
	assert.ok(dobles > 50, `casi no hubo sueltas dobles: ${dobles}`);
});

test('esJusta: pegados es injusto; separados de costado o en el tiempo, justo', () => {
	const q = { tipo: 'mardelplata', x0: 100, llegada: 3 };
	assert.equal(esJusta(q, { tipo: 'mugre', x0: 120, llegada: 3.1 }), false);
	assert.equal(esJusta(q, { tipo: 'mugre', x0: 160, llegada: 3.1 }), true);
	assert.equal(esJusta(q, { tipo: 'mugre', x0: 100, llegada: 3.5 }), true);
	// La telaraña se hamaca: lo que alcanza para la mugre no alcanza para ella
	assert.equal(esJusta(q, { tipo: 'telarana', x0: 160, llegada: 3.1 }), false);
	assert.equal(esJusta(q, { tipo: 'mardelplata', x0: 100, llegada: 3 }), true);
});

test('cada queso sale con un peso al azar dentro del suyo, de a 10 g', () => {
	const { soltadas } = jugar(3, 200, malo, { inmortal: true });
	const pesos = {};
	for (const c of soltadas.filter(esQueso)) {
		const [min, max] = QUESOS[c.tipo].gramos;
		assert.ok(c.gramos >= min && c.gramos <= max && c.gramos % 10 === 0, `${c.tipo}: ${c.gramos}`);
		(pesos[c.tipo] ??= new Set()).add(c.gramos);
	}
	for (const tipo of ['roquefort', 'mardelplata', 'gruyere']) assert.ok(pesos[tipo]?.size > 3, `${tipo} sale siempre igual`);
});

test('un queso en el bolso suma su peso en gramos', () => {
	const e = nuevoEstado({ semilla: 1 });
	colocar(e, 'sardo', e.x, BOLSO.y - 1);
	const pasa = avanzar(e);
	assert.equal(pasa.atrapados.length, 1);
	assert.equal(e.gramos, QUESOS.sardo.gramos[1]);
	assert.ok(Number.isInteger(e.gramos));
	assert.equal(kilos(12400), '12,4');
	assert.equal(kilos(500), '0,5');
	assert.equal(kilos(0), '0,0');
});

test('algo sucio en el bolso mancha, cuesta una vida y da 1 s sin perder otra', () => {
	const e = nuevoEstado({ semilla: 1 });
	const sucia = () => colocar(e, 'mugre', e.x, BOLSO.y - 1);
	sucia();
	const pasa = avanzar(e);
	assert.equal(pasa.sucio?.tipo, 'mugre');
	assert.equal(e.vidas.quedan, 2);
	ubicar(e);
	assert.ok(e.manchado > 0);
	assert.equal(e.gramos, 0);
	sucia();
	assert.equal(avanzar(e).sucio, null);
	assert.equal(e.vidas.quedan, 2);
	for (let i = 0; i < segundos(VIDAS.invulnerable); i++) avanzar(e);
	e.cosas = [];
	sucia();
	avanzar(e);
	assert.equal(e.vidas.quedan, 1);
});

test('un queso que cae al piso se aplasta y no cuesta nada', () => {
	const e = nuevoEstado({ semilla: 1 });
	colocar(e, 'mardelplata', 20, MUNDO.piso - 18);
	e.x = e.objetivo = bolsoMax(e);
	const pasa = avanzar(e);
	assert.equal(pasa.aplastados.length, 1);
	assert.equal(e.vidas.quedan, 3);
	assert.equal(e.gramos, 0);
});

test('sin vidas, termina', () => {
	const { e } = jugar(7, 900, malo);
	assert.equal(e.terminado, true);
	assert.equal(avanzar(e).fin, false);
});

test('Kiribiki va al dedo con velocidad máxima, sin teletransportarse', () => {
	const e = nuevoEstado({ semilla: 1 });
	controlar(e, 10_000.4);
	assert.equal(e.objetivo, bolsoMax(e));
	controlar(e, 300.6);
	assert.equal(e.objetivo, 301);
	let maxPaso = 0;
	for (let i = 0; i < segundos(2); i++) {
		const antes = e.x;
		avanzar(e);
		maxPaso = Math.max(maxPaso, Math.abs(e.x - antes));
	}
	assert.ok(maxPaso <= KIRIBIKI.velocidadMax * PASO + 1e-9);
	assert.ok(Math.abs(e.x - 301) < 1, `quedó en ${e.x}`);
	// Inercia: al dar la vuelta, primero frena
	controlar(e, BOLSO_MIN);
	avanzar(e);
	assert.ok(e.v > -KIRIBIKI.velocidadMax / 2);
});

test('nivel nuevo cada 20 s si no atrapa nada', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 99;
	let subidas = 0;
	for (let i = 0; i < segundos(NIVEL.cadaSegundos * 2 + 1); i++) {
		e.cosas = [];
		if (avanzar(e).nivel) subidas++;
	}
	assert.equal(subidas, 2);
	assert.equal(e.nivel, 2);
});

test('nivel nuevo apenas junta 5 kg, aunque no hayan pasado 20 s, y la cuenta vuelve a cero', () => {
	const e = nuevoEstado({ semilla: 3 });
	for (let i = 0; i < 300; i++) avanzar(e);
	e.cosas = [];
	e.gramosNivel = NIVEL.cadaGramos - 100;
	colocar(e, 'roquefort', e.x, BOLSO.y - 1);
	assert.equal(avanzar(e).nivel, true);
	assert.equal(e.nivel, 1);
	assert.equal(e.gramosNivel, 0);
	assert.equal(e.nivelDesde, e.pasos);
	assert.ok(tiempo(e) < NIVEL.cadaSegundos);
});

test('cada nivel cae más rápido, más seguido y más sucio, hasta un tope', () => {
	assert.ok(velocidadCaida(1) > velocidadCaida(0));
	assert.ok(cadaCuanto(1) < cadaCuanto(0));
	assert.ok(probSucio(1) > probSucio(0));
	assert.equal(probDoble(NIVEL.dobleDesde - 1), 0);
	assert.ok(probDoble(NIVEL.dobleDesde) > 0);
	assert.equal(velocidadCaida(999), NIVEL.caida.max);
	assert.equal(cadaCuanto(999), NIVEL.cada.min);
	assert.equal(probSucio(999), NIVEL.probSucio.max);
	assert.equal(probDoble(999), NIVEL.probDoble.max);
});

test('el queso con chocolate prende el imán: entran los quesos que cruzan cerca, no la mugre', () => {
	const e = nuevoEstado({ semilla: 1 });
	colocar(e, 'chocolate', e.x, BOLSO.y - 1);
	assert.equal(avanzar(e).iman, true);
	ubicar(e);
	assert.equal(e.iman, IMAN.duracion);
	const cerca = BOLSO.ancho / 2 + 40;
	assert.ok(cerca < IMAN.alcance);
	colocar(e, 'mardelplata', e.x + cerca, BOLSO.y - 1);
	colocar(e, 'mugre', e.x - cerca, BOLSO.y - 1);
	const pasa = avanzar(e);
	assert.equal(pasa.atrapados.length, 1);
	assert.equal(pasa.sucio, null);
	for (let i = 0; i < segundos(IMAN.duracion); i++) avanzar(e);
	ubicar(e);
	assert.equal(e.iman, 0);
	colocar(e, 'mardelplata', e.x + cerca, BOLSO.y - 1);
	assert.equal(avanzar(e).atrapados.length, 0);
});

test('la telaraña se hamaca sin pasarse y las migas se abren en el aire', () => {
	const { soltadas } = jugar(5, 120, malo, { inmortal: true });
	const tela = soltadas.find((c) => c.tipo === 'telarana');
	const migas = soltadas.find((c) => c.tipo === 'migas');
	assert.ok(tela && migas);
	const e = nuevoEstado({ semilla: 1 });
	const t = colocar(e, 'telarana', tela.x0, 100, tela.v, tela.fase);
	const m = colocar(e, 'migas', migas.x0, 100, migas.v);
	assert.equal(m.r, SUCIOS.migas.radioInicial);
	const xs = [];
	for (let i = 0; i < segundos(SUCIOS.telarana.ciclo); i++) {
		avanzar(e);
		ubicar(e);
		xs.push(t.x - t.x0);
	}
	assert.ok(Math.max(...xs) > SUCIOS.telarana.hamaca * 0.9 && Math.min(...xs) < -SUCIOS.telarana.hamaca * 0.9);
	assert.ok(xs.every((d) => Math.abs(d) <= SUCIOS.telarana.hamaca + 1e-9));
	assert.equal(m.r, SUCIOS.migas.radio);
});

test('antes de soltar un sardo o un queso con chocolate, la máquina avisa', () => {
	let avisos = 0;
	let grandes = 0;
	const e = nuevoEstado({ semilla: 11 });
	for (let i = 0; i < segundos(300); i++) {
		e.vidas.quedan = 3;
		const pasa = avanzar(e);
		if (pasa.aviso) avisos++;
		grandes += pasa.soltadas.filter((c) => QUESOS[c.tipo]?.grande).length;
	}
	assert.ok(grandes > 0);
	assert.ok(avisos - grandes === 0 || avisos - grandes === 1, `${avisos} avisos para ${grandes} grandes`);
	assert.ok(e.maquina.x >= MAQUINA.margen && e.maquina.x <= e.ancho - MAQUINA.margen);
});

// Por semilla se comparan los kilos; la duración, en promedio: el que junta más kilos sube de nivel antes y su
// partida se pone más difícil, así que en alguna semilla el quieto puede durar un poco más.
test('simulación: el jugador bueno junta mucho más queso y en promedio dura más que el malo', () => {
	const resultados = [];
	for (let semilla = 1; semilla <= 12; semilla++) {
		const b = jugar(semilla, 600, bueno).e;
		const m = jugar(semilla, 600, malo).e;
		resultados.push({ semilla, bueno: [b.gramos, tiempo(b), b.nivel], malo: [m.gramos, tiempo(m), m.nivel] });
		assert.ok(b.gramos > m.gramos, JSON.stringify(resultados.at(-1)));
		assert.ok(tiempo(b) > 45, `semilla ${semilla}: el bueno duró ${tiempo(b).toFixed(1)} s`);
		assert.ok(b.nivel >= 4, `semilla ${semilla}: el bueno llegó al nivel ${b.nivel}`);
	}
	const total = (i) => resultados.reduce((s, r) => s + r[i][0], 0);
	assert.ok(total('bueno') > total('malo') * 5, JSON.stringify(resultados));
	const promedio = (i) => resultados.reduce((s, r) => s + r[i][1], 0) / resultados.length;
	assert.ok(promedio('bueno') > promedio('malo') * 1.3, JSON.stringify(resultados));
	assert.ok(resultados.every((r) => r.malo[1] < 300), JSON.stringify(resultados));
});

test('los quesos del estante son los que la máquina suelta después, en orden', () => {
	const e = nuevoEstado({ semilla: 21 });
	const anunciados = [...quesosQueVienen(e)];
	assert.ok(anunciados.length > 0);
	const soltados = [];
	for (let i = 0; i < segundos(60) && soltados.length < 30; i++) {
		e.vidas.quedan = 3;
		for (const c of avanzar(e).soltadas) if (esQueso(c)) soltados.push(c.tipo);
	}
	assert.deepEqual(soltados.slice(0, anunciados.length), anunciados);
});

test('el ancho de la partida: entre el mínimo y el máximo, y lo que cae llega a los bordes', () => {
	assert.equal(anchoValido(100), MUNDO.anchoMin);
	assert.equal(anchoValido(5000), MUNDO.anchoMax);
	assert.equal(anchoValido(480.4), 480);
	for (const ancho of [MUNDO.anchoMin, MUNDO.anchoMax]) {
		const { e, soltadas } = jugar(4, 200, malo, { inmortal: true, ancho });
		assert.equal(e.ancho, ancho);
		const xs = soltadas.map((c) => c.x0);
		assert.ok(Math.min(...xs) < 60 && Math.max(...xs) > ancho - 60, `${ancho}: de ${Math.min(...xs)} a ${Math.max(...xs)}`);
		assert.ok(xs.every((x) => x >= MAQUINA.margen && x <= ancho - MAQUINA.margen));
	}
});
