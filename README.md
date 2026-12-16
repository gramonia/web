# Gramonia — sitio web

Sitio oficial de Gramonia: cuentos, juegos, galería y quiénes somos. Hecho con Astro, 100 % estático, publicado en Cloudflare Pages.

```
npm install
npm run dev      # servidor de desarrollo (astro dev --host)
npm run build    # genera dist/
```

Las convenciones del proyecto (estructura, formato de `src/data/juegos.json`, cuentos, privacidad) están en [CLAUDE.md](CLAUDE.md).

## Juego: Candela y las flores del arcoíris

Juego de plataformas con scroll automático (como el dinosaurio de Chrome sin conexión). Candela corre sola; el único control es **saltar**. Si se mantiene apretado, el salto es más alto.

- **Dónde:** `public/jugar/caperucita/` → se publica en `/jugar/caperucita/`. Aparece en `/juegos/` por la entrada `caperucita` de `juegos.json` (campo `plataformas.local`).
- **Cómo está hecho:** HTML + JavaScript (módulos ES) + Canvas 2D. Sin dependencias ni build: lo que está en la carpeta es lo que se sirve.
- **Controles:** Espacio, flecha arriba, clic o toque en cualquier parte de la pantalla. `P` o `Esc` pausan, `M` silencia.

### Cómo se juega

1. **Tutorial:** Candela empieza sin caperuza y junta 10 pedazos de tela blanca. Con eso consigue la caperuza blanca.
2. **Siete colores:** rojo, naranja, amarillo, verde, celeste, azul y violeta. En cada nivel junta 100 flores del color pedido y la caperuza se tiñe de ese color. Las flores de otros colores suman puntos. Cada nivel es más rápido y tiene más pinchos y pozos; desde el celeste el salto de velocidad es mayor y cambia la música.
3. **Final:** después del violeta aparece la pluma del Rocanón. Al agarrarla, el Rocanón llega volando, abraza a Candela y aparece "¡Lo lograste!" con la caperuza arcoíris.

Vidas: empieza con 3 corazones (máximo 5). Un pincho saca uno; caer a un pozo saca uno y Candela reaparece sobre una nube. Al perder un corazón Candela se frena un momento, triste, y después sigue con 1,5 s de invulnerabilidad (parpadea). Un corazón suma una vida; si ya tiene 5, suma 5 flores. Con 0 vidas se queda llorando y aparece el game over: se reintenta el mismo color desde 0.

Vigas: son sólidas. Si Candela las choca con la cabeza o de costado, rebota y cae. Siempre quedan altas (98 de espacio libre), así que se puede pasar corriendo por debajo; para subirse hay que saltar antes del borde.

Música: tres temas de `arte_general/musica`, comprimidos a 64 kbps en `musica/`: `juego.mp3` (*Campo de flores*), `rapido.mp3` (*Paso valiente*, desde el celeste) y `final.mp3` (*Walking for Gramonia*). Se cambian en `MUSICA` (`config.js`). El botón de sonido silencia música y efectos.

En `localStorage` (clave `gramonia-caperucita`) se guardan el color alcanzado, el récord de puntos y el sonido.

### Archivos

| Archivo | Qué hace |
|---|---|
| `config.js` | Personaje (sprites, cuadros, caja de choque), colores, física y la tabla `DIFICULTAD[0..7]`. Lo que se ajusta sin tocar la lógica. |
| `principal.js` | Estados, bucle (`requestAnimationFrame` con paso fijo de física), reglas, festejos y final. |
| `mundo.js` | Generador procedural del mundo, por tramos. Valida que todo se pueda alcanzar o saltar. |
| `fisica.js` | Salto variable. La usa también el generador para calcular la altura y el alcance del salto máximo a cada velocidad. |
| `sprites.js` | Carga de sheets y cambios de color píxel por píxel (caperuza y flores). |
| `musica/` | Los tres temas (mp3). |
| `dibujo.js` | Dibujo del fondo, piso, pinchos, plataformas, objetos y personajes. |
| `entrada.js`, `sonido.js`, `guardado.js` | Teclado/mouse/toque, efectos con Web Audio (tonos, sin archivos) y música, y `localStorage`. |

### Cómo cambia el color de la caperuza

El dibujo de Candela con caperuza tiene una **máscara** (`*_mascara.png`): una imagen en escala de grises que marca solo los píxeles de la caperuza. Al pasar de nivel, `tintarCaperuza()` recorre los píxeles del sheet y, donde la máscara lo indica, multiplica el color nuevo por la luz de la tela original (así se conservan los pliegues). El resultado queda en caché, así que durante el juego no se toca ningún píxel. Las flores de los siete colores salen de una sola flor lila cambiando el matiz de los pétalos (`tintarFlor()`).

### Sprites

Los sprites se generan desde el arte original con:

```
node scripts/sprites-caperucita.mjs <carpeta arte_general>
```

El script (usa `sharp`, que ya viene con Astro):

- saca el fondo blanco y la sombra del piso;
- pasa los gifs a sheets horizontales en webp (un cuadro de cada dos, porque el canvas no reproduce gifs);
- genera las máscaras de la caperuza y los `cuadros.json`;
- arma la portada `public/img/juegos/caperucita.webp`.

| Origen (`arte_general/`) | Resultado |
|---|---|
| `personajes/candela_corriendo.gif` | `img/personajes/candela/correr.webp` (nivel 0, sin caperuza) |
| `personajes/candela_caperuza_corriendo.gif` | `img/personajes/candela/correr_caperuza.webp` + máscara |
| `personajes/candela_caminando.gif` | `img/personajes/candela/caminar.webp` |
| `personajes/candela_frente.jpeg` | `img/personajes/candela/frente.webp` (festejo sin caperuza, pantalla de inicio) |
| `personajes/candela_caperuza_frente.jpeg` | `img/personajes/candela/frente_caperuza.webp` + máscara (festejos y final) |
| `personajes/candela_triste.jpeg` | `img/personajes/candela/triste.webp` + máscara (al perder un corazón y en el game over) |
| `personajes/rocanon_animado.gif` | `img/personajes/rocanon/volando.webp` |
| `objetos/flor_lila.jpeg`, `tela_blanca.jpeg`, `pluma_rocanon.jpeg` | `jugar/caperucita/img/` |

Si falta algún original, el script lo saltea y deja lo que ya estaba generado (así se puede regenerar una sola imagen). Saltar y caer usan cuadros del sheet de correr. Para cambiar de personaje, alcanza con generar sheets nuevos y editar `PERSONAJE` en `config.js`.

### Probar

```
npm run build
python3 -m http.server -d dist 8000   # o: npx serve dist
```

y abrir `http://localhost:8000/jugar/caperucita/`. (`npm run dev` sirve los archivos, pero no resuelve `index.html` en las carpetas de `public/`: ahí hay que abrir `/jugar/caperucita/index.html`.)

**Modo de prueba:** `/jugar/caperucita/?debug=1` muestra los fps y las cajas de choque, deja sumar 10 flores (o telas) con la tecla `F` para llegar rápido al final, y muestra en la consola una prueba del generador en todos los niveles.
