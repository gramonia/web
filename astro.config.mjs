// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	// La barra de herramientas de desarrollo se superponía al contenido en `npm run dev`.
	devToolbar: { enabled: false },
});
