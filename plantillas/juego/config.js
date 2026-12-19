// Todo lo ajustable de __NOMBRE__: medidas del mundo, velocidades, vidas, puntos y colores.
// Unidades del mundo: el alto es fijo (MUNDO.alto) y el ancho sale de la pantalla.
export const MUNDO = { alto: 360, anchoMin: 300, anchoMax: 900, piso: 300 };

export const PERSONAJE = { x: 90, radio: 22 };
export const FISICA = { gravedad: 2200, salto: 820 };

// Obstáculos: aparecen a la derecha y vienen hacia el personaje, cada vez un poco más rápido
export const OBSTACULOS = { ancho: 34, alto: 34, velocidad: 220, aceleracion: 6, separacionMin: 0.9, separacionMax: 1.8, aparecen: 720 };

export const VIDAS = { inicio: 3, max: 5, extraCada: 10 };
export const INVULNERABLE = 1.2; // segundos sin perder vidas después de un golpe

export const PASO = 1 / 120; // pasos fijos: si algún día tiene ranking, el servidor repite la partida igual

// Colores del dibujo provisorio (los de la estética de Gramonia)
export const COLORES = { cielo: '#c9b3e6', cieloAbajo: '#f7f2fc', pasto: '#7fb26a', tierra: '#8a6a45', contorno: '#3b2a14', personaje: '#f6b73c', piedra: '#b59a7a' };
