---
name: skills-juegos-web
description: Guía para crear o modificar juegos web de Gramonia hechos en este repo (public/jugar/<slug>/, HTML + JS sin build, canvas), como "Regina y las flores del arcoíris" (public/jugar/caperucita/). Usala siempre que se pida un juego nuevo para el navegador, sumar un juego a /juegos/, hacerlo instalable o sin internet (PWA, service worker), agregarle ranking, tests del modelo, sprites, música, controles táctiles o imagen para compartir, aunque no se diga "skill" ni "PWA".
---

# Juegos web de Gramonia

Juegos chicos que viven en `public/jugar/<slug>/` y se sirven tal cual: HTML + módulos ES + canvas 2D, **sin build y sin dependencias**. El sitio (Astro) solo los enlaza. El modelo de referencia es `public/jugar/caperucita/`: antes de escribir algo, mirá cómo lo resuelve ese juego y reusá en vez de reinventar.

Lo que vale para todo el sitio (español rioplatense, mobile first, commits chicos, comentarios solo de decisiones) está en `CLAUDE.md`. Esta guía suma lo propio de los juegos.

## Estructura de archivos

Un archivo por responsabilidad. Separar el **modelo** (sin DOM) del **dibujo** no es estética: el modelo lo importan los tests en Node y el Worker para verificar puntajes.

| Archivo | Qué hace | ¿Usa DOM? |
|---|---|---|
| `index.html` | Canvas, HUD y las pantallas (`<section class="pantalla">`) | — |
| `estilos.css` | Pantallas, carteles, botones; fuentes desde `/fuentes/` | — |
| `config.js` | Todas las constantes ajustables (velocidades, puntos, colores, rutas de assets) | no |
| `reglas.js` | Estado de la partida y reglas puras (`nuevoEstado`, `tomarObjeto`…) | no |
| `mundo.js` | Generador del nivel con **semilla** (RNG propio, nunca `Math.random` en el modelo) | no |
| `fisica.js` | Salto y gravedad | no |
| `verificar-partida.js`, `puntaje-maximo.js` | Repetir una partida y acotar el puntaje (solo si hay ranking) | no |
| `principal.js` | Bucle, estados del juego, pantallas, HUD | sí |
| `dibujo.js`, `sprites.js` | Pintar en el canvas, cargar sheets y tintar | sí |
| `entrada.js` | Teclado, mouse y toque | sí |
| `sonido.js` | Efectos con Web Audio y música mp3 | sí |
| `guardado.js` | Progreso en `localStorage` | sí |
| `ranking.js`, `apodos.js`, `palabras-prohibidas.js` | Formulario y top del ranking | sí / no |
| `sin-conexion.js`, `sw.js`, `manifest.webmanifest`, `iconos/` | PWA | — |
| `img/`, `musica/` | Assets propios del juego | — |

`apodos.js` y `palabras-prohibidas.js` ya existen en `caperucita/` y los usa el Worker: el juego nuevo los **importa** (`../caperucita/apodos.js`) en vez de copiarlos. Cuando haya un segundo juego que los use, conviene moverlos a `public/jugar/comun/` y actualizar los imports del Worker y de los tests.

## Lo básico de la tecnología

- **Módulos ES con rutas relativas** (`import … from './config.js'`). Nada de bundler ni npm en el juego.
- **Canvas en unidades de mundo**: alto fijo (Caperucita usa 360) y el ancho sale de la pantalla. Escalar a CSS px y multiplicar por `devicePixelRatio`, con tope de 2 (más no se nota y cuesta batería). Redibujar en `resize`.
- **Bucle con paso fijo** (`PASO = 1 / 120`) dentro de `requestAnimationFrame`, acumulando el tiempo real. Si hay ranking, es obligatorio: el servidor repite la partida paso a paso y tiene que dar lo mismo.
- **Pantallas** = `<section class="pantalla">` con `hidden`, y una sola función `mostrar(id)` que oculta las demás. El HUD solo se ve en los estados de juego.
- **Estados** en `juego.estado` (`'inicio'`, `'jugando'`, `'pausa'`, `'ranking'`…). Al ocultarse la pestaña (`visibilitychange`), pausa.
- **`?debug=1`** activa atajos (saltear nivel, sumar flores) y expone `window.juego`. Nunca cambia reglas sin el parámetro.
- **Guardado**: `localStorage` con clave `gramonia-<slug>`, siempre dentro de `try/catch` (en modo privado puede fallar y el juego tiene que seguir).
- **Sonido**: el `AudioContext` se crea con el primer toque o tecla (los navegadores lo exigen). La música va en mp3 de ~64 kbps, en loop, y el silencio se guarda.
- **Assets**: webp para todo. Los personajes se arman como spritesheets horizontales + `cuadros.json` con un script en `scripts/` que usa `sharp` (ya viene con Astro). Ver `scripts/sprites-caperucita.mjs` como plantilla. Los personajes compartidos con el sitio van en `public/img/personajes/<nombre>/`.

## Controles y celular (lecciones que ya costaron)

- **Durante la partida**, toda la pantalla es el botón (saltar). **En los menús, no**: un toque fuera de un botón no hace nada. Si no, al deslizar el cartel en el celu parado arranca la partida y no se llega a lo de abajo. Las pantallas de menú llevan `data-sin-salto` y tienen un botón explícito **"▶ Jugar"**; en la compu, Espacio también empieza.
- `entrada.js` ignora los `pointerdown` sobre `button, a, [data-sin-salto]`. Cualquier control nuevo dentro de una pantalla hereda eso.
- El menú tiene que **entrar entero en 360×640** (celu parado) y en celu acostado (`@media (max-height: 430px)` compacta). Las ayudas de teclado van solo con `@media (hover: hover) and (pointer: fine)`.
- `<button class="boton">` necesita `font: inherit` (ya está en `global.css` del sitio; en `estilos.css` del juego los botones definen su propia letra). Y si `.boton` tiene `display`, el atributo `hidden` pierde: agregar `[hidden] { display: none }` para ese elemento.

## Integración con el sitio

1. **`src/data/juegos.json`**: entrada con `slug`, `nombre`, `descripcion`, `portada` (256×256 webp en `public/img/juegos/`), `tipo`, `requisitos` y `plataformas.local: "/jugar/<slug>/"`. Si es instalable, `plataformas.pwa: "/jugar/<slug>/manifest.webmanifest"`. No inventar campos sin documentarlos en `CLAUDE.md`.
2. **Meta tags en `index.html`** (el juego no usa `Base.astro`): `title`, `description`, `canonical`, `og:*` con URLs absolutas de `https://gramonia.com.ar`, `og:image` JPG de 1200×630 con `width`, `height` y `alt`, y `twitter:card summary_large_image`. Copiar el bloque de `caperucita/index.html`.
3. **Imagen para compartir**: sumar una función en `scripts/imagenes-og.mjs` (mismo estilo: fondo lila, personaje, título en Luckiest Guy) que escriba `public/img/og/<slug>.jpg`, y correr `node scripts/imagenes-og.mjs`.
4. **Sitemap**: agregar `${site}/jugar/<slug>/` a `customPages` en `astro.config.mjs`.
5. **README.md**: sección del juego (cómo se juega) y, si cambia algo de PWA o ranking, actualizarlo ahí.

## Instalable y sin internet (PWA)

Partir de los archivos de Caperucita: `manifest.webmanifest`, `sw.js`, `sin-conexion.js` e íconos (192, 512 y maskable 512, más `apple-touch-icon` de 180, generados desde la portada en `scripts/imagenes-og.mjs`). En `index.html`: `<link rel="manifest">`, `apple-touch-icon` y `<script type="module" src="sin-conexion.js">`.

- `manifest`: `id`, `start_url` y `scope` = `/jugar/<slug>/`, `display: fullscreen`, `orientation: any`, colores del juego.
- **La versión de la caché la pone el build.** `scripts/pwa-juegos.mjs` es una integración de Astro que completa `VERSION` y `ARCHIVOS` del `sw.js` de cada juego de su lista `JUEGOS` (`{ nombre, carpeta, deAfuera, recursos }`) con un hash del contenido. Un juego instalable nuevo se suma a esa lista, no se duplica el script. Lo que el juego use desde fuera de su carpeta (sprites en `public/img/…`, fuentes) va en `deAfuera`; si falta, ese archivo no anda sin internet. `recursos` (opcional) son carpetas de dibujos o sonidos que todavía pueden no existir: el build escribe `recursos.json` con los que hay, para que el juego no pida archivos que faltan (ver `keimy/recursos.js`).
- Detalles de `sw.js` que ya están resueltos y no hay que perder:
  - nunca interceptar `/api/` ni otros dominios (Turnstile): `return` sin `respondWith`;
  - `cache.match(…, { ignoreVary: true })`: los módulos y las fuentes se piden con `Origin`, y con `Vary: Origin` no coincidirían;
  - si `caches.has(CACHE)` es falso (la borró una versión nueva), ir a la red en vez de `caches.open` (que la recrearía vacía);
  - responder `Range` con 206 desde la caché (Safari no reproduce la música si no);
  - la página se guarda como `/jugar/<slug>/`, no `index.html` (el hosting redirige).
- `sin-conexion.js` recarga cuando llega una versión nueva solo si se está en el menú, nunca en medio de una partida.
- **Instalar** se ofrece desde la tarjeta de `/juegos/` ("Descargar", solo en pantallas táctiles), no desde el menú del juego. `/juegos/` enlaza **un solo** manifest (el del primer juego con `pwa`): por eso Keimy es instalable pero no lleva `plataformas.pwa`. Para darle "Descargar" a un segundo juego hay que repensarlo (por ejemplo, que abra el juego con `?instalar` y ofrezca instalar ahí).
- En `npm run dev` el SW no guarda nada (`VERSION = 'dev'`), así que el desarrollo no se ve afectado.

## Ranking (opcional)

Solo si el juego lo necesita. Lo que no se negocia es la privacidad: chicos, sin login ni datos personales (ver "Privacidad del ranking" en `CLAUDE.md`).

- El juego **no manda el puntaje**: pide partida (`POST /api/partidas` → `{ partida, semilla }`), genera el mundo con esa semilla, anota los eventos y al final manda `{ juego, partida, nivelInicial, eventos, apodo, token }`. El Worker repite la partida con `verificar-partida.js` y guarda el puntaje que calcula él.
- En `src/worker.ts`, sumar el juego al mapa `JUEGOS` con su `maximo`, su `verificar` y su `eventosMax`. El `juego` es el `slug`. La tabla `puntajes` ya admite varios juegos; `nivel` es un entero cuyo significado documenta cada juego.
- Turnstile se carga recién al tocar "Enviar". Sin red, el ranking dice **"Sin conexión, probá más tarde."** (detectar `navigator.onLine === false` o un `TypeError` de `fetch`) y el juego sigue.
- Si la partida empezó sin red, no hay `partida` y no se ofrece guardar.

## Tests

`npm test` corre `tests/*.test.mjs` con `node:test`, sin dependencias, en cada PR. Para cada juego: reglas (`reglas.js`), generador (`mundo.js`, que con la misma semilla dé lo mismo y que los niveles sean jugables) y, si hay ranking, verificación de partidas y tope de puntaje. `tests/jugadores.mjs` simula partidas: reusarlo. No se testea el dibujo.

## Antes de dar algo por terminado

1. `npm test` y `npm run build` sin errores. El build tiene que loguear `sw.js del juego …: versión …, N archivos`.
2. Mirarlo en celu parado (360×640 y 412 de ancho), celu acostado, tablet y compu: que el menú entre, que tocar fuera de un botón no arranque, que "Jugar" y Espacio sí.
3. PWA: correr `node .claude/skills/skills-juegos-web/scripts/probar-pwa.mjs http://127.0.0.1:4330/jugar/<slug>/` contra el `dist/` servido con `python3 -m http.server 4330 --bind 127.0.0.1 --directory dist`. Necesita Playwright: instalarlo en un directorio temporal (`npm i playwright`) y correr el script con `NODE_PATH` apuntando a su `node_modules`. No uses `astro preview` para esto: memoriza los archivos al arrancar y sirve copias viejas si `dist/` cambia.
4. Ranking: en local la sitekey de prueba de Turnstile aprueba sola (`.dev.vars`); probar guardar, ver el top y el mensaje sin conexión.
