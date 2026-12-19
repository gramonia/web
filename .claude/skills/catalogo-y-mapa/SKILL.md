---
name: catalogo-y-mapa
description: Catálogo de juegos de Gramonia y su navegación: campos de src/data/juegos.json, categorías, tags, zonas (zonas.json), sinónimos del buscador de /juegos/, páginas de categoría y de zona, validación del catálogo y cómo cambiar el arte del mapa (src/mapa/mapa.svg). Usala para sumar o editar un juego en el catálogo, una categoría, un tag, una zona, un sinónimo o el dibujo del mapa.
---

# Catálogo y mapa

## Archivos
- `src/data/juegos.json`: catálogo, fuente única. Campos y reglas: [referencia/juegos-json.md](referencia/juegos-json.md).
- `src/data/categorias.json` y `tags.json`: listas cerradas `{ slug, nombre }`. Para sumar una, se agrega ahí.
- `src/data/zonas.json`: `{ slug, nombre, descripcion, idMapa }`. `idMapa` es el id del elemento en el SVG del mapa.
- `src/data/sinonimos.json`: `sinonimos` (palabra en singular → términos que también busca; los plurales se resuelven solos) e `ignorar` (palabras que no cuentan: "quiero", "jugar"…).
- `src/lib/catalogo.ts`: lo que usan las páginas (por categoría, por zona, texto para buscar, `esProximamente`).

## Validar
`node scripts/validar-catalogo.mjs` (también corre en `npm test` y en el build: si falla, el build se corta). Rechaza campos desconocidos: **un campo nuevo se suma al validador y a la referencia**, nunca solo al JSON.

## Páginas
- `/juegos/`: catálogo con buscador (JS propio; busca en nombre, descripción, tipo, requisitos, categoría, tags, personajes y zona, sin tildes; cada palabra o un sinónimo tiene que aparecer). La búsqueda queda en `?q=…&categoria=…&tags=…`. Sin JS: catálogo completo y links a cada categoría.
- `/categorias/<categoria>/`: solo las categorías con juegos (no `/juegos/<categoria>/`: ahí van los builds descargados).
- `/zonas/<zona>/`: todas; las que no tienen juegos llevan `noindex` y quedan fuera del sitemap.
- `/mapa/`: el SVG con cada zona como link, cartel con nombre y cantidad (en el celu, primer toque muestra, segundo entra).

## Cambiar el arte del mapa
Solo se reemplaza `src/mapa/mapa.svg`: cada zona es un elemento autocerrado con `id="<idMapa>"`. Todo el detalle (imagen de fondo, `fill="transparent"`, decoración con `pointer-events="none"`, orden): `docs/mapa.md`. `tests/mapa.test.mjs` avisa si falta una zona.

## Zona nueva
1. Agregarla a `zonas.json`. 2. Dibujar su forma en `mapa.svg` con ese `id`. 3. `npm test` y `npm run build`.
