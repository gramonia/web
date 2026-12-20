// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import pwaJuegos from './scripts/pwa-juegos.mjs';
import validarCatalogo from './scripts/validar-catalogo.mjs';

import juegos from './src/data/juegos.json' with { type: 'json' };
import zonas from './src/data/zonas.json' with { type: 'json' };

const site = 'https://gramonia.com.ar';

// Fuera del sitemap: lo que lleva noindex (zonas sin juegos todavía y el muestrario de estética)
const sinIndexar = new Set([
	...zonas.filter((z) => !juegos.some((j) => j.zona === z.slug)).map((z) => `${site}/zonas/${z.slug}/`),
	`${site}/estetica/`,
]);

export default defineConfig({
	site,
	// La barra de herramientas de desarrollo se superponía al contenido en `npm run dev`.
	devToolbar: { enabled: false },
	// URLs ya publicadas que dejaron de existir: el Prado de las Hadas pasó a la Aldea (Reino Animal) y la
	// galería se sacó. Redirigen en vez de dar 404.
	redirects: {
		'/zonas/prado-de-las-hadas': '/zonas/reino-animal/',
		'/galeria': '/',
	},
	integrations: [
		validarCatalogo(),
		// Los juegos viven en public/ (no son páginas de Astro): se suman a mano
		sitemap({
			customPages: [`${site}/jugar/caperucita/`, `${site}/jugar/keimy/`, `${site}/jugar/quesos-de-kiribiki/`],
			filter: (pagina) => !sinIndexar.has(pagina),
		}),
		pwaJuegos(),
	],
});
