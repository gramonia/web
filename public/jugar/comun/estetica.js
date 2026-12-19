// Los colores de comun/tokens.css para el canvas. Se leen del CSS (getComputedStyle) para no repetirlos en JS.
// Requiere que la hoja de estilos del juego (que importa tokens.css) ya esté cargada: los módulos corren después.

export const COLORES = [
	'contorno', 'fuego', 'oro', 'lila', 'fondo-juego', 'crema', 'resaltado', 'oro-oscuro', 'error',
	'papel', 'pasto', 'tinta', 'suave', 'tarjeta', 'lila-oscuro',
	'arcoiris-rojo', 'arcoiris-naranja', 'arcoiris-amarillo', 'arcoiris-verde',
	'arcoiris-celeste', 'arcoiris-azul', 'arcoiris-violeta',
];

const enCamello = (nombre) => nombre.replace(/-(\w)/g, (_, l) => l.toUpperCase());

// Un elemento de prueba resuelve var() anidados y el modo oscuro: el canvas recibe siempre un color usable
function resolver(nombres) {
	const prueba = document.createElement('i');
	prueba.style.display = 'none';
	document.documentElement.append(prueba);
	const valores = {};
	for (const nombre of nombres) {
		prueba.style.color = '';
		prueba.style.color = `var(--${nombre})`;
		valores[enCamello(nombre)] = getComputedStyle(prueba).color;
	}
	prueba.remove();
	return valores;
}

let guardada = null;

/** { contorno, fuego, oro, lila, fondoJuego, …, arcoirisRojo, … } como 'rgb(…)'. Vacío fuera del navegador. */
export function paleta() {
	if (typeof document === 'undefined') return {};
	guardada ??= Object.freeze(resolver(COLORES));
	return guardada;
}

/** Un token cualquiera de tokens.css, sin resolver (letras, bordes): `token('letra-titulo')`. */
export function token(nombre) {
	if (typeof document === 'undefined') return '';
	return getComputedStyle(document.documentElement).getPropertyValue(`--${nombre}`).trim();
}

/** Letra para ctx.font: `letra('titulo', 24)` → '24px "Luckiest Guy", system-ui, sans-serif'. */
export function letra(cual, tamano, peso = '') {
	return `${peso ? peso + ' ' : ''}${tamano}px ${token(`letra-${cual}`)}`;
}
