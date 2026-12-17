// Los dibujos todavía no existen: cada parte del juego pide su archivo y, mientras no aparezca, se dibuja una
// figura provisoria. Si el archivo está en img/, se usa ese.
import { existe } from './recursos.js';

const cache = new Map(); // url → { estado: 'cargando' | 'listo' | 'falta', img }
const FALTA = { estado: 'falta', img: null };
const avisos = new Set();

// Lo que se pinta una sola vez (la mugre de cada pieza) se vuelve a pintar cuando llega un dibujo
export const alCargar = (fn) => avisos.add(fn);

function pedir(url) {
	let e = cache.get(url);
	if (e) return e;
	if (!url.startsWith('/') && !existe(url)) return FALTA;
	e = { estado: 'cargando', img: new Image() };
	e.img.decoding = 'async';
	e.img.onload = () => {
		e.estado = 'listo';
		for (const fn of avisos) fn(url);
	};
	e.img.onerror = () => (e.estado = 'falta');
	e.img.src = url;
	cache.set(url, e);
	return e;
}

const ruta = (nombre) => (nombre.startsWith('/') ? nombre : `img/${nombre}.webp`);

// Prueba los nombres en orden y devuelve la primera imagen que cargó (o null). Un nombre que falta deja pasar al siguiente.
export function imagen(...nombres) {
	for (const nombre of nombres) {
		const e = pedir(ruta(nombre));
		if (e.estado === 'listo') return e.img;
		if (e.estado === 'cargando') return null;
	}
	return null;
}

// Animaciones: un archivo por cuadro (cepillo_01.webp, cepillo_02.webp…). Se van pidiendo de a uno hasta que falta uno.
export function cuadros(nombre) {
	const lista = [];
	for (let i = 1; i < 60; i++) {
		const e = pedir(ruta(`${nombre}_${String(i).padStart(2, '0')}`));
		if (e.estado !== 'listo') break;
		lista.push(e.img);
	}
	return lista;
}

export function cuadroDe(nombre, t, porSegundo = 12) {
	const lista = cuadros(nombre);
	return lista.length ? lista[Math.floor(t * porSegundo) % lista.length] : imagen(nombre);
}
