import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarApodo, apodoAlAzar, esApodoValido, APODO } from '../public/jugar/caperucita/apodos.js';
import { tienePalabraFea } from '../public/jugar/caperucita/palabras-prohibidas.js';

// Formas disfrazadas: números como letras, letras sueltas, repetidas, ortografía de oído, palabras partidas
const FEAS = [
	'puta', 'PUTO', 'Pvt4', 'put0', 'puuuuta', 'p u t a', 'hijo de puta', 'hdp', 'pelotudo', 'p3l0tud0', 'pelo tudo',
	'voludo', 'boluda', 'BOLUDOOOO', 'la concha de tu madre', 'conchetumare', 'mierda', 'mi3rd4', 'culo', 'kulo', 'Qlo',
	'forro', 'forra', 'pija', 'pajero', 'garcha', 'chupala', 'trolo', 'maricon', 'marik0n', 'sorete', 'cagon', 'pendejo',
	'gilipollas', 'fuck', 'f u c k', 'sh1t', 'b1tch', 'nigga', 'porno', 'sexo', 'xxx', 'Dragon Puto', 'Hada Idiota',
	'tarado', 'imbecil', 'Estupido', 'mogolico', 'retrasado', 'nazi', 'hitler', 'droga', 'faso', 'gil', 'Nabo', 'lpm',
	'ctm', 'verga', 'orto', 'pene',
	'mi insta', 'wsp', 'instagram juan', 'tiktok',
];

// Palabras comunes que contienen una raíz fea: no se tienen que bloquear
const INOCENTES = [
	'Dragón Veloz', 'Regina', 'Gato Negro', 'Tortuga Ninja', 'Computadora', 'Pijama Azul', 'Peter', 'Pincho', 'Cálculo',
	'Película', 'Año Nuevo', 'Corto', 'Huerto', 'Mortadela', 'Disputa', 'Diputado', 'Penélope', 'Paco', 'Rocanón', 'Sofi',
	'Mariposa Feliz', 'Conejo Saltarín', 'Pantera Rosa', 'Hada Madrina', 'Lobo Guardian', 'Capitán Pato', 'Abuela Pepa',
	'Pulpo', 'Ratón Pérez', 'Pomelo', 'Escorpión', 'Puma', 'Pato Lucas', 'Super Mati', 'Lola', 'Tobi', 'Coco', 'Pistacho',
	'Perro Pancho', 'Gorila Grande', 'Delfín Rosa', 'Mapache', 'Picaflor', 'Cucaracha', 'Pelota', 'Bolita', 'Peluche',
];

test('se bloquean las palabras feas, también disfrazadas', () => {
	const escapadas = FEAS.filter((f) => !tienePalabraFea(f));
	assert.deepEqual(escapadas, []);
});

test('no se bloquean palabras inocentes que contienen una raíz fea', () => {
	const bloqueadas = INOCENTES.filter((p) => tienePalabraFea(p));
	assert.deepEqual(bloqueadas, []);
});

test('un apodo válido se devuelve limpio', () => {
	assert.deepEqual(validarApodo('  Dragón   Veloz '), { apodo: 'Dragón Veloz' });
	assert.deepEqual(validarApodo('Ñandú Saltarín'), { apodo: 'Ñandú Saltarín' });
});

test('se rechazan apodos cortos, largos, con números o símbolos', () => {
	for (const malo of ['Al', 'a'.repeat(APODO.max + 1), 'Regina 42', 'R3gina', 'Lola@', 'Sofi_', 'www.algo', '', null, 42]) {
		assert.ok('error' in validarApodo(malo), `tendría que rechazarse: ${JSON.stringify(malo)}`);
	}
});

test('se rechazan apodos con palabras feas', () => {
	assert.ok('error' in validarApodo('Dragon Puto'));
});

test('las sugerencias del dado siempre son apodos válidos', () => {
	for (let i = 0; i < 500; i++) {
		const apodo = apodoAlAzar();
		assert.ok(esApodoValido(apodo), `sugerencia inválida: ${apodo}`);
	}
});
