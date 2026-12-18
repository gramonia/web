import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLimpieza, pasada, nuevoTrazo, celdas, capasQueSaca } from '../public/jugar/keimy/limpieza.js';
import { piezaLimpia } from '../public/jugar/keimy/piezas.js';
import { MUGRES, HERRAMIENTAS, REINGRESO_MS } from '../public/jugar/keimy/config.js';

const rect = (x, y, ancho, alto) => ({ tipo: 'rect', x, y, ancho, alto, radio: 0 });

// Objetos de prueba, fuera del catálogo: una tela delicada y un plato con su capa mojada
const tela = {
	id: 'pruebaTela',
	ancho: 100,
	alto: 100,
	piezas: [
		{
			id: 'tela',
			tela: 'delicada',
			forma: rect(0, 0, 100, 100),
			manchas: [
				{ id: 'barro', mugre: 'barro', forma: rect(0, 0, 30, 30) },
				{ id: 'hojas', mugre: 'hojas', forma: rect(40, 0, 30, 30) },
				{ id: 'gris', mugre: 'destenido', forma: rect(0, 50, 30, 30) },
			],
		},
	],
};
const plato = {
	id: 'pruebaPlato',
	ancho: 60,
	alto: 60,
	piezas: [
		{
			id: 'plato',
			forma: rect(0, 0, 60, 60),
			manchas: [
				{ id: 'grasa', mugre: 'grasa', forma: rect(0, 0, 60, 60) },
				{ id: 'mojado', mugre: 'mojado', alFinal: true, forma: rect(0, 0, 60, 60) },
			],
		},
	],
};

const centroDe = (objeto, pieza, mancha) => {
	const p = objeto.piezas.find((x) => x.id === pieza);
	const [x, y] = celdas(p, p.manchas.find((m) => m.id === mancha))[0];
	return { x, y };
};
const frotar = (estado, objeto, herramienta, punto, ahora = 0) => pasada(estado, objeto, nuevoTrazo(), { herramienta, desde: punto, hasta: punto, ahora });

test('grasa: 6 capas; la sacan agua y jabón (1), detergente (3) y quitamanchas (2), y nada más', () => {
	assert.equal(MUGRES.grasa.capas, 6);
	const esperado = { dedo: 0, trapo: 0, cepillo: 0, aguaJabon: 1, detergente: 3, quitamanchas: 2 };
	for (const [h, n] of Object.entries(esperado)) assert.equal(capasQueSaca(h, 'grasa'), n, h);
});

test('las mugres nuevas tienen sus capas y sus herramientas', () => {
	assert.equal(MUGRES.hojas.capas, 3);
	assert.equal(MUGRES.destenido.capas, 4);
	assert.equal(MUGRES.mojado.capas, 2);
	assert.equal(capasQueSaca('dedo', 'hojas'), 1);
	assert.equal(capasQueSaca('trapo', 'hojas'), 1);
	assert.equal(capasQueSaca('jabonPetalos', 'hojas'), 2);
	assert.equal(capasQueSaca('jabonPetalos', 'barro'), 2);
	assert.equal(capasQueSaca('aguaPozo', 'destenido'), 1);
});

test('el desteñido solo lo saca el agua del Pozo Sanador', () => {
	for (const h of Object.keys(HERRAMIENTAS)) assert.equal(capasQueSaca(h, 'destenido') > 0, h === 'aguaPozo', h);
	for (const h of Object.keys(HERRAMIENTAS)) assert.equal(capasQueSaca(h, 'destenido', 'delicada') > 0, h === 'aguaPozo', h);
});

test('lo mojado solo lo saca el repasador, y el repasador no saca otra cosa', () => {
	for (const h of Object.keys(HERRAMIENTAS)) assert.equal(capasQueSaca(h, 'mojado') > 0, h === 'repasador', h);
	assert.deepEqual(HERRAMIENTAS.repasador.saca, { mojado: 1 });
});

test('tela delicada: detergente, quitamanchas, cepillo y plumero no sirven, aunque la tabla diga que sí', () => {
	assert.equal(capasQueSaca('quitamanchas', 'barro'), 3);
	for (const h of ['detergente', 'quitamanchas', 'cepillo', 'plumero', 'aguaJabon']) {
		assert.equal(capasQueSaca(h, 'barro', 'delicada'), 0, h);
		assert.equal(capasQueSaca(h, 'hojas', 'delicada'), 0, h);
	}
	assert.equal(capasQueSaca('dedo', 'hojas', 'delicada'), 1);
	assert.equal(capasQueSaca('trapo', 'hojas', 'delicada'), 1);
	assert.equal(capasQueSaca('jabonPetalos', 'barro', 'delicada'), 2);
	assert.equal(capasQueSaca('jabonPetalos', 'hojas', 'delicada'), 2);
});

test('sobre la tela delicada, la pasada con quitamanchas no saca nada y avisa que es por la tela', () => {
	const estado = nuevaLimpieza(tela);
	const enBarro = centroDe(tela, 'tela', 'barro');
	const mal = frotar(estado, tela, 'quitamanchas', enBarro);
	assert.equal(mal.sacadas, 0);
	assert.equal(mal.noSirve, true);
	assert.equal(mal.porLaTela, true);
	assert.equal(estado.piezas.tela.manchas.barro[0], MUGRES.barro.capas);
	frotar(estado, tela, 'jabonPetalos', enBarro);
	assert.equal(estado.piezas.tela.manchas.barro[0], MUGRES.barro.capas - 2);
	// El detergente no saca desteñido en ninguna tela, pero sobre esta tampoco se usa: también avisa
	assert.equal(frotar(estado, tela, 'detergente', centroDe(tela, 'tela', 'gris')).porLaTela, true);
	// El dedo tampoco saca barro, pero eso no es culpa de la tela
	const dedo = frotar(estado, tela, 'dedo', enBarro, REINGRESO_MS);
	assert.equal(dedo.noSirve, true);
	assert.equal(dedo.porLaTela, false);
});

test('donde pasa el agua del Pozo Sanador, el desteñido sale de a una capa', () => {
	const estado = nuevaLimpieza(tela);
	const enGris = centroDe(tela, 'tela', 'gris');
	assert.equal(frotar(estado, tela, 'jabonPetalos', enGris).sacadas, 0);
	frotar(estado, tela, 'aguaPozo', enGris);
	assert.equal(estado.piezas.tela.manchas.gris[0], MUGRES.destenido.capas - 1);
});

test('lo mojado aparece recién al terminar la mugre, y la pieza queda limpia cuando el repasador la seca', () => {
	const estado = nuevaLimpieza(plato);
	const punto = centroDe(plato, 'plato', 'grasa');
	assert.equal(frotar(estado, plato, 'repasador', punto).sacadas, 0);
	estado.piezas.plato.manchas.grasa.fill(0);
	assert.equal(piezaLimpia(estado, 'plato'), false);
	frotar(estado, plato, 'repasador', punto);
	assert.equal(estado.piezas.plato.manchas.mojado[0], 1);
	frotar(estado, plato, 'repasador', punto, REINGRESO_MS);
	assert.equal(estado.piezas.plato.manchas.mojado[0], 0);
	estado.piezas.plato.manchas.mojado.fill(0);
	assert.equal(piezaLimpia(estado, 'plato'), true);
});
