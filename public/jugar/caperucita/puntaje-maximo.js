// Puntaje máximo creíble según el nivel alcanzado. Lo usa el Worker (src/worker.ts) para rechazar
// puntajes imposibles. Sale de PUNTOS, DIFICULTAD y las metas de config.js: si se cambia el juego,
// el límite se ajusta solo.
//
// Los puntos se acumulan durante una partida desde el nivel en que se empezó (puede ser el 0) hasta el
// nivel en que terminó, así que el máximo para el nivel N es la suma de los máximos de los niveles 0..N.
//
// Máximo de un nivel k (d = DIFICULTAD[k], x2 = PODER.multiplicador, H = HOLGURA):
//
//   recorrido(k)   = H · meta / (d.flores · d.objetivo / 1000)       distancia para ver H veces las flores objetivo
//                                                                    (tutorial: d.objetivo = 1)
//                  = TRAMO_FINAL.distancia · 1.1                     en el tramo final (nivel 8)
//   objetivo(k)    = meta · PUNTOS.objetivo · x2                      (tutorial: META_TELA · PUNTOS.tela · x2)
//   otras(k)       = H · meta · (1 − d.objetivo) / d.objetivo · PUNTOS.otraFlor · x2
//                  = recorrido · d.flores / 1000 · PUNTOS.otraFlor · x2     en el tramo final
//   corazones(k)   = recorrido · d.corazon / TRAMO_MIN · (PUNTOS.corazon + bonus)
//                    (bonus = PUNTOS.bonusCorazon · 10 solo en el tramo final, donde un corazón de más da puntos)
//   rachas(k)      = objetos juntados / BONUS.cadaFlores · BONUS.racha  (objetos = meta + otras flores)
//   máximo(k)      = objetivo + otras + corazones + rachas + BONUS.nivelSinDano
//
//   máximo(N) = Σ máximo(k) para k = 0..min(N, 8)
//               + PUNTOS.pluma + BONUS.partidaPerfecta si N ≥ 9 (agarró la pluma)
//               + (N − 8) · díaDeVuelo si N ≥ 9 (volando: N = 8 + día)
//               + 10 % del total: cada PUNTOS.vidaCada puntos con todos los corazones, en el tramo final, da
//                 PUNTOS.bonusCorazon · 10 puntos (holgado: es como mucho eso)
//
// Supuestos (holgados a propósito: es mejor dejar pasar un puntaje raro que rechazar uno real):
// - Se juntan como mucho todas las flores objetivo que pide la meta, y se ve como mucho H veces el
//   recorrido necesario (alguien que se pierde 3 de cada 4 flores objetivo).
// - Todo vale doble, como si la flor de fuego durara el nivel entero.
// - Un tramo del generador mide al menos TRAMO_MIN unidades, y en cada uno puede aparecer un corazón.
// Quien evite a propósito las flores objetivo para quedarse juntando otras puede pasarse del límite:
// ese puntaje se rechaza.
import { DIFICULTAD, PUNTOS, BONUS, PODER, META_TELA, META_FLORES, TRAMO_FINAL, VUELO, floresPorFase } from './config.js';

export const HOLGURA = 4;
const TRAMO_MIN = 220; // el tramo más corto del generador (tramoLlano: 220 a 420)
const ULTIMO_NIVEL_JUGABLE = 8; // tramo final
export const NIVEL_TERMINADO = 9; // agarró la pluma (día 1 del vuelo)
export const NIVEL_INICIAL_MAX = VUELO.nivel; // se puede empezar directo en el vuelo

// El día `dia` de vuelo (mañana, tarde y noche):
//   flores    3 · floresPorFase(dia) flores contadas, a PUNTOS.objetivo cada una (con la flor de fuego valen doble,
//             pero también cuentan doble para el cielo: los puntos por flor contada son los mismos)
//   rachas    como mucho una cada BONUS.cadaFlores flores
//   corazones el recorrido de un día si se pierde 3 de cada 4 flores (HOLGURA), con un corazón por tramo posible
export function maximoDelDia(dia) {
	const d = DIFICULTAD[VUELO.nivel];
	const flores = VUELO.fases.length * floresPorFase(dia);
	const recorrido = (HOLGURA * flores * 1000) / d.flores;
	const corazones = (recorrido * d.corazon) / TRAMO_MIN;
	return Math.ceil(flores * PUNTOS.objetivo + ((flores + corazones) / BONUS.cadaFlores) * BONUS.racha + corazones * PUNTOS.corazon);
}

export function maximoDelNivel(k) {
	const d = DIFICULTAD[k];
	const x2 = PODER.multiplicador;
	let recorrido, objetivo, otras, objetos, bonus = 0;
	if (k === ULTIMO_NIVEL_JUGABLE) {
		recorrido = TRAMO_FINAL.distancia * 1.1;
		objetivo = 0;
		objetos = (recorrido * d.flores) / 1000;
		otras = objetos * PUNTOS.otraFlor * x2;
		bonus = PUNTOS.bonusCorazon * 10;
	} else if (k === 0) {
		recorrido = (HOLGURA * META_TELA * 1000) / d.flores;
		objetivo = META_TELA * PUNTOS.tela * x2;
		otras = 0;
		objetos = META_TELA;
	} else {
		recorrido = (HOLGURA * META_FLORES * 1000) / (d.flores * d.objetivo);
		objetivo = META_FLORES * PUNTOS.objetivo * x2;
		const otrasFlores = (HOLGURA * META_FLORES * (1 - d.objetivo)) / d.objetivo;
		otras = otrasFlores * PUNTOS.otraFlor * x2;
		objetos = META_FLORES + otrasFlores;
	}
	const corazones = (recorrido * d.corazon) / TRAMO_MIN * (PUNTOS.corazon + bonus);
	const rachas = (objetos / BONUS.cadaFlores) * BONUS.racha;
	return Math.ceil(objetivo + otras + corazones + rachas + BONUS.nivelSinDano);
}

// nivel: 0 = tutorial, 1..7 = colores, 8 = tramo final, 9 = terminado
export function puntajeMaximo(nivel) {
	let total = 0;
	for (let k = 0; k <= Math.min(nivel, ULTIMO_NIVEL_JUGABLE); k++) total += maximoDelNivel(k);
	if (nivel >= NIVEL_TERMINADO) {
		total += PUNTOS.pluma + BONUS.partidaPerfecta;
		for (let dia = 1; dia <= nivel - 8; dia++) total += maximoDelDia(dia);
	}
	return Math.ceil(total * 1.1);
}
