# Subir al Árbol (`/jugar/subir-al-arbol/`)

- **Categoría**: Escalada · **Zona**: Árbol Mágico · **Estado**: En desarrollo (con botón "Jugar" en el catálogo; sigue con `noindex` y fuera del sitemap). Hechas las fases 1 y 2 y los arreglos después de jugarla. Se dejó el pixel art y se usa el dibujo de Regina y las flores. PixelLab y la fase 2b quedan en pausa.
- **Mecánica**: Regina trepa el Árbol Mágico saltando de rama en rama hasta la **copa, a 2500 m** (1 m = 20 unidades), donde la busca el Rocanón. El **tronco** va al medio (`TRONCO.ancho`), es fondo y no se pisa. Las **ramas** salen de sus costados (`lado` -1 o 1, con la base pegada al tronco) y se pisan solo desde arriba. Las que se rompen van montadas en la punta de otra rama (`padre`), nunca sueltas:
  - **ramita**: se quiebra 0,6 s después de pisarla, o al saltar desde ella;
  - **hoja**: se suelta 0,4 s después de pisarla y cae con Regina, que puede saltar mientras tanto.

  Las ramas sólidas son gruesa, fina (se curva al pisarla, solo en el dibujo) y luz (en el espacio).
- **Generación**: una cadena de ramas del **camino** (`r.camino`). Cada una queda al alcance de la anterior: salto × 0,85 del mismo lado y, para cruzar al otro lado del tronco, además, de costado a 0,7 de la velocidad (`maximoParaCruzar`). Hay ramas de más, sólidas, entre medio. La dificultad sale de `DIFICULTAD` (por metros, interpolada), con descansos cada 250 m. En el espacio (desde 1800 m) la gravedad es 0,7.
- **Vidas**: caerse por debajo de la cámara o salirse de la pantalla por un costado es caerse del árbol. Se pierde una vida, Regina se pone triste (`e.triste`), aparece una rama de rescate y tiene 1,5 s de invulnerabilidad. 3 vidas, una más cada 250 m (máximo 5). La cámara solo sube.
- **Puntaje**: `puntaje(e)` = metros + plumas × 5 + bonus si llega a la copa (baja con el tiempo). El récord guarda el puntaje.
- **Etapas** (`ETAPAS`): mañana, tarde, noche, nubes de noche (cielo de noche con estrellas-pluma, nubes en dos capas a distinta velocidad y unas pocas transparentes delante del tronco), espacio y la copa.
- **Final**: en la copa no hay control. Regina camina hasta su lugar, el Rocanón baja, se abrazan, ella se sube y se van volando (`pasoFinal` en `principal.js`, con los sheets de `/img/personajes/rocanon/`). Después viene la pantalla de victoria con puntos, metros, plumas y tiempo.

## Controles
- **Celu**: botones ◀ ▶ abajo a la izquierda y **Saltar** abajo a la derecha, semitransparentes (solo con pantalla táctil). **Compu**: ← → o A D para moverse; ↑, W o Espacio para saltar. Espacio empieza desde el menú, P pausa, M sonido.
- **Salto**: solo parada en una rama, sin doble salto. Coyote de 0,1 s, salto anticipado de 0,1 s y altura variable: soltar antes corta la subida (`FISICA.corte`). Con el botón apretado sube ~233 unidades.
- Al modelo solo le llega `controlar(e, izquierda, derecha, saltar)`: eso es lo que anotaría el ranking. El `verificar-partida.js` y el `puntaje-maximo.js` de este juego se hacen en la fase del ranking (los de Caperucita no se tocan).
- **Con `?debug=1`**:
  - U sube 100 m, N pasa a la etapa siguiente y K lleva cerca de la copa, para ver el final (dejan a Regina en una rama de rescate);
  - C muestra las colisiones: la superficie pisable en rojo, la tolerancia de los pies en rosa y la caja de Regina.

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
  - el tronco: `img/tronco-base.webp` una vez, con las raíces en el pasto, y arriba `img/tronco.webp` repetido hasta la copa (las imágenes miden el doble de ancho que el tronco);
  - ramas, ramitas, hojas y la copa provisoria en código (marrones, contorno `#3b2a14`, puntas redondeadas y hojitas verdes). Cuando esté el dibujo de la copa: `ARTE_COPA = 'img/copa.webp'`.
- `principal.js`: bucle, controles, HUD, pantallas, el final y los atajos de debug, sobre `../comun/` (ver `../comun/README.md`).
- `musica/juego.mp3` ("Path Through the Ferns", convertida con `scripts/musica.mjs`: mono 64 kbps, 1,3 MB): suena en loop durante la partida y el final, se pausa con la pausa y se corta en la pantalla final. M la silencia.
- `index.html`: HUD (vidas, metros, plumas), botones en pantalla (`#controles`) y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.
- `scripts/sprites-arbol.mjs`: corta `temp/arbol/tronco_largo.png` (fondo transparente) en dos piezas: el tramo recto que se repite y la base. Las primeras filas del tramo se funden con lo que sigue debajo en el original, así no se ve la costura y la última fila empalma con la base. Informa cuánto se notaba la costura (hoy, de 30,6 a 5,2). `tronco.psd` y `tronco_ramas_hojas.png` (tronco con ramas lilas pintadas) no se usan: las ramas pintadas en el fondo se confundirían con las que se pisan.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
