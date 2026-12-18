import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoGiro, girar, fraccionDeVuelta, nuevoApretar, apretar, nuevaLinea, trazar } from '../public/jugar/keimy/gestos.js';

const centro = { x: 50, y: 50 };

// Recorre un círculo alrededor del centro en `pasos` puntos por vuelta; devuelve las vueltas que contó
function circulo(g, vueltas, { radio = 20, pasos = 24, sentido = 1, desde = 0 } = {}) {
	let total = 0;
	for (let i = 0; i <= vueltas * pasos; i++) {
		const a = desde + (sentido * i * Math.PI * 2) / pasos;
		total += girar(g, centro.x + Math.cos(a) * radio, centro.y + Math.sin(a) * radio);
	}
	return total;
}

test('una vuelta completa alrededor del centro cuenta una; tres, tres', () => {
	assert.equal(circulo(nuevoGiro(centro), 1), 1);
	assert.equal(circulo(nuevoGiro(centro), 3), 3);
});

test('vale en los dos sentidos', () => {
	assert.equal(circulo(nuevoGiro(centro), 2, { sentido: -1 }), 2);
});

test('media vuelta no cuenta, y queda la fracción para dibujarla', () => {
	const g = nuevoGiro(centro);
	assert.equal(circulo(g, 0.5), 0);
	assert.ok(Math.abs(fraccionDeVuelta(g) - 0.5) < 0.01);
});

test('ir y volver no suma vueltas', () => {
	const g = nuevoGiro(centro);
	for (let k = 0; k < 10; k++) {
		circulo(g, 0.4);
		circulo(g, 0.4, { sentido: -1, desde: 0.4 * Math.PI * 2 });
	}
	assert.equal(g.vueltas, 0);
});

test('los puntos muy cerca del centro o muy lejos no cuentan', () => {
	assert.equal(circulo(nuevoGiro(centro, { radioMin: 6, radioMax: 40 }), 2, { radio: 3 }), 0);
	assert.equal(circulo(nuevoGiro(centro, { radioMin: 6, radioMax: 40 }), 2, { radio: 80 }), 0);
});

test('un salto grande entre dos puntos no cuenta como giro', () => {
	const g = nuevoGiro(centro);
	// Tres puntos en triángulo: cada salto es de un tercio de vuelta
	for (let i = 0; i < 9; i++) girar(g, centro.x + Math.cos((i * 2 * Math.PI) / 3) * 20, centro.y + Math.sin((i * 2 * Math.PI) / 3) * 20);
	assert.equal(g.vueltas, 0);
});

test('mantener apretado cuenta los segundos con el dedo quieto y vuelve a cero si sale o se mueve', () => {
	const m = nuevoApretar({ tipo: 'rect', x: 0, y: 0, ancho: 40, alto: 40 });
	assert.equal(apretar(m, 20, 20, 1000), 0);
	assert.equal(apretar(m, 22, 21, 1600), 0.6);
	assert.equal(apretar(m, 21, 20, 2000), 1);
	assert.equal(apretar(m, 100, 100, 2100), 0);
	assert.equal(apretar(m, 20, 20, 2200), 0);
	assert.equal(apretar(m, 38, 38, 2500), 0);
	assert.equal(apretar(m, 38, 38, 3000), 0.5);
});

test('la línea suma solo lo que se recorre dentro de la zona', () => {
	const l = nuevaLinea({ tipo: 'rect', x: 0, y: 0, ancho: 50, alto: 10 });
	trazar(l, 0, 5);
	trazar(l, 30, 5);
	trazar(l, 80, 5);
	trazar(l, 40, 5);
	trazar(l, 45, 5);
	assert.equal(l.largo, 35);
});
