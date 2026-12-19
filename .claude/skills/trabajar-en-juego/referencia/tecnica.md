# Técnica de los juegos web (referencia)

## Canvas y bucle
- Unidades de mundo: alto fijo y el ancho sale de la pantalla. `comun/lienzo.js`: `crearVista(lienzo, { alto, anchoMin, anchoMax })` → `vista`, `aMundo`, `preparar(ctx)`. devicePixelRatio con tope 2 (más no se nota y gasta batería). Redibujar en `resize`.
- `comun/bucle.js`: `crearBucle({ paso: 1 / 120, actualizar, dibujar, activo })`. Paso fijo obligatorio si hay ranking (el servidor repite la partida paso a paso). Al salir de la pausa, `reiniciarReloj()`. `alOcultar(pausar)` pausa al cambiar de pestaña.
- Estados en `juego.estado` (`'inicio'`, `'jugando'`, `'pausa'`, `'fin'`…). El HUD solo se ve jugando.

## Entrada
- `crearBoton(zona, { alApretar, alSoltar, alTecla, botones })`: un botón (saltar). `direccion` para subir/bajar; `botones` para ↑/↓ táctiles.
- `crearArrastre(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar })`: un dedo que arrastra, con velocidad. Keimy le suma gestos (girar, mantener, trazar) en `keimy/entrada.js`.

## Sonido
- `comun/sonido.js`: `activarAudio()` con el primer toque o tecla (los navegadores lo exigen). Preferencias `{ efectos, musica }` guardadas por el juego (`configurarSonido({ preferencias, alCambiar })`).
- Efectos: `tono`/`melodia` (sintéticos) o archivos con variantes (`cargarSonido` + `tocarArchivo`, con sintético de respaldo). Música mp3 ~64 kbps en loop con `tocarMusica(url)` (fundido entre temas).

## Guardado
- `crearAlmacen('gramonia-<slug>')`: `leer`/`escribir` (JSON mezclado), `leerTexto`/`escribirTexto`, `leerRecord`/`guardarRecord`. Todo con try/catch: en modo privado falla y el juego sigue.
- Si el formato puede cambiar, guardar `version` y migrar al leer (ver Keimy).

## Assets
- webp para todo. Personajes en spritesheets horizontales + `cuadros.json`, con un script en `scripts/` que usa `sharp` (viene con Astro); ver `scripts/sprites-caperucita.mjs`. Personajes compartidos con el sitio en `public/img/personajes/<nombre>/`.
- Maestros (PSD, PNG grandes, grabaciones) en `temp/`: ignorado por git, nunca se sube.
- Lo que el juego usa fuera de su carpeta va en el `deAfuera` de `scripts/pwa-juegos.mjs` si es instalable (skill `pwa`).

## Tests
- `tests/<slug>*.test.mjs` con `node:test`, sin dependencias: reglas, generador (misma semilla → mismo resultado; niveles jugables) y, si hay ranking, verificación y tope de puntaje. `tests/jugadores.mjs` simula partidas de Caperucita. No se testea el dibujo.

## Probar en el navegador
`npm run build`, servir `dist/` con `python3 -m http.server 4330 --bind 127.0.0.1 --directory dist` (no `astro preview`: memoriza los archivos y sirve copias viejas) y Playwright instalado en un directorio temporal. Con `?debug=1` se puede leer `window.juego` para verificar saltos, puntos, etc.
