# Montaña Dragón: dibujos que faltan

Pedido de dibujos para **Las gemas de los dragones** (`/jugar/gemas-de-los-dragones/`) y **Cada dragón en su nido**
(`/jugar/dragones-en-su-nido/`). Van todos a `temp/montana-dragon/dibujos/`, con el nombre de cada uno (PNG, JPEG o
PSD). Mientras no estén, los juegos usan versiones provisorias.

Son **19 dibujos**: 2 fondos, 6 de dragones, 9 gemas y 2 portadas. Los más urgentes: los fondos y las gemas.

## Reglas para todos

- **Estilo Gramonia**: acuarela suave con **contorno marrón oscuro** (`#3b2a14`), formas redondeadas, colores cálidos.
- **Sin texto, sin letras, sin marco.**
- Dragones y gemas: **fondo blanco liso** o transparente, sin sombra en el piso, **uno por imagen**, centrado, entero
  y sin tocar los bordes. Cuadrados, de 1024 px o más.
- Adjuntá siempre una referencia: `public/img/personajes/dragones.webp` para los dragones, `public/img/mapa/mapa.webp`
  para la montaña y, desde la segunda gema, la gema anterior.

### Bloque de estilo (pegarlo al principio de cada prompt)

> Ilustración para un juego infantil, estilo acuarela suave con contorno marrón oscuro y prolijo (#3b2a14), formas
> redondeadas y simples, colores cálidos y alegres, como un libro de cuentos. Sin marco y sin texto. Respetá el
> estilo de la imagen de referencia.

---

## 1. Fondos

Van a pantalla completa, detrás del tablero, en los dos juegos. Tienen que ser **claros y tranquilos**: encima van el
tablero y los botones. Lo lindo (la cumbre, los dragones lejanos) va arriba y a los costados; el centro, despejado.

### `fondo_celu`
Vertical, 9:16, de 1440 × 2560 px o más.

> [bloque de estilo] Ilustración vertical 9:16. La Montaña Dragón de Gramonia: una montaña alta con la cumbre
> nevada, laderas suaves y algunas gemas celestes incrustadas en la roca, con cielo lila claro y nubes. La cumbre en
> el cuarto de arriba. El centro y la parte de abajo, con laderas lisas, muy claras y con poco detalle y poco
> contraste, porque encima va un tablero. Sin personajes. Que ocupe toda la imagen.

### `fondo_compu`
Apaisado, 16:9, de 2560 × 1440 px o más. Se usa en la compu, la tablet acostada y el celu acostado.

> [bloque de estilo] La misma montaña de la imagen adjunta, con los mismos colores, en una ilustración horizontal
> 16:9. La cumbre nevada arriba y al centro, con montañas más chicas a los costados. El centro muy claro, con poco
> detalle y poco contraste, porque encima va un tablero. Sin personajes. Que ocupe toda la imagen.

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

## 3. Gemas

Una por isla. En el tablero de 9 se ven a **unos 30 px**, y a 10 px en las anotaciones: **la forma tiene que alcanzar
para distinguirlas**, sin depender del color. Todas del mismo tamaño, con pocas facetas y bien grandes.

| Archivo | Isla | Forma | Color |
|---|---|---|---|
| `gema_1` | Roja | corazón | rojo `#e5383b` |
| `gema_2` | Amarilla | estrella de 5 puntas | amarillo `#f6c90e` |
| `gema_3` | Verde | cuadrado con las esquinas cortadas | verde `#3fae4a` |
| `gema_4` | Azul | rombo parado | azul `#2d5bd0` |
| `gema_5` | Violeta | triángulo de puntas cortadas | violeta `#a347c9` |
| `gema_6` | Naranja | hexágono | naranja `#f3842a` |
| `gema_7` | Celeste | gota | celeste `#4fb8ec` |
| `gema_8` | Gramonia | perla redonda, con el Árbol adentro | crema, árbol verde |
| `gema_9` | Isla Negra | diamante (ancho arriba, punta abajo) | gris violáceo oscuro |

El número es el que usa el juego: no cambiarlo.

> [bloque de estilo] Una sola gema con forma de [forma], color [color], vista de frente. Pocas facetas grandes
> pintadas con acuarela, más claras arriba a la izquierda y más oscuras abajo a la derecha, y un brillo blanco chico.
> Contorno marrón grueso y apenas irregular, como hecho a mano. Silueta muy clara: se va a ver en tamaño muy chico.
> Ocupa casi toda la imagen. Fondo blanco liso.

Para `gema_8`:

> [bloque de estilo] Una perla redonda color crema con brillo nacarado y, en el centro, un arbolito de copa verde y
> redonda y tronco marrón, grande y simple. Mismo contorno, luz y tamaño que la gema de la imagen adjunta. Fondo
> blanco liso.

---

## 4. Portadas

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

- [ ] `fondo_celu`
- [ ] `fondo_compu`
- [ ] `dragones_inicio`
- [ ] `dragones_fin`
- [ ] `cara_violeta`
- [ ] `cara_fuego`
- [ ] `dormido_violeta`
- [ ] `dormido_fuego`
- [ ] `gema_1` … `gema_9`
- [ ] `portada_gemas`
- [ ] `portada_nidos`

Lo que sigue en código: el tablero y sus líneas, los colores de los nidos, la marca de "acá no", los botones y el globo.
