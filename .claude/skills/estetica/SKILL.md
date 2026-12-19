---
name: estetica
description: Estética de Gramonia para el sitio y los juegos: paleta (lilas, contorno marrón, naranja fuego, dorado del Rocanón), tipografías Luckiest Guy y Nunito, bordes dibujados a mano, botones, carteles, HUD, estilo de dibujo, modo oscuro y reglas de diseño mobile first. Usala solo para tareas visuales: estilos, CSS, colores, maquetación, dibujos de canvas, pantallas o componentes nuevos.
---

# Estética

La estética ya existe: se respeta y se extiende, no se reemplaza. Fuente de verdad: `src/styles/global.css` (sitio) y `public/jugar/comun/juego.css` (juegos). La guía completa va en `docs/estetica.md` (se escribe en la fase 5 de la reestructuración; si no existe todavía, mirar esos dos CSS).

## Reglas de diseño del sitio
- **Mobile first**: los estilos base son los del celular (desde 360 px) y lo más grande se agrega con `@media (min-width: …)`. Nada de estilos de escritorio corregidos con `max-width`.
- Probar cada cambio en celu parado (360–412 px), celu acostado, tablet y compu.
- **El pie va siempre al fondo**: en páginas cortas pegado abajo (body en columna con `min-height: 100dvh` y `main` que crece); en las largas, después del contenido.
- **El pie no tapa ni recorta nada**: nada de `position: fixed`/`absolute` sobre el contenido. Entre el último elemento y el pie queda aire.
- **Sin scroll horizontal**: lo decorativo que sobresale (personajes que asoman) se recorta con `overflow-x: clip` en su contenedor.
- Foco visible en todo lo que se toca (contorno dorado). Textos con `alt` y etiquetas.

## Lo básico de la paleta y la forma
- Fondos lilas (`--papel`, `--pasto`) con estrellas que son plumas del Rocanón (`--estrellas`). Contorno marrón `#3b2a14` en dibujos, bordes y sombras duras (`box-shadow: 0 4–6px 0`).
- Naranja fuego `#e8572a` para títulos; dorado `#f6b73c` para botones principales; lila `#8a5cb5` para subtítulos.
- Títulos en Luckiest Guy con contorno (`-webkit-text-stroke` + `paint-order`); textos en Nunito 700/800.
- Bordes "dibujados a mano": `--borde-dibujo` y `--borde-boton` (esquinas desparejas). Tarjetas como figuritas apenas inclinadas.
