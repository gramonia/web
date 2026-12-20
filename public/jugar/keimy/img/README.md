# Dibujos del Taller de limpieza de Keimy

Mientras un archivo no exista, el juego dibuja una figura provisoria en su lugar. Para cambiarla, alcanza con
poner el WebP (con transparencia) con el nombre exacto de esta lista y volver a publicar: el build anota qué
archivos hay (`recursos.json`) y los suma a la caché sin conexión.

Animaciones: un archivo por cuadro, numerados desde `01` (`trapo_usando_01.webp`, `trapo_usando_02.webp`…).
Donde dice "o cuadros", vale un solo archivo quieto o la serie numerada. Van a 12 cuadros por segundo.

Los dibujos del teclado, las migas, Keimy y la garrita salen de los maestros de `temp/objetos/` (no se versionan)
con `node scripts/sprites-keimy.mjs`: no se editan a mano. El script también escribe `../teclado-migas.js`.

Los nombres usan los `id` de `catalogo.js` y `config.js` (por eso algunos van en camelCase: `aguaJabon`).

## personajes/

- `keimy_quieto` y `keimy_saluda` (o cuadros), o un solo `keimy.webp`: Keimy entero, con los pies abajo de todo.
- `garrita.webp`: la garrita de Keimy, que hace de cursor (sigue al dedo o al mouse) y sostiene la herramienta
  elegida o la pieza que se arrastra. Sale de la capa de `temp/garrita.psd` con
  `node scripts/sprites-keimy.mjs garrita`. Medidas y dónde está la punta de la uña: `GARRITA` en `config.js`.
- `enanitos.webp` (de `temp/enanos_violetas.jpeg`): los enanitos violetas, parados en su tienda. Su cara, recortada,
  va en `interfaz/boton_tienda.webp` (el botón redondo de arriba).
- `pasteleros.webp` (de `temp/animales.jpeg`): el Oso, la Jirafa y el Alce, que traen el set de platos. Los dos salen
  con `node scripts/sprites-keimy.mjs personajes`.
- Clientes (o cuadros): `kiribiki`, `papa`, `anita`, `lobo`, `dragones`, `sirenhadas`, `hadas`, `cleo`, `leon`,
  `hadaMadrina`, `gobi`. Si no están, se usa la imagen del sitio (`/img/personajes/…webp`) o una figura.

## objetos/

Cada pieza en dos archivos del **mismo lienzo que el objeto entero** (el tamaño `ancho` × `alto` del objeto en
`catalogo.js`, o un múltiplo), con la pieza en su lugar y el resto transparente:

- `<objeto>_<pieza>.webp`: la pieza limpia.
- `<objeto>_<pieza>_mugre.webp`: su mugre propia. El juego la va borrando según lo que se limpia; donde no hay
  mancha cargada en `catalogo.js`, no se ve.

Una pieza puede pedir otros nombres en `catalogo.js`: `imagen` e `imagenMugre` (mismo lienzo del objeto) o
`dibujo` (solo la pieza, recortada: se estira a lo ancho por el medio y las puntas quedan como están). Con
`dibujoEntero`, el `dibujo` y su `dibujoMugre` se dibujan enteros en la caja de la pieza (la vajilla).

Si un objeto tiene `dibujos` en `catalogo.js`, sus archivos usan ese prefijo en vez del `id` (el teléfono:
`celular_*`).

Piezas rotas: `<prefijo>_<pieza>_rota.webp` (mismo lienzo), mientras la pieza tenga arreglos pendientes. Sin ese
dibujo, lo que se reemplaza se ve rajado y los tornillos flojos con un aro rojo; lo despegado o sin cuerda no se nota
desde afuera. Mientras no hay dibujo, las piezas con `etiqueta` muestran su nombre encima.

Prototipo:

- Teclado (300 × 170): `teclado` (la carcasa con los huecos y el cable), `teclado_mugre` (las migas de queso) y una
  tecla de cada tipo, recortada: `tecla_chica_blanca`, `tecla_chica_color`, `tecla_chica_morada`,
  `tecla_chica_amarilla`, `tecla_media`, `tecla_media_rosada`, `tecla_larga`. Dónde va cada tecla y de qué tipo es:
  `FILAS_DE_TECLAS` en `catalogo.js`.
- Celular de Papá (180 × 300): `celular_tapa`, `celular_pantalla` (y `celular_pantalla_rota`), `celular_funda`,
  `celular_tornillo1` … `celular_tornillo4`. Al quedar reluciente la pantalla se prende (la dibuja el juego).
- Cajita de música (260 × 220): `cajita_mecanismo` (con la llave en `LLAVE` de `catalogo.js`), `cajita_bailarina`,
  `cajita_tapa`. Al quedar reluciente la tapa se abre y la bailarina gira.
- Caperuza de Gobi (240 × 260): `caperuza_tela`. El desteñido es un gris que pone el juego encima.
- Vajilla vieja (320 × 200): salen de los maestros de `temp/objetos/cubiertos/` con
  `node scripts/sprites-keimy.mjs vajilla` (pares limpio/gastado u oxidado alineados; el óxido es la diferencia entre
  los dos). Cada pieza recortada y sin fondo: `platos_<pieza>.webp` y `platos_<pieza>_mugre.webp` (`plato`, `tenedor`,
  `cuchillo`, `cuchara`, `cucharon`, `cucharita`). La pila oxidada que traen los clientes y la pila limpia las arma el
  juego con las piezas. `platos_bandeja` (de `bandeja_vajilla.jpeg`): el juego terminado, con el que se van y el que
  queda en la estantería. Lo opaco que aparece al sacar el óxido es un velo que pone el juego. El script también
  escribe `../vajilla-manchas.js`, con dónde está el óxido de cada pieza.
- Teléfono antiguo de Papá (300 × 248): salen de los maestros de `temp/objetos/telefono/` con
  `node scripts/sprites-keimy.mjs telefonoAntiguo`. Armado: `telefonoAntiguo` (sano), `telefonoAntiguo_rota` y
  `telefonoAntiguo_mugre` (la diferencia entre el sucio y el roto). Cada pieza armada, en el lienzo entero:
  `telefonoAntiguo_<pieza>` y `_rota` (`carcasa`, `disco`, `auricular`, `cable`); suelta, recortada:
  `telefonoAntiguo_<pieza>_suelta` y `_suelta_rota`, más los pedacitos que se ponen con la pinza:
  `telefonoAntiguo_<pieza>_pedazo_<n>`. El cable no tiene dibujo sano (`cable.jpeg`, si aparece, se usa): mientras
  tanto el juego le dibuja el empalme. El script también escribe `../telefono-antiguo.js` (dónde va cada pieza, la
  mugre, los pedacitos y su hueco).

## herramientas/

Salen de los maestros de `temp/objetos/` con `node scripts/sprites-keimy.mjs herramientas`: `cepillo` (cepillo.png),
`aguaJabon` (fuenton.jpeg), `jabonPetalos` (jabon.jpeg), `repasador` (trapo_limpio.jpeg), `detergente` (el saca
brillo, por ahora desengrasante.jpeg) y `pinza` (telefono/pinza_depilar.jpeg). Si una
herramienta tiene dibujo y no tiene `interfaz/herramienta_<id>`, su botón y la tienda usan ese mismo dibujo.

`<herramienta>.webp` (quieta, en la garra derecha) y `<herramienta>_usando` (o cuadros) mientras frota. La punta
que limpia va en el centro de la imagen (64 × 64 del juego).

`dedo`, `trapo`, `repasador`, `cepillo`, `plumero`, `aguaJabon`, `detergente`, `quitamanchas`, `jabonPetalos`,
`aguaPozo`, `destornillador`, `pegamento`, `pinza`, `aspiradora`, `cepilloAlfombras`, `pincel`, `gamuza`, `manguera`,
`canonEspuma`, `secadorGoma`, `ceraLustradora`, `mano`

Repuestos (en la bandeja y en la tienda): `pantallaRepuesto`, `cuerdaRepuesto`.

## fondos/

Los de Keimy salen de los maestros de `temp/` con `node scripts/sprites-keimy.mjs` (las medidas que usa el juego
están en `FRENTE`, `ADENTRO` y `ESTANTERIA` de `config.js`):

- `frente.webp` (de `temp/fondo_taller.jpeg`): la pantalla de inicio. Se ve muy ampliado, centrado en la puerta, que
  se abre hacia adentro; el cartel queda adelante. Por la puerta abierta se ve Keimy en el mostrador (un pedazo de
  `adentro`).
- `adentro.webp` (de `temp/taller_desde_adentro.jpeg`): cuando llega un cliente y al cobrar. Keimy y el mostrador ya
  están dibujados; el objeto se apoya en el mostrador.
- `banco.webp` (de `temp/objetos/banco_trabajo.png`): el banco de trabajo, abajo del objeto mientras se limpia.
- `tienda.webp` (de `temp/tienda.jpeg`): la carpa de los enanitos, de fondo de la tienda (vertical, se recorta para
  cubrir).
- `estanteria.webp` (de `temp/estanteria.png`): la estantería vacía. Cada objeto del catálogo tiene su lugar fijo
  (3 por estante) y aparece ahí cuando se entrega limpio.

Sin esos dibujos, quedan las figuras provisorias:

- `taller` (o cuadros): la mesa de trabajo, vertical (360 de ancho, se recorta arriba si sobra).
- `persiana.webp`: la persiana cerrada, del tamaño de la puerta provisoria.
- `mostrador.webp`: el mostrador donde los clientes dejan las cosas.

## efectos/

Partículas (o cuadros, que se reproducen en lo que dura cada una): `polvo`, `migas`, `gotas`, `hilos`, `escamas`,
`burbujas`, `destellos`, `hojas`, `florcitas` (la espuma del jabón de pétalos).

Las migas sueltas son dibujos compartidos con Los quesos de Kiribiki: `../comun/img/migas/miga_1.webp` … `miga_8.webp`
(cada partícula elige una; la cantidad va en `PARTICULAS.dibujosDeMiga`).

## interfaz/

- `herramienta_<herramienta>.webp`: el ícono del botón (cuadrado).
- `frasco.webp` y `frasco_lleno.webp`: el medidor de progreso, vacío y lleno (mismo tamaño; el lleno se recorta desde
  abajo).
