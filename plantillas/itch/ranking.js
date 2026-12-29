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

// Los juegos hablan del ranking en sus textos ("Hoy: 1:42 · te queda 1 intento para el ranking"): acá se saca esa parte
// y queda el resto. Se corrigen al mostrarse y no en el código, porque los arman por pedazos.
export function sinRanking(texto) {
	const limpio = texto.replace(/\s*\((?:sin|para el) ranking\)/gi, '');
	const partes = limpio.split(' · ').filter((parte) => !/\b(?:sin|para el|al) ranking\b/i.test(parte));
	const junto = partes.join(' · ');
	return junto === texto ? texto : junto.replace(/\p{L}/u, (letra) => letra.toUpperCase());
}

function limpiarTextos(raiz) {
	const nodos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
	for (let n = raiz.nodeType === Node.TEXT_NODE ? raiz : nodos.nextNode(); n; n = nodos.nextNode()) {
		const caja = n.parentElement;
		if (!caja || caja.closest('script, style')) continue;
		const texto = sinRanking(n.data);
		const cambia = texto !== n.data;
		if (cambia) n.data = texto;
		// Un renglón que era solo sobre el ranking no deja su hueco; si después dice otra cosa, vuelve
		if (cambia && !caja.textContent.trim()) {
			caja.style.display = 'none';
			caja.dataset.sinRanking = '';
		} else if ('sinRanking' in caja.dataset && caja.textContent.trim()) {
			caja.style.display = '';
			delete caja.dataset.sinRanking;
		}
	}
}

if (globalThis.document) {
	limpiarTextos(document.body);
	new MutationObserver((cambios) => {
		for (const { type, target, addedNodes } of cambios) for (const n of type === 'characterData' ? [target] : addedNodes) limpiarTextos(n);
	}).observe(document.body, { subtree: true, childList: true, characterData: true });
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
		// Lo que va entre el título y el estado (la bajada, las pestañas) describe una tabla que acá no está
		for (let n = estado.previousElementSibling; n && !/^H\d$/.test(n.tagName); n = n.previousElementSibling) n.hidden = true;
		// Sin la tabla, su caja se vería como un recuadro vacío
		const caja = tabla.closest('.ranking-caja');
		if (caja) caja.hidden = true;
		estado.className = 'ayuda';
		estado.replaceChildren(...invitacion());
	}

	return { prepararPartida, tomarPartida, ofrecerGuardado, mostrarTop };
}
