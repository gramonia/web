# Estética de Gramonia

La estética ya existe y viene de los cuentos: lilas, contorno marrón de los dibujos, el naranja y el dorado del Rocanón. Esta guía la deja escrita para que el sitio y los juegos nuevos se vean de la misma familia.

- **Fuente única**: `public/jugar/comun/tokens.css`. La usan el sitio (`Base.astro` la importa antes de `global.css`) y todos los juegos (`comun/juego.css` o el `estilos.css` del juego la importan).
- **En el canvas**: `comun/estetica.js` → `paleta()` devuelve los colores ya resueltos (`paleta().contorno`), y `letra('titulo', 24)` arma el texto para `ctx.font`. No se escriben hex a mano para los colores de la paleta.
- **Muestrario**: [/estetica/](https://gramonia.com.ar/estetica/), con `noindex` y fuera del menú y del sitemap. Lo arma `tokens.css`, así que no hay que actualizarlo a mano.
- **Token nuevo**: una línea `--nombre: valor; /* uso */` en `tokens.css`, y si lo usa el canvas, también en `COLORES` de `estetica.js`. `tests/estetica.test.mjs` revisa las dos cosas.

## Paleta

| Token | Valor | Para qué |
|---|---|---|
| `--contorno` | `#3b2a14` | Contorno de los dibujos, bordes, sombras duras, texto sobre dorado. Es el color de la "tinta". |
| `--fuego` | `#e8572a` | Títulos (con contorno marrón) y puntajes. |
| `--oro` | `#f6b73c` | Botones principales, foco del teclado en el sitio, estrellas, brillos. |
| `--lila` | `#8a5cb5` | Subtítulos, nombres de quien habla, récords. |
| `--fondo-juego` | `#b9a3dc` | Detrás del lienzo de los juegos (lo que se ve a los costados). |
| `--crema` | `#f6ecdc` | Texto sobre el pie marrón, tinta del modo oscuro, fondo del taller de Keimy. |
| `--resaltado` | `#fff3c4` | Lo elegido o lo nuevo: la fila propia en el ranking, destellos, brillo de la pluma. |
| `--oro-oscuro` | `#c8960c` | Dorado que se lee sobre fondo claro (primer puesto del ranking). |
| `--error` | `#a3341f` | Errores (apodo inválido, sin conexión). |
| `--borde` | `#3b2a14` (oscuro: `#8a6a45`) | Bordes y sombras duras del sitio: es el contorno, más claro en modo oscuro. En los juegos siempre es el contorno. |
| `--foco` | `#3b2a14` (oscuro: `--oro`) | Contorno del foco del teclado. La barra y el pie lo pasan a dorado. |
| `--papel` | `#f7f2fc` | Fondo de página y de carteles. |
| `--pasto` | `#ede4f7` | Banda un poco más intensa (Cuentos). |
| `--tinta` | `#3b2a14` | Texto. |
| `--suave` | `#6b5a44` | Texto secundario: bajadas, ayudas, precios. |
| `--tarjeta` | `#ffffff` | Tarjetas, pastillas, globos. |
| `--lila-oscuro` | `#5e3591` | Barra de navegación. |
| `--arcoiris-*` | rojo `#e5383b`, naranja `#f3842a`, amarillo `#f6c90e`, verde `#3fae4a`, celeste `#4fb8ec`, azul `#2d5bd0`, violeta `#a347c9` | Las flores de Caperucita y las piedras de Keimy. El rojo es también el de los corazones. |

Regla de contraste: texto oscuro (`--contorno`) sobre dorado, blanco o papel; texto en `--fuego` solo en títulos grandes y con contorno marrón.

## Modo oscuro

- **Solo el sitio**: `<html class="con-oscuro">` y `prefers-color-scheme: dark` cambian `--papel`, `--pasto`, `--tinta`, `--suave`, `--tarjeta`, `--lila-oscuro`, `--borde` y `--foco`. Los colores del canon no cambian.
- En el sitio, bordes y sombras van con `--borde` (no `--contorno`), así se ven también en modo oscuro. El contorno de los títulos y el texto sobre dorado siguen en `--contorno`.
- **Los juegos se ven siempre claros**: sus dibujos están pensados sobre fondos claros. Por eso el modo oscuro va con una clase y no con `light-dark()`, que además no anda en Safari anterior a 17.5.

## Letras

- **Luckiest Guy** (`--letra-titulo`): títulos, puntajes, pastillas del HUD, nombres en los carteles. Siempre en mayúsculas visuales (la letra ya lo es) y, en títulos, con contorno: `-webkit-text-stroke: 1.5px var(--contorno); paint-order: stroke fill`.
- **Nunito** (`--letra-texto`): textos. En el sitio, 400 para leer y 800 para botones y nav. En los juegos, 700 de base y 800 para botones y avisos.
- **Tamaños**:
  - Sitio: textos de 17 px (intro 18), h1 de banda `clamp(38px, 6vw, 56px)` en `--fuego`.
  - Juegos: h1 `clamp(28px, 6cqi, 46px)` y h2 `clamp(26px, 5cqi, 40px)`. `cqi` mide el ancho de `#juego`, así un juego en columna como Keimy no los agranda en la compu. Con el celu acostado (`max-height: 430px`) el h1 baja a 28. Pastillas del HUD de 20 px (17 con poca altura) y ayudas de 15.
- Las fuentes están en `/fuentes/` y las declara `tokens.css`. Si un juego instalable usa otra, se suma al `deAfuera` de `scripts/pwa-juegos.mjs`.

## Bordes y sombras

- **Dibujados a mano**: esquinas desparejas, nunca un `border-radius` parejo en lo grande. `--borde-dibujo` para carteles y tarjetas, `--borde-boton` para botones y pastillas. Las cosas chicas (inputs, celdas, tablas) usan 14–16 px parejos.
- **Trazo**: `--trazo` (3 px) en `--contorno`. 2–2.5 px solo en piezas muy chicas.
- **Sombras duras, sin desenfoque** (salvo los dibujos recortados, ver abajo): `--sombra-boton` (`0 4px 0`) y `--sombra-cartel` (`0 6px 0`); en pastillas y botones redondos, `0 3px 0`. Al apretar, la pieza baja (`translateY(3px)`) y la sombra queda en 1 px.
- **Figuritas** (sitio): tarjetas apenas inclinadas (±1°) que se enderezan con el mouse o el foco.

## Botones

- **Principal**: fondo `--oro`, texto `--contorno` en Nunito 800, borde de 3 px, `--borde-boton`, `--sombra-boton`, alto mínimo de 46 px. **Claro**: igual, con fondo blanco. Clase `.boton` (`.boton.claro`) en el sitio y en los juegos.
- **Redondos del HUD** (`.redondo`): 44 px (38 con el celu acostado), dorados, con ícono o texto corto y `aria-label`.
- **Controles táctiles de juego**: 60 px, dorado translúcido, con una zona táctil más grande que el dibujo (`::before`), lejos de los bordes de la pantalla.
- **Foco visible siempre**: una sola regla, `:focus-visible { outline: 3px solid var(--foco) }`, en `global.css` y `juego.css`. No se escriben reglas de foco sueltas: si un fondo oscuro lo necesita, se redefine `--foco` en ese contenedor (como hacen la barra y el pie).
- En los menús de los juegos, "▶ Jugar" es el botón principal. Un toque fuera de un botón no arranca.

## Carteles de juego

- `.pantalla` cubre todo con un velo de `--contorno` al 35 % (`color-mix`; en el inicio, `--lila` al 25 %). Adentro, un `.cartel`: fondo `--papel`, borde de 3 px, `--borde-dibujo`, `--sombra-cartel`, centrado, de 560 px como máximo y con scroll propio si no entra. Entra con un rebote (`entra`).
- El orden de adentro: título (h1/h2 en `--fuego`), dibujo del personaje, `.bajada`, `.ayuda` (en `--suave`) y `.acciones-pantalla` con los botones. En el fin: `.puntaje-final` (número en Luckiest Guy y `--fuego`) y `.nuevo-record` (en `--lila`, latiendo).
- Los avisos durante la partida (`.aviso`) son globos blancos con borde y sombra, en Luckiest Guy, que no bloquean los toques.
- Todo entra en 360 × 640 y en celu acostado: con poca altura se esconden la bajada y las imágenes, nunca los botones.

## HUD

- Arriba, en `#hud`, respetando `safe-area-inset`. A la izquierda lo de la partida (vidas, puntos, objetivo) en `.pastilla`s blancas; a la derecha los `.redondo`s (pausa, sonido, salir al mapa).
- El HUD no tapa los toques (`pointer-events: none`), salvo en sus botones. Solo se ve mientras se juega.
- Las vidas son corazones (dibujo o ♥) y las vacías quedan grises y transparentes. Al sumar algo, la pastilla late una vez (`.festeja`).

## Dibujo de personajes y fondos

- **Personajes**: el arte de los cuentos, en acuarela con contorno marrón. No se redibujan en otro estilo: se recortan del original (`scripts/sprites-*.mjs`). Lo provisorio se dibuja por código con formas simples, contorno de 3 px en `--contorno` y colores de la paleta, hasta que llegue el dibujo.
- **Fondos**: acuarela suave y clara (cielos lilas o celestes, verdes de pasto), para que los personajes con contorno se destaquen. En los juegos de correr, el fondo se pre-dibuja una vez y se copia por pedazos.
- **Brillos y partículas**: estrellas de cuatro puntas (las plumas del Rocanón) en `--oro`, `--fuego` o `--resaltado`; corazones en `--arcoiris-rojo`.
- **Sombra con desenfoque, solo para dibujos recortados**: un personaje o un objeto sobre el fondo puede llevar `filter: drop-shadow(…)` suave (los personajes del encabezado, el mapa del inicio, los enanitos de Keimy). Botones, carteles y tarjetas, nunca.
- **Colores del dibujo**: lo que pinta un objeto o un fondo (la perilla de la cajita, las teclas, el mar del mapa, el sol del inicio) es del dibujo y no se pasa a tokens, aunque coincida con alguno. Si cambia el dorado de los botones, no tiene por qué cambiar la cajita.
- **Lo que no puede leer CSS** (el modelo de Caperucita, que corre en el Worker, y los manifest) guarda su copia en hex. Un test comprueba que el arcoíris de Caperucita coincida con `--arcoiris-*`; los colores de los manifest están anotados en la skill `pwa`.

## Tamaños de sprites y lienzo

- **Mundo de los juegos horizontales**: 360 unidades de alto fijo, ancho según la pantalla (Caperucita y la plantilla: de 300 a 900). La plantilla usa el piso en y = 300.
- **Keimy** (vertical): 360 de ancho, 600 de alto en columna y 400 acostado (`LIENZO` en `config.js`).
- **Subir al Árbol** (vertical): 360 × 640 con `crearVista`; acostado, la columna queda al medio y a los costados sigue el cielo. Regina va a escala 0,4 (~70 unidades) y el Rocanón, achicado en la misma proporción. Se dejó de lado el pixel art: mismo dibujo que Regina y las flores.
- **Spritesheets**: tiras horizontales en webp con su `cuadros.json` (`ancho`, `alto`, `cuadros`, `fps`), en `public/img/personajes/<nombre>/` si los comparte el sitio. Regina: cuadros de ~116–130 × 180 px a escala 0,5 (90 unidades de alto, un cuarto de la pantalla). Rocanón: 260 × 220 a 358 × 240 px, a escala ~0,9. Se dibujan a 2× de lo que se ven, porque el lienzo usa hasta `devicePixelRatio` 2.
- **Animaciones**: de 10 a 15 cuadros por segundo (Keimy, 12). Para Keimy, un archivo por cuadro numerado desde `01` (ver `keimy/img/README.md`).
- **Portadas de juego**: 256 × 256 webp en `public/img/juegos/`. **Imágenes para compartir**: 1200 × 630 JPG en `public/img/og/`, con fondo lila, personaje y título en Luckiest Guy (`scripts/imagenes-og.mjs`). **Íconos de PWA**: 192, 512, maskable 512 y 180 (Apple).

## Diseño del sitio

Mobile first desde 360 px y después `min-width`; sin scroll horizontal (lo que asoma se recorta con `overflow-x: clip`); el pie siempre al fondo y sin tapar nada. Se prueba en celu parado, acostado, tablet y compu. Ver la skill `estetica`.

## Decisiones de la revisión (aplicadas)

En la fase 5 se juntaron todos los colores en tokens sin cambiar nada de lo que se veía. Después se resolvieron las diferencias que habían quedado:

1. **Los juegos importan `comun/juego.css`.** El `estilos.css` de Caperucita y el de Keimy dejaron solo lo propio. Se probó que cada elemento de los dos juegos quedara con el mismo estilo calculado.
2. **Un solo foco** (`--foco`) en todo el sitio y los juegos.
3. **`--borde`** para los bordes y las sombras del sitio, más claro en modo oscuro.
4. **Keimy usa los tamaños comunes**: títulos con `cqi`, botones redondos de 44 px con borde de 3, pastillas, ayudas y latido como los demás juegos.
5. **Cremas**: quedan `--crema` (fondo del taller de Keimy, antes `#f6eee2`) y `--resaltado` (antes `#fff3c4`, `#fff6c4` y `#fff6c8`).
6. **`--oro-oscuro`** para el primer puesto del ranking.
7. **El arcoíris del modelo de Caperucita** queda en `config.js`, con un test que lo compara con `--arcoiris-*`.
8. **Los colores de dibujo de los objetos** quedan en el dibujo (ver arriba).
9. **Los colores de los manifest** están anotados en la skill `pwa`.
10. **El desenfoque** se permite solo en dibujos recortados (ver arriba).
11. **Los velos de pantalla y el dorado translúcido** de los controles van con `color-mix` de los tokens, con el `rgba` de antes como respaldo para navegadores viejos.
12. **El celeste del mar del mapa y el degradé del sol** quedan como colores del dibujo.
