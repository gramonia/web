# Cuentos (Substack)

- Substack es la plataforma principal: el sitio solo lista y enlaza.
- Hoy `/cuentos/` arma las tarjetas desde `cuentos/*.md` (miniatura de la portada, título, `resumen`, link al post): un cuento nuevo en Substack no aparece hasta regenerar esa carpeta. **Pendiente**: leer `https://<substack>.substack.com/feed` en el build con `rss-parser`.
- Frontmatter de cada `cuentos/*.md`: `titulo`, `subtitulo`, `resumen`, `fecha`, `slug`, `url`, `autores`, `portada`.
- Cuando lea el feed: si falla (red, timeout, XML roto), el build **no** se rompe: se muestra un mensaje y un link a Substack.
- El refresco es por Deploy Hook: `.github/workflows/rebuild-semanal.yml` (secreto `CF_DEPLOY_HOOK`) o a mano.
- La imagen para compartir de Cuentos usa la portada del más reciente: correr `node scripts/imagenes-og.mjs` cuando entra uno nuevo.
