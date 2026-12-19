---
name: estetica
description: Estética de Gramonia para el sitio y los juegos: paleta (lilas, contorno marrón, naranja fuego, dorado del Rocanón, arcoíris), tipografías Luckiest Guy y Nunito, bordes dibujados a mano, botones, carteles, HUD, estilo de dibujo, tamaños de sprites, modo oscuro y reglas de diseño mobile first. Usala solo para tareas visuales: estilos, CSS, colores, maquetación, dibujos de canvas, pantallas o componentes nuevos.
---

# Estética

La estética ya existe: se respeta y se extiende, no se reemplaza.

- **Tokens**: `public/jugar/comun/tokens.css` es la única fuente de colores, letras, bordes y sombras, para el sitio (lo importa `Base.astro`) y los juegos (vía `comun/juego.css` o su `estilos.css`). Nunca un hex a mano para un color de la paleta: `var(--oro)` en CSS, `paleta().oro` en el canvas (`comun/estetica.js`).
- **Guía completa**: `docs/estetica.md` (paleta con usos, letras y tamaños, bordes, botones, carteles, HUD, dibujo, sprites, modo oscuro y las decisiones tomadas). Leer solo la sección que haga falta.
- **Muestrario**: `/estetica/` (se arma solo desde `tokens.css`).
- **Token nuevo**: una línea `--nombre: valor; /* uso */` en `tokens.css`; si lo usa el canvas, sumarlo a `COLORES` de `estetica.js`. Corre `tests/estetica.test.mjs`.
- **Modo oscuro**: solo el sitio (`<html class="con-oscuro">`). Los juegos se ven siempre claros.

## Reglas de diseño del sitio
- **Mobile first**: estilos base para el celu (desde 360 px), lo más grande con `@media (min-width: …)`. Nada de corregir con `max-width`.
- Probar en celu parado (360–412 px), celu acostado, tablet y compu, en claro y oscuro.
- **El pie va siempre al fondo** (body en columna con `min-height: 100dvh` y `main` que crece) y **no tapa nada**: nada de `fixed`/`absolute` sobre el contenido.
- **Sin scroll horizontal**: lo que asoma se recorta con `overflow-x: clip`.
- Foco visible en todo lo que se toca. Imágenes con `alt`.

## Lo básico, sin abrir la guía
- Títulos en Luckiest Guy, `--fuego`, con contorno (`-webkit-text-stroke: 1.5px var(--contorno); paint-order: stroke fill`). Textos en Nunito.
- Bordes de 3 px en `--contorno` con `--borde-dibujo` (carteles, tarjetas) o `--borde-boton`; sombras duras sin desenfoque (`--sombra-boton`, `--sombra-cartel`).
- Botón principal dorado con texto marrón (`.boton`); el secundario, blanco (`.boton.claro`).
- En el sitio, bordes y sombras con `--borde` (se aclara en modo oscuro). El foco es una sola regla con `--foco`: no escribir reglas de foco sueltas.
- Los colores de un dibujo (objetos, fondos) no van a tokens aunque coincidan; el desenfoque solo en dibujos recortados.
