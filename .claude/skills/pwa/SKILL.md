---
name: pwa
description: Juegos web de Gramonia instalables y sin internet: manifest.webmanifest, service worker (sw.js sobre comun/sw-base.js), caché versionada por el build (scripts/pwa-juegos.mjs), íconos, botón "Descargar" de /juegos/ y la prueba automática probar-pwa.mjs. Usala para hacer instalable un juego, cuando algo no anda sin conexión o al tocar sw.js, el manifest o pwa-juegos.mjs.
---

# Instalable y sin internet

## Piezas
- `manifest.webmanifest` en la carpeta del juego: `id`, `start_url` y `scope` = `/jugar/<slug>/`, `display: fullscreen`, `orientation: any`, colores del juego. Íconos en `iconos/` (192, 512, maskable 512 y `apple-touch-icon` de 180), generados en `scripts/imagenes-og.mjs`.
- `index.html`: `<link rel="manifest">`, `apple-touch-icon` y `<script type="module" src="../comun/sin-conexion.js">`.
- `sw.js` del juego (en su carpeta, para que el scope sea `/jugar/<slug>/`): define `VERSION` y `ARCHIVOS`, hace `importScripts('../comun/sw-base.js')` y `servirJuego({ prefijo: '<slug>-', version: VERSION, archivos: ARCHIVOS })`. Copiar el de Caperucita.
- `comun/sin-conexion.js` recarga con una versión nueva solo si se ve `#p-inicio` o `#p-cargando`, nunca en medio de una partida.

- Colores del manifest: el manifest no lee CSS, así que van en hex y tienen que coincidir con `comun/tokens.css`. Caperucita: `background_color` = `--fondo-juego` y `theme_color` = `--lila`. Keimy: `--crema` y `--arcoiris-celeste`.

## La versión la pone el build
`scripts/pwa-juegos.mjs` (integración de Astro) completa `VERSION` y `ARCHIVOS` del `sw.js` de cada juego de su lista `JUEGOS` (`{ nombre, carpeta, deAfuera, recursos }`) con un hash del contenido. **No se toca a mano.** Un juego instalable nuevo se suma a esa lista. `deAfuera`: todo lo que usa fuera de su carpeta (`jugar/comun`, sprites de `public/img/…`, fuentes); si falta, ese archivo no anda sin conexión. `recursos`: carpetas opcionales de dibujos/sonidos; el build escribe `recursos.json` con los que existen (ver `keimy/recursos.js`). En `npm run dev`, `VERSION = 'dev'` y no se guarda nada.

## Lo resuelto en `comun/sw-base.js` (no perderlo)
- Nunca interceptar `/api/` ni otros dominios (Turnstile).
- `cache.match(…, { ignoreVary: true })`: módulos y fuentes se piden con `Origin`.
- Si `caches.has(CACHE)` es falso (la borró una versión nueva), ir a la red en vez de recrearla vacía.
- `Range` → 206 desde la caché (Safari no reproduce la música si no).
- La página se guarda como `/jugar/<slug>/`, no `index.html`.

## Instalar desde /juegos/
"Descargar" (solo táctil) sale de `plataformas.pwa`. `/juegos/` enlaza **un solo** manifest (el primero): Keimy es instalable pero no lleva `plataformas.pwa`. Para darle "Descargar" a otro juego hay que repensarlo (por ejemplo, abrir el juego con `?instalar` y ofrecerlo ahí).

## Probar
```
npm run build
python3 -m http.server 4330 --bind 127.0.0.1 --directory dist
NODE_PATH=<tmp>/node_modules node .claude/skills/pwa/scripts/probar-pwa.mjs http://127.0.0.1:4330/jugar/<slug>/
```
Si el botón de jugar no es `#b-jugar`, pasarlo de segundo argumento (el laberinto: `'#b-infinito'`).
Playwright se instala en un directorio temporal (`npm i playwright`). No usar `astro preview` (sirve copias viejas). El build tiene que loguear `sw.js del juego …: versión …, N archivos`.
