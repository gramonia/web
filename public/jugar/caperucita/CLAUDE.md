# Regina y las flores del arcoíris (`/jugar/caperucita/`)

- **Categoría**: correr · **Zona**: prado-de-las-hadas · **Estado**: publicado, instalable (PWA con "Descargar"), con ranking.
- **Mecánica**: plataformas con scroll automático. Regina corre sola; el único control es saltar (apretado más tiempo, salta más alto). Después de la pluma se vuela con el Rocanón: subir y bajar. Al juntar la meta no se frena: la caperuza cambia de color corriendo (`Mundo.pasarANivel`) y el nivel nuevo empieza en un punto fijo (primer fin de tramo después de `ADELANTE_AL_PASAR`), así el Worker genera el mismo mundo con cualquier ancho de pantalla.
- **Controles**: táctil, dos botones abajo a la izquierda (↑ salta o sube, ↓ baja); mientras se ven, tocar el resto no hace nada. Compu: Espacio / ↑ y ↓, o clic. En el menú solo "▶ Jugar" o Espacio.
- **Música**: se encadena al cambiar de tema (fundido) y se acelera con la flor de fuego (`PODER.ritmoMusica`).

## No se toca
El **modelo** (`reglas.js`, `mundo.js`, `fisica.js`, `config.js`, `verificar-partida.js`, `puntaje-maximo.js`) no cambia de comportamiento: el Worker repite las partidas del ranking. `npm test` (`tests/reglas`, `mundo`, `verificar-partida`, `puntaje-maximo`) tiene que pasar sin tocar los tests. Skill `ranking`.

## Archivos
- Modelo sin DOM: los de arriba. `jugadores.mjs` (tests) simula partidas.
- `principal.js` (bucle, estados, pantallas, HUD), `dibujo.js` + `sprites.js` (canvas, sheets de `public/img/personajes/`), `sonido.js` (tabla de efectos sobre `comun/sonido.js`), `guardado.js` (`gramonia-caperucita`), `ranking.js` (caperuza por nivel en el top, sobre `comun/ranking.js`).
- PWA: `manifest.webmanifest`, `sw.js` (sobre `comun/sw-base.js`), `iconos/`. Skill `pwa`.
- Sprites: `node scripts/sprites-caperucita.mjs` desde el arte original.
