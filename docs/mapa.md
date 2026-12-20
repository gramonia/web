# Mapa de Gramonia: cómo cambiar el dibujo

El mapa de `/mapa/` es un SVG: `src/mapa/mapa.svg`, con la imagen `public/img/mapa/mapa.webp` de fondo y las zonas como formas transparentes encima. La lógica (links, cartel, cantidad de juegos, accesibilidad) vive en `src/components/Mapa.astro` y `src/lib/mapa.mjs`, y no se toca.

## Cómo se arma hoy: `scripts/mapa.mjs`

Los dos archivos los genera `node scripts/mapa.mjs` a partir de los dibujos de `temp/` (no se versionan):

- `mapa_total.jpeg`: el mapa completo (mar, Islas Arcoíris, Isla Negra y la isla principal).
- `montania.png`, `bosque.png`, `arbol.png`, `aldea.png` y `ciudad.png`: los pedazos de la isla principal, con fondo transparente. El script los ubica sobre su lugar del mapa (`PEDAZOS`: posición y ancho de lo pintado) y los pega en ese orden (el árbol sobre el bosque, que tiene un hueco para él).
- La forma que se toca de cada pedazo sale del contorno de su transparencia. La isla principal (Toda Gramonia) sale de separar la tierra del mar por color. La Isla Negra va a mano (`ISLA_NEGRA`). El mar es todo lo demás, con agujeros donde están las islas.

Pedazo → zona: montaña → Montaña Dragón, bosque → Bosque de las Hormigas, árbol → Árbol Mágico, aldea → Reino Animal, ciudad → La Ciudad. Para mover o agrandar un pedazo se cambia `PEDAZOS` y se vuelve a correr el script. El `mapa.svg` no se edita a mano.

## El contrato: los `idMapa`

Cada zona de `src/data/zonas.json` tiene un `idMapa` (por ejemplo `zona-reino-animal`). En el SVG tiene que haber **un elemento con ese `id`**, que es la forma que se toca para entrar a la zona. El build lo envuelve en un `<a href="/zonas/<slug>/">` con el nombre y la cantidad de juegos.

Reglas para ese elemento:

- Tiene que ser **un solo elemento autocerrado**: `<path … />`, `<rect … />`, `<circle … />`, `<ellipse … />` o `<polygon … />`. No sirve un `<g id="zona-…">` con cosas adentro.
- El atributo se escribe `id="zona-…"`, con comillas dobles.
- Si falta el id de alguna zona, **el build falla** y `npm test` (`tests/mapa.test.mjs`) dice cuál falta.
- Lo que se dibuja después en el archivo queda arriba. Una zona chica tiene que ir después de la grande que la contiene (por ejemplo, `zona-arbol-magico` después de `zona-gramonia-total`).

## Si se cambia el dibujo a mano

Lo más simple es que el SVG tenga la imagen de fondo y, arriba, las formas de las zonas transparentes:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
  <image href="/img/mapa/gramonia.webp" width="800" height="1000"/>
  <path id="zona-gramonia-total" d="…" fill="transparent"/>
  <path id="zona-reino-animal" d="…" fill="transparent"/>
  …
</svg>
```

- Usá `fill="transparent"`, no `fill="none"`: con `none` la forma no recibe toques.
- Las formas se pueden trazar en Inkscape o Figma sobre la imagen. Al exportar, revisá que los `id` hayan quedado bien y que cada zona sea un `<path>` suelto.
- La imagen va en `public/img/mapa/` en webp. Para que no pese de más, que no pase de 1600 px de ancho.

## Decoración

Todo lo que no es zona (nombres, árboles, olas) va con `pointer-events="none"` (en el elemento o en un `<g>` que lo envuelva). Así el toque llega a la zona que está abajo.

## Cómo se ve al tocar

Al pasar el mouse o tocar una zona, su forma se cubre con un velo claro y le aparece un contorno dorado. Eso lo maneja `Mapa.astro`, que pisa el `fill` y el `stroke` de la forma de la zona.

## Zonas nuevas

1. Agregá la zona a `src/data/zonas.json` (`slug`, `nombre`, `descripcion`, `idMapa`).
2. Dibujá su forma en `src/mapa/mapa.svg` con ese `id`.
3. `npm test` y `npm run build`.

Las zonas sin juegos tienen página, pero con `noindex` y fuera del sitemap hasta que tengan alguno.
