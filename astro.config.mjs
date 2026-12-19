// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import pwaJuegos from './scripts/pwa-juegos.mjs';
import validarCatalogo from './scripts/validar-catalogo.mjs';

const site = 'https://gramonia.com.ar';

export default defineConfig({
	site,
	// La barra de herramientas de desarrollo se superponía al contenido en `npm run dev`.
	devToolbar: { enabled: false },
	integrations: [
		validarCatalogo(),
		// Los juegos viven en public/ (no son páginas de Astro): se suman a mano
		sitemap({ customPages: [`${site}/jugar/caperucita/`, `${site}/jugar/keimy/`] }),
		pwaJuegos(),
	],
});
