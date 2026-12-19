import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevaPartida, nuevoEncargo, empezarLimpieza, revisar, sePuedeTerminar, necesidades } from '../public/jugar/keimy/partida.js';
import { nuevaLimpieza, limpiarTodo, celdas, pasada, nuevoTrazo, capasQueSaca } from '../public/jugar/keimy/limpieza.js';
import { encastrar, sueltas, enLaPila, tomarDeLaPila } from '../public/jugar/keimy/piezas.js';
import { OBJETOS, objetoPorId, CLIENTES } from '../public/jugar/keimy/catalogo.js';
import { HERRAMIENTAS, MUGRES, PIEDRAS_POR_ARREGLO } from '../public/jugar/keimy/config.js';
import * as arreglos from '../public/jugar/keimy/arreglos.js';
import { terminarEncargo, jugar } from './keimy-jugadores.mjs';

const NUEVOS = ['platos', 'telefono', 'cajita', 'caperuza'];
const TODO = ['aguaJabon', 'detergente', 'quitamanchas', 'destornillador', 'pegamento', 'jabonPetalos', 'aguaPozo'];

// Una partida con todo comprado y un repuesto de cada uno, con el encargo de `id` en el taller
function conEncargo(id) {
	const p = nuevaPartida(4);
	p.herramientas.push(...TODO);
	p.repuestos = { pantallaRepuesto: 1, cuerdaRepuesto: 1 };
	const objeto = objetoPorId(id);
	p.encargo = { objeto: id, cliente: objeto.cliente, fase: 'llega', perfume: false, limpieza: nuevaLimpieza(objeto) };
	return p;
}

test('los objetos jugables tienen celdas en todas sus manchas, y cada mugre y herramienta existe', () => {
	for (const o of OBJETOS.filter((x) => x.jugable)) {
		assert.ok(CLIENTES[o.cliente], o.id);
		for (const p of o.piezas) {
			for (const m of p.manchas) {
				assert.ok(MUGRES[m.mugre], `${o.id}/${p.id}/${m.id}`);
				assert.ok(celdas(p, m).length > 0, `${o.id}/${p.id}/${m.id}`);
			}
			for (const a of p.arreglos ?? []) {
				assert.ok(arreglos.PASOS[a.tipo], `${o.id}/${p.id}/${a.id}`);
				if (a.herramienta) assert.ok(HERRAMIENTAS[a.herramienta], a.herramienta);
			}
		}
	}
});

test('los cuatro objetos nuevos se juegan desde la etapa 1', () => {
	for (const id of NUEVOS) {
		const o = objetoPorId(id);
		assert.equal(o.jugable, true, id);
		assert.equal(o.etapa, 1, id);
	}
	assert.equal(objetoPorId('platos').cliente, 'pasteleros');
	assert.equal(CLIENTES.pasteleros.nombre, 'el Oso, la Jirafa y el Alce');
});

for (const id of NUEVOS) {
	test(`${id}: con todo comprado se termina, limpio y arreglado`, () => {
		const p = conEncargo(id);
		assert.equal(sePuedeTerminar(p, objetoPorId(id)), true);
		const r = terminarEncargo(p);
		assert.equal(r.objeto, id);
		assert.equal(p.repuestos.pantallaRepuesto, id === 'telefono' ? 0 : 1);
		assert.equal(p.repuestos.cuerdaRepuesto, id === 'cajita' ? 0 : 1);
	});
}

test('el celular y la cajita tienen dos arreglos cada uno: +4 piedras al pago', () => {
	assert.equal(arreglos.arreglosDistintos(objetoPorId('telefono')), 2);
	assert.equal(arreglos.arreglosDistintos(objetoPorId('cajita')), 2);
	assert.equal(arreglos.arreglosDistintos(objetoPorId('platos')), 0);
	for (let semilla = 1; semilla <= 30; semilla++) {
		const p = conEncargo('telefono');
		p.azar = semilla;
		const n = terminarEncargo(p).piedras.length;
		assert.ok(n >= 3 + 2 * PIEDRAS_POR_ARREGLO && n <= 6 + 2 * PIEDRAS_POR_ARREGLO, String(n));
	}
});

test('"¡Reluciente!" pide la mugre y los arreglos: limpio pero con los tornillos flojos, todavía no', () => {
	const p = conEncargo('telefono');
	empezarLimpieza(p);
	limpiarTodo(p.encargo.limpieza);
	assert.equal(revisar(p), 'limpiando');
	const objeto = objetoPorId('telefono');
	const e = p.encargo.limpieza;
	arreglos.sacar(p, e, objeto, 'pantalla');
	arreglos.encastrar(p, e, objeto, 'pantalla');
	for (const id of ['tornillo1', 'tornillo2', 'tornillo3']) for (let i = 0; i < 3; i++) arreglos.vuelta(p, e, objeto, id, 'destornillador');
	assert.equal(revisar(p), 'limpiando');
	for (let i = 0; i < 3; i++) arreglos.vuelta(p, e, objeto, 'tornillo4', 'destornillador');
	assert.equal(revisar(p), 'reluciente');
});

test('la mermelada está también en la funda y la tapa: siempre hay algo pegajoso que limpiar', () => {
	const objeto = objetoPorId('telefono');
	for (const id of ['funda', 'tapa']) assert.ok(objeto.piezas.find((p) => p.id === id).manchas.some((m) => m.mugre === 'pegajosa'), id);
	const p = nuevaPartida(1);
	p.herramientas.push('destornillador');
	p.repuestos.pantallaRepuesto = 1;
	assert.deepEqual(necesidades(p, objeto).map((n) => n.opciones[0]), ['aguaJabon']);
});

test('platos: el plato y los cinco cubiertos llegan en una pila y se toma siempre la de arriba', () => {
	const objeto = objetoPorId('platos');
	const e = nuevaLimpieza(objeto);
	assert.deepEqual(enLaPila(e, objeto), ['cucharita', 'cucharon', 'cuchara', 'cuchillo', 'tenedor', 'plato']);
	assert.deepEqual(sueltas(e, objeto), []);
	assert.equal(encastrar(e, objeto, 'plato').motivo, 'enPila');
	assert.equal(tomarDeLaPila(e, objeto), 'cucharita');
	assert.equal(tomarDeLaPila(e, objeto), 'cucharon');
	assert.deepEqual(sueltas(e, objeto).map((p) => p.id), ['cucharon', 'cucharita']);
	assert.equal(enLaPila(e, objeto).length, 4);
	for (let i = 0; i < 4; i++) tomarDeLaPila(e, objeto);
	assert.equal(tomarDeLaPila(e, objeto), null);
});

test('platos: una pieza entra a la pila limpia recién sin óxido y lustrada, en cualquier orden', () => {
	const objeto = objetoPorId('platos');
	const e = nuevaLimpieza(objeto);
	tomarDeLaPila(e, objeto);
	assert.equal(encastrar(e, objeto, 'cucharita').motivo, 'sucia');
	e.piezas.cucharita.manchas.oxido.fill(0);
	assert.equal(encastrar(e, objeto, 'cucharita').motivo, 'sucia');
	e.piezas.cucharita.manchas.opaco.fill(0);
	assert.ok(encastrar(e, objeto, 'cucharita').ok);
	assert.ok(objeto.piezas.every((p) => p.sonido === 'loza_clinc'));
});

test('platos: todo está oxidado (sale del dibujo) y, debajo, opaco: saca brillo y después trapo', () => {
	const objeto = objetoPorId('platos');
	for (const p of objeto.piezas) {
		assert.deepEqual(p.manchas.map((m) => [m.mugre, Boolean(m.alFinal)]), [['oxido', false], ['opaco', true]], p.id);
		assert.ok(celdas(p, p.manchas[0]).length > 0, p.id);
	}
	for (const h of Object.keys(HERRAMIENTAS)) {
		assert.equal(capasQueSaca(h, 'oxido') > 0, h === 'detergente', h);
		assert.equal(capasQueSaca(h, 'opaco') > 0, h === 'trapo', h);
	}
	assert.equal(HERRAMIENTAS.detergente.nombre, 'Saca brillo');
	const p = nuevaPartida();
	assert.deepEqual(necesidades(p, objeto), [{ opciones: ['detergente'] }]);
});

test('caperuza: tela delicada, con barro, hojas y desteñido, y el aviso de Gobi', () => {
	const objeto = objetoPorId('caperuza');
	const tela = objeto.piezas[0];
	assert.equal(tela.tela, 'delicada');
	assert.deepEqual(tela.manchas.map((m) => m.mugre).sort(), ['barro', 'destenido', 'hojas']);
	assert.equal(objeto.cliente, 'gobi');
	assert.equal(objeto.avisoTela, '¡Con cuidado, que es una caperuza!');
	const e = nuevaLimpieza(objeto);
	const [x, y] = celdas(tela, tela.manchas.find((m) => m.mugre === 'barro'))[0];
	const r = pasada(e, objeto, nuevoTrazo(), { herramienta: 'detergente', desde: { x, y }, hasta: { x, y }, ahora: 0 });
	assert.equal(r.porLaTela, true);
	// Con todo menos el agua del Pozo Sanador no se termina: el desteñido no sale con nada más
	const p = nuevaPartida(1);
	p.herramientas.push(...TODO.filter((h) => h !== 'aguaPozo'));
	assert.deepEqual(necesidades(p, objeto), [{ opciones: ['aguaPozo'] }]);
});

test('el teléfono guardado a medio arreglar vuelve con sus vueltas y su pantalla rota guardada', () => {
	const p = conEncargo('telefono');
	const objeto = objetoPorId('telefono');
	const e = p.encargo.limpieza;
	empezarLimpieza(p);
	arreglos.vuelta(p, e, objeto, 'tornillo2', 'destornillador');
	arreglos.sacar(p, e, objeto, 'pantalla');
	assert.deepEqual(e.piezas.tornillo2.arreglos, [{ id: 'tornillosFlojos', paso: 0, avance: 1 }]);
	assert.deepEqual(e.piezas.pantalla.arreglos, [{ id: 'pantallaRajada', paso: 1, avance: 0 }]);
	assert.equal(e.piezas.pantalla.guardada, true);
});

test('partidas simuladas desde cero: comprando lo más barato que hace falta se llega a los 4 objetos sin quedar trabado', () => {
	for (let semilla = 1; semilla <= 25; semilla++) {
		const p = nuevaPartida(semilla);
		const entregados = jugar(p, { hasta: NUEVOS });
		for (const id of NUEVOS) assert.ok(entregados.includes(id), `semilla ${semilla}: falta ${id} (${entregados.length} clientes)`);
		assert.ok(entregados.length < 120, `semilla ${semilla}: ${entregados.length} clientes`);
	}
});

test('en una partida nueva, lo único que se puede terminar sin comprar nada es el teclado', () => {
	const p = nuevaPartida(1);
	assert.deepEqual(OBJETOS.filter((o) => o.jugable && o.etapa === 1 && sePuedeTerminar(p, o)).map((o) => o.id), ['teclado']);
});

test('teclado: cada tipo de tecla suena distinto al apretarla, el Enter también, y todas suenan igual al ponerlas', () => {
	const teclado = objetoPorId('teclado');
	const teclas = teclado.piezas.filter((p) => p.grupo);
	const porGrupo = (g) => new Set(teclas.filter((t) => t.grupo === g && t.id !== 'tecla4_13').map((t) => t.sonido));
	assert.deepEqual(porGrupo('tecla_chica_morada'), new Set(['tecla_chica']));
	assert.deepEqual(porGrupo('tecla_media'), new Set(['tecla_media_blanca']));
	assert.deepEqual(porGrupo('tecla_media_rosada'), new Set(['tecla_media_rosa']));
	assert.deepEqual(porGrupo('tecla_larga'), new Set(['tecla_grande']));
	assert.equal(teclado.piezas.find((p) => p.id === 'tecla4_13').grupo, 'tecla_media_rosada');
	assert.equal(teclado.piezas.find((p) => p.id === 'tecla4_13').sonido, 'tecla_enter');
	assert.ok(teclas.every((t) => t.sonidoPoner === 'poner_tecla'));
	assert.equal(teclado.sonidoSacar, 'sacar_pieza');
	assert.equal(objetoPorId('telefonoAntiguo').sonidoSacar, 'sacar_pieza');
});
