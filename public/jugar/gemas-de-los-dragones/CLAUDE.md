# Las gemas de los dragones (`/jugar/gemas-de-los-dragones/`)

- **Categoría**: Pensar · **Zona**: Montaña Dragón · **Estado**: En desarrollo (`noindex`, fuera del sitemap)
- **Mecánica**: sudoku con gemas en lugar de números, de 4, 6 y 9. Las 9 gemas son las 9 islas. Sin tiempo, vidas, puntos ni ranking. Una gema que choca no se pone: tiembla la repetida y el dragón dice dónde está. "Pista": primer toque explica, segundo lo hace; si hay algo mal puesto, lo señala antes.
- **Controles**: hueco y después gema, gema y después huecos, o arrastrar. En la compu, flechas, 1 a 9 y Borrar; P o Escape pausa, M sonido, Espacio empieza desde el inicio.

## Modos (`modos.js`, sin DOM; `tests/gemas-de-los-dragones-modos.test.mjs`)
- **Subir la montaña** (`subida`): un tablero tras otro, cada vez más difícil (tabla `SUBIDA`: de 4 gemas con 10 puestas a las 9 islas con 26). No se pierde ni se termina; el tablero que sigue sale al azar.
- **Gemas del día** (`dia`): uno solo por día (`DIA`), igual para todos: la semilla sale de la fecha de Argentina (`comun/dia.js`, clave `gemas-del-dia`: no cambiarla). Se abre directo con `?modo=dia`, el link que se comparte. Se cuentan las pistas pedidas y vale la primera vez que se resuelve; volver a jugar no la cambia. A diferencia del laberinto, sin reloj, intentos ni ranking.
- **Niveles** (`niveles`): los de `config.js`, y al azar por tramo.
- Publicado, cambiar `DIA` cambia el tablero de hoy a quien ya lo empezó.

## Archivos
- `config.js`: niveles, tramos y nombres de las gemas. `reglas.js`: modelo sin DOM (`tests/gemas-de-los-dragones.test.mjs`). Todo tablero sale deduciendo, sin adivinar. Cambiar `NIVELES`, la semilla de `armarNivel` o el orden del azar cambia los tableros y rompe las partidas guardadas.
- `principal.js`: partida, jugadas, pistas, arrastre. Sin canvas ni bucle: el tablero son botones (`../comun/tablero.js` y `tablero.css`, compartidos con Cada dragón en su nido).
- `img/gema-1.webp` … `gema-9.webp`: provisorias, de `scripts/gemas-dragones.mjs`, en el orden de `GEMAS`. Fondo y dragones, en `/img/montana-dragon/` (`scripts/sprites-dragones.mjs`). Los dibujos que faltan: `docs/dibujos-montana-dragon.md`.

## Guardado (`gramonia-gemas-de-los-dragones`)
`subida` (tableros resueltos), `dia` (`{ fecha, ayudas }` del último día resuelto), `hechos` (niveles, desde 0), `numeros`, `silencio` y `partidas`: la empezada de cada modo, `{ que, t, notas, ayudas }`; `que` es lo que recibe `armarPartida` y con eso se rearma el tablero. Los pasos para deshacer no se guardan.

## Para publicarlo
Sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), imagen para compartir y sacar el `estado`.
