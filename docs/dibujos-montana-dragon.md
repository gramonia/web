# Montaña Dragón: dibujos que faltan

Pedido de dibujos para **Las gemas de los dragones** (`/jugar/gemas-de-los-dragones/`) y **Cada dragón en su nido**
(`/jugar/dragones-en-su-nido/`). Van a `temp/montana-dragon/`, con el nombre de cada uno, en JPEG. Mientras no
estén, los juegos usan versiones provisorias.

**Faltan 9**: 1 gema, 6 de dragones y 2 portadas. La más urgente es `gema_5`: es la única del tablero que no está
dibujada.

**Ya están en el juego**: `fondo_celu`, `fondo_compu` y las gemas 1, 2, 3, 4, 6, 7, 8 y 9.

## Reglas para todos

- **Estilo Gramonia**: acuarela suave con **contorno marrón oscuro** (`#3b2a14`), formas redondeadas, colores cálidos.
- **Sin texto, sin letras, sin marco.**
- Dragones y gemas: **fondo blanco liso**, sin sombra en el piso, **uno por imagen**, centrado, entero
  y sin tocar los bordes. Cuadrados, de 1024 px o más.
- Adjuntá siempre una referencia: `public/img/personajes/dragones.webp` para los dragones y
  `temp/montana-dragon/gema_1.jpeg` para la gema que falta.

### Bloque de estilo (pegarlo al principio de cada prompt)

> Ilustración para un juego infantil, estilo acuarela suave con contorno marrón oscuro y prolijo (#3b2a14), formas
> redondeadas y simples, colores cálidos y alegres, como un libro de cuentos. Sin marco y sin texto. Respetá el
> estilo de la imagen de referencia.

---

## 1. La gema que falta

### `gema_5`
La de la isla Violeta. En el tablero de 9 se ve a unos 30 px, y a 10 px en las anotaciones: tiene que distinguirse por
la forma.

> [bloque de estilo] Una sola gema con forma de triángulo de puntas cortadas, color violeta (#a347c9), vista de
> frente. Mismo estilo, facetas, contorno y brillo que la gema de la imagen adjunta: pocas facetas grandes pintadas
> con acuarela, más claras arriba a la izquierda y más oscuras abajo a la derecha, y un brillo blanco chico en forma
> de estrellita. Ocupa casi toda la imagen. Fondo blanco liso.

Cómo quedaron las nueve (el número es el que usa el juego, no cambiarlo):

| Archivo | Isla | Dibujo | Estado |
|---|---|---|---|
| `gema_1` | Roja | corazón rojo | lista |
| `gema_2` | Amarilla | estrella amarilla | lista |
| `gema_3` | Verde | cuadrado verde de esquinas cortadas | lista |
| `gema_4` | Azul | rombo azul | lista |
| `gema_5` | Violeta | triángulo violeta | **falta** |
| `gema_6` | Naranja | hexágono naranja | lista |
| `gema_7` | Celeste | gota celeste | lista |
| `gema_8` | Gramonia | pluma dorada y naranja | lista |
| `gema_9` | Isla Negra | luna oscura | lista |

---

## 2. Dragones

Son dos: el **violeta** (simpático, brillos violetas) y el **de fuego** (serio, brillos naranjas). Tienen que ser los
mismos de `public/img/personajes/dragones.webp`.

| Archivo | Dónde se usa | Tamaño en pantalla |
|---|---|---|
| `dragones_inicio` | Menú de los dos juegos | 200 a 300 px |
| `dragones_fin` | Cartel de nivel terminado | 200 a 300 px |
| `cara_violeta` | Globo que habla, en las gemas | 50 px |
| `cara_fuego` | Globo que habla, en los nidos | 50 px |
| `dormido_violeta` | Pieza del tablero de los nidos | **35 a 65 px** |
| `dormido_fuego` | Pieza del tablero de los nidos | **35 a 65 px** |

### `dragones_inicio`

> [bloque de estilo] Los dos dragones de la imagen adjunta, idénticos en colores y rasgos, recostados juntos sobre
> una roca con musgo y algunas gemas de colores alrededor. Miran al frente, contentos. Fondo blanco liso.

### `dragones_fin`

> [bloque de estilo] Los mismos dos dragones de la imagen adjunta, festejando sorprendidos y contentos, con los ojos
> bien abiertos y echando humito en forma de rulos por la nariz. Fondo blanco liso.

### `cara_violeta` y `cara_fuego`

> [bloque de estilo] Solo la cabeza y el cuello del dragón [violeta / de brillos naranjas] de la imagen adjunta,
> mirando un poco hacia la derecha, con la boca apenas abierta como si hablara y cara amable. Se tiene que entender
> en tamaño muy chico: ojos grandes y poco detalle. Fondo blanco liso.

### `dormido_violeta` y `dormido_fuego`

> [bloque de estilo] El dragón [violeta / de brillos naranjas] de la imagen adjunta, dormido y hecho un ovillo
> redondo, con la cola rodeando el cuerpo y los ojos cerrados, tierno. Silueta compacta y casi circular. Se tiene
> que entender en tamaño muy chico: formas grandes y poco detalle. Fondo blanco liso, sin nido.

El nido es el color de la casilla, así que no hace falta dibujarlo.

---

## 3. Portadas

Cuadradas, de 1024 px o más. En el catálogo se ven a 256 px. Sin fondo blanco: pintadas de borde a borde.

### `portada_gemas`

> [bloque de estilo] Ilustración cuadrada: el dragón violeta de la imagen adjunta, contento, abrazando un montón de
> gemas grandes de distintas formas y colores, con la montaña nevada detrás.

### `portada_nidos`

> [bloque de estilo] Ilustración cuadrada: el dragón de brillos naranjas de la imagen adjunta, dormido y hecho un
> ovillo en un nido de ramas, con humito saliendo de la nariz y la montaña nevada detrás.

Más adelante, al publicarlos, va a hacer falta una imagen horizontal (1200 × 630) de cada juego para compartir. Si
las portadas se pueden pedir también en 16:9, con el tercio derecho despejado para el título, ya quedan listas.

---

## Lista para tachar

Las gemas:
- [x] `fondo_celu`
- [x] `fondo_compu`
- [x] `gema_1`, `gema_2`, `gema_3`, `gema_4`
- [ ] `gema_5`
- [x] `gema_6`, `gema_7`, `gema_8`, `gema_9`
- [ ] `cara_violeta`
- [ ] `portada_gemas`

Los dos juegos:
- [ ] `dragones_inicio`
- [ ] `dragones_fin`

Los nidos:
- [ ] `cara_fuego`
- [ ] `dormido_violeta`
- [ ] `dormido_fuego`
- [ ] `portada_nidos`

Lo que sigue en código: el tablero y sus líneas, los colores de los nidos, la marca de "acá no", los botones y el globo.
