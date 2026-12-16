# Gramonia — sitio web

Sitio oficial de Gramonia: cuentos, juegos y más

## Juego web: Regina y las flores del arcoíris

Juego de plataformas con scroll automático. Regina corre sola; el único control es **saltar**. Si se mantiene apretado, el salto es más alto.

### Instalable y sin internet

El juego (`public/jugar/caperucita/`) es una PWA: se puede instalar y, después de la primera visita, anda sin conexión.

- `manifest.webmanifest`: nombre, colores, pantalla completa e íconos (`iconos/`).
- `sw.js`: service worker con scope `/jugar/caperucita/`. Al instalarse guarda todos los archivos del juego (js, css, imágenes, música, fuentes y los sprites de Regina y del Rocanón) y los sirve desde la caché. **Nunca** guarda `/api/` (ranking) ni Turnstile: sin conexión, el ranking dice "Sin conexión, probá más tarde." y el juego sigue.
- `instalar.js`: registra el service worker y muestra el botón "Instalar el juego" en el menú, solo si el navegador lo ofrece (`beforeinstallprompt`). En iPhone/iPad muestra cómo hacer "Agregar a inicio".

**Versión de la caché: se genera sola.** No hay que tocar nada a mano. En `npm run build`, la integración `scripts/pwa-caperucita.mjs` completa `dist/jugar/caperucita/sw.js` con la lista de archivos y una versión que es un hash de su contenido. Si cambia cualquier archivo del juego, cambia `sw.js`; en la próxima visita el navegador baja la versión nueva, borra la caché vieja y, si quien juega está en el menú, recarga la página (en medio de una partida no: la versión nueva queda para la siguiente vez).

Si el juego empieza a usar un archivo de fuera de su carpeta (otra imagen de `public/img/`, otra fuente), hay que sumarlo a `DE_AFUERA` en `scripts/pwa-caperucita.mjs`; si no, ese archivo no va a estar sin conexión.

En `npm run dev` el service worker no guarda nada (todo sale de la red).

## Vista previa al compartir

Cada página tiene su imagen para WhatsApp, redes y buscadores (`og:image`, 1200×630, en JPG porque WhatsApp no siempre muestra webp), en `public/img/og/`. Las genera `scripts/imagenes-og.mjs` a partir de las portadas y el arte del sitio, junto con los íconos del juego:

```
node scripts/imagenes-og.mjs
```

Conviene correrlo cuando cambia una portada de `juegos.json` o entra un cuento nuevo (la de Cuentos usa la portada del más reciente, que baja de Substack). Las páginas eligen su imagen con la prop `imagen` de `Base.astro`; sin ella, usan la del inicio (el mapa).

## Buscadores

- `astro.config.mjs` define `site`, así que el canonical, `og:url` y `og:image` salen con la URL completa.
- `@astrojs/sitemap` genera `sitemap-index.xml` en el build; el juego (`/jugar/caperucita/`) se suma a mano porque no es una página de Astro.
- `public/robots.txt` deja pasar todo menos `/api/` y apunta al sitemap.

## Juegos Android

### Caminando por Gramonia

Activa el control de pasos y avanza en la Historia de cómo Sofía salvó al mundo de Gramonia del misterioso Mututu (buuuuuu). Se descarga desde [GitHub](https://github.com/Ivanknop/gramonia-steps/releases).

### Pintando Gramonia

Acompaña a Gobi, el lobito guardián, en devolver los colores que Mututu (buuuuuu) se robó. Se descarga desde [GitHub](https://github.com/Ivanknop/gramonia-color/releases/latest).

### Gramonia Focus

Vive los Cuentos de Gramonia completando las tareas necesarias mientras dejas de usar el teléfono y te enfocas en tus estudios, trabajos, amigos y todo lo necesario en la vida no virtual. Se descarga desde [GitHub](https://github.com/Ivanknop/gramonia-focus/releases).
