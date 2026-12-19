// Dibujo de Subir al Árbol en pixel art provisorio: formas simples en el lienzo chico (pixeles.js), siempre en
// píxeles enteros. Una unidad del mundo es medio píxel. La altura del modelo crece hacia arriba; en pantalla no.
import { MUNDO, PERSONAJE } from './config.js';
import { etapaDe, metros } from './reglas.js';
import { ANCHO_COLUMNA } from './pixeles.js';
import { paleta } from '../comun/estetica.js';

const U = MUNDO.ancho / ANCHO_COLUMNA; // unidades por píxel
const { contorno, arcoirisRojo, oro } = paleta();

// Colores del escenario, propios de este juego (la paleta por etapa se define en la fase 3)
const CIELOS = {
	manana: ['#9fd3ec', '#e6f5fb'],
	tarde: ['#f4a46a', '#fde2c4'],
	noche: ['#2b2350', '#5b4a8a'],
	nubes: ['#c9b3e6', '#ffffff'],
	espacio: ['#0d0b1e', '#2b2350'],
};
const RAMA = {
	gruesa: { color: '#8a5a2e', alto: 7 },
	fina: { color: '#a8743f', alto: 5 },
	ramita: { color: '#c4955e', alto: 3 },
	mece: { color: '#9c6a3a', alto: 5 },
	luz: { color: '#f2e6a0', alto: 6 },
	copa: { color: '#4f9a3e', alto: 14 },
	hoja: { color: '#6fbf5a', alto: 6 },
};
const TRONCO = '#a0704a';
const FOLLAJE = '#3e7a35';
const PIEL = '#f6d7b8';
const LAGRIMA = '#4fb8ec';

const px = (u) => Math.round(u / U);

function caja(ctx, x, y, ancho, alto, color) {
	ctx.fillStyle = contorno;
	ctx.fillRect(x, y, ancho, alto);
	if (ancho > 2 && alto > 2) {
		ctx.fillStyle = color;
		ctx.fillRect(x + 1, y + 1, ancho - 2, alto - 2);
	}
}

function cielo(ctx, v, e) {
	const [arriba, abajo] = CIELOS[etapaDe(e ? metros(e) : 0).id];
	const g = ctx.createLinearGradient(0, 0, 0, v.alto);
	g.addColorStop(0, arriba);
	g.addColorStop(1, abajo);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, v.ancho, v.alto);
	return arriba;
}

// Los costados de la copa marcan hasta dónde se puede ir; con la pantalla acostada, más allá sigue el cielo
function costados(ctx, v, camara) {
	const salto = Math.round(camara / U / 2) % 8;
	for (const x of [v.columna - 4, v.columna + ANCHO_COLUMNA]) {
		ctx.fillStyle = FOLLAJE;
		ctx.fillRect(x, 0, 4, v.alto);
		for (let y = -8 + salto; y < v.alto; y += 8) ctx.fillRect(x + (x < v.columna ? -2 : 2), y, 4, 4);
	}
}

function tronco(ctx, v, camara) {
	const x = v.columna + ANCHO_COLUMNA / 2 - 12;
	caja(ctx, x, -1, 24, v.alto + 2, TRONCO);
	ctx.fillStyle = contorno;
	const salto = Math.round(camara / U) % 24;
	for (let y = v.alto + salto; y > -24; y -= 24) {
		ctx.fillRect(x + 6, y - 10, 1, 6);
		ctx.fillRect(x + 15, y - 22, 1, 7);
	}
}

function ramas(ctx, v, e, abajo) {
	for (const r of e.ramas) {
		const { color, alto } = RAMA[r.tipo];
		const y = abajo - px(r.y - e.camara) + Math.round(r.doblez * 2);
		if (y < -20 || y > v.alto + 20) continue;
		// Lo que se cae da vueltas: se angosta y se ensancha (rotar desarmaría los píxeles)
		const ancho = Math.max(r.tipo === 'hoja' ? 6 : 2, Math.round(px(r.ancho) * (r.cae ? Math.abs(Math.cos(r.giro)) : 1)));
		const x = v.columna + px(r.x) - Math.floor(ancho / 2);
		if (r.tipo === 'hoja') {
			caja(ctx, x + 2, y, ancho - 4, alto, color);
			ctx.fillStyle = contorno;
			ctx.fillRect(x, y + 2, ancho, alto - 4);
			ctx.fillStyle = color;
			ctx.fillRect(x + 1, y + 2, ancho - 2, alto - 4);
			ctx.fillStyle = contorno;
			ctx.fillRect(x + 3, y + Math.floor(alto / 2), ancho - 6, 1);
		} else caja(ctx, x, y, ancho, r.piso ? v.alto : alto, color);
		if (r.tipo === 'luz') {
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(x + 2 + (Math.floor(e.t * 8) % Math.max(1, ancho - 5)), y + 2, 2, 1);
		}
		if (r.tipo === 'copa') {
			ctx.fillStyle = oro;
			ctx.fillRect(x + Math.floor(ancho / 2) - 3, y - 6, 6, 6);
		}
	}
}

function personaje(ctx, v, e, abajo) {
	if (e.invulnerable > 0 && Math.floor(e.t * 12) % 2 === 0) return;
	const ancho = px(PERSONAJE.ancho);
	const alto = px(PERSONAJE.alto);
	const x = v.columna + px(e.x) - Math.floor(ancho / 2);
	const y = abajo - px(e.y - e.camara) - alto;
	// Estirada al subir, achatada al caer
	const estira = e.vy > 300 ? 1 : e.vy < -300 ? -1 : 0;
	caja(ctx, x, y - estira, ancho, alto + estira, arcoirisRojo);
	caja(ctx, x + 3, y + 4 - estira, ancho - 6, 9, PIEL);
	ctx.fillStyle = contorno;
	const ojos = y + 7 - estira + (e.triste > 0 ? 2 : 0);
	ctx.fillRect(x + 6, ojos, 1, 2);
	ctx.fillRect(x + ancho - 7, ojos, 1, 2);
	if (e.triste > 0) {
		ctx.fillStyle = LAGRIMA;
		ctx.fillRect(x + 6, ojos + 3 + (Math.floor(e.t * 6) % 3), 1, 2);
	}
	const mira = Math.sign(e.vx);
	if (mira) {
		ctx.fillStyle = PIEL;
		ctx.fillRect(mira > 0 ? x + ancho - 1 : x - 2, y + 15, 3, 3);
	}
}

/** Dibuja la partida (o solo el fondo, sin partida) y devuelve el color para el borde de afuera. */
export function dibujar(ctx, v, e) {
	const relleno = cielo(ctx, v, e);
	const camara = e ? e.camara : 0;
	costados(ctx, v, camara);
	tronco(ctx, v, camara);
	const abajo = v.alto;
	if (!e) {
		caja(ctx, v.columna - 2, abajo - 10, ANCHO_COLUMNA + 4, 12, RAMA.gruesa.color);
		return relleno;
	}
	ramas(ctx, v, e, abajo);
	personaje(ctx, v, e, abajo);
	return relleno;
}
