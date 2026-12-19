// Qué dibujos y sonidos existen. En el build se escribe recursos.json (scripts/pwa-juegos.mjs); en `npm run dev`
// no está, y entonces cada archivo se prueba pidiéndolo.
let lista = null;

export async function cargarRecursos() {
	try {
		const r = await fetch('recursos.json');
		if (r.ok) lista = new Set(await r.json());
	} catch {
		lista = null;
	}
}

export const existe = (ruta) => lista === null || lista.has(ruta);
