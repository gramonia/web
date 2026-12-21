// Tests del laberinto del día fuera del modelo (public/jugar/laberinto-de-hormigas/dia.js): intentos y compartir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTENTOS_DEL_DIA, delDia, empezarIntento, anotarJugada, mejorDelDia, tiempo, textoParaCompartir } from '../public/jugar/laberinto-de-hormigas/dia.js';

const HOY = '2026-12-21';

test('dos intentos por día para el ranking; después, sin ranking', () => {
	let guardado;
	const conRanking = [];
	for (let k = 0; k < INTENTOS_DEL_DIA + 2; k++) {
		const r = empezarIntento(guardado, HOY);
		guardado = r.dia;
		conRanking.push(r.conRanking);
	}
	assert.equal(INTENTOS_DEL_DIA, 2);
	assert.deepEqual(conRanking, [true, true, false, false]);
	assert.equal(guardado.intentos, 2);
	// Al otro día, de nuevo
	assert.equal(empezarIntento(guardado, '2026-12-22').conRanking, true);
	assert.deepEqual(delDia(guardado, '2026-12-22'), { fecha: '2026-12-22', intentos: 0, jugadas: [] });
});

test('se guardan las jugadas del día y la mejor es la más rápida', () => {
	let dia = empezarIntento(undefined, HOY).dia;
	dia = anotarJugada(dia, HOY, { pasos: 12000, atrapadas: 2, conRanking: true });
	dia = anotarJugada(dia, HOY, { pasos: 9000, atrapadas: 0, conRanking: false });
	assert.equal(mejorDelDia(dia).pasos, 9000);
	assert.equal(mejorDelDia(dia, true).pasos, 12000);
	assert.equal(mejorDelDia(delDia(dia, '2026-12-22')), null);
});

test('el texto para compartir: fecha, tiempo, atrapadas y el link, nada más', () => {
	const url = 'https://gramonia.com.ar/jugar/laberinto-de-hormigas/?modo=dia';
	assert.equal(tiempo(102 * 120), '1:42');
	assert.equal(tiempo(65 * 120 + 119), '1:05');
	assert.equal(
		textoParaCompartir({ fecha: HOY, pasos: 102 * 120, atrapadas: 2, url }),
		`🐜 Laberinto de las hormigas · 21/12\n⏱️ 1:42 · atrapado 2 veces\n¿Lo podés pasar más rápido?\n${url}`,
	);
	assert.match(textoParaCompartir({ fecha: HOY, pasos: 600, atrapadas: 1, url }), /atrapado 1 vez\n/);
	assert.match(textoParaCompartir({ fecha: HOY, pasos: 600, atrapadas: 0, url }), /sin que me atrapen/);
});
