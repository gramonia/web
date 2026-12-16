# Gramonia — sitio web

Sitio oficial de Gramonia: cuentos, juegos, galería y quiénes somos. Hecho con Astro, estático, publicado como Cloudflare Worker con assets. Un Worker chico (`src/worker.ts`) atiende solo `/api/*` para el ranking de los juegos.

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
3. **Tramo final:** después del violeta hay que correr un buen rato (unos 45 s), en la dificultad más alta y con trampas, hasta que aparece la pluma del Rocanón. El HUD muestra cuánto falta. Si se pierden todos los corazones, se reintenta el tramo final (los colores no se pierden).
4. **Final:** al agarrar la pluma la caperuza se vuelve de todos los colores, se frena todo, el Rocanón baja volando, se abrazan, Candela se le sube y se van volando juntos. Los tiempos de cada parte están en `ROCANON.tiempos` (`config.js`). Aparece "¡Lo lograste!" con Candela de caperuza multicolor. En las imágenes del final (que no tienen máscara) se pinta de arcoíris el rango de tono violeta (`VIOLETA_FINAL` en `config.js`).

**Fondos:** acuarelas de día (tutorial, rojo, naranja, amarillo), tarde (verde, celeste) y noche (azul, violeta, tramo final), con un fundido al cambiar. Se configuran en `FONDOS` (`config.js`). Si no cargan, se dibuja el cielo con colinas de antes.

En el tramo final, algunas vigas tienen pinchos arriba.

**Vida extra:** cada 2000 puntos se gana una vida (si no tiene ya las 5). Se ajusta en `PUNTOS.vidaCada`.

**Flor de fuego:** aparece como máximo 3 veces por nivel (también en el tutorial y en el tramo final), repartida a lo largo del recorrido. Da 8 segundos de inmortalidad: Candela no se pincha, no cae a los pozos (corre por encima), atraviesa las vigas y cada flor vale doble. Se ajusta en `PODER` (`config.js`).

Vidas: empieza con 3 corazones (máximo 5). Un pincho saca uno; caer a un pozo saca uno y Candela reaparece sobre una nube. Al perder un corazón Candela se frena un momento, triste, y después sigue con 1,5 s de invulnerabilidad (parpadea). Un corazón suma una vida; si ya tiene 5, suma 20 flores. Con 0 vidas se queda llorando y aparece el game over: se reintenta el mismo color desde 0.

Vigas: son sólidas. Si Candela las choca con la cabeza o de costado, rebota y cae. Siempre quedan altas (98 de espacio libre), así que se puede pasar corriendo por debajo; para subirse hay que saltar antes del borde.

Música: tres temas de `arte_general/musica`, comprimidos a 64 kbps en `musica/`: `juego.mp3` (*Campo de flores*), `rapido.mp3` (*Paso valiente*, desde el celeste) y `final.mp3` (*Walking for Gramonia*). Se cambian en `MUSICA` (`config.js`). El botón de sonido silencia música y efectos.

En `localStorage` (clave `gramonia-caperucita`) se guardan el color alcanzado, el récord de puntos, el sonido y el último apodo del ranking.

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
| `ranking.js` | Formulario "¿Guardar en el ranking?", pantalla del top 20 y Turnstile. |
| `apodos.js` | Listas de personajes y adjetivos del apodo. Las comparte con el Worker. |
| `puntaje-maximo.js` | Puntaje máximo creíble por nivel (lo usa el Worker). |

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
| `personajes/candela_llorando.jpeg` | `img/personajes/candela/llorando.webp` (lo mismo, sin caperuza: nivel 0) |
| `personajes/candela_caperuza_violeta.jpeg` | `img/personajes/candela/final.webp` (pantalla "¡Lo lograste!") |
| `personajes/rocanon_abrazo.jpeg` | `img/personajes/rocanon/abrazo.webp` (se abrazan) |
| `personajes/candela_sube_rocanon.jpeg` | `img/personajes/rocanon/subiendo.webp` (Candela se sube) |
| `personajes/candela_rocanon.gif` | `img/personajes/rocanon/con_candela.webp` (se van volando) |
| `personajes/rocanon_animado.gif` | `img/personajes/rocanon/volando.webp` |
| `objetos/flor_acuarela.jpeg` | `jugar/caperucita/img/flor_acuarela.webp` (flor amarilla: el juego le cambia el tono a los pétalos para los 7 colores, ver `FLOR` en `config.js`) |
| `objetos/corazon.jpeg` | `jugar/caperucita/img/corazon.webp` (vidas y corazones del juego) |
| `fondos/fondo_dia.gif`, `fondo_tarde.gif`, `fondo_noche.gif` | `jugar/caperucita/img/fondo_*.webp` + `fondos.json`. Los gifs son un paneo que no cierra en loop: se usa el primer cuadro y al lado el mismo espejado, así se repite sin costura |
| `objetos/flor_lila.jpeg`, `tela_blanca.jpeg` | `jugar/caperucita/img/flor.webp` (flor anterior, de respaldo), `tela.webp` |
| `objetos/pluma_fuego.png` | `jugar/caperucita/img/pluma.webp` (la pluma del final) |
| `objetos/flor_fuego.png` | `jugar/caperucita/img/flor_fuego.webp` |

Si falta algún original, el script lo saltea y deja lo que ya estaba generado (así se puede regenerar una sola imagen). Saltar y caer usan cuadros del sheet de correr. Para cambiar de personaje, alcanza con generar sheets nuevos y editar `PERSONAJE` en `config.js`.

### Probar

```
npm run build
python3 -m http.server -d dist 8000   # o: npx serve dist
```

y abrir `http://localhost:8000/jugar/caperucita/`. (`npm run dev` sirve los archivos, pero no resuelve `index.html` en las carpetas de `public/`: ahí hay que abrir `/jugar/caperucita/index.html`.)

**Modo de prueba:** `/jugar/caperucita/?debug=1` muestra los fps y las cajas de choque y en la consola una prueba del generador en todos los niveles. Teclas: `F` suma 10 flores (o telas); en el tramo final, hace aparecer la pluma enseguida. `K` da la flor de fuego.

## Ranking

Ranking público de *Candela y las flores del arcoíris*: apodo, puntaje y hasta qué nivel llegó. Sin login ni datos personales (lo juegan chicos).

- **En el juego:** al terminar una partida (game over o final) aparece "¿Guardar en el ranking?" con el selector de apodo y el botón Enviar. El botón **🏆 Ranking** de la pantalla de inicio muestra el top 20; el nivel se ve como el color de la caperuza alcanzada (punteada = tutorial, blanca, los siete colores y arcoíris = terminado). Si no hay red, el juego sigue igual y se avisa con un mensaje.
- **Apodos:** no hay texto libre. Se elige un personaje (de Gramonia o un animal), un adjetivo y un número de 10 a 99 (🎲), por ejemplo "Dragón Veloz 42". Las listas están en `public/jugar/caperucita/apodos.js`, que usan el juego y el Worker; el Worker rechaza cualquier apodo que no salga de ahí. Cada palabra tiene que ser una sola palabra, amable e invariable en género.
- **Qué se guarda:** solo juego, apodo, puntaje, nivel y fecha. Nada de IP.

### API (`src/worker.ts`)

| | |
|---|---|
| `GET /api/puntajes?juego=caperucita` | `{ juego, puntajes: [{ posicion, apodo, puntaje, nivel }] }`, los 20 mejores (empate: el más viejo primero). |
| `POST /api/puntajes` | Cuerpo `{ juego, apodo, puntaje, nivel, token }`. Responde `201 { ok, posicion }`. |

`nivel`: 0 = tutorial, 1 a 7 = colores, 8 = tramo final, 9 = terminado. Errores: `{ error, mensaje }` con 400 (datos inválidos), 403 (Turnstile u origen), 405, 413, 415, 422 (puntaje imposible), 429 (demasiados envíos), 500/503.

El Worker solo corre para `/api/*` (`run_worker_first` en `wrangler.jsonc`); el resto del sitio se sirve directo desde los assets, igual que antes.

### Antitrampas (básico)

1. **Límite de envíos:** 5 por minuto por IP, con el binding de rate limiting de Workers (`LIMITE_ENVIOS`). La clave es un hash SHA-256 de la IP con la fecha del día: no se guarda en ningún lado. Es por ubicación de Cloudflare y aproximado; alcanza para frenar el spam.
2. **Cloudflare Turnstile:** el juego lo carga recién al apretar Enviar (modo `interaction-only`: casi siempre no se ve nada). El Worker valida el token con `TURNSTILE_SECRET` y la acción `ranking`.
3. **Puntaje posible para el nivel:** `puntaje-maximo.js`, calculado con `PUNTOS`, `DIFICULTAD`, `PODER` y las metas de `config.js`. Como los puntos se acumulan desde el nivel en que se empezó (puede ser el 0), el máximo del nivel N es la suma de los máximos de los niveles 0 a N (+ `PUNTOS.pluma` si terminó). Para cada nivel k, con `d = DIFICULTAD[k]`, `x2 = PODER.multiplicador` y `H = 4` (holgura):
   - recorrido = `H · meta / (d.flores · d.objetivo / 1000)` (tramo final: `TRAMO_FINAL.distancia · 1.1`)
   - flores objetivo = `meta · PUNTOS.objetivo · x2` (tutorial: telas con `PUNTOS.tela`)
   - otras flores = `H · meta · (1 − d.objetivo) / d.objetivo · PUNTOS.otraFlor · x2` (tramo final: `recorrido · d.flores / 1000 · PUNTOS.otraFlor · x2`)
   - corazones = `recorrido · d.corazon / 220 · (PUNTOS.corazon + bonus)` (bonus `PUNTOS.bonusCorazon · 10` solo en el tramo final; 220 es el tramo más corto del generador)

   Es holgado a propósito: supone que todo vale doble todo el tiempo y que se pierden 3 de cada 4 flores objetivo. Con la configuración actual da 276 (tutorial), 4445 (hasta el rojo), … 35086 (tramo final) y 35586 (terminado). Simulando con el generador real a alguien que agarra todo con todo doble, cada nivel queda entre 58 % y 82 % del máximo. Si se cambia `config.js`, el límite se ajusta solo.
4. **Tipos y rangos:** juego conocido, apodo de las listas, nivel entero de 0 a 9, puntaje entero ≥ 0, cuerpo JSON de menos de 4 KB y `Origin` del propio sitio.

Con `?debug=1`, la tecla F suma puntos: esos puntajes pueden ser rechazados como imposibles.

### Desarrollo local

Wrangler se usa con `npx` (no está en `package.json`).

```
cp .dev.vars.ejemplo .dev.vars                                    # secreto de prueba de Turnstile (siempre aprueba)
npx wrangler d1 migrations apply gramonia-ranking --local        # crea la tabla en la D1 local (.wrangler/)
npm run build                                                     # wrangler dev sirve dist/
npx wrangler dev                                                  # http://localhost:8787/jugar/caperucita/
```

En desarrollo local (localhost, IPs privadas del devcontainer, `*.local`) el juego usa la sitekey de prueba de Turnstile (`RANKING.sitekeyPrueba` en `config.js`), que va con el secreto de prueba de `.dev.vars`: no hace falta configurar nada más. En cualquier otro dominio usa la real. Después de cambiar algo en `public/` hay que volver a correr `npm run build`; los cambios en `src/worker.ts` se recargan solos. Si se cambia `.dev.vars`, reiniciar `wrangler dev`.

### Moderación: borrar una entrada

```
node scripts/ranking.mjs listar --remote          # últimas 50, con su id (sin --remote: la base local)
node scripts/ranking.mjs borrar 123 --remote      # borra la entrada con id 123
```

Es lo mismo que `npx wrangler d1 execute gramonia-ranking --remote --command "DELETE FROM puntajes WHERE id = 123"`. Para buscar por apodo: `--command "SELECT id, apodo, puntaje FROM puntajes WHERE apodo = 'Dragón Veloz 42'"`.

### Puesta en marcha en Cloudflare (una sola vez)

Hace falta tener sesión: `npx wrangler login`, o un token en `.env` (ver `.env.example`) cargado con `set -a; . ./.env; set +a`.

1. **Crear la base D1:**
   ```
   npx wrangler d1 create gramonia-ranking
   ```
   Copiar el `database_id` que devuelve en `wrangler.jsonc`. *(Ya está hecho: la base existe y su id está en `wrangler.jsonc`. Solo hay que repetirlo si se recrea la base.)*
2. **Aplicar la migración en la base real** *(ya aplicada la `0001`; repetir con cada migración nueva)*:
   ```
   npx wrangler d1 migrations apply gramonia-ranking --remote
   ```
3. **Crear el widget de Turnstile:** en el panel de Cloudflare → Turnstile → *Add widget*. Nombre: "Gramonia ranking". Hostnames: todos los dominios donde se juega: `gramonia.com.ar`, `www.gramonia.com.ar` y `gramonia.ivan-knopoff.workers.dev`. Si falta uno, ahí el envío falla. Modo: **Managed** (o Invisible). Copiar la **sitekey** a `RANKING.sitekey` en `public/jugar/caperucita/config.js` (es pública, va en el código).
4. **Cargar el secreto** del widget (no va en el código):
   ```
   npx wrangler secret put TURNSTILE_SECRET
   ```
   y pegar la *secret key* del widget. (También se puede en el panel: Workers → gramonia → Settings → Variables and Secrets.)
5. **Deploy** como siempre (merge a `main`). El rate limiting no necesita nada más: está en `wrangler.jsonc`.

Para probar en producción: jugar, perder, guardar el puntaje y ver que aparece en 🏆 Ranking. Si dice "el ranking está descansando", falta el secreto (503); si dice "no pudimos conectarnos", revisar la sitekey y los hostnames del widget.
