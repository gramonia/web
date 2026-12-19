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
| `--crema` | `#f6ecdc` | Texto sobre el pie marrón; tinta del modo oscuro. |
| `--error` | `#a3341f` | Errores (apodo inválido, sin conexión). |
| `--papel` | `#f7f2fc` | Fondo de página y de carteles. |
| `--pasto` | `#ede4f7` | Banda un poco más intensa (Cuentos). |
| `--tinta` | `#3b2a14` | Texto. |
| `--suave` | `#6b5a44` | Texto secundario: bajadas, ayudas, precios. |
| `--tarjeta` | `#ffffff` | Tarjetas, pastillas, globos. |
| `--lila-oscuro` | `#5e3591` | Barra de navegación. |
| `--arcoiris-*` | rojo `#e5383b`, naranja `#f3842a`, amarillo `#f6c90e`, verde `#3fae4a`, celeste `#4fb8ec`, azul `#2d5bd0`, violeta `#a347c9` | Las flores de Caperucita y las piedras de Keimy. El rojo es también el de los corazones. |

Regla de contraste: texto oscuro (`--contorno`) sobre dorado, blanco o papel; texto en `--fuego` solo en títulos grandes y con contorno marrón.

## Modo oscuro

- **Solo el sitio**: `<html class="con-oscuro">` y `prefers-color-scheme: dark` cambian `--papel`, `--pasto`, `--tinta`, `--suave`, `--tarjeta` y `--lila-oscuro`. Los colores del canon no cambian.
- **Los juegos se ven siempre claros**: sus dibujos están pensados sobre fondos claros. Por eso el modo oscuro va con una clase y no con `light-dark()`, que además no anda en Safari anterior a 17.5.

## Letras

- **Luckiest Guy** (`--letra-titulo`): títulos, puntajes, pastillas del HUD, nombres en los carteles. Siempre en mayúsculas visuales (la letra ya lo es) y, en títulos, con contorno: `-webkit-text-stroke: 1.5px var(--contorno); paint-order: stroke fill`.
- **Nunito** (`--letra-texto`): textos. En el sitio, 400 para leer y 800 para botones y nav. En los juegos, 700 de base y 800 para botones y avisos.
- **Tamaños**:
  - Sitio: textos de 17 px (intro 18), h1 de banda `clamp(38px, 6vw, 56px)` en `--fuego`.
  - Juegos: h1 `clamp(28px, 6vw, 46px)` y h2 `clamp(26px, 5vw, 40px)`; con el celu acostado (`max-height: 430px`) el h1 baja a 28. Pastillas del HUD de 20 px (17 en pantallas chicas), ayudas de 14–15.
- Las fuentes están en `/fuentes/` y las declara `tokens.css`. Si un juego instalable usa otra, se suma al `deAfuera` de `scripts/pwa-juegos.mjs`.

## Bordes y sombras

- **Dibujados a mano**: esquinas desparejas, nunca un `border-radius` parejo en lo grande. `--borde-dibujo` para carteles y tarjetas, `--borde-boton` para botones y pastillas. Las cosas chicas (inputs, celdas, tablas) usan 14–16 px parejos.
- **Trazo**: `--trazo` (3 px) en `--contorno`. 2–2.5 px solo en piezas muy chicas.
- **Sombras duras, sin desenfoque**: `--sombra-boton` (`0 4px 0`) y `--sombra-cartel` (`0 6px 0`); en pastillas y botones redondos, `0 3px 0`. Al apretar, la pieza baja (`translateY(3px)`) y la sombra queda en 1 px.
- **Figuritas** (sitio): tarjetas apenas inclinadas (±1°) que se enderezan con el mouse o el foco.

## Botones

- **Principal**: fondo `--oro`, texto `--contorno` en Nunito 800, borde de 3 px, `--borde-boton`, `--sombra-boton`, alto mínimo de 46 px. **Claro**: igual, con fondo blanco. Clase `.boton` (`.boton.claro`) en el sitio y en los juegos.
- **Redondos del HUD** (`.redondo`): 44 px (38 con el celu acostado), dorados, con ícono o texto corto y `aria-label`.
- **Controles táctiles de juego**: 60 px, dorado translúcido, con una zona táctil más grande que el dibujo (`::before`), lejos de los bordes de la pantalla.
- **Foco visible siempre**: dorado en el sitio, blanco en los juegos (ver la propuesta).
- En los menús de los juegos, "▶ Jugar" es el botón principal. Un toque fuera de un botón no arranca.

## Carteles de juego

- `.pantalla` cubre todo con un velo (`rgba(59, 42, 20, .35)`; en el inicio, lila). Adentro, un `.cartel`: fondo `--papel`, borde de 3 px, `--borde-dibujo`, `--sombra-cartel`, centrado, de 560 px como máximo y con scroll propio si no entra. Entra con un rebote (`entra`).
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
- **Brillos y partículas**: estrellas de cuatro puntas (las plumas del Rocanón) en `--oro` y `--fuego`; corazones en `--arcoiris-rojo`.

## Tamaños de sprites y lienzo

- **Mundo de los juegos horizontales**: 360 unidades de alto fijo, ancho según la pantalla (Caperucita y la plantilla: de 300 a 900). La plantilla usa el piso en y = 300.
- **Keimy** (vertical): 360 de ancho, 600 de alto en columna y 400 acostado (`LIENZO` en `config.js`).
- **Spritesheets**: tiras horizontales en webp con su `cuadros.json` (`ancho`, `alto`, `cuadros`, `fps`), en `public/img/personajes/<nombre>/` si los comparte el sitio. Regina: cuadros de ~116–130 × 180 px a escala 0,5 (90 unidades de alto, un cuarto de la pantalla). Rocanón: 260 × 220 a 358 × 240 px, a escala ~0,9. Se dibujan a 2× de lo que se ven, porque el lienzo usa hasta `devicePixelRatio` 2.
- **Animaciones**: de 10 a 15 cuadros por segundo (Keimy, 12). Para Keimy, un archivo por cuadro numerado desde `01` (ver `keimy/img/README.md`).
- **Portadas de juego**: 256 × 256 webp en `public/img/juegos/`. **Imágenes para compartir**: 1200 × 630 JPG en `public/img/og/`, con fondo lila, personaje y título en Luckiest Guy (`scripts/imagenes-og.mjs`). **Íconos de PWA**: 192, 512, maskable 512 y 180 (Apple).

## Diseño del sitio

Mobile first desde 360 px y después `min-width`; sin scroll horizontal (lo que asoma se recorta con `overflow-x: clip`); el pie siempre al fondo y sin tapar nada. Se prueba en celu parado, acostado, tablet y compu. Ver la skill `estetica`.

## Inconsistencias encontradas (propuesta, sin aplicar)

En esta fase solo se reemplazaron por tokens los valores que coincidían exactamente, sin cambiar nada de lo que se ve. Esto es lo que difiere y una propuesta para cada caso:

1. **CSS duplicado en los juegos.** `caperucita/estilos.css` y `keimy/estilos.css` repiten unas 150 líneas de `comun/juego.css` (base, `.cartel`, `.boton`, `.redondo`, `.pastilla`, ranking). Propuesta: que importen `juego.css` y dejen solo lo propio. Se puede probar con la misma comparación de capturas que se usó en esta fase.
2. **Foco del teclado.** En el sitio es dorado (`--oro`), en los juegos blanco y en los inputs del ranking lila. El dorado casi no se ve sobre un botón dorado. Propuesta: un solo `--foco` (blanco con contorno marrón: `outline: 3px solid #fff; box-shadow: 0 0 0 6px var(--contorno)`).
3. **Bordes en modo oscuro.** Las tarjetas y carteles del sitio usan `--contorno` (marrón oscuro) sobre `--papel` oscuro: en el modo oscuro casi no se distinguen. Propuesta: un token `--borde` que sea `--contorno` en claro y un marrón claro (`#8a6a45`) en oscuro.
4. **Tamaños de Keimy.** h1 fijo de 30/34 px (los otros juegos usan `clamp`), `.redondo` de 38/42 px y borde de 2,5 px (los otros, 44 y 3), latido al 1,12 (los otros, 1,08). En parte es porque es vertical y tiene más botones. Propuesta: pasar Keimy a los tamaños comunes, salvo `.redondo` si no entran los cinco botones en 360 px.
5. **Cremas casi iguales.** `#fff3c4` (fila resaltada del ranking), `#fff6c4` y `#fff6c8` (Keimy y Caperucita), `#f7ecd6`, `#f6eee2` (fondo del taller de Keimy) y `--crema` `#f6ecdc`. Propuesta: dos tokens, `--crema` y `--resaltado` (`#fff3c4`).
6. **Dorado oscuro.** `#c8960c` (primer puesto del ranking), `#e0a526` (llave de la cajita) y `#f2c94c` (Keimy). Propuesta: `--oro-oscuro` para el ranking; lo de los objetos de Keimy es parte del dibujo y puede quedar.
7. **El arcoíris de Caperucita vive en el modelo.** `caperucita/config.js` tiene los siete colores en `css` (junto con `matiz`, `sat` y `luz`, que usa el tintado). Son los mismos valores que `--arcoiris-*`, pero el modelo no se toca (ranking) ni puede leer CSS (corre en el Worker). Propuesta: dejarlo así, con un test que compare los dos.
8. **Colores de objetos que coinciden por casualidad.** En `keimy/dibujo.js`, `#f6b73c` y `#e8572a` pintan partes de objetos (perilla de la cajita, gamuza, rayas). No se cambiaron a tokens, porque si mañana cambia el dorado de los botones no tiene por qué cambiar la cajita. Propuesta: dejarlos como color de dibujo.
9. **Colores del manifest.** Caperucita usa `--fondo-juego` y `--lila`; Keimy, `#f6eee2` y `--arcoiris-celeste`. El manifest no puede leer CSS. Propuesta: dejarlos y anotarlos en la skill `pwa`.
10. **Sombras con desenfoque.** El mapa del inicio usa `drop-shadow(0 6px 10px rgba(0,0,0,.25))` y la tienda de Keimy otra parecida. En el resto, las sombras son duras. Propuesta: aceptar el desenfoque solo para dibujos recortados (personajes sobre fondo) y anotarlo como regla.
11. **Velos de pantalla.** `rgba(59, 42, 20, .35)` y `rgba(138, 92, 181, .25)` son `--contorno` y `--lila` con transparencia, escritos a mano. Propuesta: `color-mix(in srgb, var(--contorno) 35%, transparent)`, ahora que los navegadores lo soportan (Safari 16.2+).
12. **Celeste del mapa** (`#9fd3ec`, el mar) y **degradé del sol del inicio** (`#ffd77a`). Son del dibujo y no de la interfaz. Propuesta: dejarlos.
