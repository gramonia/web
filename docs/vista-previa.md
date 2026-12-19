# Vista previa al compartir y buscadores

- `site` está en `astro.config.mjs`; `src/layouts/Base.astro` arma canonical, Open Graph y Twitter con URLs absolutas.
- Cada página pasa su imagen con la prop `imagen` (`{ ruta, alt }`): JPG o PNG de 1200×630 en `public/img/og/` (no webp: WhatsApp no siempre lo muestra). Sin ella, usa la del inicio (el mapa).
- Las imágenes y los íconos de los juegos instalables los genera `node scripts/imagenes-og.mjs` (se pueden nombrar tareas: `node scripts/imagenes-og.mjs keimy`). Mismo estilo en todas: fondo lila, personaje y título en Luckiest Guy.
- Los juegos de `public/jugar/` no usan `Base.astro`: sus meta tags van en su `index.html` (la plantilla ya los trae).
- `Base.astro` acepta `noindex`. Las páginas con `noindex` se sacan del sitemap en `astro.config.mjs` (hoy, las zonas sin juegos).
- `@astrojs/sitemap` genera el sitemap. Los juegos de `public/jugar/` se suman a mano en `customPages`, solo cuando dejan de estar "Próximamente".
- `public/robots.txt` deja pasar todo menos `/api/` y apunta al sitemap.
