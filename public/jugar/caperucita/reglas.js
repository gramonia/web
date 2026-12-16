// Reglas de puntos, vidas y bonus. Las usan el juego (principal.js) y el Worker (verificar-partida.js), así el
// puntaje sale igual en los dos lados. Solo cambian el estado; los sonidos, brillos y avisos van en principal.js.
//
// Estado `e`: { nivel, nivelInicial, puntos, contador, vidas, vidasPorPuntos, racha, perdioEnNivel, perdioEnPartida }
//   contador        flores objetivo (o telas) del nivel actual
//   vidasPorPuntos  cuántas veces se pasó de PUNTOS.vidaCada
//   racha           flores (o telas) seguidas sin perder un corazón
import { VIDAS, PUNTOS, BONUS } from './config.js';

const TRAMO_FINAL = 8;

export function nuevoEstado(nivelInicial) {
	return {
		nivel: nivelInicial,
		nivelInicial,
		puntos: 0,
		contador: 0,
		vidas: VIDAS.inicio,
		vidasPorPuntos: 0,
		racha: 0,
		perdioEnNivel: false,
		perdioEnPartida: false,
	};
}

// Agarró el objeto `o` (x = 2 con la flor de fuego). Devuelve qué pasó, para los efectos:
// { tipo: 'tela' | 'objetivo' | 'otra' | 'corazon' | 'poder' | 'pluma', vida, bonusCorazon, racha, bonusNivel, perfecta }
export function tomarObjeto(e, o, x = 1) {
	const r = { tipo: o.tipo };
	if (o.tipo === 'tela' || o.tipo === 'flor') {
		const objetivo = o.tipo === 'tela' || o.color === e.nivel - 1;
		if (objetivo) {
			e.contador += x;
			e.puntos += (o.tipo === 'tela' ? PUNTOS.tela : PUNTOS.objetivo) * x;
		} else e.puntos += PUNTOS.otraFlor * x;
		if (o.tipo === 'flor') r.tipo = objetivo ? 'objetivo' : 'otra';
		// Racha: cada BONUS.cadaFlores flores seguidas sin perder un corazón
		e.racha++;
		if (e.racha % BONUS.cadaFlores === 0) {
			e.puntos += BONUS.racha;
			r.racha = true;
		}
	} else if (o.tipo === 'corazon') {
		e.puntos += PUNTOS.corazon;
		if (e.vidas < VIDAS.max) {
			e.vidas++;
			r.vida = true;
		} else r.bonusCorazon = darBonusCorazon(e);
	} else if (o.tipo === 'pluma') {
		e.puntos += PUNTOS.pluma;
		r.bonusNivel = bonusNivel(e);
		if (e.nivelInicial === 0 && !e.perdioEnPartida) {
			e.puntos += BONUS.partidaPerfecta;
			r.perfecta = true;
		}
	}
	return r;
}

// Con todos los corazones, un corazón (o un premio por puntos) da flores; en el tramo final, puntos
function darBonusCorazon(e) {
	if (e.nivel === TRAMO_FINAL) {
		e.puntos += PUNTOS.bonusCorazon * 10;
		return { puntos: PUNTOS.bonusCorazon * 10 };
	}
	e.contador += PUNTOS.bonusCorazon;
	return { flores: PUNTOS.bonusCorazon };
}

export function perderCorazon(e) {
	e.vidas--;
	e.racha = 0;
	e.perdioEnNivel = true;
	e.perdioEnPartida = true;
}

// Al terminar un nivel (o el tramo final): +BONUS.nivelSinDano si no perdió ningún corazón en él
export function bonusNivel(e) {
	const ok = !e.perdioEnNivel;
	if (ok) e.puntos += BONUS.nivelSinDano;
	e.perdioEnNivel = false;
	return ok;
}

// Pasa al nivel siguiente: bonus del que terminó y contador en 0
export function pasarDeNivel(e) {
	const bonus = bonusNivel(e);
	e.nivel++;
	e.contador = 0;
	return bonus;
}

// Cada PUNTOS.vidaCada puntos: una vida o, con todas, el bonus del corazón. Solo mientras se juega
// (`activo`); si no, se cuenta igual para no dar el premio después. Devuelve la lista de premios:
// { vida, marca } o { flores | puntos, marca } (marca = los puntos a los que llegó: 2000, 4000…).
export function premiosPorPuntos(e, activo) {
	const premios = [];
	while (Math.floor(e.puntos / PUNTOS.vidaCada) > e.vidasPorPuntos) {
		e.vidasPorPuntos++;
		if (!activo) continue;
		if (e.vidas < VIDAS.max) {
			e.vidas++;
			premios.push({ vida: true, marca: e.vidasPorPuntos * PUNTOS.vidaCada });
		} else premios.push({ ...darBonusCorazon(e), marca: e.vidasPorPuntos * PUNTOS.vidaCada });
	}
	return premios;
}
