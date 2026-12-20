import { PARTICULAS, COLORES_MUGRE } from './config.js';
import { cuadroDe, imagen } from './imagenes.js';
import { paleta } from '../comun/estetica.js';

const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
export const pocoMovimiento = () => movimientoReducido.matches;

const lista = [];
const al = (a, b) => a + Math.random() * (b - a);

const TIPOS = {
	polvo: { vida: [0.5, 0.9], vel: 40, gravedad: -10, tam: [5, 10] },
	migas: { vida: [0.6, 1], vel: 70, gravedad: 420, tam: [2, 4] },
	gotas: { vida: [0.5, 0.8], vel: 60, gravedad: 500, tam: [2.5, 4] },
	hilos: { vida: [0.7, 1.1], vel: 30, gravedad: 120, tam: [6, 10] },
	escamas: { vida: [0.6, 1], vel: 60, gravedad: 300, tam: [3, 5] },
	burbujas: { vida: [0.6, 1.2], vel: 30, gravedad: -60, tam: [3, 8] },
	destellos: { vida: [0.4, 0.8], vel: 80, gravedad: 0, tam: [5, 10] },
	hojas: { vida: [0.8, 1.3], vel: 50, gravedad: 140, tam: [4, 7] },
	florcitas: { vida: [0.7, 1.2], vel: 30, gravedad: -50, tam: [3, 6] },
};
const COLORES_FLORCITA = ['#f49ac1', '#f6c90e', '#a9c8f0', '#c7a6e8', '#9fd89b'];

export function soltar(tipo, x, y, cantidad = 1, color = null) {
	const tope = pocoMovimiento() ? PARTICULAS.topeMovimientoReducido : PARTICULAS.tope;
	if (pocoMovimiento()) cantidad = Math.ceil(cantidad / 3);
	const t = TIPOS[tipo];
	for (let i = 0; i < cantidad && lista.length < tope; i++) {
		const angulo = al(0, Math.PI * 2);
		const vel = al(0.3, 1) * t.vel;
		const vida = al(...t.vida);
		const variante = tipo === 'migas' ? 1 + Math.floor(Math.random() * PARTICULAS.dibujosDeMiga) : 0;
		lista.push({ tipo, x, y, vx: Math.cos(angulo) * vel, vy: Math.sin(angulo) * vel - (tipo === 'migas' ? 60 : 0), vida, total: vida, tam: al(...t.tam), giro: al(-4, 4), color, variante });
	}
}

export function soltarDeMugre(mugre, herramienta, x, y) {
	const tipo = PARTICULAS.porHerramienta[herramienta] ?? PARTICULAS.porMugre[mugre];
	soltar(tipo, x, y, 2, COLORES_MUGRE[mugre]?.base);
	// Las migas saltan siempre, también con la espuma
	if (PARTICULAS.porMugre[mugre] === 'migas' && tipo !== 'migas') soltar('migas', x, y, 1, COLORES_MUGRE[mugre]?.base);
}

export function avanzar(dt) {
	for (let i = lista.length - 1; i >= 0; i--) {
		const p = lista[i];
		p.vida -= dt;
		if (p.vida <= 0) {
			lista.splice(i, 1);
			continue;
		}
		p.vy += TIPOS[p.tipo].gravedad * dt;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vx *= 1 - 2 * dt;
	}
}

export const hay = () => lista.length > 0;

function estrella(ctx, x, y, r) {
	ctx.beginPath();
	for (let i = 0; i < 8; i++) {
		const a = (i * Math.PI) / 4;
		const rr = i % 2 ? r * 0.3 : r;
		ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
	}
	ctx.closePath();
	ctx.fill();
}

export function dibujar(ctx) {
	for (const p of lista) {
		const f = p.vida / p.total;
		ctx.globalAlpha = Math.min(1, f * 1.5);
		const miga = p.variante ? imagen(`/jugar/comun/img/migas/miga_${p.variante}.webp`) : null;
		if (miga) {
			const lado = p.tam * 3.2;
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(p.giro * (1 - f));
			ctx.drawImage(miga, -lado / 2, -lado / 2, lado, lado);
			ctx.restore();
			continue;
		}
		const img = cuadroDe(`efectos/${p.tipo}`, 1 - f, 1 / p.total * 8);
		if (img) {
			const lado = p.tam * 2.4;
			ctx.drawImage(img, p.x - lado / 2, p.y - lado / 2, lado, lado);
			continue;
		}
		switch (p.tipo) {
			case 'polvo':
				ctx.fillStyle = p.color ?? '#a08a6a';
				ctx.globalAlpha *= 0.45;
				ctx.beginPath();
				ctx.arc(p.x, p.y, p.tam * (1.6 - f * 0.6), 0, Math.PI * 2);
				ctx.fill();
				break;
			case 'migas':
			case 'escamas':
				ctx.fillStyle = p.color ?? '#f2c94c';
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(p.giro * (1 - f));
				ctx.fillRect(-p.tam / 2, -p.tam / 2, p.tam, p.tam * 0.8);
				ctx.restore();
				break;
			case 'gotas':
				ctx.fillStyle = p.color ?? '#7cc7f0';
				ctx.beginPath();
				ctx.ellipse(p.x, p.y, p.tam * 0.7, p.tam, 0, 0, Math.PI * 2);
				ctx.fill();
				break;
			case 'hilos':
				ctx.strokeStyle = '#cfcbd8';
				ctx.lineWidth = 1;
				ctx.beginPath();
				ctx.moveTo(p.x, p.y);
				ctx.quadraticCurveTo(p.x + 4, p.y + p.tam / 2, p.x - 2, p.y + p.tam);
				ctx.stroke();
				break;
			case 'burbujas': {
				const r = p.tam * (f < 0.15 ? 1.3 : 1);
				ctx.strokeStyle = 'rgba(255,255,255,.95)';
				ctx.fillStyle = 'rgba(190,230,255,.35)';
				ctx.lineWidth = 1.2;
				ctx.beginPath();
				ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
				ctx.fillStyle = 'rgba(255,255,255,.9)';
				ctx.beginPath();
				ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.25, 0, Math.PI * 2);
				ctx.fill();
				break;
			}
			case 'destellos':
				ctx.fillStyle = p.color ?? paleta().resaltado;
				estrella(ctx, p.x, p.y, p.tam * (0.5 + f * 0.5));
				break;
			case 'hojas':
				ctx.fillStyle = p.color ?? '#8a9a3a';
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(p.giro * (1 - f) + Math.sin(f * 12) * 0.6);
				ctx.beginPath();
				ctx.ellipse(0, 0, p.tam, p.tam * 0.45, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
				break;
			// La espuma del jabón de pétalos: florcitas de cinco pétalos que suben
			case 'florcitas': {
				const color = COLORES_FLORCITA[Math.floor(p.giro * 10 + 40) % COLORES_FLORCITA.length];
				ctx.fillStyle = color;
				for (let i = 0; i < 5; i++) {
					const a = (i * Math.PI * 2) / 5 + p.giro;
					ctx.beginPath();
					ctx.arc(p.x + Math.cos(a) * p.tam * 0.55, p.y + Math.sin(a) * p.tam * 0.55, p.tam * 0.45, 0, Math.PI * 2);
					ctx.fill();
				}
				ctx.fillStyle = '#fff6c4';
				ctx.beginPath();
				ctx.arc(p.x, p.y, p.tam * 0.3, 0, Math.PI * 2);
				ctx.fill();
				break;
			}
		}
	}
	ctx.globalAlpha = 1;
}

export function vaciar() {
	lista.length = 0;
}
