import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrar, deserializar, serializar } from '../public/jugar/keimy/guardado.js';
import { nuevaPartida, nuevoEncargo, empezarLimpieza, VERSION } from '../public/jugar/keimy/partida.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';

// Una partida guardada por la versión 1, tal cual queda en localStorage. No cambiarla: si el formato cambia,
// esta partida se tiene que seguir abriendo igual.
const PARTIDA_V1 = {
	version: 1,
	piedras: { total: 12, porColor: { rojo: 3, naranja: 1, amarillo: 2, verde: 0, celeste: 4, azul: 1, violeta: 1 } },
	herramientas: ['dedo', 'trapo', 'aguaJabon', 'perfume'],
	etapa: 1,
	estanteria: [{ objeto: 'teclado', cliente: 'kiribiki', etapa: 1, veces: 2, fecha: '2026-12-17' }],
	encargo: null,
	sonido: { efectos: true, musica: false },
	azar: 123456,
	atendidos: 2,
};

// Lo mismo, abierto con la v2: los mismos datos, más el repasador (viene con la tienda), sin repuestos ni pendientes
const PARTIDA_V1_EN_V2 = {
	...structuredClone(PARTIDA_V1),
	version: 2,
	herramientas: ['dedo', 'trapo', 'repasador', 'aguaJabon', 'perfume'],
	repuestos: { pantallaRepuesto: 0, cuerdaRepuesto: 0 },
	pendientes: [],
};

test('una partida v1 de ejemplo se abre igual, con lo nuevo de la v2', () => {
	assert.deepEqual(migrar(structuredClone(PARTIDA_V1)), PARTIDA_V1_EN_V2);
	assert.deepEqual(deserializar(JSON.stringify(PARTIDA_V1)), PARTIDA_V1_EN_V2);
	assert.deepEqual(migrar(PARTIDA_V1_EN_V2), PARTIDA_V1_EN_V2);
});

test('guardar y abrir da la misma partida, con el encargo a medio limpiar', () => {
	const p = nuevaPartida(77);
	const e = nuevoEncargo(p);
	empezarLimpieza(p);
	sacar(e.limpieza, objetoPorId(e.objeto), 'tecla1_1');
	e.limpieza.piezas.carcasa.manchas.migas[0] = 1;
	assert.deepEqual(deserializar(serializar(p)), p);
});

test('una versión más nueva se lee con lo que se entiende', () => {
	const p = migrar({ ...structuredClone(PARTIDA_V1), version: 99, algoNuevo: true });
	assert.equal(p.piedras.total, 12);
	assert.equal(p.version, VERSION);
	assert.equal(p.algoNuevo, undefined);
});

test('JSON roto, vacío o raro: se empieza de cero sin romper', () => {
	for (const texto of ['{roto', '', 'null', '42', '[]', '{"version":0}', null]) {
		const p = deserializar(texto);
		assert.equal(p.piedras.total, 0);
		assert.deepEqual(p.herramientas, ['dedo', 'trapo', 'repasador']);
	}
});

test('datos inválidos se corrigen: piedras negativas, herramientas desconocidas, objetos que no existen', () => {
	const p = migrar({
		version: 1,
		piedras: { total: -5, porColor: { rojo: 'mucho' } },
		herramientas: ['trapo', 'varita', 'plumero'],
		etapa: 9,
		estanteria: [{ objeto: 'nave' }, { objeto: 'cajita', veces: 0 }],
		encargo: { objeto: 'nave' },
	});
	assert.equal(p.piedras.total, 0);
	assert.deepEqual(p.herramientas, ['dedo', 'trapo', 'repasador', 'plumero']);
	assert.equal(p.etapa, 3);
	assert.deepEqual(p.estanteria.map((e) => [e.objeto, e.veces]), [['cajita', 1]]);
	assert.equal(p.encargo, null);
});

test('si la cuenta por color no coincide con el total, manda el total', () => {
	const p = migrar({ ...structuredClone(PARTIDA_V1), piedras: { total: 5, porColor: { rojo: 1 } } });
	assert.equal(p.piedras.total, 5);
	assert.equal(Object.values(p.piedras.porColor).reduce((a, b) => a + b, 0), 5);
});

test('un encargo cuyo objeto cambió en el catálogo vuelve a empezar sucio', () => {
	const p = nuevaPartida(1);
	const e = nuevoEncargo(p);
	empezarLimpieza(p);
	e.limpieza.piezas.carcasa.manchas.migas = [0];
	const abierta = deserializar(serializar(p));
	assert.equal(abierta.encargo.fase, 'llega');
	assert.ok(abierta.encargo.limpieza.piezas.carcasa.manchas.migas.length > 1);
});
