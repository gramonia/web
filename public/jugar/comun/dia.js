// El juego del día: uno solo, igual para todos. Sin DOM: lo usan los juegos, los tests y el Worker.

// Argentina no tiene horario de verano: el día cambia a las 0 h de UTC−3
const HUSO_ARGENTINA = -3;

/** La fecha ('AAAA-MM-DD') en Argentina en el instante `ms`. */
export const fechaArgentina = (ms) => new Date(ms + HUSO_ARGENTINA * 3600000).toISOString().slice(0, 10);

/** La misma semilla para todos ese día (FNV-1a). `clave` es propia de cada juego y no se cambia una vez publicado. */
export function semillaDelDia(clave, fecha) {
	let h = 0x811c9dc5;
	for (const c of `${clave}:${fecha}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
	return h >>> 0 || 1;
}

/** '2026-12-21' → '21/12' */
export const fechaCorta = (fecha) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;
