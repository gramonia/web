// Lienzo de pixel art: se dibuja en un canvas chico (180 px de ancho para la columna del árbol) y se copia
// agrandado por un número entero, sin suavizar. Lo que sobra por no dar exacto se rellena alrededor.
export const ANCHO_COLUMNA = 180;
const ALTO_MIN = 320; // con la pantalla acostada manda el alto: la columna queda al medio y se ven los costados

export function crearPixeles(lienzo) {
	const chico = document.createElement('canvas');
	const ctx = chico.getContext('2d', { alpha: false });
	const destino = lienzo.getContext('2d', { alpha: false });
	const vista = { ancho: ANCHO_COLUMNA, alto: ALTO_MIN, columna: 0, escala: 1, offX: 0, offY: 0 };

	const medir = () => {
		const dpr = window.devicePixelRatio || 1;
		const r = lienzo.getBoundingClientRect();
		lienzo.width = Math.round((r.width || innerWidth) * dpr);
		lienzo.height = Math.round((r.height || innerHeight) * dpr);
		const escala = Math.max(1, Math.min(Math.floor(lienzo.width / ANCHO_COLUMNA), Math.floor(lienzo.height / ALTO_MIN)));
		const ancho = Math.floor(lienzo.width / escala);
		const alto = Math.floor(lienzo.height / escala);
		chico.width = ancho;
		chico.height = alto;
		ctx.imageSmoothingEnabled = false;
		Object.assign(vista, {
			ancho,
			alto,
			escala,
			columna: Math.floor((ancho - ANCHO_COLUMNA) / 2),
			offX: Math.floor((lienzo.width - ancho * escala) / 2),
			offY: Math.floor((lienzo.height - alto * escala) / 2),
		});
	};
	addEventListener('resize', medir);
	medir();

	return {
		vista,
		ctx,
		/** Copia el lienzo chico al de la pantalla; `relleno` pinta el borde que queda si la escala no da exacta. */
		presentar(relleno) {
			destino.imageSmoothingEnabled = false;
			if (vista.offX || vista.offY) {
				destino.fillStyle = relleno;
				destino.fillRect(0, 0, lienzo.width, lienzo.height);
			}
			destino.drawImage(chico, vista.offX, vista.offY, vista.ancho * vista.escala, vista.alto * vista.escala);
		},
	};
}
