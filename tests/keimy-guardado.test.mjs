import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrar, deserializar, serializar } from '../public/jugar/keimy/guardado.js';
import { nuevaPartida, empezarLimpieza, VERSION } from '../public/jugar/keimy/partida.js';
import { sacar } from '../public/jugar/keimy/piezas.js';
import { objetoPorId } from '../public/jugar/keimy/catalogo.js';
import { nuevaLimpieza } from '../public/jugar/keimy/limpieza.js';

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

// La mugre de un objeto, tal cual la arma el catálogo, con algunas celdas ya limpias
function mugreDe(id, limpias = {}) {
	const piezas = nuevaLimpieza(objetoPorId(id)).piezas;
	for (const [pieza, mancha] of Object.entries(limpias)) piezas[pieza].manchas[mancha].fill(0);
	return Object.fromEntries(Object.entries(piezas).map(([pieza, p]) => [pieza, p.manchas]));
}

// Una partida guardada por la versión 2: el celular a medio arreglar (un tornillo con 2 vueltas, la pantalla rota
// ya guardada y otro tornillo listo), una pantalla de repuesto comprada y la cajita guardada para después.
// No cambiarla: si el formato cambia, esta partida se tiene que seguir abriendo igual.
const celular = mugreDe('telefono', { funda: 'mermeladaFunda' });
const cajita = mugreDe('cajita');
const PARTIDA_V2 = {
	version: 2,
	piedras: { total: 9, porColor: { rojo: 2, naranja: 1, amarillo: 2, verde: 1, celeste: 1, azul: 1, violeta: 1 } },
	herramientas: ['dedo', 'trapo', 'repasador', 'aguaJabon', 'destornillador'],
	repuestos: { pantallaRepuesto: 1, cuerdaRepuesto: 0 },
	etapa: 1,
	estanteria: [{ objeto: 'teclado', cliente: 'kiribiki', etapa: 1, veces: 3, fecha: '2026-12-18' }],
	encargo: {
		objeto: 'telefono',
		cliente: 'papa',
		fase: 'limpiando',
		perfume: false,
		limpieza: {
			objeto: 'telefono',
			piezas: {
				tapa: { montada: true, rota: false, arreglos: [], manchas: celular.tapa },
				tornillo1: { montada: true, rota: true, arreglos: [{ id: 'tornillosFlojos', paso: 0, avance: 2 }], manchas: {} },
				tornillo2: { montada: true, rota: false, arreglos: [], manchas: {} },
				tornillo3: { montada: true, rota: true, arreglos: [{ id: 'tornillosFlojos', paso: 0, avance: 0 }], manchas: {} },
				tornillo4: { montada: true, rota: true, arreglos: [{ id: 'tornillosFlojos', paso: 0, avance: 0 }], manchas: {} },
				pantalla: { montada: false, rota: true, guardada: true, arreglos: [{ id: 'pantallaRajada', paso: 1, avance: 0 }], manchas: { mermelada: celular.pantalla.mermelada.map(() => 0), mermelada2: celular.pantalla.mermelada2.map(() => 0), huellas: celular.pantalla.huellas.map(() => 0) } },
				funda: { montada: false, rota: false, arreglos: [], manchas: celular.funda },
			},
		},
	},
	pendientes: [
		{
			objeto: 'cajita',
			cliente: 'anita',
			fase: 'limpiando',
			perfume: false,
			apartado: 4,
			limpieza: {
				objeto: 'cajita',
				piezas: {
					mecanismo: { montada: true, rota: true, arreglos: [{ id: 'cuerdaCortada', paso: 0, avance: 0 }], manchas: cajita.mecanismo },
					bailarina: { montada: false, rota: true, arreglos: [{ id: 'bailarinaDespegada', paso: 0, avance: 0 }], manchas: cajita.bailarina },
					tapa: { montada: true, rota: false, arreglos: [], manchas: cajita.tapa },
				},
			},
		},
	],
	sonido: { efectos: true, musica: true },
	azar: 98765,
	atendidos: 5,
};

test('una partida v2 de ejemplo se abre igual: arreglos a medias, repuestos y guardados para después', () => {
	assert.deepEqual(migrar(structuredClone(PARTIDA_V2)), PARTIDA_V2);
	assert.deepEqual(deserializar(JSON.stringify(PARTIDA_V2)), PARTIDA_V2);
});

test('arreglos guardados que no existen o con pasos de más se corrigen', () => {
	const datos = structuredClone(PARTIDA_V2);
	datos.encargo.limpieza.piezas.tornillo1.arreglos = [{ id: 'rayon', paso: 0 }, { id: 'tornillosFlojos', paso: 7, avance: -3 }];
	datos.repuestos = { pantallaRepuesto: -2, cuerdaRepuesto: 'muchas', tornillos: 4 };
	datos.pendientes = [...datos.pendientes, ...datos.pendientes, ...datos.pendientes, datos.pendientes[0], { objeto: 'nave' }];
	const p = migrar(datos);
	assert.deepEqual(p.encargo.limpieza.piezas.tornillo1.arreglos, [{ id: 'tornillosFlojos', paso: 0, avance: 0 }]);
	assert.deepEqual(p.repuestos, { pantallaRepuesto: 0, cuerdaRepuesto: 0 });
	assert.equal(p.pendientes.length, 3);
});

function encargoDelTeclado(p) {
	const o = objetoPorId('teclado');
	p.encargo = { objeto: o.id, cliente: o.cliente, fase: 'llega', perfume: false, limpieza: nuevaLimpieza(o) };
	return p.encargo;
}

test('guardar y abrir da la misma partida, con el encargo a medio limpiar', () => {
	const p = nuevaPartida(77);
	const e = encargoDelTeclado(p);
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
	const e = encargoDelTeclado(p);
	empezarLimpieza(p);
	e.limpieza.piezas.carcasa.manchas.migas = [0];
	const abierta = deserializar(serializar(p));
	assert.equal(abierta.encargo.fase, 'llega');
	assert.ok(abierta.encargo.limpieza.piezas.carcasa.manchas.migas.length > 1);
});

test('el teléfono antiguo guardado a medio arreglar vuelve con sus pedazos puestos, sin repetidos ni inventados', () => {
	const p = nuevaPartida(2);
	const objeto = objetoPorId('telefonoAntiguo');
	p.encargo = { objeto: objeto.id, cliente: objeto.cliente, fase: 'limpiando', perfume: false, limpieza: nuevaLimpieza(objeto) };
	p.encargo.limpieza.piezas.carcasa.arreglos[0] = { id: 'carcasaRota', paso: 0, avance: 1, puestos: [1] };
	p.encargo.limpieza.piezas.disco.arreglos[0] = { id: 'discoRota', paso: 0, avance: 9, puestos: [0, 0, 7, 'x'] };
	const e = deserializar(serializar(p)).encargo.limpieza;
	assert.deepEqual(e.piezas.carcasa.arreglos, [{ id: 'carcasaRota', paso: 0, avance: 1, puestos: [1] }]);
	assert.deepEqual(e.piezas.disco.arreglos, [{ id: 'discoRota', paso: 0, avance: 1, puestos: [0] }]);
	assert.deepEqual(e.piezas.cable.arreglos, [{ id: 'cableRota', paso: 0, avance: 0, puestos: [] }]);
});
