# Gramonia — sitio web

Sitio oficial de Gramonia: cuentos, juegos, mapa y más. Astro estático publicado como Cloudflare Worker en [gramonia.com.ar](https://gramonia.com.ar).

```
npm install
npm run dev     # sitio en desarrollo
npm test        # tests del modelo de los juegos, catálogo, mapa y Worker
npm run build   # valida el catálogo y arma dist/
```

## Juegos web (hechos acá, en `public/jugar/`)

- **Regina y las flores del arcoíris** (`/jugar/caperucita/`): plataformas con scroll automático; el único control es saltar. Instalable, anda sin internet y tiene ranking verificado por el servidor.
- **Taller de limpieza de Keimy** (`/jugar/keimy/`, en desarrollo): juego ASMR para el celu; se limpian objetos del canon con el dedo. Sin ranking, progreso en el navegador.
- **El laberinto de las hormigas** (`/jugar/laberinto-de-hormigas/`, en desarrollo): Tomás cruza laberintos sin que lo vean las hormigas que patrullan. Laberinto infinito y laberinto del día (el mismo para todos, con su ranking diario y para compartir). Instalable y con ranking verificado por el servidor.

Cada juego tiene su `CLAUDE.md` con mecánica y archivos. La base compartida está en `public/jugar/comun/` (ver su README). Un juego nuevo se crea con:

```
node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]
```

## Juegos Android

- **Caminando por Gramonia**: activa el control de pasos y avanza en la historia de cómo Sofía salvó al mundo de Gramonia del misterioso Mututu (buuuuuu). [GitHub](https://github.com/Ivanknop/gramonia-steps/releases).
- **Pintando Gramonia**: acompaña a Gobi, el lobito guardián, en devolver los colores que Mututu se robó. [GitHub](https://github.com/Ivanknop/gramonia-color/releases/latest).
- **Gramonia Focus**: vive los Cuentos de Gramonia completando tareas mientras dejás de usar el teléfono. [GitHub](https://github.com/Ivanknop/gramonia-focus/releases).

## Más documentación

- `CLAUDE.md`: reglas del repo y mapa de carpetas. Las guías por tema están en `.claude/skills/` (juego nuevo, catálogo y mapa, estética, PWA, ranking, Flutter).
- `docs/`: [mapa](docs/mapa.md), [cuentos](docs/cuentos.md), [vista previa y buscadores](docs/vista-previa.md), [privacidad de las apps](docs/privacidad-apps.md).
