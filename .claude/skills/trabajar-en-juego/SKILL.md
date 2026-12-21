---
name: trabajar-en-juego
description: Iterar o cambiar un juego web existente de Gramonia (public/jugar/<slug>/): mecánica, reglas, niveles, controles táctiles, dibujo, sprites, sonido, música, guardado o tests del modelo. Usala siempre que se toque un juego de public/jugar/ (Caperucita, Keimy o los nuevos), aunque no se diga "skill".
---

# Trabajar en un juego

**Leé solo lo del juego**: su `CLAUDE.md`, los archivos de su carpeta que hagan falta y la API de `public/jugar/comun/README.md`. No abras otros juegos para "ver cómo lo hacen": lo reusable ya está en `comun/`. Si algo sirve para más de un juego, va a `comun/` (y se prueban Caperucita y Keimy).

## Cómo está armado un juego
- HTML + módulos ES + canvas 2D, **sin build ni dependencias**. Rutas relativas (`./config.js`, `../comun/…`).
- **Modelo sin DOM** (`reglas.js`, `config.js` y lo que el juego necesite): lo importan los tests en Node y, si hay ranking, el Worker. Nunca `Math.random` en el modelo: azar con semilla (`comun/azar.js`).
- **Dibujo y DOM** en `principal.js`, `dibujo.js`, `index.html`. Pantallas = `<section class="pantalla">` y `mostrar(id)`.
- Constantes ajustables en `config.js`. `?debug=1` activa atajos y expone `window.juego`, sin cambiar reglas.
- Detalles técnicos (canvas, bucle, sonido, assets, tests): [referencia/tecnica.md](referencia/tecnica.md), solo si hacen falta.

## Controles (lecciones que ya costaron)
- Durante la partida toda la pantalla es el botón; **en los menús no**: las pantallas llevan `data-sin-salto` y un botón "▶ Jugar"; Espacio también empieza. `crearBoton` ignora `button, a, [data-sin-salto]`.
- El menú entra entero en 360×640 y en celu acostado (`@media (max-height: 430px)` compacta). Ayudas de teclado solo con `@media (hover: hover) and (pointer: fine)`.
- Si `.boton` tiene `display`, `hidden` pierde: `[hidden] { display: none !important }` (ya está en `comun/juego.css`).

## Reglas de los juegos publicados
- Caperucita, Subir al Árbol, Los quesos de Kiribiki y Tomás y el Laberinto del Bosque: el modelo no cambia de comportamiento (ranking verificado; en el laberinto, ver qué partes en su `CLAUDE.md`). Skill `ranking`.
- Keimy: el formato de la partida guardada no cambia sin subir `VERSION` y migrar. Ver su `CLAUDE.md`.

## Antes de terminar
1. `npm test` (tests del modelo en `tests/<slug>*.test.mjs`) y `npm run build`.
2. Jugarlo: celu parado (360×640 y 412), acostado, tablet y compu. Que el menú entre, que tocar fuera de un botón no arranque y que "Jugar" y Espacio sí.
3. Actualizar el `CLAUDE.md` del juego si cambian mecánica, controles o archivos clave.
