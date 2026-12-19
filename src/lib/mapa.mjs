// Convierte el dibujo del mapa (src/mapa/mapa.svg) en un mapa navegable: cada elemento con el idMapa de una zona
// queda envuelto en un <a> hacia /zonas/<slug>/. Es JS común (no TS) porque también lo usan los tests en Node.
// El contrato con quien dibuja está en docs/mapa.md: las zonas son elementos sueltos y autocerrados.
const ZONA = /<(path|rect|circle|ellipse|polygon)\b[^>]*?\bid="([^"]+)"[^>]*?\/>/g;

export function idsDelMapa(svg) {
	return [...svg.matchAll(ZONA)].map((m) => m[2]);
}

const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// zonas: [{ slug, nombre, idMapa, juegos }] (juegos = cantidad)
export function enlazarZonas(svg, zonas) {
	const porId = new Map(zonas.map((z) => [z.idMapa, z]));
	const faltan = zonas.filter((z) => !idsDelMapa(svg).includes(z.idMapa)).map((z) => z.idMapa);
	if (faltan.length) throw new Error(`El mapa no tiene estas zonas (ver docs/mapa.md): ${faltan.join(', ')}`);
	return svg.replace(ZONA, (elemento, _tag, id) => {
		const zona = porId.get(id);
		if (!zona) return elemento;
		const cuantos = zona.juegos === 0 ? 'todavía sin juegos' : zona.juegos === 1 ? '1 juego' : `${zona.juegos} juegos`;
		return `<a href="/zonas/${zona.slug}/" class="zona" data-zona="${zona.slug}" data-nombre="${escapar(zona.nombre)}" data-cuantos="${cuantos}" aria-label="${escapar(zona.nombre)}: ${cuantos}">${elemento}</a>`;
	});
}
