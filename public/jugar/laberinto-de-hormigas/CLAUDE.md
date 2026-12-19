# El laberinto de las hormigas (`/jugar/laberinto-de-hormigas/`)

- **Categoría**: Laberintos · **Zona**: Bosque de las Hormigas · **Estado**: Próximamente (esqueleto jugable, dibujos provisorios con formas simples)
- **Mecánica**: Laberintos perfectos generados con semilla (`generarLaberinto`), de 6×6 que crecen una celda por nivel hasta 14×14. Entrada arriba a la izquierda, salida (miga de pan) abajo a la derecha. Hormigas guardianas (una por nivel, hasta 7) van y vienen por un pasillo; nunca cerca de la entrada ni de la salida y tocan el camino a la salida en una celda como mucho, así el laberinto siempre se puede pasar (lo prueban los tests). Cruzarse con una cuesta una vida y se vuelve a la entrada. 3 vidas, una más cada 3 laberintos. Puntaje: laberintos pasados.
- **Controles**: con el dedo apoyado camina hacia el dedo (eje más largo; si hay pared, el otro); flechas o WASD; Espacio empieza; P pausa, M sonido.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/laberinto-de-hormigas.test.mjs`).
- `dibujo.js`: canvas en unidades del mundo. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
