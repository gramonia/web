# Cada dragón en su nido (`/jugar/dragones-en-su-nido/`)

- **Categoría**: Pensar · **Zona**: Montaña Dragón · **Estado**: En desarrollo (`noindex`, fuera del sitemap)
- **Mecánica**: un solo dragón por fila, por columna y por nido (color), sin que se toquen ni en diagonal. De 5 a 8. Sin tiempo, vidas, puntos ni ranking. Cada toque: vacía → cruz ("acá no") → dragón → vacía. Donde otro dragón no deja, tiembla ese dragón y el globo dice por qué. "Ayudita" (prendida al empezar) marca sola los lugares que ya no sirven. "Pista": primer toque explica, segundo lo hace; si hay algo mal puesto, lo señala antes y dice qué nido, fila o columna se queda sin lugar (`porQueNo`). Un dragón que no choca pero deja a otro grupo sin lugar se puede poner: ese grupo se marca en rojo y el globo lo dice (`sinLugar`).
- **Controles**: tocar las casillas. En la compu, flechas y Espacio o Enter; P o Escape pausa, M sonido, Espacio empieza desde el inicio.

## Modos (`modos.js`, sin DOM; `tests/dragones-en-su-nido-modos.test.mjs`)
- **Subir la montaña** (`subida`): tabla `SUBIDA`. Crece el tablero y cuánto hay que pensar (`piensa`: rango de `descartes`, las casillas que hay que descartar para resolverlo), siempre más que en el escalón anterior; se prueban hasta `INTENTOS` tableros. El cartel del final avisa solo cuando el que sigue sube de escalón. No se pierde ni se termina.
- **Nido del día** (`dia`): uno por día (`DIA`), igual para todos; clave `nido-del-dia` de `semillaDelDia`, no cambiarla. Directo con `?modo=dia`. Vale la primera vez que se resuelve.
- **Niveles** (`niveles`): los de `config.js`, y al azar por tramo.

## Archivos
- `config.js`: niveles, tramos y colores de los nidos. `reglas.js`: modelo sin DOM (`tests/dragones-en-su-nido.test.mjs`): cada tablero tiene una sola solución y sale con las pistas. Cambiar `NIVELES`, semillas o el orden del azar cambia los tableros y rompe las partidas guardadas.
- `principal.js`: las jugadas, las pistas y el tablero. Modos, guardado, pantallas y final: `../comun/partidas.js`; casillas: `../comun/tablero.js`. Los dos, compartidos con Las gemas de los dragones.
- Dibujos en `/img/montana-dragon/` (`node scripts/sprites-dragones.mjs` desde `temp/montana-dragon/`): los fondos y los cuatro dragones. `DRAGONES` (`principal.js`) dice cuál duerme en cada nido. Lo que falta: `docs/dibujos-montana-dragon.md`.

## Guardado (`gramonia-dragones-en-su-nido`)
Lo de `comun/partidas.js` (`subida`, `dia`, `hechos`, `partidas`, `silencio`) y `ayudita`. En las casillas (`t`): 0 vacía, 1 cruz ("acá no"), 2 dragón.

## Para publicarlo
Sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`) y sacar el `estado`. La imagen para compartir ya está: `node scripts/imagenes-og.mjs dragones-en-su-nido`.
