---
name: nuevo-juego
description: Crear un juego web nuevo de Gramonia (public/jugar/<slug>/) con scripts/nuevo-juego.mjs y completar su ficha en el catálogo, zona, imagen para compartir y sitemap. Usala siempre que se pida "un juego nuevo", "agregar un juego", "arrancar el juego X" o el esqueleto de un minijuego, aunque no se diga "skill". Nunca armar el boilerplate a mano.
---

# Juego nuevo

Un juego nuevo **siempre** sale de la plantilla con el script. No copiar archivos de otro juego ni escribir el boilerplate a mano: la base (entrada, sonido, guardado, pantallas, lienzo, bucle, azar) está en `public/jugar/comun/`.

## 1. Crear
```
node scripts/nuevo-juego.mjs <slug> "<Nombre>" <categoria> [zona]
```
- `slug`: minúsculas y guiones; es la ruta `/jugar/<slug>/` y no se cambia después.
- `categoria` y `zona`: tienen que existir en `src/data/categorias.json` y `zonas.json` (si falta una, se agrega antes: skill `catalogo-y-mapa`). Sin zona, va a `gramonia-total`.
- Crea `public/jugar/<slug>/` (plantilla jugable: personaje que salta, puntos, vidas, récord, pantallas de inicio, pausa y fin), `tests/<slug>.test.mjs`, el `CLAUDE.md` del juego y la entrada en `juegos.json` con `estado: "Próximamente"`.

## 2. Completar la ficha (`src/data/juegos.json`)
`descripcion` (una o dos oraciones, para chicos), `tags` y `personajes` (como se escriben en los cuentos: los usa el buscador), `tipo` si conviene otro texto. Validar: `node scripts/validar-catalogo.mjs`.

## 3. Mientras es "Próximamente"
La tarjeta sale sin "Jugar", la página lleva `noindex` y **no** va al sitemap. Se itera la mecánica con la skill `trabajar-en-juego`.

## 4. Al publicarlo
1. `estado` a `"En desarrollo"` o sacarlo; quitar el `<meta name="robots" content="noindex">` del `index.html`.
2. Sumar `${site}/jugar/<slug>/` a `customPages` en `astro.config.mjs`.
3. Portada 256×256 webp en `public/img/juegos/<slug>.webp` (reemplaza `proximamente.webp`).
4. Imagen para compartir: una tarea en `scripts/imagenes-og.mjs` que escriba `public/img/og/<slug>.jpg` (mismo estilo que las demás) y apuntar `og:image` del `index.html` a ella.
5. Si es instalable o tiene ranking: skills `pwa` y `ranking`.
6. Actualizar el `CLAUDE.md` del juego (mecánica, controles, estado).

## Antes de terminar
`npm test`, `npm run build` y probarlo en celu parado (360×640), acostado, tablet y compu: en el menú un toque no arranca, "Jugar" y Espacio sí.
