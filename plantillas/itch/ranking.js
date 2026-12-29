// El ranking en itch.io: ocupa el lugar de comun/ranking.js en el ZIP (scripts/empaquetar-itch.mjs). El Worker solo
// atiende a gramonia.com.ar, así que acá no se pide nada a la red: se invita a jugar en el sitio.
// Devuelve las mismas funciones que el original (lo controla tests/empaquetar-itch.test.mjs).

// El canonical y no el `juego` de crearRanking(): un juego puede tener varios rankings, con otros nombres
const paginaDelJuego = () => document.querySelector('link[rel="canonical"]')?.href ?? 'https://gramonia.com.ar/juegos/';

function invitacion() {
	const link = document.createElement('a');
	link.href = paginaDelJuego();
	link.target = '_blank';
	link.rel = 'noopener';
	link.textContent = 'gramonia.com.ar';
	link.style.color = 'var(--lila)';
	return ['¿Querés estar en el ranking? Jugá en ', link];
}

export function crearRanking() {
	function prepararPartida() {}

	// null: los juegos ya saben jugar sin partida del servidor
	async function tomarPartida() {
		return null;
	}

	function ofrecerGuardado(contenedor) {
		const p = document.createElement('p');
		p.className = 'ayuda nota-ranking';
		p.append(...invitacion());
		contenedor.replaceChildren(p);
		contenedor.hidden = false;
	}

	async function mostrarTop({ tabla, estado }) {
		tabla.hidden = true;
		// Sin la tabla, su caja se vería como un recuadro vacío
		const caja = tabla.closest('.ranking-caja');
		if (caja) caja.hidden = true;
		estado.className = 'ayuda';
		estado.replaceChildren(...invitacion());
	}

	return { prepararPartida, tomarPartida, ofrecerGuardado, mostrarTop };
}
