// Ranking de Caperucita: el formulario y la tabla son los comunes (../comun/ranking.js). Acá, cómo se muestra el
// nivel (la caperuza con la que se llegó) y dónde se guarda el último apodo.
import { COLORES, RANKING } from './config.js';
import { crearRanking } from '../comun/ranking.js';
import { leerUltimoApodo, guardarUltimoApodo } from './guardado.js';

// nivel: 0 = tutorial (sin caperuza), 1 = buscando el rojo (caperuza blanca), 2..8 = caperuza del color
// anterior (8 = violeta, tramo final), 9 en adelante = caperuza arcoíris, volando con el Rocanón (día nivel − 8)
export const diaDelNivel = (nivel) => (nivel >= 9 ? nivel - 8 : 0);
export function caperuzaDeNivel(nivel) {
	if (nivel <= 0) return { nombre: 'Sin caperuza (tutorial)', color: null };
	if (nivel === 1) return { nombre: 'Caperuza blanca', color: '#ffffff' };
	if (nivel >= 9) return { nombre: `Caperuza arcoíris, volando con el Rocanón: día ${diaDelNivel(nivel)}`, color: 'url(#caperuza-arcoiris)' };
	const c = COLORES[nivel - 2];
	return { nombre: `Caperuza ${c.nombre}`, color: c.css };
}

const SVG = 'http://www.w3.org/2000/svg';

// El degradé arcoíris se define una sola vez en la página
function prepararDegrade() {
	if (document.getElementById('caperuza-arcoiris')) return;
	const svg = document.createElementNS(SVG, 'svg');
	svg.setAttribute('width', '0');
	svg.setAttribute('height', '0');
	svg.setAttribute('aria-hidden', 'true');
	svg.style.position = 'absolute';
	const paradas = COLORES.map((c, i) => `<stop offset="${(i / (COLORES.length - 1)) * 100}%" stop-color="${c.css}"/>`).join('');
	svg.innerHTML = `<defs><linearGradient id="caperuza-arcoiris" x1="0" y1="0" x2="1" y2="1">${paradas}</linearGradient></defs>`;
	document.body.append(svg);
}

function iconoCaperuza(nivel) {
	const { nombre, color } = caperuzaDeNivel(nivel);
	const span = document.createElement('span');
	span.className = 'caperuza-icono';
	span.title = nombre;
	const capucha = color
		? `<path d="M16 3C9 3 5.5 9 5.5 16c0 4-1.2 8-3.5 12h9c-1-3-1.2-6-1.2-8a6.2 6.2 0 0 1 12.4 0c0 2-.2 5-1.2 8h9c-2.3-4-3.5-8-3.5-12C26.5 9 23 3 16 3z" fill="${color}" stroke="#3b2a14" stroke-width="2" stroke-linejoin="round"/>`
		: `<path d="M16 3C9 3 5.5 9 5.5 16c0 4-1.2 8-3.5 12h9c-1-3-1.2-6-1.2-8a6.2 6.2 0 0 1 12.4 0c0 2-.2 5-1.2 8h9c-2.3-4-3.5-8-3.5-12C26.5 9 23 3 16 3z" fill="none" stroke="#9b8a74" stroke-width="2" stroke-dasharray="3 3" stroke-linejoin="round"/>`;
	span.innerHTML = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">${capucha}<circle cx="16" cy="20.5" r="5.2" fill="#f6d7b8" stroke="#3b2a14" stroke-width="1.5"/></svg>`;
	const texto = document.createElement('span');
	texto.className = 'solo-lector';
	texto.textContent = nombre;
	span.append(texto);
	return span;
}

function celdaNivel(celda, nivel) {
	prepararDegrade();
	celda.append(iconoCaperuza(nivel));
	if (nivel >= 9) {
		const dia = document.createElement('span');
		dia.className = 'dia-ranking';
		dia.textContent = `día ${diaDelNivel(nivel)}`;
		celda.append(dia);
	}
}

export const { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } = crearRanking({
	juego: RANKING.juego,
	apodo: { leer: leerUltimoApodo, guardar: guardarUltimoApodo },
	celdaNivel,
});
