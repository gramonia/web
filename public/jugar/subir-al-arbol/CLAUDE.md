# Subir al Árbol (`/jugar/subir-al-arbol/`)

- **Categoría**: Escalada · **Zona**: Árbol Mágico · **Estado**: En desarrollo (con botón "Jugar" en el catálogo; sigue con `noindex` y fuera del sitemap). Hechas las fases 1 y 2 y los arreglos después de jugarla. Se dejó el pixel art y se usa el dibujo de Regina y las flores. PixelLab y la fase 2b quedan en pausa.
- **Mecánica**: Regina trepa el Árbol Mágico saltando de rama en rama hasta la **copa, a 2500 m** (1 m = 20 unidades), donde la busca el Rocanón. El **tronco** va al medio (`TRONCO.ancho`), es fondo y no se pisa. Las **ramas** salen de sus costados (`lado` -1 o 1, con la base pegada al tronco) y se pisan solo desde arriba. Las que se rompen van montadas en la punta de otra rama (`padre`), nunca sueltas:
  - **ramita**: se quiebra 0,6 s después de pisarla, o al saltar desde ella;
  - **hoja**: se suelta 0,4 s después de pisarla y cae con Regina, que puede saltar mientras tanto.

  Las ramas sólidas son gruesa, fina (se curva al pisarla, solo en el dibujo) y luz (en el espacio).
- **Generación**: una cadena de ramas del **camino** (`r.camino`). Cada una queda al alcance de la anterior: salto × 0,85 del mismo lado y, para cruzar al otro lado del tronco, además, de costado a 0,7 de la velocidad (`maximoParaCruzar`). Hay ramas de más, sólidas, entre medio. La dificultad sale de `DIFICULTAD` (por metros, interpolada), con descansos cada 250 m. En el espacio (desde 1800 m) la gravedad es 0,7.
- **Vidas**: caerse por debajo de la cámara o salirse de la pantalla por un costado es caerse del árbol. Se pierde una vida, sale el cartel "¡Tené más cuidado!", Regina se pone triste (`e.triste`), aparece una rama de rescate y tiene 1,5 s de invulnerabilidad. 3 vidas, una más cada 250 m (máximo 5). La cámara solo sube.
- **Puntaje**: `puntaje(e)` = metros + plumas × 5 + bonus si llega a la copa (baja con el tiempo). El récord guarda el puntaje.
- **Etapas** (`ETAPAS`): mañana, tarde, noche, nubes de noche (cielo de noche con estrellas-pluma, nubes en dos capas a distinta velocidad y unas pocas transparentes delante del tronco), espacio y la copa.
- **Final**: en la copa no hay control. Regina camina hasta su lugar, el Rocanón baja, se abrazan, ella se sube y se van volando (`pasoFinal` en `principal.js`, con los sheets de `/img/personajes/rocanon/`). Después viene la pantalla de victoria con puntos, metros, plumas y tiempo.

## Controles
- **Celu**: botones ◀ ▶ abajo a la izquierda y **Saltar** abajo a la derecha, semitransparentes (solo con pantalla táctil). **Compu**: ← → o A D para moverse; ↑, W o Espacio para saltar. Espacio empieza desde el menú, P pausa, M sonido.
- **Salto**: solo parada en una rama, sin doble salto. Coyote de 0,1 s, salto anticipado de 0,1 s y altura variable: soltar antes corta la subida (`FISICA.corte`). Con el botón apretado sube ~233 unidades.
- Al modelo solo le llega `controlar(e, izquierda, derecha, saltar)`.
- **Con `?debug=1`**:
  - U sube 100 m, N pasa a la etapa siguiente y K lleva cerca de la copa, para ver el final (dejan a Regina en una rama de rescate);
  - C muestra las colisiones: la superficie pisable en rojo, la tolerancia de los pies en rosa y la caja de Regina.

## Ranking (skill `ranking`)
Propio del juego (slug `subir-al-arbol` en `JUEGOS` de `src/worker.ts`): no se mezcla con el de Caperucita. `nivel` = metros alcanzados (en la tabla, "🌳 Copa" al llegar). La semilla la da el servidor al tocar Jugar; sin red se juega con una propia y esa partida no se guarda. Con `?debug=1` no se guarda.
- **Qué se anota** (`registro.js`): cada vez que Regina se apoya en una rama (`['a', paso, id]`; cada rama de la semilla tiene su `id`, en el orden en que se genera), en la de rescate (`['r', paso]`), cada vida perdida (`['v', paso]`) y el final (`['f', paso, metros]`).
- **Verificación** (`verificar-partida.js`): regenera el árbol con la semilla (`arbolCompleto`) y comprueba que cada rama exista, que no se suba más que un salto, que no se llegue antes de lo que tarda el salto más rápido (tabla que simula soltar el botón en cada paso, con la misma cuenta que `avanzar()`) y que los metros coincidan. No repite la física paso a paso, para no gastar CPU del Worker: lo más alto que se puede inventar es una partida perfecta. `puntaje-maximo.js`: metros + bonus de la copa.
- **No cambia de comportamiento**: la generación del árbol (orden, `id`, `DIFICULTAD`, `CAMINO`, `PIEZAS`), `FISICA` y el puntaje. Si cambian, las partidas guardadas dejan de verificar. `tests/subir-al-arbol-ranking.test.mjs` verifica partidas reales (perfectas y con caídas) y rechaza inventadas.

## Tests
`tests/subir-al-arbol.test.mjs` prueba:
- un jugador perfecto con el control nuevo: camina hasta donde conviene y salta. Llega a la copa con 100 semillas, sin perder vidas y en 1 a 4 minutos (hoy, de 210 a 227 s);
- que las ramas salgan del tronco, que ramitas y hojas vayan en la punta y que se cumpla la regla de oro;
- el salto (variable, coyote, anticipado, sin doble salto), la ramita, la hoja, los costados, las vidas y las etapas.

Si cambiás `FISICA`, `DIFICULTAD`, `CAMINO` o `TRONCO`, esos tests te dicen si se rompió algo.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM.
- `dibujo.js`: dibuja en unidades del mundo (360 × 640 con `crearVista`, DPR hasta 2, suavizado normal):
  - Regina con sus sprites (`quieta` = frente, `caminar`/`correr` sobre la rama, cuadros 3 y 10 de `correr` en el aire, `triste` al perder una vida) a escala 0,4;
  - el tronco: `img/tronco-base.webp` una vez, con las raíces en el pasto, y arriba `img/tronco.webp` repetido hasta la copa (a 2 px por unidad, con el tronco centrado);
  - las ramas donde se para Regina (gruesa, fina más delgada, luz con brillo, rescate): `img/rama.webp`, espejada del lado izquierdo, con el lomo en la superficie que se pisa y la base sobre el tronco. Lo pisable del dibujo mide lo mismo que la rama; las ramitas y hojas del dibujo asoman más allá de la punta, salvo si lleva una ramita o una hoja montada (ahí se corta). Se dibujan de abajo hacia arriba;
  - ramitas, hojas y la copa provisoria, en código (marrones, contorno `#3b2a14`, puntas redondeadas y hojitas verdes). Cuando esté el dibujo de la copa: `ARTE_COPA = 'img/copa.webp'`.
- `principal.js`: bucle, controles, HUD, pantallas, ranking, el final y los atajos de debug, sobre `../comun/` (ver `../comun/README.md`).
- `musica/juego.mp3` ("Path Through the Ferns", convertida con `scripts/musica.mjs`: mono 64 kbps, 1,3 MB): suena en loop durante la partida y el final, se pausa con la pausa y se corta en la pantalla final. M la silencia.
- `index.html`: HUD (vidas, metros, plumas), botones en pantalla (`#controles`) y pantallas (`p-inicio`, `p-pausa`, `p-fin` con el formulario del ranking, `p-ranking`). `ranking.js`: el ranking común con el slug del juego y el último apodo. `estilos.css`: importa `../comun/juego.css`.
- `scripts/sprites-arbol.mjs`: corta `temp/arbol/tronco_ramas_hojas.png` (fondo transparente, con ramas lilas pintadas que se ven a los costados) en dos piezas: el tramo que se repite y la base. El corte va donde el tronco mide lo mismo que arriba. Las primeras filas del tramo se funden con lo que sigue debajo en el original (con el contorno del más angosto, para que no queden bordes fantasma), así no se ve la costura y la última fila empalma con la base. Informa cuánto se notaba la costura (hoy, de 31,8 a 2,4). Las imágenes van a 2 px por unidad con el tronco centrado.
- `scripts/sprites-rama.mjs`: exporta la capa del dibujo de `temp/arbol/rama.psd` a `img/rama.webp` y `img/rama.json` (`superficie` y `pisableHasta`, en fracciones de la imagen). Sigue el lomo de madera desde la base, corre cada columna para que quede plano (ondulaba 139 px de 531; quedan 28) y desvanece el comienzo para que se funda con el tronco. Si cambia el dibujo, correrlo de nuevo: el juego lee las medidas del json.
- `/img/juegos/subir-al-arbol.webp`: la portada del catálogo, de `temp/arbol/copa.png` sobre el celeste de las portadas.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), imagen para compartir.
