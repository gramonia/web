# Batalla de Caperucitas (`/jugar/batalla-de-caperucitas/`)

- **Categoría**: Batallas · **Zona**: Mares de las Islas Arcoíris · **Estado**: Próximamente (esqueleto jugable, dibujos provisorios con formas simples)
- **Mecánica**: Batalla naval sin hundir: la jugadora abajo, las rivales arriba yendo y viniendo. Se tiran globos de agua; cada globo moja 25 a una rival y a los 100 se va remando a secarse. Las rivales tiran para abajo; cada globo moja 20 a la jugadora y a los 100 termina la partida. Al irse todas empieza otra ronda con una rival más (hasta 6), más rápidas, y la jugadora se seca 30. Puntaje: rivales empapadas.
- **Controles**: dedo apoyado = el barco va hacia el dedo y tira; ← → o A D, Espacio tira (y empieza); P pausa, M sonido.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/batalla-de-caperucitas.test.mjs`).
- `dibujo.js`: canvas en unidades del mundo. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
