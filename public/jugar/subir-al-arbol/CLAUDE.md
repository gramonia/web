# Subir al Árbol (`/jugar/subir-al-arbol/`)

- **Categoría**: Escalada · **Zona**: Árbol Mágico · **Estado**: En desarrollo (con botón "Jugar" en el catálogo; sigue con `noindex` y fuera del sitemap). Se juega con **Sofía** (no con Regina) y todo es un sueño. No aparece el Rocanón.
- **Historia**: al tocar Jugar sale el cartel del campeonato (`p-catam`: "Ayudá a Sofía a subir al Árbol Mágico en esta nueva edición del Campeonato Anual de Trepada del Árbol Mágico (CATAM)", con "¡Vamos!" o Espacio; "Jugar otra vez" no lo repite). Sofía se duerme al pie del árbol (`sofia/duerme`), se despierta en el sueño (`sofia/despierta`) y empieza a trepar. Al llegar a la copa (el dibujo de `img/copa.webp`, con el nido a la altura de la copa) se pone todo negro, vuelve a la base del árbol y se despierta de verdad, con la pluma en el regazo (`sofia/pluma`). Ahí termina (`SUENO` y `pasoEscena` en `principal.js`).
- **Mecánica**: Sofía trepa el Árbol Mágico saltando de rama en rama hasta la **copa, a 2500 m** (1 m = 20 unidades). El **tronco** va al medio (`TRONCO.ancho`), es fondo y no se pisa. Las **ramas** salen de sus costados (`lado` -1 o 1, con la base pegada al tronco) y se pisan solo desde arriba. Hay tres clases:
  - **comunes** (gruesa, fina y luz; el dibujo con follaje): no se rompen. La fina es más delgada y se curva al pisarla (solo en el dibujo); la luz brilla (en el espacio);
  - **seca** (sin follaje): se parte 0,6 s después de pisarla, o al saltar desde ella. El pedazo de afuera se cae;
  - **nube**: se vuelve invisible en 0,4 s (menos que la seca) y, si Sofía no saltó, se cae. La nube no se cae: desaparece.
- **Cuántas se rompen** (`FRAGILES`, por la altura de cada rama, del camino o de más): hasta 200 m, solo comunes; de 200 a 500 m, 10 % secas; de 500 a 1500 m, 20 % secas y 5 % nubes; de 1500 a 2000 m, 50 % secas y 15 % nubes; de 2000 a 2400 m, 60 % secas y 30 % nubes (10 % comunes); en los últimos 100 m, 65 % secas y 35 % nubes, sin comunes. Los descansos (ramas comunes, cada 250 m) van hasta los 2000 m.
- **Generación**: una cadena de ramas del **camino** (`r.camino`). Cada una queda al alcance de la anterior: salto × 0,85 del mismo lado y, para cruzar al otro lado del tronco, además, de costado a 0,7 de la velocidad (`maximoParaCruzar`). Desde una seca o una nube del camino no se cruza: no da el tiempo de caminar hasta el tronco. Hay ramas de más entre medio. La dificultad sale de `DIFICULTAD` (por metros, interpolada), con descansos cada 250 m. En el espacio (desde 1800 m) la gravedad es 0,7.
- **Plumas** (`PLUMAS`), la del Rocanón (`/img/personajes/rocanon/pluma.webp`, la misma de Caperucita): salen con las ramas del camino, con su propio azar de la semilla (el árbol es el mismo que sin plumas), separadas al menos 400 unidades en altura. Al entrar en la pantalla caen despacito, meciéndose; se agarran tocándolas. **Cada 3 plumas, una vida más** (máximo 5).
- **Vidas**: caerse por debajo de la cámara o salirse de la pantalla por un costado es caerse del árbol. Se pierde una vida, sale el cartel "¡Tené más cuidado!", aparece una rama de rescate y Sofía queda herida (`e.triste`, `sofia/herida`) 1,5 s: **no camina ni salta hasta que se levanta** (y no le pasa nada). Después sigue parada, lista para saltar. Empieza con 3. La cámara solo sube.
- **Puntaje**: `puntaje(e)` = metros + plumas × 5 + vidas que quedan × 10. El récord guarda el puntaje.
- **Etapas** (`ETAPAS`): mañana, tarde, noche, nubes de noche (cielo de noche con estrellas-pluma, nubes en dos capas a distinta velocidad y unas pocas transparentes delante del tronco), espacio y la copa.

## Controles
- **Celu**: botones ◀ ▶ abajo a la izquierda y **Saltar** abajo a la derecha, semitransparentes (solo con pantalla táctil). **Compu**: ← → o A D para moverse; ↑, W o Espacio para saltar. Espacio empieza desde el menú, P pausa, M sonido.
- **Salto**: solo parada en una rama, sin doble salto. Coyote de 0,1 s, salto anticipado de 0,1 s y altura variable: soltar antes corta la subida (`FISICA.corte`). Con el botón apretado sube ~233 unidades.
- Al modelo solo le llega `controlar(e, izquierda, derecha, saltar)`.
- Durante las escenas del principio y del final no hay control (ni botones en pantalla).
- **Con `?debug=1`**:
  - U sube 100 m, N pasa a la etapa siguiente y K lleva cerca de la copa, para ver el final (dejan a Sofía en una rama de rescate);
  - C muestra las colisiones: la superficie pisable en rojo, la tolerancia de los pies en rosa y la caja de Sofía.

## Ranking (skill `ranking`)
Propio del juego (slug `subir-al-arbol` en `JUEGOS` de `src/worker.ts`): no se mezcla con el de Caperucita. Se ve también en `/juegos/ranking/` (una pestaña por juego con el tag `ranking`). `nivel` = metros alcanzados (en la tabla, "🌳 Copa" al llegar). La semilla la da el servidor al tocar Jugar; sin red se juega con una propia y esa partida no se guarda. Con `?debug=1` no se guarda.
- **Qué se anota** (`registro.js`): cada vez que Sofía se apoya en una rama (`['a', paso, id]`; cada rama de la semilla tiene su `id`, en el orden en que se genera), en la de rescate (`['r', paso]`), cada pluma agarrada (`['p', paso, id]`), cada vida perdida (`['v', paso]`) y el final (`['f', paso, metros]`). Las escenas no cuentan pasos.
- **Verificación** (`verificar-partida.js`): regenera el árbol y las plumas con la semilla (`arbolCompleto`) y comprueba que cada rama y cada pluma exista (y cada pluma se agarre una vez y cuando ya se podía ver), que no se suba más que un salto, que no se llegue antes de lo que tarda el salto más rápido (tabla que simula soltar el botón en cada paso, con la misma cuenta que `avanzar()`) y que los metros coincidan. Cuenta las vidas igual que el juego (menos una por caída, más una cada 3 plumas) para el puntaje. No repite la física paso a paso, para no gastar CPU del Worker: lo más alto que se puede inventar es una partida perfecta con todas las plumas. `puntaje-maximo.js`: metros + todas las plumas que se pudieron ver × 5 + 5 vidas × 10.
- **No cambia de comportamiento** una vez publicado: la generación del árbol y de las plumas (orden, `id`, `DIFICULTAD`, `FRAGILES`, `CAMINO`, `DESCANSO`, `PLUMAS`), `FISICA` y el puntaje. Si cambian, las partidas guardadas dejan de verificar (y hay que borrar el ranking del juego). `tests/subir-al-arbol-ranking.test.mjs` verifica partidas reales (perfectas, con caídas y juntando plumas) y rechaza inventadas.

## Tests
`tests/subir-al-arbol.test.mjs` prueba:
- un jugador perfecto: camina hasta donde conviene y salta (en una seca o una nube, salta enseguida). Llega a la copa con 100 semillas, sin perder vidas y en 1 a 4 minutos;
- que las ramas salgan del tronco, que se cumpla la regla de oro y cuántas secas y nubes hay en cada tramo;
- el salto (variable, coyote, anticipado, sin doble salto), la seca, la nube, las plumas (separadas, caen despacito, cada 3 una vida), los costados, las vidas, las etapas y el puntaje.

Si cambiás `FISICA`, `DIFICULTAD`, `CAMINO` o `TRONCO`, esos tests te dicen si se rompió algo.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM.
- `dibujo.js`: dibuja en unidades del mundo (360 × 640 con `crearVista`, DPR hasta 2, suavizado normal):
  - Sofía con sus dibujos (`img/sofia/*.webp`, a 2 px por unidad; las sentadas, más chicas): `parada` en una rama (también caminando, con un saltito), `salta` en el aire (espejada según hacia dónde va), `herida` al perder una vida, y `duerme`, `despierta` y `pluma` en las escenas;
  - el tronco: `img/tronco-base.webp` una vez, con las raíces en el pasto, y arriba `img/tronco.webp` repetido hasta la copa (a 2 px por unidad, con el tronco centrado);
  - las ramas comunes (gruesa, fina, luz, rescate) con `img/rama.webp` y las secas con `img/rama-seca.webp`, espejadas del lado izquierdo, con el lomo en la superficie que se pisa y la base sobre el tronco. Lo pisable del dibujo mide lo mismo que la rama; las ramitas y el follaje asoman más allá de la punta. Al partirse, la seca pasa a `img/rama-seca-rota.webp`: el pedazo de adentro queda y el de afuera (desde `quiebre`) se cae girando. Se dibujan de abajo hacia arriba;
  - la nube (`img/nube.webp`), que se va volviendo transparente al pisarla; la copa (`img/copa.webp`, con su tronco sobre el del juego: `COPA_ARTE`); las plumas que caen, en código (naranjas, como la del dibujo de Sofía);
  - el pasto (`img/pasto.webp`), centrado en el tronco y repetido a los costados, espejado de a uno;
  - el negro del final (`negro`) y las escenas al pie del árbol (`escena`).
- `principal.js`: bucle, controles, HUD, pantallas, ranking, las escenas del sueño y los atajos de debug, sobre `../comun/` (ver `../comun/README.md`).
- Música: "Fichines", la misma de Los quesos de Kiribiki, desde `../quesos-de-kiribiki/musica/fichines.mp3` (un tramo de 65 s que empalma consigo mismo, 0,49 MB; ver el `CLAUDE.md` de ese juego): suena en loop desde que Sofía se duerme hasta el final, se pausa con la pausa y se corta en la pantalla final. M la silencia.
- `index.html`: HUD (vidas, metros, plumas), botones en pantalla (`#controles`) y pantallas (`p-inicio`, `p-catam`, `p-pausa`, `p-fin` con el formulario del ranking, `p-ranking`). `ranking.js`: el ranking común con el slug del juego y el último apodo. `estilos.css`: importa `../comun/juego.css`.
- Dibujos (originales en `temp/arbol/`, se exportan a mano):
  - `scripts/sprites-arbol.mjs`: corta `tronco_largo.png` en dos piezas: el tramo que se repite y la base. Las primeras filas del tramo se funden con lo que sigue debajo en el original, así no se ve la costura y la última fila empalma con la base. Las imágenes van a 2 px por unidad con el tronco centrado.
  - `scripts/sprites-rama.mjs`: `rama.psd` (la común, con follaje: la capa del dibujo) a `img/rama.webp`; `rama_sin_follaje.png` y `rama_rota.png` (la seca, entera y partida) a `img/rama-seca.webp` y `img/rama-seca-rota.webp`; las medidas a `img/rama.json` (`comun` y `seca`, con `superficie` y `pisableHasta` en fracciones de la imagen, y `quiebre` en la seca). Sigue el lomo de madera desde la base, corre cada columna para que quede plano (la partida, con el mismo corrimiento que la seca), recorta desde el leño y lo desvanece para que se funda con el tronco. Busca la rajadura comparando la seca entera con la partida. Si cambia un dibujo, correrlo de nuevo: el juego lee las medidas del json.
  - `scripts/sprites-sofia.mjs`: las poses de Sofía (a los JPEG les saca el fondo blanco desde los bordes), todas a la misma escala, más `nube.webp`, `copa.webp` y `pasto.webp` (de `fondo_pasto.psd`: lo que se ve del lienzo, sin el borde claro del papel y con el borde de arriba desvanecido). Si cambia la nube o la copa, revisar `NUBE_ARTE` y `COPA_ARTE` en `dibujo.js` (medidas sobre el dibujo).
- `/img/juegos/subir-al-arbol.webp`: la portada del catálogo, de `temp/arbol/copa.png` sobre el celeste de las portadas.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), imagen para compartir. Antes, borrar del ranking las partidas de prueba (`scripts/ranking.mjs`).
