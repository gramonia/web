// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const site = 'https://gramonia.com.ar';

export default defineConfig({
	site,
	// La barra de herramientas de desarrollo se superponía al contenido en `npm run dev`.
	devToolbar: { enabled: false },
	integrations: [
		// El juego vive en public/ (no es una página de Astro): se suma a mano
		sitemap({ customPages: [`${site}/jugar/caperucita/`] }),
	],
});
