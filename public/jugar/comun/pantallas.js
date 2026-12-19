// Pantallas: <section class="pantalla" id="p-…" hidden>. Se ve una sola a la vez (o ninguna, durante la partida).
const todas = () => document.querySelectorAll('.pantalla');

export function mostrar(id) {
	for (const p of todas()) p.hidden = p.id !== id;
}

export const pantallaVisible = () => [...todas()].find((p) => !p.hidden)?.id ?? null;

// Fin de partida estándar (plantilla de juego): llena los elementos con data-fin="puntos" | "record" | "nuevo-record"
export function llenarFin(pantalla, { puntos, record, nuevoRecord }) {
	const campo = (nombre) => pantalla.querySelector(`[data-fin="${nombre}"]`);
	if (campo('puntos')) campo('puntos').textContent = puntos;
	if (campo('record')) campo('record').textContent = record;
	if (campo('nuevo-record')) campo('nuevo-record').hidden = !nuevoRecord;
}
