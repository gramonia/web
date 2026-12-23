# Tomás y el Laberinto del Bosque (`/jugar/laberinto-de-hormigas/`)

- **Categoría**: Laberintos · **Zona**: Bosque de las Hormigas · **Estado**: En desarrollo (en el catálogo, con `noindex` y fuera del sitemap hasta publicarlo). Antes se llamaba "El laberinto de las hormigas": el slug, la carpeta, los rankings (`laberinto-de-hormigas`, `laberinto-de-hormigas-dia`) y el almacén siguen con ese nombre y no se cambian. Portada del catálogo, imagen para compartir (`/img/og/laberinto-de-hormigas.jpg`, con "Laberinto del día") e íconos: los arma `node scripts/imagenes-og.mjs laberinto-de-hormigas` desde las portadas del menú.
- **Instalable** (skill `pwa`): `manifest.webmanifest`, `sw.js` y `iconos/`; está en `JUEGOS` de `scripts/pwa-juegos.mjs`. Sin internet se juega igual; el ranking no.
- **Idea**: **Tomás** (el del cuento "Tomás y el Pozo Sanador") cruza los laberintos del bosque sin que lo vean las hormigas que patrullan. Las hormigas no son malas: cuidan su bosque; si lo atrapan, lo "acompañan" de vuelta al inicio.

## Modos
- **Infinito**: un laberinto tras otro, cada vez más difícil (`DIFICULTAD`). Cada atrapada lo devuelve al inicio del laberinto en el que está; a la tercera (`ATRAPADAS`), fin. Se compite por laberintos pasados (`e.pasados`; desempate, tiempo).
- **Del día**: un solo laberinto, el del nivel `NIVEL_DEL_DIA`, igual para todos ese día: la semilla sale de la fecha de Argentina (`fechaArgentina(ms)`, `semillaDelDia(fecha)`, de `comun/dia.js`). Sin límite de atrapadas; se compite por tiempo (`segundos(e)`, cuenta también lo que dura cada atrapada).

## El laberinto del día (`dia.js`, sin DOM)
- Se abre desde el menú o directo con `?modo=dia` (el link que se comparte): pantalla `p-dia` con la fecha, cómo te fue hoy y "Jugar".
- **Dos intentos por día para el ranking** (`INTENTOS_DEL_DIA`): el intento se gasta **al empezar** (si se abandona, se pierde: la pausa lo avisa), así no se puede empezar de nuevo hasta tener una buena salida. Después se puede volver a jugar, sin ranking. Se guarda en `gramonia-laberinto-de-hormigas` → `dia`: `{ fecha, intentos, jugadas: [{ pasos, atrapadas, conRanking }] }`; de otro día, vacío. La partida va a la fecha en que empezó.
- **Compartir** (en `p-dia` si ya jugaste y al terminar; `ofrecerCompartir` de `comun/compartir.js`): `textoParaCompartir` con la fecha, el tiempo y las atrapadas, y el link canónico con `?modo=dia`, sin datos de quien juega. El infinito comparte los laberintos pasados.
- Tests: `tests/laberinto-de-hormigas-dia.test.mjs`.

## Ranking (`ranking.js`, `verificar-partida.js`; skill `ranking`)
- **Dos rankings**: `laberinto-de-hormigas` (infinito: puntaje = laberintos pasados, nivel = segundos; más laberintos y, a igual cantidad, menos tiempo) y `laberinto-de-hormigas-dia` (puntaje = pasos hasta salir, nivel = atrapadas; menos tiempo; solo los de hoy). En el Worker, el del día es `diario`: la partida trae el `dia` (Argentina, el del servidor al abrirla) y la semilla del día, y el puntaje se guarda con ese `dia` (columna de `migrations/0003_ranking_del_dia.sql`).
- Solo van al ranking las partidas del día que gastan un intento (`juego.conRanking`); las de práctica no piden partida. Con `?debug=1`, pasar de laberinto con N marca la partida como de prueba.
- **Lo que anota el juego** (`juego.registro.eventos`): `['c', paso, casilla]` cada vez que Tomás llega a una casilla (`avanzar` lo devuelve en `llega`) y `['a', paso]` cada atrapada.
- **La verificación** no repite las hormigas (no entra en los 10 ms de CPU del Worker gratis): arma solo paredes, entrada y salida de cada laberinto (`armarGrilla`, lo primero que sale de la semilla, con cuentas planas para que sea barato: unos 1 ms para 40 laberintos) y revisa que Tomás no atraviese paredes ni vaya más rápido que `TOMAS.velocidad`, que vuelva a la entrada después de cada atrapada, que el infinito termine en la última atrapada y el del día en la salida, y que no dure más que el tiempo real. Lo que se puede inventar es un recorrido que ignora a las hormigas.
- **Con el ranking andando, no cambian de comportamiento**: lo que sale de la semilla en `armarGrilla` (`generarGrilla`, entrada y salida), la caminata de Tomás (`moverTomas`, `TOMAS`, `CASILLA`), `ATRAPADA`, `ATRAPADAS`, `NIVEL_DEL_DIA`, `semillaDelDia`, `semillaDeNivel` ni `fechaArgentina`. Las hormigas y los arbustos sí se pueden ajustar. Tests: `tests/laberinto-de-hormigas-ranking.test.mjs`.

## Modelo (`laberinto.js` y `reglas.js`, sin DOM)
- Todo en **pasos fijos** (`avanzar(e)` avanza uno; 120 por segundo) y **enteros**: posiciones en unidades (`CASILLA` = 240 por casilla) y velocidades en unidades por paso. Solo entra `controlar(e, orden)`, con una dirección o `'parar'`: es lo que va a anotar el ranking.
- **El laberinto** (`armarLaberinto(semilla, nivel)`): grilla de casillas con las paredes como bits (y = 0 arriba). Primero uno perfecto y después se abre `lazos` de las paredes que quedan, para que haya vueltas y siempre se pueda rodear a una hormiga. Entrada en la fila de abajo, salida en la de arriba, lejos de costado. En el infinito, cada laberinto tiene su semilla (`semillaDeNivel`).
- **Casillas especiales** (`lab.casillas`, `ESPECIALES`): por ahora el **arbusto** (desde el laberinto 3, y en el del día). Para sumar otras (ramas que crujen, migas), una entrada en `ESPECIALES` y lo que hagan en `reglas.js`.
- **Tomás** camina como en los juegos de laberinto: sigue hasta una pared; una orden para un costado queda anotada hasta el primer cruce donde se pueda; para atrás, enseguida; `'parar'`, en la próxima casilla. Al llegar a un arbusto se frena solo (para esconderse), salvo que ya tenga anotado para dónde seguir.
- **Hormigas** (`lab.hormigas`): patrullan un ciclo de casillas, en lazo o de ida y vuelta por un pasillo (`enRuta`, `enPatrulla`). La del laberinto 0 no se mueve: mira para un lado y para el otro (`giroGuardia`). **Ven** su casilla y hasta `vision` más hacia donde miran, cortado por las paredes (`vista`, `vistaDe`). Estados (`h.estado`):
  - `patrulla` → si lo ve, `alerta` (el "!": se frena `HORMIGAS.alerta` pasos) → `persigue` (más rápido que la patrulla, más lento que Tomás; lo sigue `memoria` pasos sin verlo) → `busca` (el "?", girando) → `vuelve` a la casilla más cercana de su ruta (sin pasar por arbustos) → `patrulla`.
  - Si lo toca (`HORMIGAS.atrapa`), lo atrapa: `ATRAPADA.pasos` quieto todo (el reloj sigue) y vuelven Tomás a la entrada y las hormigas a sus rutas, como al principio.
- **Arbusto**: quieto adentro (`escondido(e)`), no lo ve nadie; si se mueve adentro, sí (se sacude). Si una hormiga lo persigue y él está en un arbusto, lo pierde y busca. Si una hormiga lo toca adentro, igual lo atrapa (por eso los arbustos nunca están en una ruta: van al lado, y nunca en la entrada ni en la salida).
- **Regla de justicia**: ninguna hormiga ve nunca las casillas a `SEGURO.entrada` o menos de la entrada, ni patrulla a menos de `SEGURO.salida` de la salida, y **siempre hay un camino para pasar sin que lo vean**: `caminoSigiloso(lab, hormigas)` lo busca turno a turno (lo que tarda Tomás en cruzar una casilla, avanzando o esperando, también escondido en un arbusto) con las hormigas patrullando. `armarLaberinto` prueba otras rutas si no hay (y, cada tantos intentos, una hormiga menos).
- `avanzar(e)` devuelve `{ llega, visto, pierde, atrapado, salida, fin }` (`llega`: la casilla a la que llegó Tomás en ese paso, o -1; `visto` y `pierde`: las hormigas que lo vieron o lo perdieron en ese paso, para el "!" y el "?").

## Tests (`tests/laberinto-de-hormigas.test.mjs`)
La tabla, la semilla, que el laberinto tenga vueltas y se llegue a todos lados, hormigas y arbustos según la tabla, la **regla de justicia** (300 laberintos de todos los niveles y un mes de laberintos del día: el camino de `caminoSigiloso`, jugado de verdad con el modelo, llega sin que lo vean), que las patrullas del modelo sean las de `enPatrulla`, los controles, ver, perseguir, perder, buscar y volver, atrapar, el arbusto, la salida, las atrapadas de cada modo y el laberinto del día. `nuevoEstado({ lab })` arranca con un laberinto hecho a mano.

## Controles
- **Celu**: deslizar el dedo para un lado (se puede seguir deslizando sin levantarlo); tocar sin deslizar frena (`'parar'`). **Compu**: flechas o WASD; la última apretada manda y al soltar todas frena. Espacio empieza el infinito, P pausa, M sonido.
- En el menú, tocar la pantalla no arranca: solo los botones "Laberinto infinito" y "Laberinto del día" (o Espacio). Durante la vista previa y la atrapada no se toman órdenes.
- **El menú** (`p-inicio`, `.portada` en `estilos.css`): la portada de fondo (`portada-v` parado, `portada-h` acostado o en la compu), el título arriba, el cartel con los botones y el globito de Tomás ("Ayudame a intentar atravesar este laberinto"). La portada es una capa con las proporciones del dibujo que cubre la pantalla, así el globito va en coordenadas del dibujo, al lado de la cabeza de Tomás; en pantallas bajas se esconde la bajada y el globito baja al lado de la cara.
- **Con `?debug=1`**: `window.juego` y N pasa al laberinto siguiente (infinito).

## Pantalla (`PANTALLA`, `dibujo.js`)
- Mundo de 640 de alto y 360 a 760 de ancho; arriba, el HUD (`#marcador`: "Laberinto N" o el reloj del día; `#atrapadas`: ♥ por intento que queda o 🐜 con las atrapadas del día).
- La cámara (`camaraPara`) muestra el laberinto entero si entra con casillas de al menos `celdaMin`; si no, sigue a Tomás. Al empezar cada laberinto se ve entero `previa` segundos con un cartel; principal.js suaviza la cámara.
- **Dibujos** (`img/`, de `node scripts/sprites-laberinto.mjs` desde `temp/laberinto/`): el piso (se repite cada `PISO_CASILLAS` casillas), las paredes (un tronco con hojas de esquina a esquina, `PARED`), un tocón en cada esquina con alguna pared (`POSTE`, tapa las uniones), el arbusto (semitransparente y con los ojitos de Tomás si está escondido; sacudiéndose si se mueve adentro), la hormiga (una tira de cuadros caminando, `hormiga.json`; mira para arriba y se gira para donde va) y Tomás (`TOMAS`: de tres cuartos y parado, con los pies un poco abajo del centro de la casilla; quieto, de frente; caminando, la tira de costado hacia el último lado al que fue, porque no hay dibujo de espaldas ni caminando de frente). Las medidas, en casillas, al principio de `dibujo.js`. Hasta que cargan, no se dibujan (el piso, de color).
- **Todavía en código**: la salida (hueco luminoso con flechita), la entrada (piso más claro), el bosque de afuera (color liso), la vista de cada hormiga sombreada en el piso (roja si persigue), "!" y "?" en globitos y estrellitas al atraparlo.

## Archivos
- `config.js`: todo lo ajustable (`DIFICULTAD`, `TOMAS`, `HORMIGAS`, `ATRAPADA`, `SEGURO`, `NIVEL_DEL_DIA`, `PANTALLA`). `laberinto.js`: el laberinto de un nivel. `reglas.js`: la partida.
- `dia.js`: intentos y tiempos del día, y el texto para compartir. `ranking.js`: los dos rankings. `verificar-partida.js`: la verificación (la corre el Worker). `dibujo.js`: todo el dibujo y la cámara. `principal.js`: bucle, controles, HUD, pantallas y sonidos (tonos) sobre `../comun/`.
- `index.html`: HUD y pantallas (`p-inicio` con los dos modos, `p-dia`, `p-pausa`, `p-fin` del infinito, `p-fin-dia`, `p-ranking` con los dos tops). `estilos.css`: importa `../comun/juego.css`.

## Sonido
- Música: `musica/bosque.mp3` ("Path Through the Ferns", convertida con `scripts/musica.mjs`: mono 64 kbps, 1,3 MB), en `MUSICA` de `principal.js`. Suena desde "Jugar" hasta el final; se pausa con la pausa.
- Efectos en tonos (`sonidos` de `principal.js`): pasos, "!", "?", atrapada, salida, fin y frenar.

## Dibujos (originales en `temp/laberinto/`; el pedido, `temp/laberinto/dibujos.md`)
Piso (`fondo_tierra`), pared (`tronco_costado`), poste (`tronco_arriba`), arbusto, hormiga (`hormiga_mueve.gif`), Tomás (`tomas_camina.gif` y `tomas_frente.jpeg`) y las portadas (`portada_vertical`, `portada_horizontal`). Al sumar uno, agregarlo a `scripts/sprites-laberinto.mjs` y a `DIBUJOS` de `dibujo.js`.
- Opcionales que faltan: Tomás de espaldas y caminando de frente, `salida` (un claro con luz o un arco de ramas), `entrada` (un caminito) y `bosque` (lo de afuera, que empalme). Sin ellos siguen en código.

## Fases
1. Modelo y tests. **Hecha.**
2. Jugable con formas: los dos modos, deslizar y teclado, vista en el piso, "!" y "?", cámara y vista previa, HUD. **Hecha.**
3. Laberinto del día completo: menú con fecha y estado, intentos con ranking, compartir. **Hecha** (el ranking en sí, en la 4: `juego.conRanking` dice si la partida va).
4. Rankings: el Worker con orden por juego y ranking diario. **Hecha.**
5. Arte y sonido (dibujos en `temp/laberinto/`). **Hecha**: los pasos de Tomás (tono), la música, los dibujos y las portadas.
6. Integración: catálogo, imagen para compartir, PWA. **Hecha** (el sitemap, al publicarlo).

## Para publicarlo
Sacar `estado` de `src/data/juegos.json`, el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`) y rehacer la portada del catálogo y la imagen para compartir sin la marca "En desarrollo" (`enDesarrollo` en `scripts/imagenes-og.mjs`).
