---
name: juegos-flutter-web
description: Juegos de Gramonia hechos en Flutter (en otros repos) que llegan al sitio como build web por GitHub Releases (plataformas.web en juegos.json, /juegos/<slug>/), y el prebuild que los descarga (scripts/descargar-juegos.mjs, pendiente). Usala para publicar el build web de un juego Flutter o implementar ese prebuild. No es para los juegos de public/jugar/.
---

# Juegos Flutter web

**Estado: pendiente (no implementado).** Todavía no hay ningún juego con `plataformas.web` ni existe `scripts/descargar-juegos.mjs`. Esto es cómo tiene que funcionar.

## En el repo del juego
1. Compilar:
   ```
   flutter build web --release --no-web-resources-cdn --base-href /juegos/<slug>/
   ```
   El `<slug>` coincide con el de `juegos.json`, con barra al principio y al final. Sin esto el juego carga en blanco.
2. Comprimir el **contenido** de `build/web/` (archivos en la raíz del zip, sin carpeta contenedora) como `web.zip` y subirlo al Release.

## En este repo
- `juegos.json`: `"plataformas": { "web": "https://github.com/<org>/<repo>/releases/latest/download/web.zip" }` (nombre fijo: no hay que tocar el JSON en cada versión; requiere repo público).
- Prebuild `scripts/descargar-juegos.mjs` (a implementar, enganchado antes de `astro build`):
  - lee `juegos.json`, baja cada `plataformas.web` y lo descomprime en `public/juegos/<slug>/`;
  - si una descarga falla, avisa por consola y sigue (no rompe el build); ese juego sale sin "Jugar";
  - borra `public/juegos/` antes de empezar para no dejar builds viejos. `public/juegos/` no se versiona.
- Publicar una versión nueva: Release nuevo en su repo + redeploy del sitio (Deploy Hook o a mano).
