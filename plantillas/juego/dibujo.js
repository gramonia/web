// Dibujo de __NOMBRE__ en el canvas, en unidades del mundo. Provisorio: formas simples hasta tener los dibujos.
import { MUNDO, PERSONAJE, OBSTACULOS } from './config.js';
import { paleta } from '../comun/estetica.js';

// Los colores de la estética salen de comun/tokens.css; los del escenario son propios de este juego
const { contorno, oro, papel } = paleta();
const COLORES = { cielo: '#c9b3e6', cieloAbajo: papel, pasto: '#7fb26a', tierra: '#8a6a45', contorno, personaje: oro, piedra: '#b59a7a' };

export function dibujar(ctx, vista, estado, t) {
	const { ancho } = vista;
	const cielo = ctx.createLinearGradient(0, 0, 0, MUNDO.piso);
	cielo.addColorStop(0, COLORES.cielo);
	cielo.addColorStop(1, COLORES.cieloAbajo);
	ctx.fillStyle = cielo;
	// Un poco más allá de los bordes: en pantallas angostas el mundo queda centrado y no tiene que verse el corte
	ctx.fillRect(-ancho, -MUNDO.alto, ancho * 3, MUNDO.piso + MUNDO.alto);
	ctx.fillStyle = COLORES.tierra;
	ctx.fillRect(-ancho, MUNDO.piso, ancho * 3, MUNDO.alto * 2);
	ctx.fillStyle = COLORES.pasto;
	ctx.fillRect(-ancho, MUNDO.piso, ancho * 3, 12);

	ctx.lineWidth = 3;
	ctx.strokeStyle = COLORES.contorno;
	ctx.fillStyle = COLORES.piedra;
	for (const o of estado?.obstaculos ?? []) {
		ctx.beginPath();
		ctx.roundRect(o.x - OBSTACULOS.ancho / 2, MUNDO.piso - OBSTACULOS.alto, OBSTACULOS.ancho, OBSTACULOS.alto, 10);
		ctx.fill();
		ctx.stroke();
	}

	// El personaje parpadea mientras es invulnerable
	if (estado && estado.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) return;
	const y = MUNDO.piso - PERSONAJE.radio - (estado?.altura ?? 0);
	ctx.fillStyle = COLORES.personaje;
	ctx.beginPath();
	ctx.arc(PERSONAJE.x, y, PERSONAJE.radio, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = COLORES.contorno;
	ctx.beginPath();
	ctx.arc(PERSONAJE.x + 7, y - 5, 3, 0, Math.PI * 2);
	ctx.arc(PERSONAJE.x - 3, y - 5, 3, 0, Math.PI * 2);
	ctx.fill();
}
