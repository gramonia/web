// Dibujo de Subir al Árbol en el canvas, en unidades del mundo. Provisorio: formas simples hasta tener los dibujos.
// La altura del modelo crece hacia arriba; en pantalla, y = alto - (altura - cámara).
import { MUNDO, PERSONAJE, BICHOS } from './config.js';
import { etapaDe, metros } from './reglas.js';
import { paleta } from '../comun/estetica.js';

const { contorno, oro, arcoirisRojo } = paleta();
// Colores del escenario (propios de este juego): cielo de cada etapa, arriba y abajo
const CIELOS = {
	manana: ['#9fd3ec', '#e6f5fb'],
	tarde: ['#f4a46a', '#fde2c4'],
	noche: ['#2b2350', '#5b4a8a'],
	nubes: ['#c9b3e6', '#ffffff'],
	espacio: ['#0d0b1e', '#2b2350'],
};
const MADERA = '#8a5a2e';
const HOJA = '#6fbf5a';
const COLOR_BICHO = { pajaro: '#4fb8ec', dragon: '#3fae4a', rocanon: oro };

const enPantalla = (e, y) => MUNDO.alto - (y - e.camara);

function cielo(ctx, ancho, e) {
	const [arriba, abajo] = CIELOS[etapaDe(e ? metros(e) : 0).id];
	const g = ctx.createLinearGradient(0, 0, 0, MUNDO.alto);
	g.addColorStop(0, arriba);
	g.addColorStop(1, abajo);
	ctx.fillStyle = g;
	// Mucho más allá de los bordes: con la pantalla acostada la columna queda centrada y no se tiene que ver el corte
	ctx.fillRect(-ancho * 4, -MUNDO.alto, ancho * 9, MUNDO.alto * 3);
	if (e && etapaDe(metros(e)).id !== 'manana' && etapaDe(metros(e)).id !== 'tarde') {
		ctx.fillStyle = 'rgba(255, 255, 255, .8)';
		for (let i = 0; i < 40; i++) {
			const x = ((i * 97) % (MUNDO.ancho + 200)) - 100;
			const y = (((i * 61 + e.camara * 0.2) % MUNDO.alto) + MUNDO.alto) % MUNDO.alto;
			ctx.fillRect(x, y, 2, 2);
		}
	}
}

function tronco(ctx, e) {
	const desplazamiento = ((e ? e.camara : 0) % 80) - 80;
	ctx.fillStyle = '#a0704a';
	ctx.fillRect(MUNDO.ancho / 2 - 26, -10, 52, MUNDO.alto + 20);
	ctx.strokeStyle = 'rgba(59, 42, 20, .35)';
	ctx.lineWidth = 2;
	for (let y = MUNDO.alto + desplazamiento; y > -80; y -= 80) {
		ctx.beginPath();
		ctx.moveTo(MUNDO.ancho / 2 - 14, y);
		ctx.quadraticCurveTo(MUNDO.ancho / 2, y - 20, MUNDO.ancho / 2 + 12, y - 40);
		ctx.stroke();
	}
}

function ramas(ctx, e) {
	ctx.lineWidth = 3;
	ctx.strokeStyle = contorno;
	for (const r of e.ramas) {
		const y = enPantalla(e, r.y);
		if (y < -30 || y > MUNDO.alto + 30) continue;
		ctx.fillStyle = r.tipo === 'hoja' ? HOJA : MADERA;
		ctx.beginPath();
		if (r.tipo === 'hoja') ctx.ellipse(r.x, y + 6, r.ancho / 2, 10, 0, 0, Math.PI * 2);
		else ctx.roundRect(r.x - r.ancho / 2, y, r.ancho, r.tipo === 'piso' ? 40 : 14, 7);
		ctx.fill();
		ctx.stroke();
	}
}

function bichos(ctx, e) {
	for (const b of e.bichos) {
		const y = enPantalla(e, b.y);
		const aleteo = Math.sin(e.t * 14 + b.x) * 8;
		ctx.fillStyle = COLOR_BICHO[b.tipo];
		ctx.strokeStyle = contorno;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.ellipse(b.x, y, BICHOS.radio, BICHOS.radio * 0.7, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(b.x - 4, y - 4);
		ctx.lineTo(b.x - 18, y - 14 - aleteo);
		ctx.lineTo(b.x + 8, y - 6);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = contorno;
		ctx.beginPath();
		ctx.arc(b.x + Math.sign(b.vx) * 9, y - 3, 2.5, 0, Math.PI * 2);
		ctx.fill();
	}
}

function personaje(ctx, e) {
	if (e.invulnerable > 0 && Math.floor(e.t * 12) % 2 === 0) return;
	const y = enPantalla(e, e.y) - PERSONAJE.radio;
	ctx.fillStyle = arcoirisRojo;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.arc(e.x, y, PERSONAJE.radio, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#f6d7b8';
	ctx.beginPath();
	ctx.arc(e.x, y + 3, PERSONAJE.radio * 0.62, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = contorno;
	ctx.beginPath();
	ctx.arc(e.x - 4, y + 1, 2, 0, Math.PI * 2);
	ctx.arc(e.x + 4, y + 1, 2, 0, Math.PI * 2);
	ctx.fill();
}

export function dibujar(ctx, vista, e) {
	cielo(ctx, vista.ancho, e);
	tronco(ctx, e);
	if (!e) return;
	ramas(ctx, e);
	bichos(ctx, e);
	personaje(ctx, e);
}

