# Los quesos de Kiribiki (`/jugar/quesos-de-kiribiki/`)

- **Categoría**: Atrapar · **Zona**: Reino Animal · **Estado**: Próximamente (esqueleto jugable, dibujos provisorios con formas simples)
- **Mecánica**: Caen quesos y mugre (barro, hoja, charco). La canasta de Kiribiki va abajo. Queso = +1; mugre = el queso queda sucio un rato (`SUCIO`) y se pierde una vida; un queso que cae al piso no cuesta nada. Con el tiempo cae más rápido, más seguido y con más mugre. 3 vidas, una más cada 25 quesos.
- **Controles**: dedo apoyado = ir hacia el dedo (`crearMandoHorizontal`); ← → o A D; Espacio empieza; P pausa, M sonido.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/quesos-de-kiribiki.test.mjs`).
- `dibujo.js`: canvas en unidades del mundo. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
