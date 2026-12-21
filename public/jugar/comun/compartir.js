// Compartir lo que se logró al terminar una partida. Lo juegan chicos: el texto no lleva apodo ni nada de quien
// juega (solo el juego, el resultado y su link) y las redes son links comunes, sin sus scripts ni botones (que
// rastrean): se abren en otra pestaña, sin decirles de dónde vienen.

const enc = encodeURIComponent;

const REDES = [
	{ nombre: 'WhatsApp', link: ({ completo }) => `https://wa.me/?text=${enc(completo)}` },
	{ nombre: 'Telegram', link: ({ texto, url }) => `https://t.me/share/url?url=${enc(url)}&text=${enc(texto)}` },
	{ nombre: 'Facebook', link: ({ url }) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
	{ nombre: 'X', link: ({ completo }) => `https://x.com/intent/tweet?text=${enc(completo)}` },
];

/** El link de siempre del juego (el canónico, no el de la página abierta), con `extra` al final (por ejemplo `?modo=dia`). */
export function linkDelJuego(extra = '') {
	const canonico = document.querySelector('link[rel="canonical"]');
	return `${canonico ? canonico.href : location.origin + location.pathname}${extra}`;
}

export function linksDeRedes(texto, url) {
	const datos = { texto, url, completo: `${texto}\n${url}` };
	return REDES.map((red) => ({ nombre: red.nombre, href: red.link(datos) }));
}

// En la compu el menú de compartir del sistema es pobre (y en algunas no hay): ahí se ofrecen las redes
const conMenuDelSistema = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * Pone en `contenedor` el botón "Compartir": copia el texto con el link y abre el menú de compartir del celu o,
 * en la compu, muestra links a las redes.
 */
export function ofrecerCompartir(contenedor, { texto, url = linkDelJuego() }) {
	const completo = `${texto}\n${url}`;
	contenedor.replaceChildren();
	contenedor.classList.add('compartir');
	contenedor.hidden = false;

	const boton = document.createElement('button');
	boton.type = 'button';
	boton.className = 'boton claro';
	boton.textContent = '📤 Compartir';

	const redes = document.createElement('div');
	redes.className = 'redes';
	redes.hidden = true;
	const nota = document.createElement('p');
	nota.className = 'ayuda';
	nota.textContent = 'Con ayuda de una persona grande, compartilo en:';
	const links = document.createElement('div');
	links.className = 'redes-links';
	for (const red of linksDeRedes(texto, url)) {
		const a = document.createElement('a');
		a.className = 'boton claro';
		a.href = red.href;
		a.target = '_blank';
		a.rel = 'noopener noreferrer';
		a.textContent = red.nombre;
		links.append(a);
	}
	redes.append(nota, links);

	const estado = document.createElement('p');
	estado.className = 'ayuda compartir-estado';
	estado.setAttribute('role', 'status');

	boton.addEventListener('click', async () => {
		// Se copia antes de abrir el menú: los dos piden venir de un toque y el menú lo gasta
		const copiado = navigator.clipboard ? navigator.clipboard.writeText(completo).then(() => true, () => false) : Promise.resolve(false);
		if (conMenuDelSistema()) {
			try {
				await navigator.share({ text: completo });
			} catch (error) {
				if (error.name !== 'AbortError') redes.hidden = false;
			}
		} else {
			redes.hidden = false;
		}
		estado.textContent = (await copiado) ? '¡Enlace copiado! Pegalo donde quieras.' : 'No se pudo copiar el enlace.';
	});

	contenedor.append(boton, redes, estado);
}
