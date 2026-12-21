// Todo lo ajustable de Tomás y el Laberinto del Bosque. El modelo trabaja en casillas y en pasos fijos de física
// (PASOS_POR_SEGUNDO por segundo): los tiempos y las velocidades van en pasos, enteros, así la partida se repite
// igual en el juego, en los tests y en el Worker.
export const PASOS_POR_SEGUNDO = 120;
export const PASO = 1 / PASOS_POR_SEGUNDO;

// Las posiciones van en unidades enteras: CASILLA por casilla. Las velocidades, en unidades por paso (enteras).
export const CASILLA = 240;

// Tomás: 8 unidades por paso, 30 pasos por casilla (4 casillas por segundo). CASILLA tiene que ser múltiplo.
export const TOMAS = { velocidad: 8 };

// Lo que se puede ajustar de las hormigas que no depende del laberinto. `alerta`: lo que se frena con el "!" al
// ver a Tomás; `busca`: lo que busca con el "?" al perderlo, girando cada `giroBusca`; `giroGuardia`: cada cuánto
// mira para otro lado la hormiga que no se mueve (la del primer laberinto); `atrapa`: distancia (en casillas) a la
// que lo atrapa.
export const HORMIGAS = { alerta: 48, busca: 180, giroBusca: 45, giroGuardia: 240, atrapa: 0.6 };

// Lo que dura la atrapada (Tomás vuelve al inicio con una animación corta): todo queda quieto, el reloj sigue
export const ATRAPADA = { pasos: 120 };

// Infinito: a la tercera atrapada, fin [A DEFINIR]
export const ATRAPADAS = 3;

// Desde la entrada, las casillas a esta distancia o menos no las ve ninguna hormiga, y no hay hormigas a menos de
// `salida` de la salida
export const SEGURO = { entrada: 2, salida: 2 };

// Dificultad del modo infinito por laberinto (`desde`, el primero es el 0). Cada fila:
// - `ancho` × `alto` en casillas; `lazos`: parte de las paredes que quedan después de armar el laberinto que se abre
//   para que haya vueltas (nunca un camino único);
// - `hormigas` [mín, máx]; `vision` [mín, máx] casillas (cortada por las paredes); `guardia`: la hormiga no se mueve
//   hasta que ve a Tomás;
// - `patrulla` y `persigue`: velocidades (unidades por paso; `persigue`, siempre menos que TOMAS.velocidad);
//   `memoria`: pasos que lo sigue sin verlo antes de buscarlo;
// - `arbustos` [mín, máx]; `ruta` [mín, máx] casillas de cada patrulla.
export const DIFICULTAD = [
	{ desde: 0, ancho: 5, alto: 5, lazos: 0.25, hormigas: [1, 1], vision: [1, 1], guardia: true, patrulla: 4, persigue: 5, memoria: 60, arbustos: [0, 0], ruta: [1, 1] },
	{ desde: 1, ancho: 7, alto: 9, lazos: 0.2, hormigas: [1, 1], vision: [2, 2], patrulla: 4, persigue: 5, memoria: 60, arbustos: [0, 0], ruta: [3, 6] },
	{ desde: 3, ancho: 9, alto: 11, lazos: 0.2, hormigas: [2, 3], vision: [3, 3], patrulla: 4, persigue: 5, memoria: 240, arbustos: [2, 3], ruta: [3, 8] },
	{ desde: 6, ancho: 11, alto: 15, lazos: 0.15, hormigas: [3, 5], vision: [3, 4], patrulla: 5, persigue: 6, memoria: 300, arbustos: [3, 5], ruta: [4, 10] },
	{ desde: 11, ancho: 13, alto: 17, lazos: 0.12, hormigas: [5, 6], vision: [4, 4], patrulla: 5, persigue: 6, memoria: 300, arbustos: [4, 5], ruta: [4, 12] },
	{ desde: 15, ancho: 15, alto: 21, lazos: 0.12, hormigas: [6, 8], vision: [4, 5], patrulla: 6, persigue: 7, memoria: 300, arbustos: [5, 6], ruta: [4, 12] },
];

// El laberinto del día: siempre el de este nivel ("difícil")
export const NIVEL_DEL_DIA = 10;

// Argentina no tiene horario de verano: el día cambia a las 0 h de UTC−3
export const HUSO_ARGENTINA = -3;

// Cómo se ve (no cambia el juego): el mundo mide `alto` y de `anchoMin` a `anchoMax` de ancho; arriba queda lugar
// para el HUD. Las casillas miden de `celdaMin` a `celdaMax`: si con `celdaMin` el laberinto no entra, la cámara
// sigue a Tomás. Al empezar cada laberinto se lo ve entero `previa` segundos.
export const PANTALLA = { alto: 640, anchoMin: 360, anchoMax: 760, arriba: 64, margen: 12, celdaMin: 24, celdaMax: 64, previa: 1.5 };
