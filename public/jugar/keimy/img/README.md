# Dibujos del Taller de limpieza de Keimy

Mientras un archivo no exista, el juego dibuja una figura provisoria en su lugar. Para cambiarla, alcanza con
poner el WebP (con transparencia) con el nombre exacto de esta lista y volver a publicar: el build anota qué
archivos hay (`recursos.json`) y los suma a la caché sin conexión.

Animaciones: un archivo por cuadro, numerados desde `01` (`trapo_usando_01.webp`, `trapo_usando_02.webp`…).
Donde dice "o cuadros", vale un solo archivo quieto o la serie numerada. Van a 12 cuadros por segundo.

Los dibujos del teclado, las migas, Keimy y las garras salen de los maestros de `temp/objetos/` (no se versionan)
con `node scripts/sprites-keimy.mjs`: no se editan a mano. El script también escribe `../teclado-migas.js`.

Los nombres usan los `id` de `catalogo.js` y `config.js` (por eso algunos van en camelCase: `aguaJabon`).

## personajes/

- `keimy_quieto` y `keimy_saluda` (o cuadros), o un solo `keimy.webp`: Keimy entero, con los pies abajo de todo.
- `garras_01.webp`…: las dos garras en primera persona, abajo de la pantalla (lienzo apaisado, se dibuja a lo ancho).
  Se animan mientras se frota (10 cuadros por segundo, `GARRAS` en `config.js`) y quedan en el primer cuadro si no.
  Con ellas, la herramienta va sola, sin la patita provisoria.
- `garra_izquierda.webp`: si no están las garras, la garra que sostiene el objeto.
- Clientes (o cuadros): `kiribiki`, `papa`, `anita`, `lobo`, `dragones`, `sirenhadas`, `hadas`, `cleo`, `leon`,
  `hadaMadrina`, `gobi`. Si no están, se usa la imagen del sitio (`/img/personajes/…webp`) o una figura.

## objetos/

Cada pieza en dos archivos del **mismo lienzo que el objeto entero** (el tamaño `ancho` × `alto` del objeto en
`catalogo.js`, o un múltiplo), con la pieza en su lugar y el resto transparente:

- `<objeto>_<pieza>.webp`: la pieza limpia.
- `<objeto>_<pieza>_mugre.webp`: su mugre propia. El juego la va borrando según lo que se limpia; donde no hay
  mancha cargada en `catalogo.js`, no se ve.

Una pieza puede pedir otros nombres en `catalogo.js`: `imagen` e `imagenMugre` (mismo lienzo del objeto) o
`dibujo` (solo la pieza, recortada: se estira a lo ancho por el medio y las puntas quedan como están).

Prototipo:

- Teclado (300 × 170): `teclado` (la carcasa con los huecos y el cable), `teclado_mugre` (las migas de queso) y una
  tecla de cada tipo, recortada: `tecla_chica_blanca`, `tecla_chica_color`, `tecla_chica_morada`,
  `tecla_chica_amarilla`, `tecla_media`, `tecla_media_rosada`, `tecla_larga`. Dónde va cada tecla y de qué tipo es:
  `FILAS_DE_TECLAS` en `catalogo.js`.
- Teléfono (180 × 300): `telefono_tapa`, `telefono_pantalla`, `telefono_funda`
- Cajita de música (260 × 220): `cajita_mecanismo`, `cajita_bailarina`, `cajita_tapa`

## herramientas/

El cepillo chico (`cepillo.webp`) sale de `temp/objetos/cepillo.png` con `scripts/sprites-keimy.mjs`. Si una
herramienta tiene dibujo y no tiene `interfaz/herramienta_<id>`, su botón y la tienda usan ese mismo dibujo.

`<herramienta>.webp` (quieta, en la garra derecha) y `<herramienta>_usando` (o cuadros) mientras frota. La punta
que limpia va en el centro de la imagen (64 × 64 del juego).

`dedo`, `trapo`, `cepillo`, `plumero`, `aguaJabon`, `detergente`, `quitamanchas`, `aspiradora`, `cepilloAlfombras`, `pincel`,
`gamuza`, `manguera`, `canonEspuma`, `secadorGoma`, `ceraLustradora`, `mano`

## fondos/

Los de Keimy salen de los maestros de `temp/` con `node scripts/sprites-keimy.mjs` (las medidas que usa el juego
están en `FRENTE`, `ADENTRO` y `ESTANTERIA` de `config.js`):

- `frente.webp` (de `temp/fondo_taller.jpeg`): la pantalla de inicio. Se ve muy ampliado, centrado en la puerta, que
  se abre hacia adentro; el cartel queda adelante. Por la puerta abierta se ve Keimy en el mostrador (un pedazo de
  `adentro`).
- `adentro.webp` (de `temp/taller_desde_adentro.jpeg`): cuando llega un cliente y al cobrar. Keimy y el mostrador ya
  están dibujados; el objeto se apoya en el mostrador.
- `banco.webp` (de `temp/objetos/banco_trabajo.png`): el banco de trabajo, abajo del objeto mientras se limpia.
- `tienda.webp` (de `temp/tienda.jpeg`): la carpa del Lobo, de fondo de la tienda (vertical, se recorta para cubrir).
- `estanteria.webp` (de `temp/estanteria.png`): la estantería vacía. Cada objeto del catálogo tiene su lugar fijo
  (3 por estante) y aparece ahí cuando se entrega limpio.

Sin esos dibujos, quedan las figuras provisorias:

- `taller` (o cuadros): la mesa de trabajo, vertical (360 de ancho, se recorta arriba si sobra).
- `persiana.webp`: la persiana cerrada, del tamaño de la puerta provisoria.
- `mostrador.webp`: el mostrador donde los clientes dejan las cosas.

## efectos/

Partículas (o cuadros, que se reproducen en lo que dura cada una): `polvo`, `migas`, `gotas`, `hilos`, `escamas`,
`burbujas`, `destellos`.

Las migas sueltas también pueden ser dibujos: `miga_1.webp` … `miga_8.webp` (cada partícula elige una; la cantidad
va en `PARTICULAS.dibujosDeMiga`).

## interfaz/

- `herramienta_<herramienta>.webp`: el ícono del botón (cuadrado).
- `frasco.webp` y `frasco_lleno.webp`: el medidor de progreso, vacío y lleno (mismo tamaño; el lleno se recorta desde
  abajo).
