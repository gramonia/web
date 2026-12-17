# Dibujos del Taller de limpieza de Keimy

Mientras un archivo no exista, el juego dibuja una figura provisoria en su lugar. Para cambiarla, alcanza con
poner el PNG (con transparencia) con el nombre exacto de esta lista y volver a publicar: el build anota qué
archivos hay (`recursos.json`) y los suma a la caché sin conexión.

Animaciones: un archivo por cuadro, numerados desde `01` (`trapo_usando_01.png`, `trapo_usando_02.png`…).
Donde dice "o cuadros", vale un solo PNG quieto o la serie numerada. Van a 12 cuadros por segundo.

Los nombres usan los `id` de `catalogo.js` y `config.js` (por eso algunos van en camelCase: `aguaJabon`).

## personajes/

- `keimy_quieto` y `keimy_saluda` (o cuadros), o un solo `keimy.png`: Keimy entero, con los pies abajo de todo.
- `garra_izquierda.png`: la garra que sostiene el objeto en la vista en primera persona.
- Clientes (o cuadros): `kiribiki`, `papa`, `anita`, `lobo`, `dragones`, `sirenhadas`, `hadas`, `cleo`, `leon`,
  `hadaMadrina`, `gobi`. Si no están, se usa la imagen del sitio (`/img/personajes/…webp`) o una figura.

## objetos/

Cada pieza en dos archivos del **mismo lienzo que el objeto entero** (el tamaño `ancho` × `alto` del objeto en
`catalogo.js`, o un múltiplo), con la pieza en su lugar y el resto transparente:

- `<objeto>_<pieza>.png`: la pieza limpia.
- `<objeto>_<pieza>_mugre.png`: su mugre propia. El juego la va borrando según lo que se limpia; donde no hay
  mancha cargada en `catalogo.js`, no se ve.

Prototipo:

- Teclado (300 × 136): `teclado_carcasa`, `teclado_teclas1`, `teclado_teclas2`, `teclado_teclas3`
- Teléfono (180 × 300): `telefono_tapa`, `telefono_pantalla`, `telefono_funda`
- Cajita de música (260 × 220): `cajita_mecanismo`, `cajita_bailarina`, `cajita_tapa`

## herramientas/

`<herramienta>.png` (quieta, en la garra derecha) y `<herramienta>_usando` (o cuadros) mientras frota. La punta
que limpia va en el centro de la imagen (64 × 64 del juego).

`dedo`, `trapo`, `plumero`, `aguaJabon`, `detergente`, `quitamanchas`, `aspiradora`, `cepilloAlfombras`, `pincel`,
`gamuza`, `manguera`, `canonEspuma`, `secadorGoma`, `ceraLustradora`, `mano`

## fondos/

- `taller` (o cuadros): la mesa de trabajo, vertical (360 de ancho, se recorta arriba si sobra).
- `frente` (o cuadros): el frente de la tienda. La puerta va entre x 60 y 300, desde el 20 % del alto + 54 hasta el
  piso (78 % del alto).
- `persiana.png`: la persiana cerrada, del tamaño de la puerta.
- `mostrador.png`: el mostrador donde los clientes dejan las cosas.

## efectos/

Partículas (o cuadros, que se reproducen en lo que dura cada una): `polvo`, `migas`, `gotas`, `hilos`, `escamas`,
`burbujas`, `destellos`.

## interfaz/

- `herramienta_<herramienta>.png`: el ícono del botón (cuadrado).
- `frasco.png` y `frasco_lleno.png`: el medidor de progreso, vacío y lleno (mismo tamaño; el lleno se recorta desde
  abajo).
