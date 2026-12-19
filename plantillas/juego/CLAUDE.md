# __NOMBRE__ (`/jugar/__SLUG__/`)

- **Categoría**: __CATEGORIA__ · **Zona**: __ZONA__ · **Estado**: Próximamente (esqueleto de la plantilla)
- **Mecánica**: (por escribir) Hoy es la plantilla: tocar para saltar piedras, 3 vidas, un punto por piedra.
- **Controles**: toque o clic en cualquier lado (salvo botones), Espacio; P pausa, M sonido.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/__SLUG__.test.mjs`).
- `dibujo.js`: canvas en unidades del mundo. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
