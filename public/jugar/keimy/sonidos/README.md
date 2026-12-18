# Sonidos del Taller de limpieza de Keimy

Todos en mp3. Si un archivo no está, suena una versión sintética muy suave: el juego nunca queda mudo ni se rompe.
Hay que volver a publicar para que el build los anote (`recursos.json`) y queden sin conexión.

## Loops de frotado

`frotar_<herramienta>.mp3`, en loop (que el principio y el final empalmen sin clic). El volumen y un poco el tono
siguen la velocidad del dedo; arrancan y se apagan con fundido.

`frotar_dedo`, `frotar_trapo`, `cepillo_barrer` (el cepillo chico: un barrido de cerdas; el nombre va en `loop` de
`HERRAMIENTAS`; sale de `temp/sonidos/cepillo_barrer.mp3`: 1,2 s del medio de una pasada, con el final cruzado con el
principio para que empalme, nivelado y en mono a 48 kbps, de 105 KB a 8 KB), `frotar_plumero`, `frotar_aguaJabon`, `frotar_detergente`, `frotar_quitamanchas`,
`frotar_aspiradora`, `frotar_cepilloAlfombras`, `frotar_pincel`, `frotar_gamuza`, `frotar_manguera`,
`frotar_canonEspuma`, `frotar_secadorGoma`, `frotar_ceraLustradora`, `repasador_loop` (secar con el repasador),
`jabon_petalos_loop`, `agua_pozo_loop`, `cuerda_llave_loop` (mientras se gira la llave de la cajita)

## Sonidos sueltos

Hasta 4 versiones de cada uno (`pop_1.mp3` … `pop_4.mp3`), o uno solo (`pop.mp3`). Cada vez suena una al azar con
un cambio chiquito de tono.

- `pop`: sacar una pieza.
- `clic`: encastrar una pieza, elegir herramienta.
- `tecla`: encastrar una tecla del teclado y apretarla con el dedo (el `sonido` de la pieza en `catalogo.js`).
  Sale de `temp/musica/tecla.mp3`, recortado a 0,3 s y en mono (48 kbps): pasa de 27 KB a 2,5 KB.
- `pieza`: agarrar una pieza.
- `burbuja`: limpiar con líquidos, perfumar.
- `pista`: la herramienta no sirve para esa mugre (muy suave).
- `destello`: una mancha quedó limpia.
- `reluciente`: el objeto quedó reluciente.
- `piedra`: cada piedra del pago.
- `campanita`: entra un cliente.
- `compra`: compra en la tienda de los enanitos.
- `persiana`: se abre la persiana.
- `loza_clinc`: una pieza de vajilla entra a la pila limpia (también al tomarla de la pila sucia, más bajito).
- `chirrido_limpio`: una pieza quedó seca (sin lo mojado).
- `destornillador_tric`: cada vuelta del destornillador.
- `pegamento_pomo`: apretar el pomo de pegamento (al empezar y al terminar la línea).
- `pieza_encastra`: un repuesto o una pieza arreglada queda en su lugar; termina un arreglo.
- `pantalla_pling`: el celular quedó reluciente y se prende.
- `cajita_melodia`: la cajita quedó reluciente y suena (sin archivo: campanitas de una escala pentatónica).
- `brillo_color`: el agua del Pozo Sanador le devuelve el color a la tela.

## Música

`musica_taller.mp3`, en loop, tranquila y bajita (~64 kbps alcanza).
