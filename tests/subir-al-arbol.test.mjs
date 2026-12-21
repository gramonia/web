// Tests del modelo de Subir al Árbol (public/jugar/subir-al-arbol/reglas.js). No se testea el dibujo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoEstado, avanzar, controlar, metros, puntaje, etapaDe, alturaDeSalto, maximoParaCruzar, arbolCompleto, BORDE_TRONCO, ALTURA_COPA, ALTURA_ESPACIO } from '../public/jugar/subir-al-arbol/reglas.js';
import { PASO, FISICA, METRO, COPA, PERSONAJE, CAMINO, TIPOS, VIDAS, PUNTAJE, MUNDO, PLUMAS, INVULNERABLE, ESTRELLAS, CASCO } from '../public/jugar/subir-al-arbol/config.js';
import { perfecto } from './subir-al-arbol-jugador.mjs';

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

test('el árbol: las ramas salen del tronco y el camino respeta la regla de oro', () => {
	for (const semilla of [3, 9, 27]) {
		const ramas = arbolEntero(semilla);
		for (const r of ramas) {
			const izquierda = r.x - r.ancho / 2, derecha = r.x + r.ancho / 2;
			assert.ok(izquierda >= -0.001 && derecha <= MUNDO.ancho + 0.001, `rama fuera de la pantalla en ${r.y}`);
			if (r.lado === 0 || r.rescate) continue;
			const base = r.lado < 0 ? derecha : izquierda;
			assert.ok(Math.abs(base - BORDE_TRONCO[r.lado]) < 1e-6, `rama que no sale del tronco en ${r.y}`);
		}
		const camino = ramas.filter((r) => r.camino);
		assert.equal(camino.at(-1).tipo, 'copa');
		assert.equal(camino.at(-1).y, ALTURA_COPA);
		for (let i = 1; i < camino.length; i++) {
			const [u, r] = [camino[i - 1], camino[i]];
			const dy = r.y - u.y;
			assert.ok(dy > 0 && dy <= alturaDeSalto(u.y) * CAMINO.margenSalto + 1e-6, `salto de ${dy.toFixed(0)} en ${u.y.toFixed(0)}`);
			if (u.lado !== 0 && r.lado !== 0 && u.lado !== r.lado) {
				assert.ok(dy <= maximoParaCruzar(u.y) + 1e-6, `cruce de ${dy.toFixed(0)} en ${u.y.toFixed(0)}`);
				assert.ok(!['seca', 'nube'].includes(u.tipo), `cruce desde una ${u.tipo} en ${u.y.toFixed(0)}`);
			}
		}
	}
});

test('ramas secas y nubes según la altura: nada hasta 200 m, cada vez más, y sin comunes en los últimos 100 m', () => {
	const tramos = [[0, 200], [200, 500], [500, 1500], [1500, 2000], [2000, 2400], [2400, 2500]].map(([desde, hasta]) => ({ desde, hasta, seca: 0, nube: 0, total: 0 }));
	for (let semilla = 1; semilla <= 20; semilla++) {
		for (const r of arbolCompleto(semilla).ramas) {
			const m = r.y / METRO;
			const t = tramos.find((t) => m >= t.desde && m < t.hasta);
			if (!t || r.piso || r.tipo === 'copa') continue;
			t.total++;
			if (r.tipo === 'seca' || r.tipo === 'nube') t[r.tipo]++;
		}
	}
	const parte = (t, tipo) => t[tipo] / t.total;
	const [hasta200, hasta500, hasta1500, hasta2000, hasta2400, ultimos] = tramos;
	assert.equal(hasta200.seca + hasta200.nube, 0);
	assert.equal(hasta500.nube, 0);
	assert.ok(parte(hasta500, 'seca') > 0.04 && parte(hasta500, 'seca') < 0.16, `${parte(hasta500, 'seca')}`);
	assert.ok(parte(hasta1500, 'seca') > 0.14 && parte(hasta1500, 'seca') < 0.26 && parte(hasta1500, 'nube') > 0.02 && parte(hasta1500, 'nube') < 0.09);
	assert.ok(parte(hasta2000, 'seca') > 0.4 && parte(hasta2000, 'nube') > 0.08);
	assert.ok(1 - parte(hasta2400, 'seca') - parte(hasta2400, 'nube') < 0.2, 'de 2000 a 2400, casi todas se rompen');
	assert.equal(ultimos.total, ultimos.seca + ultimos.nube, 'en los últimos 100 m no hay ramas comunes');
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

test('la rama seca se quiebra un momento después de pisarla', () => {
	const { e, rama } = enRama('seca');
	pasos(e, TIPOS.seca.quiebre - 0.05);
	assert.equal(rama.cae, false);
	const lista = pasos(e, 0.1);
	assert.ok(lista.some((p) => p.quiebre));
	assert.equal(rama.cae, true);
	assert.equal(e.apoyo, null);
});

test('la rama seca también se quiebra al saltar desde ella', () => {
	const { e, rama } = enRama('seca');
	const p = pasos(e, PASO, false, false, true);
	assert.equal(p[0].salto, true);
	assert.equal(rama.cae, true);
});

test('la nube desaparece a los 0,4 s y Sofía se cae, salvo que salte antes', () => {
	const { e, rama } = enRama('nube');
	pasos(e, TIPOS.nube.desaparece - 0.05);
	assert.equal(rama.cae, false);
	assert.ok(e.y < 600, 'se hunde un poco');
	const lista = pasos(e, 0.1);
	assert.ok(lista.some((p) => p.desaparece));
	assert.equal(rama.cae, true);
	assert.equal(e.apoyo, null);
	const y = rama.y;
	pasos(e, 0.3);
	assert.equal(rama.y, y, 'la nube no se cae: desaparece');
	assert.ok(e.y < y);
	assert.ok(TIPOS.nube.desaparece < TIPOS.seca.quiebre, 'la seca dura más que la nube');
	const otra = enRama('nube');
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

test('herida no camina ni salta: hay que esperar a que se levante', () => {
	const e = nuevoEstado({ semilla: 5 });
	Object.assign(e, { camara: 500, y: 100, vy: 0, apoyo: null });
	assert.equal(avanzar(e, PASO).caida, true);
	const x = e.x;
	const mientras = pasos(e, INVULNERABLE - 0.1, true, false, true);
	assert.ok(mientras.every((p) => !p.salto), 'no salta herida');
	assert.equal(e.x, x, 'no camina herida');
	pasos(e, 0.2);
	assert.equal(e.triste, 0);
	assert.equal(pasos(e, PASO, false, false, true)[0].salto, true, 'levantada, salta');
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

test('las plumas: salen con la semilla, separadas, y caen despacito al entrar en la pantalla', () => {
	const { plumas } = arbolCompleto(4);
	assert.ok(plumas.length >= 40, `${plumas.length} plumas`);
	for (let i = 1; i < plumas.length; i++) assert.ok(plumas[i].y0 - plumas[i - 1].y0 >= PLUMAS.separacion);
	assert.ok(plumas.every((p) => p.y0 < ALTURA_COPA && p.x0 >= PLUMAS.margen && p.x0 <= MUNDO.ancho - PLUMAS.margen));
	const e = nuevoEstado({ semilla: 4 });
	const p = e.plumasEnElAire[0];
	Object.assign(e, { camara: p.y0 - MUNDO.alto + 100, x: p.x0 < MUNDO.ancho / 2 ? MUNDO.ancho - 20 : 20, y: p.y0 - 300, apoyo: null, vy: 0 });
	e.ramas.push({ lado: 0, x: e.x, ancho: 40, y: e.y, tipo: 'gruesa', cae: false, vy: 0, giro: 0, golpe: 0 });
	pasos(e, 1);
	assert.ok(p.y < p.y0 && p.y0 - p.y <= PLUMAS.caida + 1, 'cae despacito');
});

test('agarrar una pluma suma; cada 3, una vida más (hasta 5)', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 2;
	const vidas = [];
	for (let i = 0; i < 3; i++) {
		e.plumasEnElAire = [{ id: i, x0: e.x, y0: e.y + 30, x: e.x, y: e.y + 30, fase: -Math.PI / 2, cayendo: 0 }];
		const p = avanzar(e, PASO);
		assert.equal(p.pluma?.id, i);
		vidas.push(p.vidaExtra);
	}
	assert.equal(e.plumas, 3);
	assert.deepEqual(vidas, [false, false, true]);
	assert.equal(e.vidas.quedan, 3);
	e.vidas.quedan = VIDAS.max;
	e.plumas = 5;
	e.plumasEnElAire = [{ id: 9, x0: e.x, y0: e.y + 30, x: e.x, y: e.y + 30, fase: -Math.PI / 2, cayendo: 0 }];
	assert.equal(avanzar(e, PASO).vidaExtra, false);
	assert.equal(e.vidas.quedan, VIDAS.max);
});

test('puntaje: metros + plumas × 5 + vidas × 10', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.maxima = 100 * METRO;
	e.plumas = 4;
	e.vidas.quedan = 2;
	assert.equal(puntaje(e), 100 + 4 * 5 + 2 * 10);
	assert.deepEqual([PUNTAJE.pluma, PUNTAJE.vida], [5, 10]);
	const llego = jugar(1, 600, perfecto()).e;
	assert.ok(llego.ganado);
	assert.equal(puntaje(llego), COPA + llego.plumas * 5 + llego.vidas.quedan * 10);
});

test('las estrellas fugaces: solo en el espacio, de la semilla, y no cambian el árbol ni las plumas', () => {
	const con = arbolCompleto(21);
	assert.ok(con.estrellas.length >= 10, `${con.estrellas.length} estrellas`);
	assert.ok(con.estrellas.every((s, i) => s.y0 >= ALTURA_ESPACIO && s.y0 < ALTURA_COPA && (i === 0 || s.y0 - con.estrellas[i - 1].y0 >= ESTRELLAS.separacion[0])));
	assert.ok(con.estrellas.some((s) => s.grande) && con.estrellas.some((s) => !s.grande), 'chicas y grandes');
	assert.ok(con.estrellas.some((s) => s.dir > 0) && con.estrellas.some((s) => s.dir < 0), 'para los dos lados');
	assert.deepEqual(arbolCompleto(21).estrellas, con.estrellas);
});

test('tocar una estrella da 2 plumas, que no cuentan para las vidas', () => {
	const e = nuevoEstado({ semilla: 3 });
	e.vidas.quedan = 2;
	e.plumasQueCaen = 2; // a una pluma de la vida extra
	const s = { id: 0, y0: e.y + 30, x0: e.x, x: e.x, y: e.y + 30, dir: 1, v: 0, grande: true, radio: 17, vuela: 0 };
	e.estrellas = [s];
	const p = avanzar(e, PASO);
	assert.equal(p.estrella, s);
	assert.equal(e.plumas, ESTRELLAS.plumas);
	assert.equal(p.vidaExtra, false);
	assert.equal(e.vidas.quedan, 2);
	assert.equal(e.estrellas.length, 0);
});

test('una estrella arranca al entrar en la pantalla, cruza de costado y se va', () => {
	const e = nuevoEstado({ semilla: 3 });
	const s = e.estrellas[0];
	e.estrellas = [s];
	e.camara = s.y0 - MUNDO.alto + ESTRELLAS.entra + 1;
	const lejos = { x: MUNDO.ancho / 2, y: e.camara + 200, apoyo: null, vy: 0 }; // debajo de su camino, sin mover la cámara
	Object.assign(e, lejos);
	avanzar(e, PASO);
	assert.ok(s.vuela > 0 && Math.abs(s.x - s.x0) < 5, 'arrancó');
	for (let i = 0; i < 1200 && e.estrellas.length; i++) {
		Object.assign(e, lejos);
		avanzar(e, PASO);
	}
	assert.equal(e.estrellas.length, 0);
	assert.ok(!s.agarrada && Math.abs(s.x - MUNDO.ancho / 2) > MUNDO.ancho / 2 + 100, 'se fue por el otro costado');
	assert.ok(s.y > s.y0, 'subiendo un poco');
});

test('el casco: espera en la primera rama común del espacio, se agarra tocándolo y, si no, vuela hasta Sofía', () => {
	const e = nuevoEstado({ semilla: 7 });
	// Sube la cámara hasta que aparece (con Sofía en el aire, lejos)
	while (!e.casco) {
		e.camara += 500;
		Object.assign(e, { y: e.camara + 300, apoyo: null, vy: 0 });
		avanzar(e, PASO);
	}
	const rama = arbolCompleto(7).ramas.find((r) => r.camino && r.y >= ALTURA_ESPACIO && r.tipo !== 'seca' && r.tipo !== 'nube');
	assert.ok(Math.abs(e.casco.y - CASCO.radio - rama.y) < 1e-9 && e.casco.x === rama.x && !e.casco.vuela, 'en la primera rama común del espacio');
	// Tocándolo
	const a = structuredClone({ x: e.casco.x, y: e.casco.y });
	Object.assign(e, { x: a.x, y: a.y - 10, apoyo: null, vy: 0, camara: a.y - 300 });
	assert.ok(avanzar(e, PASO).casco && e.casco.puesto);
	// Dejado atrás: vuela solo
	const f = nuevoEstado({ semilla: 7 });
	f.casco = { x: 300, y: 100, vuela: false, puesto: false };
	f.x = 40;
	f.y = 100 + CASCO.dejado + 1;
	f.apoyo = { y: f.y, x: 40, ancho: 80, cae: false, tipo: 'gruesa' };
	let puesto = false;
	for (let i = 0; i < 240 && !puesto; i++) puesto = avanzar(f, PASO).casco;
	assert.ok(puesto && f.casco.vuela, 'llegó volando');
});
