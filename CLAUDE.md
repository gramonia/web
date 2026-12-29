# Gramonia — sitio web (gramonia/web)

Sitio de Gramonia: cuentos (desde Substack), juegos (web y Android), mapa y quiénes somos. Para chicos.
Astro estático en un Cloudflare Worker con assets (`wrangler.jsonc` sirve `./dist`), solo en `gramonia.com.ar` (sin `workers.dev`: ahí Turnstile no anda). `src/worker.ts` atiende solo `/api/*` (ranking). Única base: D1 `gramonia-ranking`; único secreto: `TURNSTILE_SECRET` (en Cloudflare; `.dev.vars` en local). Dominio en NIC Argentina con los DNS delegados a Cloudflare.

## Comandos
- `npm run dev` (astro dev --host, en devcontainer) · `npm run build` (valida el catálogo y arma `dist/`) · `npm test` (`tests/*.test.mjs`, node:test).
- `node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]` · `node scripts/validar-catalogo.mjs` · `node scripts/ranking.mjs listar|borrar <id> [--remote]`.
- `node scripts/empaquetar-itch.mjs <slug>|--todos` (ZIP para itch.io en `itch/`, con el ranking de `plantillas/itch/`; adapta una copia, no toca `public/`).
- `node scripts/mapa.mjs` (mapa de /mapa/ desde los dibujos de `temp/`) · `node scripts/imagenes-og.mjs [tarea]` (imágenes para compartir e íconos) · `scripts/sprites-*.mjs`, `scripts/sonidos-keimy.mjs`, `scripts/musica.mjs <original> <salida.mp3>` (a mano, desde `temp/`; los de audio necesitan ffmpeg).
- CI (cada PR): `npm test`, `npm run build` y el bundle del Worker (`wrangler deploy --dry-run`). Rebuild semanal por Deploy Hook.

## Carpetas
```
src/pages/           inicio, cuentos, juegos (buscador) y juegos/ranking (top por juego), mapa, categorias/[categoria], zonas/[zona], quienes-somos, estetica (muestrario, noindex)
src/data/            juegos.json (catálogo), categorias.json, tags.json, zonas.json, sinonimos.json
src/lib/             catalogo.ts (datos para las páginas), mapa.mjs (zonas del SVG → links)
src/mapa/mapa.svg    zonas del mapa; lo genera scripts/mapa.mjs con la imagen (ver docs/mapa.md)
src/components/      Encabezado, TarjetaJuego, GrillaJuegos, Mapa · src/layouts/Base.astro (meta, OG, noindex)
src/worker.ts        API del ranking
public/jugar/<slug>/ juegos web hechos acá (HTML + módulos ES + canvas, sin build); cada uno con su CLAUDE.md
public/jugar/comun/  base común de los juegos (ver su README.md) y tokens.css, la paleta del sitio y los juegos
public/juegos/<slug>/ builds web descargados (prebuild PENDIENTE, no se versiona)
plantillas/juego/    plantilla de juego nuevo · tests/ · migrations/ (D1) · cuentos/ (copia en Markdown) · docs/
temp/                maestros de dibujos y sonidos: ignorado por git, nunca se sube nada
```

## Reglas que no se rompen
- **URLs publicadas**: no mover ni borrar. `/jugar/caperucita/` y `/jugar/keimy/` son el scope de PWAs instaladas; los juegos van en `public/jugar/<slug>/`, sin subcarpetas: la categoría vive en el catálogo, no en la ruta. Ídem URLs de privacidad ([docs/privacidad-apps.md](docs/privacidad-apps.md)).
- **Modelos con ranking** (Caperucita, Subir al Árbol, Los quesos de Kiribiki y Tomás y el Laberinto del Bosque): reglas, mundo o árbol, física, azar y verificación no cambian de comportamiento; el Worker verifica las partidas del ranking. Skill `ranking`.
- **Guardado de Keimy** (`gramonia_keimy`): formato con `VERSION` y `migrar()`; la partida v1 del test se sigue abriendo. Ver `public/jugar/keimy/CLAUDE.md`.
- **Privacidad del ranking**: chicos, sin login ni datos personales; solo juego, apodo, puntaje, nivel y fecha; sin IP; Turnstile recién al tocar "Enviar". Skill `ranking`.
- **Catálogo**: cada campo de `juegos.json` documentado y validado (`scripts/validar-catalogo.mjs` rechaza lo desconocido). Skill `catalogo-y-mapa`.
- **Juegos nuevos**: siempre con `nuevo-juego.mjs`, nunca boilerplate a mano. Lo compartido va en `comun/`, no se copia. Skill `nuevo-juego`.
- **Diseño**: mobile first (base 360 px, después `min-width`), sin scroll horizontal, el pie siempre al fondo y sin tapar nada; probar celu parado, acostado, tablet y compu. Skill `estetica`.
- **En los juegos**: en el menú un toque no arranca la partida (solo "Jugar" o Espacio); el modelo no usa `Math.random` ni DOM. Skill `trabajar-en-juego`.
- `npm test` y `npm run build` pasan antes de dar algo por terminado.
- Textos en español rioplatense. Imágenes webp (OG en JPG) y con `alt`. Commits chicos en español. Sin dependencias pesadas sin consultar. Comentarios solo para decisiones.

## Para X, usá la skill Y
- Crear un juego web nuevo → `nuevo-juego`.
- Cambiar o iterar un juego existente (mecánica, controles, dibujo, sonido, tests) → `trabajar-en-juego`.
- Campos de `juegos.json`, zonas, sinónimos del buscador, arte del mapa → `catalogo-y-mapa`.
- Colores, tipografías, bordes, botones, HUD, carteles, cualquier tarea visual → `estetica`.
- Instalable y sin internet (manifest, service worker, caché) → `pwa`.
- Música nueva o pesada (convertir a liviana, tocarla en el juego) → `musica`.
- Ranking: partidas con semilla, verificación en el Worker, apodos, moderación → `ranking`.
- Juegos Flutter que llegan por Releases (`plataformas.web`) → `juegos-flutter-web`.
- Cuentos de Substack → [docs/cuentos.md](docs/cuentos.md). Vista previa al compartir y buscadores → [docs/vista-previa.md](docs/vista-previa.md).
