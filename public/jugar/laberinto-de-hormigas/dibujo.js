// Dibujo de El laberinto de las hormigas en el canvas, en unidades del mundo. Provisorio: formas simples hasta
// tener los dibujos.
import { MUNDO } from './config.js';
import { N, E, S, O, dondeEsta } from './reglas.js';
import { paleta } from '../comun/estetica.js';

const { contorno, fuego, oro, lila } = paleta();
// Colores del escenario (propios de este juego): tierra del hormiguero y pasillos
const TIERRA = '#c9a36b';
const PASILLO = '#efdcb4';
const GUARDIANA = '#8a3b2a';

/** Dónde queda el laberinto en el mundo visible: esquina y tamaño de celda. */
export function geometria(vista, lab) {
	const lado = Math.min(vista.ancho, MUNDO.alto - MUNDO.arriba) - MUNDO.margen * 2;
	const celda = lado / lab.n;
	return { x0: (vista.ancho - lado) / 2, y0: MUNDO.arriba + (MUNDO.alto - MUNDO.arriba - lado) / 2, celda, lado };
}

export const centroDe = (g, c) => ({ x: g.x0 + (c.x + 0.5) * g.celda, y: g.y0 + (c.y + 0.5) * g.celda });

function hormiga(ctx, x, y, r, color, t) {
	const pata = Math.sin(t * 18) * r * 0.25;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(1.5, r * 0.18);
	for (const lado of [-1, 1]) for (const dy of [-0.5, 0, 0.5]) {
		ctx.beginPath();
		ctx.moveTo(x, y + dy * r);
		ctx.lineTo(x + lado * r * 1.1, y + dy * r + (dy === 0 ? pata : -pata) * lado);
		ctx.stroke();
	}
	ctx.fillStyle = color;
	for (const [dy, rr] of [[-0.6, 0.38], [0, 0.32], [0.62, 0.45]]) {
		ctx.beginPath();
		ctx.arc(x, y + dy * r, rr * r, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
}

export function dibujar(ctx, vista, e) {
	ctx.fillStyle = TIERRA;
	ctx.fillRect(-vista.ancho, -MUNDO.alto, vista.ancho * 3, MUNDO.alto * 3);
	if (!e) return;
	const g = geometria(vista, e.lab);
	const { n, paredes } = e.lab;

	ctx.fillStyle = PASILLO;
	ctx.fillRect(g.x0, g.y0, g.lado, g.lado);

	// La salida: una miga de pan dorada
	const s = centroDe(g, e.salida);
	ctx.fillStyle = oro;
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.arc(s.x, s.y, g.celda * 0.3, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();

	ctx.strokeStyle = contorno;
	ctx.lineWidth = Math.max(2, g.celda * 0.12);
	ctx.lineCap = 'round';
	ctx.beginPath();
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const p = paredes[y * n + x];
		const izq = g.x0 + x * g.celda, arr = g.y0 + y * g.celda;
		if (p & N) (ctx.moveTo(izq, arr), ctx.lineTo(izq + g.celda, arr));
		if (p & O) (ctx.moveTo(izq, arr), ctx.lineTo(izq, arr + g.celda));
		if (x === n - 1 && p & E) (ctx.moveTo(izq + g.celda, arr), ctx.lineTo(izq + g.celda, arr + g.celda));
		if (y === n - 1 && p & S) (ctx.moveTo(izq, arr + g.celda), ctx.lineTo(izq + g.celda, arr + g.celda));
	}
	ctx.stroke();

	const r = g.celda * 0.32;
	for (const h of e.hormigas) {
		const c = centroDe(g, dondeEsta(h));
		hormiga(ctx, c.x, c.y, r, GUARDIANA, e.t);
	}
	if (e.invulnerable > 0 && Math.floor(e.t * 12) % 2 === 0) return;
	const j = centroDe(g, e.jugador);
	hormiga(ctx, j.x, j.y, r, e.direccion ? fuego : lila, e.t * (e.direccion ? 1 : 0));
}
