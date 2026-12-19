// Canvas nítido: tamaño en píxeles reales con devicePixelRatio, con tope de 2 (más no se nota y gasta batería).
export const dprMax = () => Math.min(window.devicePixelRatio || 1, 2);

export function ajustarLienzo(lienzo, cssAncho, cssAlto) {
	const dpr = dprMax();
	lienzo.width = Math.round(cssAncho * dpr);
	lienzo.height = Math.round(cssAlto * dpr);
	return dpr;
}

// Para juegos nuevos: el mundo tiene un alto fijo (`alto`, en unidades) y el ancho sale de la pantalla,
// entre `anchoMin` y `anchoMax`. Si la pantalla es muy angosta, manda el ancho mínimo y el mundo queda centrado.
// `vista` se actualiza en cada resize; `aMundo` pasa de coordenadas de pantalla a unidades del mundo.
export function crearVista(lienzo, { alto, anchoMin = alto * 0.5, anchoMax = alto * 3, alCambiar } = {}) {
	const vista = { escala: 1, dpr: 1, ancho: anchoMin, alto, offX: 0, offY: 0, cssAncho: 0, cssAlto: 0 };
	const medir = () => {
		const r = lienzo.getBoundingClientRect();
		const cssAncho = r.width || window.innerWidth;
		const cssAlto = r.height || window.innerHeight;
		const escala = Math.min(cssAlto / alto, cssAncho / anchoMin);
		const ancho = Math.min(cssAncho / escala, anchoMax);
		Object.assign(vista, {
			escala,
			ancho,
			cssAncho,
			cssAlto,
			offX: (cssAncho - ancho * escala) / 2,
			offY: (cssAlto - alto * escala) / 2,
			dpr: ajustarLienzo(lienzo, cssAncho, cssAlto),
		});
		alCambiar?.(vista);
	};
	window.addEventListener('resize', medir);
	medir();
	return {
		vista,
		medir,
		aMundo(clientX, clientY) {
			const r = lienzo.getBoundingClientRect();
			return { x: (clientX - r.left - vista.offX) / vista.escala, y: (clientY - r.top - vista.offY) / vista.escala };
		},
		// Deja el contexto listo para dibujar en unidades del mundo
		preparar(ctx) {
			ctx.setTransform(vista.dpr * vista.escala, 0, 0, vista.dpr * vista.escala, vista.dpr * vista.offX, vista.dpr * vista.offY);
		},
	};
}
