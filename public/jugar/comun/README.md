# Base común de los juegos web

Módulos ES sin build y sin dependencias, que usan todos los juegos de `public/jugar/<slug>/` (se importan con `../comun/…`). Un juego nuevo arranca con la plantilla (`node scripts/nuevo-juego.mjs`), que ya los usa. Antes de cambiar uno de estos archivos, tené en cuenta que afecta a todos los juegos: `npm test` y probar Caperucita y Keimy.

| Archivo | Qué da |
|---|---|
| `azar.js` | `generadorDeSemilla(semilla)` (mulberry32), `mezclar(estado)` y `PASO_AZAR` (para guardar el estado en una partida), `entre`, `entero`, `elegir`, `semillaNueva()`. En el modelo, nunca `Math.random`. |
| `vidas.js` | Modelo puro: `nuevasVidas({ inicio, max, extraCada })`, `perderVida`, `ganarVida`, `vidasPorPuntos`, `sinVidas`. |
| `guardado.js` | `crearAlmacen('gramonia-<slug>')` → `leer()`, `escribir(cambios)`, `leerTexto()`, `escribirTexto()`, `leerRecord()`, `guardarRecord(puntos)` (true si es récord). Todo con try/catch. |
| `lienzo.js` | `ajustarLienzo(lienzo, cssAncho, cssAlto)` (devicePixelRatio con tope 2) y `crearVista(lienzo, { alto, anchoMin, anchoMax })` → `{ vista, aMundo, preparar(ctx) }` para dibujar en unidades del mundo. |
| `bucle.js` | `crearBucle({ paso, maxDt, activo, actualizar, dibujar })` → `arrancar()`, `parar()`, `reiniciarReloj()`. Con `paso` (por ejemplo `1 / 120`), pasos fijos: obligatorio si hay ranking. `alOcultar(alIrse, alVolver)` para pausar al cambiar de pestaña. |
| `entrada.js` | `crearBoton(zona, { alApretar, alSoltar, alTecla, botones, ignorar })`: toda la pantalla es un botón, menos `button, a, [data-sin-salto]`. `crearArrastre(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar })`: un dedo que se arrastra, con velocidad. `crearMandoHorizontal(lienzo, aMundo, { velocidadTeclas, teclasAccion })` → `objetivo(xActual, dt)` (el dedo marca adónde ir; ← → en la compu) y `accion()` (dedo apoyado o Espacio). |
| `sonido.js` | `configurarSonido({ preferencias, volumen, alCambiar })`, `activarAudio()` (con el primer toque), `alternarSilencio()`, `cambiarPreferencias({ efectos, musica })`, `tono`, `melodia`, `cargarSonido` + `tocarArchivo` (archivos con variantes), `vibrar`, `tocarMusica(url)` (con fundido), `pausarMusica`, `seguirMusica`, `pararMusica`, `ritmoMusica`. |
| `pantallas.js` | `mostrar(id)` (una `<section class="pantalla">` a la vez, o ninguna con `null`), `pantallaVisible()`, `llenarFin(pantalla, { puntos, record, nuevoRecord })` (elementos `data-fin`). |
| `ranking.js` | `crearRanking({ juego, apodo: { leer, guardar }, celdaNivel, textoPuntaje, conNivel, nombrePuntaje })` (`textoPuntaje`: el puntaje con su unidad, si no son puntos; `conNivel: false`: tabla sin columna de nivel; `nombrePuntaje`: "Tus puntos" o, por ejemplo, "Tu tiempo"; `puntajeConUnidad`: el puntaje en "Quedaste en el puesto 3 con…") → `prepararPartida`, `tomarPartida` (en un ranking diario, con el `dia`), `ofrecerGuardado`, `mostrarTop`. Ver la skill del ranking. |
| `compartir.js` | `ofrecerCompartir(contenedor, { texto, url })` al terminar: botón "Compartir" que copia el texto con el link y abre el menú de compartir del celu o, en la compu, links a WhatsApp, Telegram, Facebook y X (con "con ayuda de una persona grande"). `url` por defecto: `linkDelJuego()`, el canónico (`linkDelJuego('?modo=dia')` para sumarle algo). El texto, sin apodo ni nada de quien juega; sin scripts de las redes. Se ofrece solo si hubo puntos. |
| `apodos.js`, `palabras-prohibidas.js` | `validarApodo`. Los usa también el Worker. |
| `sin-conexion.js` | Registra el `sw.js` del juego. Recarga con una versión nueva solo si se ve `#p-inicio` o `#p-cargando`. |
| `sw-base.js` | Service worker común: el `sw.js` de cada juego define `VERSION` y `ARCHIVOS`, hace `importScripts('../comun/sw-base.js')` y llama a `servirJuego({ prefijo, version, archivos })`. |
| `tokens.css` | Colores, letras, bordes y sombras de Gramonia (`--contorno`, `--oro`, `--letra-titulo`, `--borde-dibujo`…). Los usan el sitio y todos los juegos. Guía: `docs/estetica.md`. |
| `estetica.js` | Los tokens para el canvas: `paleta()` → `{ contorno, oro, fuego, … }` ya resueltos, `token(nombre)`, `letra('titulo', 24)` para `ctx.font`. |
| `juego.css` | Estilos base de pantallas, carteles, botones, HUD y `.anuncio` (aviso breve durante la partida) de la plantilla (importa `tokens.css`). |
| `dia.js` | El juego del día, sin DOM: `fechaArgentina(ms)`, `semillaDelDia(clave, fecha)` (la misma para todos), `fechaCorta(fecha)`. Lo usa también el Worker. |
| `tablero.js` | Juegos de pensar con casillas, sin canvas: `crearTablero(contenedor, { n, separa, alTocar, alMover })` → `pintar(i, { clases, contenido, etiqueta, fondo })`, `animar(i, clase)`, `flecha(tecla, desde)`, `casillaDe(elemento)`; las casillas son botones y `separa(a, b)` dice dónde va línea gruesa. `pintarNiveles(contenedor, { tramos, hechos, alElegir, alAzar })`, `nivelAbierto`, `escucharTeclas({ alEspacio, alPausa, alSonido, alTecla })`. |
| `tablero.css` | Lo que va con `tablero.js` (se importa después de `juego.css`): fondo con velo (`--fondo-tablero`, `--velo-tablero`), `.mesa` (HUD, globo, tablero, piezas y botones; acostado y en la compu, el tablero a la izquierda), casillas y sus estados, menú de niveles. |

## Dibujos compartidos (`img/`)

- `img/migas/miga_1.webp` … `miga_8.webp`: migas sueltas (de `scripts/sprites-keimy.mjs`). Keimy las usa como partículas al limpiar y Los quesos de Kiribiki como el puñado de migas que cae (oscurecidas, para que no se confundan con queso). Se cargan con una ruta absoluta (`/jugar/comun/img/migas/…`); los instalables ya guardan toda la carpeta `comun/`.
