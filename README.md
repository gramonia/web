# Gramonia — sitio web

Sitio oficial de Gramonia: cuentos, juegos y más

## Juego web: Regina y las flores del arcoíris

Juego de plataformas con scroll automático. Regina corre sola; el único control es **saltar**. Si se mantiene apretado, el salto es más alto. Después de la pluma se vuela con el Rocanón: **subir** y **bajar**.

- En pantallas táctiles se juega con dos botones abajo a la izquierda: ↑ salta (o sube, volando) y ↓ baja. Mientras se ven, tocar el resto de la pantalla no hace nada. En la compu: Espacio / ↑ y ↓, o clic en la pantalla.
- Al juntar la meta de un nivel no se frena: la caperuza cambia de color corriendo y lo que ya estaba adelante sigue ahí (`Mundo.pasarANivel`). El nivel nuevo empieza en un punto fijo (el primer fin de tramo después de `ADELANTE_AL_PASAR`), así el Worker genera el mismo mundo sin importar el ancho de la pantalla.
- La música se encadena al cambiar de tema (fundido cruzado) y se acelera mientras dura la flor de fuego (`PODER.ritmoMusica`).

### Instalable y sin internet

El juego (`public/jugar/caperucita/`) es una PWA: se puede instalar y, después de la primera visita, anda sin conexión.

- `manifest.webmanifest`: nombre, colores, pantalla completa e íconos (`iconos/`).
- `sw.js`: service worker con scope `/jugar/caperucita/`. Al instalarse guarda todos los archivos del juego (js, css, imágenes, música, fuentes y los sprites de Regina y del Rocanón) y los sirve desde la caché. **Nunca** guarda `/api/` (ranking) ni Turnstile: sin conexión, el ranking dice "Sin conexión, probá más tarde." y el juego sigue.
- `sin-conexion.js`: registra el service worker y, si llegó una versión nueva, recarga cuando se está en el menú.
- Se instala desde **/juegos/**: en el celular, la tarjeta del juego tiene el botón "Descargar" (`plataformas.pwa` en `juegos.json`). Si el navegador lo ofrece (`beforeinstallprompt`), abre el diálogo de instalación; si no (iPhone, Firefox), explica cómo agregarlo a inicio. Al tocarlo también registra el service worker del juego, así queda disponible sin internet aunque todavía no se haya abierto.
- En el menú del juego, tocar la pantalla no arranca la partida (así se puede deslizar el cartel en el celu parado): se empieza con "▶ Jugar" o con Espacio.

**Versión de la caché: se genera sola.** No hay que tocar nada a mano. En `npm run build`, la integración `scripts/pwa-juegos.mjs` completa el `sw.js` de cada juego instalable (`dist/jugar/<juego>/sw.js`) con la lista de archivos y una versión que es un hash de su contenido. Si cambia cualquier archivo del juego, cambia `sw.js`; en la próxima visita el navegador baja la versión nueva, borra la caché vieja y, si quien juega está en el menú, recarga la página (en medio de una partida no: la versión nueva queda para la siguiente vez).

Si un juego empieza a usar un archivo de fuera de su carpeta (otra imagen de `public/img/`, otra fuente), hay que sumarlo a su `deAfuera` en `JUEGOS` de `scripts/pwa-juegos.mjs`; si no, ese archivo no va a estar sin conexión.

En `npm run dev` el service worker no guarda nada (todo sale de la red).

## Juego web: Taller de limpieza de Keimy (en desarrollo)

Juego ASMR, vertical y para el celular (`public/jugar/keimy/`). Keimy, un osito panda, tiene un taller de limpieza: entra un cliente del canon, deja un objeto y se limpia con el dedo en primera persona. Sin login, sin ranking y sin forma de perder. El progreso queda en `localStorage` (`gramonia_keimy`).

- **Ciclo:** se abre la persiana → entra el cliente → desarmar (herramienta «Desarmar»: se arrastra la pieza a la bandeja; tocándola en la bandeja se limpia de cerca), limpiar y rearmar (se arrastra de la bandeja a su lugar y encastra) → «¡Reluciente!» → el cliente paga con piedras de colores → tienda del Lobo y siguiente cliente. Lo limpio queda en la **estantería** (botón del HUD).
- **Limpieza por capas** (`limpieza.js`): cada mancha es una grilla de celdas (`CELDA` en `config.js`) con capas. Una celda cuenta al entrar el dedo o cada `REINGRESO_MS` si se queda quieto. Lo que saca cada herramienta está en la tabla de `config.js`; si no sirve, la herramienta tiembla y avisa cuál sirve.
- **Solo llegan objetos que se pueden limpiar con lo que hay en el taller** (`sePuedeLimpiar`): al principio, el teclado; con agua y jabón, el teléfono; con detergente, la cajita. No hay forma de quedar trabado.
- **Modelo sin DOM y con tests** (`tests/keimy-*.test.mjs`): `limpieza.js`, `piezas.js`, `tienda.js`, `partida.js`, `guardado.js` (con `migrar()` y una partida v1 de ejemplo). Catálogo de las 3 etapas en `catalogo.js`; jugables por ahora: teclado, teléfono y cajita de música. Las piezas ya traen `rota` y `arreglos` para la etapa de arreglos.
- **Teclado de Kiribiki con dibujos reales:** carcasa con huecos, 81 teclas sueltas (las del mismo tipo se apilan en la bandeja y entran en cualquier hueco de su tipo), migas de queso que aparecen al sacar las teclas, Keimy y las garras animadas. Salen de los maestros de `temp/objetos/` (no se versionan) con `node scripts/sprites-keimy.mjs`, que escribe los webp de `img/` y `teclado-migas.js`. Usa `ag-psd` (dependencia de desarrollo) para leer los PSD.
- **Lo que todavía no tiene dibujo** se dibuja por código y suena sintetizado hasta que existan los archivos. Ver `img/README.md` y `sonidos/README.md` para los nombres. El build escribe `recursos.json` con los que existen, así el juego no pide lo que falta; en `npm run dev` se prueban uno por uno (aparecen 404 en la consola, es normal).
- `?debug=1`: `L` deja el objeto limpio, `P` suma 50 piedras, y `window.juego` en la consola.
- Es instalable y anda sin conexión como Caperucita, pero su tarjeta de `/juegos/` no tiene «Descargar» (no lleva `plataformas.pwa`): `/juegos/` enlaza un solo manifest. Se instala desde el menú del navegador.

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
