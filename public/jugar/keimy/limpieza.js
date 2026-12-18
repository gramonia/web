import { CELDA, REINGRESO_MS, MUGRES, HERRAMIENTAS, TELAS } from './config.js';
import { contiene, caja, distanciaASegmento } from './formas.js';
import { montada, visible } from './piezas.js';

const geometrias = new WeakMap();

// Centros de las celdas de una mancha: la grilla cubre la caja de la mancha y se queda con las celdas cuyo centro
// cae dentro de la mancha y de su pieza. El orden es fijo, así las capas guardadas siguen valiendo.
export function celdas(pieza, mancha) {
	let lista = geometrias.get(mancha);
	if (lista) return lista;
	const c = caja(mancha.forma);
	lista = [];
	for (let y = Math.floor(c.y / CELDA) * CELDA + CELDA / 2; y < c.y + c.alto; y += CELDA) {
		for (let x = Math.floor(c.x / CELDA) * CELDA + CELDA / 2; x < c.x + c.ancho; x += CELDA) {
			if (contiene(mancha.forma, x, y) && contiene(pieza.forma, x, y)) lista.push([x, y]);
		}
	}
	geometrias.set(mancha, lista);
	return lista;
}

export const capasDe = (mancha) => mancha.capas ?? MUGRES[mancha.mugre].capas;

const sirveEnLaTela = (herramienta, tela) => !tela || TELAS[tela].sirven.includes(herramienta);

export const capasQueSaca = (herramienta, mugre, tela = null) => (sirveEnLaTela(herramienta, tela) ? HERRAMIENTAS[herramienta]?.saca[mugre] ?? 0 : 0);

const sucia = (capas) => capas.some((n) => n > 0);

// Una mancha `alFinal` (lo mojado de un plato) recién aparece cuando el resto de la pieza quedó limpio
export function aLaVista(estado, pieza, mancha) {
	if (!mancha.alFinal) return true;
	const manchas = estado.piezas[pieza.id].manchas;
	return pieza.manchas.every((m) => m.alFinal || !sucia(manchas[m.id]));
}

export function nuevaLimpieza(objeto) {
	return {
		objeto: objeto.id,
		piezas: Object.fromEntries(
			objeto.piezas.map((p) => [
				p.id,
				{
					montada: !p.empiezaSuelta,
					rota: p.rota ?? false,
					arreglos: (p.arreglos ?? []).map((a) => ({ id: a.id, paso: 0, avance: 0 })),
					manchas: Object.fromEntries(p.manchas.map((m) => [m.id, celdas(p, m).map(() => capasDe(m))])),
				},
			]),
		),
	};
}

export const nuevoTrazo = () => ({ dentro: new Set(), ultimo: new Map() });

export function levantar(trazo) {
	trazo.dentro.clear();
}

function expuesta(estado, objeto, pieza, mancha, suelta) {
	if (!aLaVista(estado, pieza, mancha)) return false;
	if (suelta) return pieza.id === suelta && !montada(estado, pieza.id);
	if (!visible(estado, objeto, pieza.id)) return false;
	return !(mancha.debajoDe && montada(estado, mancha.debajoDe));
}

function tapada(estado, objeto, pieza, x, y, suelta) {
	if (suelta) return false;
	const arriba = objeto.piezas.slice(objeto.piezas.indexOf(pieza) + 1);
	return arriba.some((p) => visible(estado, objeto, p.id) && contiene(p.forma, x, y));
}

// Una pasada del dedo (o la herramienta) de `desde` a `hasta`, en coordenadas del objeto. `suelta`: id de la
// pieza que se está limpiando fuera del objeto (null = el objeto armado).
// Una celda cuenta cuando el dedo entra en ella, o cada REINGRESO_MS si se queda adentro: frotar quieto no limpia al instante.
export function pasada(estado, objeto, trazo, { herramienta, desde, hasta, ahora, suelta = null }) {
	const radio = HERRAMIENTAS[herramienta]?.radio ?? 12;
	// `porLaTela`: no salió nada porque la herramienta no sirve sobre esa tela (aunque sí sobre esa mugre)
	const resultado = { sacadas: 0, noSirve: false, porLaTela: false, noSale: [], tocadas: [], terminadas: [] };
	let porLaTela = 0;
	const dentroAhora = new Set();
	let sucias = 0, inutiles = 0;
	for (const pieza of objeto.piezas) {
		for (const mancha of pieza.manchas) {
			if (!expuesta(estado, objeto, pieza, mancha, suelta)) continue;
			const capas = estado.piezas[pieza.id].manchas[mancha.id];
			const centros = celdas(pieza, mancha);
			let tocoAlgo = false;
			for (let i = 0; i < centros.length; i++) {
				const [x, y] = centros[i];
				if (distanciaASegmento(x, y, desde.x, desde.y, hasta.x, hasta.y) > radio) continue;
				if (tapada(estado, objeto, pieza, x, y, suelta)) continue;
				const clave = `${pieza.id}/${mancha.id}/${i}`;
				dentroAhora.add(clave);
				const recienEntra = !trazo.dentro.has(clave);
				const espero = ahora - (trazo.ultimo.get(clave) ?? -Infinity) >= REINGRESO_MS;
				if (!recienEntra && !espero) continue;
				trazo.ultimo.set(clave, ahora);
				if (capas[i] <= 0) continue;
				sucias++;
				const saca = Math.min(capas[i], capasQueSaca(herramienta, mancha.mugre, pieza.tela));
				if (saca === 0) {
					inutiles++;
					if (capasQueSaca(herramienta, mancha.mugre) > 0) porLaTela++;
					if (!resultado.noSale.includes(mancha.mugre)) resultado.noSale.push(mancha.mugre);
					continue;
				}
				capas[i] -= saca;
				resultado.sacadas += saca;
				tocoAlgo = true;
				resultado.tocadas.push({ pieza: pieza.id, mancha: mancha.id, mugre: mancha.mugre, x, y, limpia: capas[i] === 0 });
			}
			if (tocoAlgo && capas.every((n) => n === 0)) resultado.terminadas.push({ pieza: pieza.id, mancha: mancha.id });
		}
	}
	trazo.dentro = dentroAhora;
	resultado.noSirve = sucias > 0 && inutiles === sucias;
	resultado.porLaTela = resultado.noSirve && porLaTela > 0;
	return resultado;
}

function sumar(estado, objeto, filtro) {
	let total = 0, quedan = 0;
	for (const pieza of objeto.piezas) {
		if (!filtro(pieza)) continue;
		for (const mancha of pieza.manchas) {
			const capas = estado.piezas[pieza.id].manchas[mancha.id];
			total += capas.length * capasDe(mancha);
			quedan += capas.reduce((a, b) => a + b, 0);
		}
	}
	return total === 0 ? 1 : 1 - quedan / total;
}

export const progreso = (estado, objeto) => sumar(estado, objeto, () => true);
export const progresoDePieza = (estado, objeto, id) => sumar(estado, objeto, (p) => p.id === id);
export const limpio = (estado, objeto) => progreso(estado, objeto) >= 1;
export const piezaLimpia = (estado, id) => !Object.values(estado.piezas[id].manchas).some(sucia);

export function opacidad(estado, objeto, piezaId, manchaId, i) {
	const mancha = objeto.piezas.find((p) => p.id === piezaId).manchas.find((m) => m.id === manchaId);
	return estado.piezas[piezaId].manchas[manchaId][i] / capasDe(mancha);
}

export function mugresQueQuedan(estado, objeto) {
	const mugres = new Set();
	for (const pieza of objeto.piezas) {
		for (const mancha of pieza.manchas) {
			if (sucia(estado.piezas[pieza.id].manchas[mancha.id])) mugres.add(mancha.mugre);
		}
	}
	return [...mugres];
}

export function limpiarTodo(estado) {
	for (const p of Object.values(estado.piezas)) for (const capas of Object.values(p.manchas)) capas.fill(0);
}
