// Dibujo de Batalla de Caperucitas en el canvas, en unidades del mundo. Provisorio: formas simples hasta tener
// los dibujos de los barcos y de las Caperucitas.
import { MUNDO, BARCO, RIVALES, GLOBOS } from './config.js';
import { paleta } from '../comun/estetica.js';

const P = paleta();
const { contorno, crema } = P;
// Colores del escenario (propios de este juego)
const MAR = ['#4fb8ec', '#2a7fc0'];
const MADERA = '#a0704a';
const AGUA = 'rgba(79, 184, 236, .85)';
// Cada rival con una capucha del arcoíris (la roja es la de la jugadora)
const CAPUCHAS = ['arcoirisNaranja', 'arcoirisVerde', 'arcoirisAzul', 'arcoirisVioleta', 'arcoirisAmarillo', 'arcoirisCeleste'].map((c) => P[c]);

function mar(ctx, ancho, t) {
	const g = ctx.createLinearGradient(0, 0, 0, MUNDO.alto);
	g.addColorStop(0, MAR[0]);
	g.addColorStop(1, MAR[1]);
	ctx.fillStyle = g;
	ctx.fillRect(-ancho * 4, -MUNDO.alto, ancho * 9, MUNDO.alto * 3);
	ctx.strokeStyle = 'rgba(255, 255, 255, .35)';
	ctx.lineWidth = 2;
	for (let y = 40; y < MUNDO.alto; y += 60) {
		ctx.beginPath();
		for (let x = -20; x <= MUNDO.ancho + 20; x += 10) ctx.lineTo(x, y + Math.sin(x / 30 + t * 2 + y) * 4);
		ctx.stroke();
	}
}

function barco(ctx, x, y, ancho, alto, capucha, haciaAbajo) {
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 3;
	ctx.fillStyle = MADERA;
	ctx.beginPath();
	ctx.roundRect(x - ancho / 2, y - alto / 4, ancho, alto / 2, [4, 4, alto / 2, alto / 2]);
	ctx.fill();
	ctx.stroke();
	// La Caperucita: capucha de color y cara
	const cy = y - alto / 4 - (haciaAbajo ? 4 : 8);
	ctx.fillStyle = capucha;
	ctx.beginPath();
	ctx.arc(x, cy, alto * 0.42, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#f6d7b8';
	ctx.beginPath();
	ctx.arc(x, cy + (haciaAbajo ? 3 : 2), alto * 0.26, 0, Math.PI * 2);
	ctx.fill();
}

function medidor(ctx, x, y, ancho, mojado) {
	ctx.fillStyle = crema;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.roundRect(x - ancho / 2, y, ancho, 7, 4);
	ctx.fill();
	ctx.stroke();
	if (mojado <= 0) return;
	ctx.fillStyle = AGUA;
	ctx.beginPath();
	ctx.roundRect(x - ancho / 2 + 1, y + 1, (ancho - 2) * (mojado / 100), 5, 3);
	ctx.fill();
}

export function dibujar(ctx, vista, e) {
	mar(ctx, vista.ancho, e ? e.t : 0);
	if (!e) return;
	e.rivales.forEach((r, i) => {
		const sale = r.yendose / RIVALES.seVa;
		ctx.globalAlpha = 1 - sale;
		barco(ctx, r.x, r.y - sale * 120, RIVALES.ancho, RIVALES.alto, CAPUCHAS[i % CAPUCHAS.length], true);
		ctx.globalAlpha = 1;
		if (r.yendose === 0) medidor(ctx, r.x, r.y + RIVALES.alto / 2 + 4, RIVALES.ancho, r.mojado);
	});
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 2;
	for (const g of e.globos) {
		ctx.fillStyle = g.nuestro ? crema : P.lila;
		ctx.beginPath();
		ctx.arc(g.x, g.y, GLOBOS.radio, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
	barco(ctx, e.x, BARCO.y, BARCO.ancho, BARCO.alto, P.arcoirisRojo, false);
	medidor(ctx, e.x, BARCO.y + BARCO.alto / 2 + 2, BARCO.ancho, e.mojado);
}
