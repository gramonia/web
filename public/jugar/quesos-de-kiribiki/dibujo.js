// Dibujo de Los quesos de Kiribiki en el canvas, en unidades del mundo (360 × 640). Provisorio, en código, hasta
// tener los dibujos (temp/kiribiki/). Quesos amarillos y cálidos; lo sucio en grises y marrones apagados, para
// distinguirlos de un vistazo.
import { MUNDO, BOLSO, MAQUINA, QUESOS } from './config.js';
import { esQueso, avisando, kilos } from './reglas.js';
import { paleta, letra } from '../comun/estetica.js';

const { contorno, oro, fuego, resaltado, arcoirisRojo } = paleta();
const TAU = Math.PI * 2;

// Colores del dibujo (propios de este juego, no son tokens)
const PARED = '#e7c48f';
const TABLA = '#d4a868';
const PISO = '#b5824c';
const PISO_LINEA = '#9a6b3a';
const VIGA = '#8a6a45';
const NOCHE = '#2d2a5a';
const QUESO = '#f7c843';
const QUESO_CLARO = '#fde58e';
const QUESO_SOMBRA = '#e0a526';
const CORTEZA = '#e9852b';
const CHOCOLATE = '#6b3a1f';
const BARRO = '#6b4a2b';
const BARRO_OSCURO = '#4e3520';
const MIGA = '#a8977c';
const TELA = '#ecebf0';
const TELA_HILO = '#7d7885';
const RATON = '#b8b2c4';
const RATON_OSCURO = '#968fa6';
const ROSA = '#f2a0b0';
const ARPILLERA = '#d9b07a';
const ARPILLERA_OSCURA = '#b98d55';
const MAQUINA_CUERPO = '#c9633b';
const MAQUINA_METAL = '#8f8a9c';

function trazo(ctx, relleno, dibujarCamino, ancho = 3) {
	ctx.beginPath();
	dibujarCamino();
	if (relleno) {
		ctx.fillStyle = relleno;
		ctx.fill();
	}
	ctx.lineWidth = ancho;
	ctx.strokeStyle = contorno;
	ctx.stroke();
}

function circulo(ctx, x, y, r, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.arc(x, y, r, 0, TAU);
	ctx.fill();
}

// Estrella de cuatro puntas (las plumas del Rocanón)
function estrella(ctx, x, y, r, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const d = i % 2 ? r * 0.3 : r;
		ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
	}
	ctx.fill();
}

// —— El tambo ——

function fondo(ctx, t) {
	const X0 = -MUNDO.ancho * 3;
	const ANCHO = MUNDO.ancho * 7;
	ctx.fillStyle = PARED;
	ctx.fillRect(X0, -MUNDO.alto, ANCHO, MUNDO.alto * 2 + MUNDO.piso);
	ctx.strokeStyle = TABLA;
	ctx.lineWidth = 2;
	ctx.beginPath();
	for (let x = X0; x < X0 + ANCHO; x += 40) {
		ctx.moveTo(x, -MUNDO.alto);
		ctx.lineTo(x, MUNDO.piso);
	}
	ctx.stroke();

	// Ventana con la noche
	trazo(ctx, NOCHE, () => ctx.roundRect(28, 170, 74, 84, 10));
	circulo(ctx, 76, 196, 11, resaltado);
	circulo(ctx, 82, 192, 9, NOCHE);
	for (const [x, y] of [[44, 190], [56, 232], [88, 236]]) estrella(ctx, x, y, 4 + Math.sin(t * 2 + x) * 1, resaltado);
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.moveTo(65, 170);
	ctx.lineTo(65, 254);
	ctx.moveTo(28, 212);
	ctx.lineTo(102, 212);
	ctx.stroke();

	// Estante con tarros de leche (grises y apagados: nada amarillo de fondo, para no confundir con un queso)
	ctx.globalAlpha = 0.5;
	trazo(ctx, VIGA, () => ctx.rect(236, 404, 110, 8), 2);
	for (const x of [258, 291, 324]) {
		trazo(ctx, MAQUINA_METAL, () => {
			ctx.moveTo(x - 6, 372);
			ctx.lineTo(x + 6, 372);
			ctx.lineTo(x + 12, 382);
			ctx.lineTo(x + 12, 404);
			ctx.lineTo(x - 12, 404);
			ctx.lineTo(x - 12, 382);
			ctx.closePath();
		}, 2);
	}
	ctx.globalAlpha = 1;

	// El piso
	ctx.fillStyle = PISO;
	ctx.fillRect(X0, MUNDO.piso, ANCHO, MUNDO.alto);
	ctx.strokeStyle = PISO_LINEA;
	ctx.lineWidth = 2;
	ctx.beginPath();
	for (let y = MUNDO.piso + 14; y < MUNDO.alto * 2; y += 16) {
		ctx.moveTo(X0, y);
		ctx.lineTo(X0 + ANCHO, y);
	}
	ctx.stroke();
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.moveTo(X0, MUNDO.piso);
	ctx.lineTo(X0 + ANCHO, MUNDO.piso);
	ctx.stroke();

	// El riel de la máquina
	const yRiel = MAQUINA.y - 46;
	trazo(ctx, VIGA, () => ctx.rect(X0, yRiel - 6, ANCHO, 12));
}

function manchas(ctx, lista) {
	for (const m of lista) {
		const color = m.tipo === 'chocolate' ? CHOCOLATE : QUESO;
		ctx.globalAlpha = Math.max(0, Math.min(1, m.vida / 2));
		trazo(ctx, color, () => ctx.ellipse(m.x, MUNDO.piso + 3, m.r * 1.2, m.r * 0.3, 0, 0, TAU), 2);
		circulo(ctx, m.x - m.r * 1.4, MUNDO.piso + 1, 2.5, color);
		circulo(ctx, m.x + m.r * 1.5, MUNDO.piso + 2, 2, color);
	}
	ctx.globalAlpha = 1;
}

// —— La máquina ——

function maquina(ctx, e, ef, t) {
	const aviso = e && !e.terminado && avisando(e);
	const temblor = aviso ? Math.sin(t * 70) * 2 : 0;
	const x = (e ? e.maquina.x : MUNDO.ancho / 2) + temblor;
	const y = MAQUINA.y;
	const anda = e && !e.terminado;

	// Ruedas sobre el riel
	for (const dx of [-24, 24]) {
		trazo(ctx, MAQUINA_METAL, () => ctx.arc(x + dx, y - 46, 8, 0, TAU), 2.5);
		const giro = anda ? e.maquina.x / 8 : 0;
		ctx.beginPath();
		ctx.moveTo(x + dx + Math.cos(giro) * 6, y - 46 + Math.sin(giro) * 6);
		ctx.lineTo(x + dx - Math.cos(giro) * 6, y - 46 - Math.sin(giro) * 6);
		ctx.stroke();
	}

	// Vapor al subir de nivel: sale por los costados (arriba lo taparía el HUD)
	for (let i = 0; i < 3 && ef.vapor > 0; i++) {
		const sale = (1.2 - ef.vapor) * 60 + i * 14;
		ctx.globalAlpha = Math.min(1, ef.vapor) * 0.85;
		for (const lado of [-1, 1]) {
			trazo(ctx, '#ffffff', () => ctx.arc(x + lado * (44 + sale), y - 24 - sale * 0.3 + Math.sin(t * 4 + i) * 3, 6 + i * 3, 0, TAU), 2);
		}
	}
	ctx.globalAlpha = 1;

	// Cuerpo, ventanita con quesos adentro y la boca
	trazo(ctx, MAQUINA_METAL, () => {
		ctx.moveTo(x - 18, y - 12);
		ctx.lineTo(x + 18, y - 12);
		ctx.lineTo(x + 12, y);
		ctx.lineTo(x - 12, y);
		ctx.closePath();
	});
	trazo(ctx, MAQUINA_CUERPO, () => ctx.roundRect(x - 40, y - 42, 80, 32, 12));
	trazo(ctx, '#fff7e3', () => ctx.arc(x - 12, y - 26, 9, 0, TAU), 2.5);
	circulo(ctx, x - 12, y - 24, 5, QUESO);
	// Luz: titila antes de soltar algo grande
	const prendida = aviso && Math.floor(t * 10) % 2 === 0;
	trazo(ctx, prendida ? arcoirisRojo : '#7a3b2a', () => ctx.arc(x + 14, y - 26, 6, 0, TAU), 2.5);
	if (prendida) estrella(ctx, x + 14, y - 26, 13, resaltado);
}

// —— Lo que cae ——

function agujeros(ctx, x, y, r, lista) {
	ctx.fillStyle = QUESO_SOMBRA;
	for (const [dx, dy, rr] of lista) {
		ctx.beginPath();
		ctx.arc(x + dx * r, y + dy * r, rr * r, 0, TAU);
		ctx.fill();
	}
}

function porcion(ctx, x, y, r) {
	trazo(ctx, QUESO, () => {
		ctx.moveTo(x - r, y + r * 0.6);
		ctx.lineTo(x + r, y + r * 0.6);
		ctx.lineTo(x + r * 0.7, y - r * 0.8);
		ctx.closePath();
	}, 2.5);
	agujeros(ctx, x, y, r, [[-0.2, 0.25, 0.16], [0.45, 0.1, 0.13]]);
}

// Rueda vista de costado: banda y la cara de arriba más clara
function rueda(ctx, x, y, r, banda, cara) {
	trazo(ctx, banda, () => {
		ctx.moveTo(x - r, y - r * 0.2);
		ctx.lineTo(x - r, y + r * 0.3);
		ctx.ellipse(x, y + r * 0.3, r, r * 0.4, 0, Math.PI, 0, true);
		ctx.lineTo(x + r, y - r * 0.2);
	});
	trazo(ctx, cara, () => ctx.ellipse(x, y - r * 0.2, r, r * 0.42, 0, 0, TAU));
}

function gruyere(ctx, x, y, r, conChocolate, t) {
	trazo(ctx, QUESO_CLARO, () => ctx.roundRect(x - r, y - r * 0.75, r * 2, r * 1.5, 5));
	agujeros(ctx, x, y, r, [[-0.5, -0.2, 0.2], [0.3, 0.3, 0.24], [0.55, -0.35, 0.14], [-0.35, 0.45, 0.13]]);
	if (!conChocolate) return;
	trazo(ctx, CHOCOLATE, () => {
		ctx.moveTo(x - r, y - r * 0.2);
		ctx.lineTo(x - r, y - r * 0.5);
		ctx.quadraticCurveTo(x - r, y - r * 0.75, x - r * 0.7, y - r * 0.75);
		ctx.lineTo(x + r * 0.7, y - r * 0.75);
		ctx.quadraticCurveTo(x + r, y - r * 0.75, x + r, y - r * 0.5);
		ctx.lineTo(x + r, y - r * 0.1);
		ctx.quadraticCurveTo(x + r * 0.75, y + r * 0.25, x + r * 0.55, y - r * 0.15);
		ctx.quadraticCurveTo(x + r * 0.2, y + r * 0.1, x - r * 0.1, y - r * 0.2);
		ctx.quadraticCurveTo(x - r * 0.5, y + r * 0.3, x - r, y - r * 0.2);
	}, 2.5);
	const brillo = 1 + Math.sin(t * 9) * 0.3;
	estrella(ctx, x + r * 1.2, y - r, 7 * brillo, oro);
	estrella(ctx, x - r * 1.3, y + r * 0.6, 5 / brillo, resaltado);
}

function quesoDe(ctx, tipo, x, y, r, t) {
	if (tipo === 'porcion') porcion(ctx, x, y, r);
	else if (tipo === 'redondo') rueda(ctx, x, y, r, QUESO_SOMBRA, QUESO);
	else if (tipo === 'horma') {
		rueda(ctx, x, y, r, CORTEZA, QUESO);
		trazo(ctx, '#fff7e3', () => ctx.ellipse(x, y - r * 0.2, r * 0.35, r * 0.15, 0, 0, TAU), 2);
	} else gruyere(ctx, x, y, r, tipo === 'chocolate', t);
}

function mugre(ctx, x, y, r) {
	trazo(ctx, BARRO, () => {
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * TAU;
			ctx.moveTo(x + Math.cos(a) * r * 0.45 + r * 0.55, y + Math.sin(a) * r * 0.45);
			ctx.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.55, 0, TAU);
		}
	}, 2.5);
	circulo(ctx, x - r * 0.3, y - r * 0.1, r * 0.22, BARRO_OSCURO);
	circulo(ctx, x + r * 0.35, y + r * 0.25, r * 0.16, BARRO_OSCURO);
	// La gota que chorrea
	trazo(ctx, BARRO, () => ctx.ellipse(x + r * 0.2, y + r * 1.05, r * 0.16, r * 0.25, 0, 0, TAU), 2);
}

function migas(ctx, c) {
	for (let i = 0; i < 8; i++) {
		const a = (i / 8) * TAU + c.fase * TAU;
		const d = c.r * (i % 2 ? 0.85 : 0.5);
		trazo(ctx, MIGA, () => ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.7, 3.5 + (i % 3), 0, TAU), 2);
	}
}

function telarana(ctx, x, y, r) {
	ctx.globalAlpha = 0.85;
	ctx.fillStyle = TELA;
	ctx.beginPath();
	for (let i = 0; i < 8; i++) ctx.lineTo(x + Math.cos((i / 8) * TAU) * r, y + Math.sin((i / 8) * TAU) * r);
	ctx.closePath();
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.strokeStyle = TELA_HILO;
	ctx.lineWidth = 1.6;
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		ctx.moveTo(x, y);
		ctx.lineTo(x + Math.cos((i / 8) * TAU) * r, y + Math.sin((i / 8) * TAU) * r);
	}
	for (const k of [0.4, 0.75, 1]) {
		for (let i = 0; i <= 8; i++) ctx.lineTo(x + Math.cos((i / 8) * TAU) * r * k, y + Math.sin((i / 8) * TAU) * r * k);
		ctx.moveTo(x + r * (k + 0.35), y);
	}
	ctx.stroke();
	// La arañita
	circulo(ctx, x, y, 4.5, contorno);
	circulo(ctx, x - 1.5, y - 1, 1.2, '#ffffff');
	circulo(ctx, x + 1.5, y - 1, 1.2, '#ffffff');
}

function cosa(ctx, c, t) {
	if (esQueso(c)) quesoDe(ctx, c.tipo, c.x, c.y, c.r, t);
	else if (c.tipo === 'mugre') mugre(ctx, c.x, c.y, c.r);
	else if (c.tipo === 'migas') migas(ctx, c);
	else telarana(ctx, c.x, c.y, c.r);
}

// —— Kiribiki ——

function bolso(ctx, x, y, e, iman, t) {
	// Lo que asoma: el bolso nunca se llena, pero se ve que tiene queso
	if (e.gramos > 0) {
		trazo(ctx, QUESO, () => ctx.ellipse(x - 8, y - 2, 13, 8, 0, Math.PI, 0), 2);
		if (e.gramos >= 5000) trazo(ctx, QUESO_CLARO, () => ctx.ellipse(x + 12, y - 1, 10, 7, 0, Math.PI, 0), 2);
	}
	trazo(ctx, ARPILLERA, () => {
		ctx.moveTo(x - BOLSO.ancho / 2, y);
		ctx.bezierCurveTo(x - BOLSO.ancho / 2 - 4, y + 20, x - 20, y + 32, x, y + 32);
		ctx.bezierCurveTo(x + 20, y + 32, x + BOLSO.ancho / 2 + 4, y + 20, x + BOLSO.ancho / 2, y);
	});
	trazo(ctx, ARPILLERA_OSCURA, () => ctx.ellipse(x, y, BOLSO.ancho / 2, 7, 0, 0, TAU));
	if (e.manchado > 0) {
		circulo(ctx, x - 14, y + 15, 7, BARRO);
		circulo(ctx, x + 9, y + 22, 6, BARRO);
		circulo(ctx, x + 19, y + 11, 4, BARRO_OSCURO);
	}
	if (iman > 0) {
		ctx.globalAlpha = Math.min(1, iman) * (0.5 + Math.sin(t * 12) * 0.2);
		ctx.strokeStyle = oro;
		ctx.lineWidth = 4;
		for (const k of [1, 1.4]) {
			ctx.beginPath();
			ctx.ellipse(x, y, (BOLSO.ancho / 2) * k + 6, 14 * k, 0, Math.PI, 0);
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
	}
}

function cabeza(ctx, x, y, f, cara) {
	trazo(ctx, RATON, () => ctx.arc(x - f * 4, y - 12, 10, 0, TAU), 2.5); // oreja
	circulo(ctx, x - f * 4, y - 12, 5, ROSA);
	trazo(ctx, RATON, () => {
		ctx.ellipse(x, y, 13, 12, 0, 0, TAU);
		ctx.moveTo(x + f * 10, y - 6);
		ctx.quadraticCurveTo(x + f * 26, y + 2, x + f * 10, y + 8);
	}, 2.5);
	circulo(ctx, x + f * 24, y + 1, 3.5, ROSA);
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.moveTo(x + f * 20, y + 4);
	ctx.lineTo(x + f * 32, y + 1);
	ctx.moveTo(x + f * 20, y + 6);
	ctx.lineTo(x + f * 31, y + 8);
	ctx.stroke();
	ctx.lineWidth = 2.5;
	const ox = x + f * 8;
	if (cara === 'asco') {
		ctx.beginPath();
		ctx.moveTo(ox - 3, y - 6);
		ctx.lineTo(ox + 2, y - 3);
		ctx.lineTo(ox - 3, y);
		ctx.stroke();
		trazo(ctx, ROSA, () => ctx.ellipse(x + f * 14, y + 9, 3, 4, 0, 0, TAU), 1.5);
	} else if (cara === 'triste') {
		circulo(ctx, ox, y - 2, 2.5, contorno);
		trazo(ctx, '#bfe6ff', () => ctx.ellipse(ox + f * 1, y + 6, 2, 3.5, 0, 0, TAU), 1.5);
	} else if (cara === 'feliz') {
		ctx.beginPath();
		ctx.arc(ox, y - 1, 3.5, Math.PI * 1.1, Math.PI * 1.9);
		ctx.stroke();
	} else {
		circulo(ctx, ox, y - 3, 3, contorno);
		circulo(ctx, ox + 1, y - 4, 1, '#ffffff');
	}
}

function kiribiki(ctx, e, ef, t) {
	const x = e.x;
	const f = ef.mira;
	const piso = MUNDO.piso;
	if (e.invulnerable > 0 && !e.terminado && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.45;

	if (e.terminado && !ef.festeja) {
		// Sentado, triste, con el bolso tirado al lado
		ctx.save();
		ctx.translate(x + f * 60, piso - 18);
		ctx.rotate(-f * Math.PI / 2);
		ctx.scale(0.6, 0.6);
		bolso(ctx, 0, -16, e, 0, t);
		ctx.restore();
		trazo(ctx, RATON, () => ctx.ellipse(x, piso - 14, 20, 14, 0, 0, TAU));
		trazo(ctx, RATON_OSCURO, () => ctx.ellipse(x + f * 12, piso - 3, 9, 4, 0, 0, TAU), 2);
		cabeza(ctx, x + f * 6, piso - 34, f, 'triste');
		ctx.globalAlpha = 1;
		return;
	}

	const salto = ef.festeja ? Math.abs(Math.sin(t * 7)) * 18 : 0;
	const andar = ef.andar;
	const yb = piso - salto;
	// Cola
	ctx.strokeStyle = contorno;
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.moveTo(x - f * 14, yb - 12);
	ctx.quadraticCurveTo(x - f * 40, yb - 8, x - f * 34, yb - 32 + Math.sin(t * 5) * 3);
	ctx.stroke();
	ctx.strokeStyle = ROSA;
	ctx.lineWidth = 2.5;
	ctx.stroke();
	// Patas
	for (const k of [-1, 1]) {
		const paso = Math.sin(andar / 7 + (k > 0 ? Math.PI : 0)) * 5;
		trazo(ctx, RATON_OSCURO, () => ctx.ellipse(x + k * 7 + paso, yb - 3, 7, 4, 0, 0, TAU), 2);
	}
	// Cuerpo
	const balanceo = Math.abs(Math.sin(andar / 7)) * 2;
	trazo(ctx, RATON, () => ctx.ellipse(x, yb - 22 - balanceo, 15, 17, 0, 0, TAU));
	// Brazos levantados sosteniendo el bolso
	const yBolso = BOLSO.y - salto;
	for (const k of [-1, 1]) {
		ctx.strokeStyle = contorno;
		ctx.lineWidth = 7;
		ctx.beginPath();
		ctx.moveTo(x + k * 10, yb - 30 - balanceo);
		ctx.lineTo(x + k * 27, yBolso + 20);
		ctx.stroke();
		ctx.strokeStyle = RATON;
		ctx.lineWidth = 3.5;
		ctx.stroke();
	}
	cabeza(ctx, x + f * 4, yb - 52 - balanceo, f, ef.festeja ? 'feliz' : e.manchado > 0 ? 'asco' : 'normal');
	bolso(ctx, x, yBolso, e, e.iman, t);
	if (ef.festeja) {
		estrella(ctx, x - 40, yBolso - 20 + Math.sin(t * 6) * 6, 9, oro);
		estrella(ctx, x + 44, yBolso - 6 + Math.cos(t * 5) * 6, 7, fuego);
	}
	ctx.globalAlpha = 1;
}

function textos(ctx, lista) {
	ctx.font = letra('titulo', 18);
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	for (const p of lista) {
		ctx.globalAlpha = Math.min(1, p.vida * 2);
		const y = p.y - (1 - p.vida) * 50;
		ctx.lineWidth = 4;
		ctx.strokeStyle = contorno;
		ctx.strokeText(p.texto, p.x, y);
		ctx.fillStyle = p.color;
		ctx.fillText(p.texto, p.x, y);
	}
	ctx.globalAlpha = 1;
}

// El texto que flota al atrapar un queso
export const textoDePeso = (tipo) => {
	const g = QUESOS[tipo].gramos;
	return g < 1000 ? `+${g} g` : `+${kilos(g).replace(',0', '')} kg`;
};

// `ef`: lo que es solo del dibujo (manchas, textos, vapor, destello, hacia dónde mira, festejo)
export function dibujar(ctx, e, ef, t) {
	fondo(ctx, t);
	manchas(ctx, ef.manchas);
	maquina(ctx, e, ef, t);
	if (e) {
		ctx.lineJoin = 'round';
		for (const c of e.cosas) cosa(ctx, c, t);
		kiribiki(ctx, e, ef, t);
	}
	textos(ctx, ef.textos);
	if (ef.destello > 0) {
		ctx.globalAlpha = ef.destello * 0.9;
		ctx.fillStyle = BARRO;
		ctx.fillRect(-MUNDO.ancho * 3, -MUNDO.alto, MUNDO.ancho * 7, MUNDO.alto * 3);
		ctx.globalAlpha = 1;
	}
}
