// Todo lo ajustable de El laberinto de las hormigas. El modelo trabaja en celdas (no depende de la pantalla);
// el dibujo acomoda el laberinto en el mundo visible: 420 de alto, de 320 a 760 de ancho.
export const MUNDO = { alto: 420, anchoMin: 320, anchoMax: 760, arriba: 56, margen: 12 };

// Laberinto de n × n celdas: crece con cada nivel
export const LABERINTO = { inicial: 6, crecePorNivel: 1, maximo: 14 };

export const JUGADOR = { paso: 0.16 }; // segundos por celda con la dirección apretada

// Hormigas guardianas: van y vienen por un pasillo; una más por nivel
// No patrullan cerca de la entrada ni de la salida: la salida siempre se puede alcanzar
export const HORMIGAS = { maximo: 7, paso: 0.5, largoMin: 3, largoMax: 7, lejosDelInicio: 4, lejosDeLaSalida: 2 };

export const VIDAS = { inicio: 3, max: 5, extraCada: 3 }; // una vida más cada 3 laberintos
export const INVULNERABLE = 1.2;
export const PUNTOS_POR_LABERINTO = 10;

export const PASO = 1 / 120;
