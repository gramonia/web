// Dibujo de Los quesos de Kiribiki en el canvas, en unidades del mundo. Provisorio: formas simples hasta tener
// los dibujos de Kiribiki y de los quesos.
import { MUNDO, CANASTA, CAIDA } from './config.js';
import { paleta } from '../comun/estetica.js';

const { contorno, oro, papel, arcoirisCeleste } = paleta();
// Colores del escenario (propios de este juego)
const PASTO = '#7fb26a';
const TIERRA = '#8a6a45';
const RATON = '#b8b2c4';
const MIMBRE = '#c98b5a';
const MUGRE = { barro: '#6b4a2b', hoja: '#7a6a2a', charco: '#5a6b4a' };

function fondo(ctx, ancho) {
	const g = ctx.createLinearGradient(0, 0, 0, MUNDO.piso);
	g.addColorStop(0, arcoirisCeleste);
	g.addColorStop(1, papel);
	ctx.fillStyle = g;
	ctx.fillRect(-ancho * 4, -MUNDO.alto, ancho * 9, MUNDO.piso + MUNDO.alto);
	ctx.fillStyle = TIERRA;
	ctx.fillRect(-ancho * 4, MUNDO.piso, ancho * 9, MUNDO.alto);
	ctx.fillStyle = PASTO;
	ctx.fillRect(-ancho * 4, MUNDO.piso, ancho * 9, 14);
}

function queso(ctx, x, y, r) {
	ctx.fillStyle = oro;
	ctx.beginPath();
	ctx.moveTo(x - r, y + r * 0.7);
	ctx.lineTo(x + r, y + r * 0.7);
	ctx.lineTo(x + r * 0.6, y - r * 0.8);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = '#e0a526';
	for (const [dx, dy, rr] of [[-0.3, 0.3, 0.18], [0.35, 0.2, 0.14], [0.3, -0.25, 0.11]]) {
		ctx.beginPath();
		ctx.arc(x + dx * r, y + dy * r, rr * r, 0, Math.PI * 2);
		ctx.fill();
	}
}

function mugre(ctx, c, r, t) {
	ctx.fillStyle = MUGRE[c.tipo];
	ctx.beginPath();
	if (c.tipo === 'hoja') ctx.ellipse(c.x, c.y, r, r * 0.55, Math.sin(t * 3 + c.x) * 0.6, 0, Math.PI * 2);
	else if (c.tipo === 'charco') ctx.ellipse(c.x, c.y, r * 1.1, r * 0.7, 0, 0, Math.PI * 2);
	else for (let i = 0; i < 5; i++) ctx.arc(c.x + Math.cos(i * 1.3) * r * 0.45, c.y + Math.sin(i * 1.3) * r * 0.45, r * 0.6, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
}

function kiribiki(ctx, e) {
	const y = CANASTA.y;
	ctx.fillStyle = RATON;
	ctx.beginPath();
	ctx.arc(e.x, y + 46, 22, 0, Math.PI * 2);
	ctx.arc(e.x - 18, y + 26, 9, 0, Math.PI * 2);
	ctx.arc(e.x + 18, y + 26, 9, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = contorno;
	ctx.beginPath();
	ctx.arc(e.x - 7, y + 42, 2.5, 0, Math.PI * 2);
	ctx.arc(e.x + 7, y + 42, 2.5, 0, Math.PI * 2);
	ctx.fill();
	// La canasta: si atrapó mugre, queda sucia un rato
	ctx.fillStyle = e.sucio > 0 ? MUGRE.barro : MIMBRE;
	ctx.beginPath();
	ctx.roundRect(e.x - CANASTA.ancho / 2, y, CANASTA.ancho, CANASTA.alto, [4, 4, 14, 14]);
	ctx.fill();
	ctx.stroke();
	if (e.quesos > 0 && e.sucio <= 0) queso(ctx, e.x, y - 4, 12);
}

export function dibujar(ctx, vista, e) {
	fondo(ctx, vista.ancho);
	if (!e) return;
	ctx.lineWidth = 3;
	ctx.strokeStyle = contorno;
	for (const c of e.cosas) {
		if (c.tipo === 'queso') queso(ctx, c.x, c.y, CAIDA.radio);
		else mugre(ctx, c, CAIDA.radio, e.t);
	}
	kiribiki(ctx, e);
}
