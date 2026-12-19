# Gramonia — sitio web (gramonia/web)

Sitio oficial de Gramonia: cuentos, juegos (web y Android), galería y quiénes somos.
Estático, publicado como Cloudflare Worker con assets (plan gratis): `wrangler.jsonc` sirve `./dist`, solo en `gramonia.com.ar` (la dirección `workers.dev` está desactivada: ahí Turnstile no funciona). Un Worker chico (`src/worker.ts`) atiende solo `/api/*` (ranking de los juegos).
Dominio: `gramonia.com.ar` (registrado en NIC Argentina; NIC solo permite delegar DNS, así que los DNS están delegados a Cloudflare).

## Stack
- Astro (template minimal), sin framework de UI salvo que haga falta.
- `npm run build` corre Astro → salida en `dist/`. Antes valida el catálogo (`scripts/validar-catalogo.mjs`): si `juegos.json` no es válido, el build falla. El prebuild que descarga los juegos web está **pendiente (no implementado)**: todavía no hay ningún juego con `plataformas.web`.
- `npm run dev` usa `astro dev --host` (se trabaja dentro de un devcontainer).
- `npm test` corre los tests del modelo de los juegos (`tests/`, con `node:test`, sin dependencias): reglas, verificación de partidas, generador del mundo, tope de puntaje, apodos, validez del catálogo, el mapa y que el Worker cargue (sus imports de `public/jugar/`). En CI también se arma el bundle del Worker con `wrangler deploy --dry-run`. No testean el dibujo ni las imágenes. Corren en cada PR (`.github/workflows/tests.yml`) junto con el build.
- Sin servidor propio ni secretos en el código. La única base es D1 `gramonia-ranking` (ranking); el único secreto, `TURNSTILE_SECRET`, vive en Cloudflare (`.dev.vars` en local, no se versiona).

## Estructura
```
src/
  pages/
    index.astro            # Inicio
    cuentos.astro          # Lista de cuentos (desde el RSS de Substack)
    juegos.astro           # Catálogo de juegos (generado desde juegos.json), con buscador y chips
    mapa.astro             # Mapa de Gramonia con zonas cliqueables (ver docs/mapa.md)
    categorias/[categoria].astro  # Juegos de una categoría (solo las que tienen juegos)
    zonas/[zona].astro     # Una zona y sus juegos (todas; las vacías van con noindex y fuera del sitemap)
    galeria.astro          # Galería de imágenes principales
    quienes-somos.astro
    privacidad/            # PENDIENTE (no existe todavía): políticas de privacidad de las apps (ES y /en)
  data/
    juegos.json            # Catálogo de juegos (fuente única de verdad)
    categorias.json        # Lista cerrada de categorías (slug, nombre)
    tags.json              # Lista cerrada de tags (slug, nombre)
    zonas.json             # Zonas del mapa de Gramonia (slug, nombre, descripcion, idMapa)
    sinonimos.json         # Diccionario del buscador de /juegos/ (palabra → términos) y palabras que ignora
  lib/catalogo.ts          # Lee el catálogo y arma lo que usan las páginas (por categoría, por zona, texto para buscar)
  lib/mapa.mjs             # Envuelve en links las zonas del dibujo del mapa
  mapa/mapa.svg            # Dibujo del mapa. Se reemplaza sin tocar la lógica: ver docs/mapa.md
  layouts/
  components/              # Encabezado, TarjetaJuego, GrillaJuegos, Mapa
  worker.ts                # Worker: /api/* (ranking) y el resto a los assets (binding ASSETS)
public/
  img/                     # Imágenes del sitio y portadas
  img/og/                  # Imágenes para compartir (1200×630, JPG). Las genera scripts/imagenes-og.mjs
  robots.txt               # Todo permitido menos /api/; apunta al sitemap
  juegos/<slug>/           # Builds web descargados en el prebuild (pendiente). NO se versionan (.gitignore)
  jugar/<slug>/            # Juegos web hechos acá (HTML + JS, sin build). Sí se versionan. Ver README.md
  jugar/comun/             # Base común de los juegos (entrada, sonido, guardado, pantallas, lienzo, bucle, azar, ranking, sw). Ver su README.md
  img/juegos/proximamente.webp  # Portada provisoria de los juegos nuevos
docs/                      # mapa.md: cómo cambiar el arte del mapa
plantillas/juego/          # Plantilla de juego nuevo (la copia scripts/nuevo-juego.mjs); plantillas/juego.test.mjs, su test
tests/                     # Tests del modelo de los juegos (npm test). jugadores.mjs simula partidas y vuelos
migrations/                # Esquema de la D1 gramonia-ranking (wrangler d1 migrations): puntajes y partidas
cuentos/                   # Copia en Markdown de cada cuento de Substack (frontmatter: titulo, subtitulo, resumen, fecha, slug, url, autores, portada)
scripts/
  descargar-juegos.mjs     # PENDIENTE (no implementado): prebuild que baja y descomprime los builds web de los Releases
  nuevo-juego.mjs          # `node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]`: juego nuevo desde la plantilla, con su test y su entrada "Próximamente"
  validar-catalogo.mjs     # Valida juegos.json contra categorias, tags y zonas (integración del build y npm test; también `node scripts/validar-catalogo.mjs`)
  sprites-caperucita.mjs   # Genera los sprites del juego Caperucita a partir del arte original
  sprites-keimy.mjs        # Genera los dibujos de Keimy (teclado, teclas, vajilla, teléfono antiguo, Keimy, garrita, fondos) desde temp/ (a mano)
  sonidos-keimy.mjs        # Recorta y pasa a mp3 los sonidos grabados de temp/sonidos/ (a mano; necesita ffmpeg)
  imagenes-og.mjs          # Genera las imágenes de public/img/og/ y los íconos de los juegos instalables (a mano; se pueden nombrar tareas: `node scripts/imagenes-og.mjs keimy`)
  pwa-juegos.mjs           # Integración de Astro: completa versión y archivos del sw.js de cada juego instalable (y el recursos.json de Keimy) en el build
  ranking.mjs              # Moderación del ranking: listar y borrar entradas (wrangler d1 execute)
.github/workflows/
  rebuild-semanal.yml      # Llama al Deploy Hook de Cloudflare (secreto CF_DEPLOY_HOOK)
```

## Formato de src/data/juegos.json
Array de juegos. Cada juego lleva solo las plataformas que tiene:
```json
{
  "nombre": "Gramonia a Color",
  "slug": "color",
  "descripcion": "Texto corto para la tarjeta.",
  "portada": "/img/juegos/color.webp",
  "plataformas": {
    "web": "https://github.com/gramonia/color/releases/latest/download/web.zip",
    "playStore": "https://play.google.com/store/apps/details?id=...",
    "apk": [
      { "etiqueta": "Descargar APK", "url": "https://github.com/gramonia/color/releases/latest/download/gramonia-color.apk" }
    ]
  }
}
```
- `slug`: minúsculas, sin espacios. Define la ruta del juego web: `/juegos/<slug>/`.
- `tipo` (opcional, string): qué clase de juego es, en pocas palabras ("Pintar por números"). Va arriba del nombre en la tarjeta.
- `requisitos` (opcional, string): requisitos para jugar ("Android 7 o más"). Va al pie de la tarjeta.
- `estado` (opcional, string): aviso destacado al lado del tipo ("En desarrollo").
- `categoria` (obligatorio, string): un `slug` de `src/data/categorias.json` (lista cerrada: `correr`, `escalada`, `atrapar`, `laberinto`, `batalla`, `limpiar`, `pintar`, `caminar`, `concentracion`). Es la clasificación para filtrar y buscar; `tipo` sigue siendo el texto libre de la tarjeta. Para sumar una categoría, agregarla a esa lista.
- `tags` (obligatorio, lista, puede ir vacía): slugs de `src/data/tags.json` (lista cerrada), sin repetir. Para sumar un tag, agregarlo a esa lista.
- `zona` (obligatorio, string): un `slug` de `src/data/zonas.json`, la zona del mapa donde aparece el juego.
- `personajes` (obligatorio, lista, puede ir vacía): nombres de los personajes que aparecen, como se escriben en los cuentos. Los usa el buscador.
- `plataformas.web` (opcional, string): URL de un zip con el build web. Un solo build por juego.
- `plataformas.local` (opcional, string): ruta de un juego web que vive en este repo (`public/jugar/<slug>/`), por ejemplo `/jugar/caperucita/`. Muestra el botón "Jugar" sin pasar por el prebuild.
- `plataformas.pwa` (opcional, string): ruta del `manifest.webmanifest` de un juego web instalable (va junto con `local`). En el celular muestra el botón "Descargar", que instala el juego; si el navegador no lo permite (iPhone, Firefox), explica cómo agregarlo a inicio. Solo se enlaza el manifest del primero que lo tenga.
- `plataformas.playStore` (opcional, string): link a la ficha de Google Play.
- `plataformas.apk` (opcional, lista): uno o más APK descargables, cada uno con `etiqueta` (texto del botón) y `url`. Sirve para variantes (versiones, arquitecturas, demo/completo).
- Dos juegos que salen del mismo Release son dos entradas distintas, cada una apuntando a su archivo.
- Preferir links `releases/latest/download/<archivo>` con nombre de archivo fijo: así no hay que tocar el JSON en cada versión. Requiere repos públicos.
- La página de juegos muestra un botón por plataforma presente: "Jugar" (web o local), "Descargar" (pwa, solo en celular), "Google Play", y uno por cada APK.
- No inventar campos sin actualizar este archivo. `scripts/validar-catalogo.mjs` rechaza cualquier campo que no conozca: un campo nuevo se suma ahí y acá.

### Buscador de /juegos/
JS propio, sin dependencias. Busca en nombre, descripción, tipo, requisitos, categoría, tags, personajes y zona, sin importar tildes ni mayúsculas. Cada palabra tiene que aparecer (o alguno de sus sinónimos). `src/data/sinonimos.json` tiene `sinonimos` (palabra en singular → términos que también busca; los plurales se resuelven solos) e `ignorar` (palabras que no cuentan, como "quiero" o "jugar"). La búsqueda queda en la dirección (`?q=…&categoria=…&tags=…`). Sin JS se ve el catálogo completo y los links a cada categoría.
Un juego con `estado: "Próximamente"` se lista sin botón "Jugar" (ni "Descargar" ni APK).

### `src/data/zonas.json`
Lista de zonas: `slug`, `nombre`, `descripcion` (una o dos oraciones) e `idMapa` (el id del elemento en el SVG del mapa, único). El `idMapa` es el contrato entre el catálogo y el dibujo del mapa.

## Juegos web: cómo llegan al sitio
1. En el repo del juego se compila con:
   ```
   flutter build web --release --no-web-resources-cdn --base-href /juegos/<slug>/
   ```
   El `<slug>` tiene que coincidir con el de `juegos.json`, con barra al principio y al final. Sin esto el juego carga en blanco.
2. Se comprime el contenido de `build/web/` (los archivos en la raíz del zip, sin carpeta contenedora) como `web.zip` y se sube al Release del juego.
3. **Pendiente (no implementado).** En el build del sitio, `scripts/descargar-juegos.mjs` haría esto:
   - lee `juegos.json`, baja cada `plataformas.web` y lo descomprime en `public/juegos/<slug>/`;
   - si una descarga falla, avisa por consola y sigue (no rompe el build); ese juego se muestra sin el botón "Jugar";
   - borra `public/juegos/` antes de empezar para no dejar builds viejos.
4. Para publicar una versión nueva de un juego: nuevo Release en su repo + redeploy del sitio (Deploy Hook o a mano).

## Cuentos (Substack)
- Substack es la plataforma principal; el sitio solo lista y enlaza.
- La página Cuentos lee `https://<substack>.substack.com/feed` en build con `rss-parser`.
- Hasta la Fase 2, la página Cuentos arma las tarjetas desde `cuentos/*.md` (miniatura de la portada, título, `resumen`, link al post). Un cuento nuevo en Substack no aparece hasta regenerar esa carpeta.
- Si el feed falla (red, timeout, XML roto), el build NO debe romperse: se muestra un mensaje y un link a Substack.
- El refresco es por Deploy Hook (GitHub Action semanal o a mano).

## Privacidad de apps
- La política de gramonia-color vive hoy en `ivanknop.github.io/gramonia-color/privacidad/` (y `/en`) y está cargada en Play Console.
- Debe publicarse aquí con el mismo contenido antes de cambiar el link en Play Console y mudar el repo. **Pendiente**: `src/pages/privacidad/` todavía no existe (es una tarea aparte).
- No borrar ni mover URLs de privacidad ya publicadas sin avisar.

## Taller de limpieza de Keimy
- Juego web en `public/jugar/keimy/`, en desarrollo, sin ranking ni servidor: todo el progreso en `localStorage` (`gramonia_keimy`, con `version`). Al cambiar el formato, subir `VERSION` en `partida.js` y leer las versiones viejas en `migrar()` con `>=`; la partida v1 de `tests/keimy-guardado.test.mjs` se tiene que seguir abriendo igual.
- Tabla de mugres y herramientas, precios, pagos, `CELDA` y `REINGRESO_MS` en `config.js`; objetos y clientes en `catalogo.js`. No cambiar las piezas o manchas de un objeto sin pensar en los encargos guardados (si no coinciden, el encargo vuelve a empezar sucio).
- Dibujos y sonidos: los nombres que busca el juego están en `img/README.md` y `sonidos/README.md` (webp). Los maestros van en `temp/` (ignorado por git: no se sube nada de ahí) y se pasan con `scripts/sprites-keimy.mjs` (se pueden nombrar pasos: `node scripts/sprites-keimy.mjs vajilla`); `teclado-migas.js`, `vajilla-manchas.js` y `telefono-antiguo.js` los escribe ese script. Los sonidos grabados (`temp/sonidos/*.m4a`) se pasan con `scripts/sonidos-keimy.mjs`.

## Privacidad del ranking (juegos web)
- Lo usan chicos: sin login ni datos personales.
- Se guarda solo: juego, apodo, puntaje, nivel y fecha (tabla `puntajes`). Ni IP, ni navegador, ni identificadores.
- Apodo libre con reglas (`public/jugar/comun/apodos.js` → `validarApodo`): 3 a 20 caracteres, solo letras latinas y espacios, sin números (así no se confunde con el puntaje ni entran teléfonos o años), y filtro de palabras feas y de redes/contacto (`palabras-prohibidas.js`). El juego avisa mientras se escribe; el Worker decide. El formulario pide no poner el nombre real. Si se escapa una palabra, agregarla a las listas y borrar la entrada.
- Partidas (tabla `partidas`): id al azar, semilla, hora de inicio y si se usó. Nada de quien juega. Se borran al día siguiente.
- El puntaje no lo manda el juego: el Worker repite la partida con la semilla y los eventos anotados (`verificar-partida.js`) y guarda el que calcula él.
- El límite de envíos usa un hash de la IP con la fecha del día, solo en memoria del rate limiter de Cloudflare.
- Turnstile se carga recién cuando alguien aprieta "Enviar", no antes.
- Para borrar una entrada: `node scripts/ranking.mjs listar --remote` y `node scripts/ranking.mjs borrar <id> --remote`.

## Diseño
- Mobile first: los estilos base son los del celular (desde 360 px de ancho) y las pantallas más grandes se agregan con `@media (min-width: …)`. No escribir estilos de escritorio para después corregirlos con `max-width`.
- Probar cada cambio visual en celular parado (360–412 px), celular acostado, tablet y escritorio.
- El pie de página va siempre al fondo: en las páginas cortas queda pegado abajo de la pantalla (body en columna con `min-height: 100dvh` y `main` que crece), y en las largas, después de todo el contenido.
- El pie nunca tapa ni recorta nada del contenido: nada de `position: fixed`/`absolute` sobre el contenido ni imágenes cortadas por el pie. Entre el último elemento y el pie queda aire.
- Sin scroll horizontal: lo decorativo que sobresale (personajes que asoman) se recorta con `overflow-x: clip` en su contenedor.

## Vista previa, buscadores y juego instalable
- `site` está en `astro.config.mjs`; `Base.astro` arma canonical, Open Graph y Twitter con URLs absolutas.
- Cada página pasa su imagen con la prop `imagen` (`{ ruta, alt }`) de `Base.astro`: JPG o PNG de 1200×630 en `public/img/og/` (no webp: WhatsApp no siempre lo muestra).
- Los juegos Caperucita y Keimy son PWA (`manifest.webmanifest`, `sw.js`, `sin-conexion.js`). Caperucita se instala con "Descargar" en /juegos/; Keimy todavía no tiene ese botón (sin `plataformas.pwa`, porque /juegos/ enlaza un solo manifest) y se instala desde el navegador. En el menú de cada juego un toque no arranca la partida: solo el botón "Jugar" (o Espacio). El service worker nunca guarda `/api/` ni Turnstile. La versión de la caché la pone el build: no se toca a mano. Ver README.

## Convenciones
- Textos del sitio en español rioplatense.
- Imágenes optimizadas (webp cuando se pueda) y con `alt`.
- Commits chicos y descriptivos, en español.
- No agregar dependencias pesadas sin consultar.