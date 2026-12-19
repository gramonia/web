// Todo lo ajustable de Subir al Árbol. Unidades del mundo: 360 de ancho (el modelo no depende de la pantalla);
// la altura crece hacia arriba y 20 unidades = 1 metro. En pantalla, 1 píxel del arte = 2 unidades (180 px de ancho).
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 360 };
export const METRO = 20;
export const UNIDADES_POR_PIXEL = 2; // el arte va a 180 px de ancho
export const COPA = 2500; // metros: quien llega, gana

// Caja de Regina (24×32 px de arte). `abajo`: a cuántas unidades del borde inferior la sigue la cámara.
export const PERSONAJE = { ancho: 36, alto: 60, velocidad: 300, aceleracion: 2400, frenado: 3000, abajo: 260 };

// Rebote normal: sube rebote² / (2 · gravedad) ≈ 233 unidades (11 m). En el espacio la gravedad baja y se flota.
export const FISICA = { gravedad: 2600, rebote: 1100, gravedadEspacio: 0.7 };
// Antes del ajuste de ritmo (más lento, ~4,5 min a la copa para el jugador perfecto). Si el juego se siente muy
// rápido, la alternativa es volver a esto, bajar COPA a ~2000 y devolver los `sep` anotados en DIFICULTAD:
// export const FISICA = { gravedad: 1800, rebote: 900, gravedadEspacio: 0.6 };

// Lo que hace cada rama al pisarla. `rebote`: proporción del rebote normal (0 = no rebota).
export const TIPOS = {
	gruesa: { rebote: 1 },
	fina: { rebote: 0.9 },
	ramita: { rebote: 1, quiebra: true, quiebre: 0.15 }, // `quiebre`: lo que tarda en partirse antes de caer
	hoja: { rebote: 0, aguante: 0.4, hundimiento: 25 },
	mece: { rebote: 1, amplitud: 50, velocidad: 1.4 },
	luz: { rebote: 1 },
	copa: { rebote: 1 },
};
export const CAIDA = 1400;

// Medidas del arte en píxeles, copiadas de img/ramas.json (un test avisa si dejan de coincidir). Las ramas que se
// estiran son base + centros + punta, de `tramo` px cada una; en la base y en la punta solo se pisan 6 de los 16.
export const PIEZAS = {
	tramo: 16,
	sinPisarEnPunta: 10,
	tramosMin: 1,
	tramosMax: 9,
	ramita: { ancho: 32, pisableDesde: 0, pisableHasta: 30 },
	hoja: { ancho: 24, pisableDesde: 3, pisableHasta: 23 },
};
// Solo para el dibujo (px): cuánto se hunde la gruesa y cuánto se curva la fina al pisarlas
export const GOLPE = { hundimientoGruesa: 1, curvaturaFina: 2, dura: 0.25 }; // aceleración de lo que se cae (ramitas quebradas y hojas sueltas)

// Regla de oro: el camino nunca separa dos ramas pisables más que el salto × `margenSalto`, ni más de costado
// que lo que se alcanza moviéndose a `margenCostado` de la velocidad máxima.
export const CAMINO = { margenSalto: 0.85, margenCostado: 0.7, borde: 6 };

// Dificultad por etapa: desde qué metro rige cada fila (entre filas se interpola). `camino`: tipos de la rama
// que asegura el paso (pesos). `extras`: cuántas ramas más hay por cada una del camino y de qué tipo.
// `sep` antes del ajuste de ritmo: mañana [60, 110], tarde [85, 145], noche [105, 165], espacio [160, 280].
export const DIFICULTAD = [
	{ desde: 0, sep: [75, 130], ancho: [110, 150], camino: { gruesa: 1 }, extras: 0.9, tiposExtra: { gruesa: 1 } },
	{ desde: 300, sep: [95, 155], ancho: [80, 120], camino: { gruesa: 3, fina: 2, ramita: 1 }, extras: 0.8, tiposExtra: { gruesa: 2, fina: 2, ramita: 2 } },
	{ desde: 700, sep: [110, 170], ancho: [64, 100], camino: { gruesa: 2, fina: 3, ramita: 2 }, extras: 0.8, tiposExtra: { fina: 2, ramita: 2, hoja: 3 } },
	{ desde: 1200, sep: [120, 180], ancho: [56, 88], camino: { gruesa: 1, fina: 3, ramita: 3 }, extras: 0.7, tiposExtra: { ramita: 2, hoja: 3, mece: 3 } },
	{ desde: 1800, sep: [180, 280], ancho: [52, 80], camino: { luz: 2, fina: 1, ramita: 2 }, extras: 0.7, tiposExtra: { luz: 1, hoja: 3, mece: 2 } },
	{ desde: 2400, sep: [200, 300], ancho: [44, 64], camino: { luz: 1, ramita: 3 }, extras: 0.6, tiposExtra: { hoja: 3, mece: 2 } },
];

// Cada `cada` metros, `largo` metros de ramas gruesas y juntas para respirar (no antes de la tarde ni cerca de la copa)
export const DESCANSO = { cada: 250, largo: 25, desde: 300, hasta: 2350, sep: 80, ancho: 120 };

// Etapas del cielo, por metros
export const ETAPAS = [
	{ id: 'manana', nombre: 'Mañana', desde: 0 },
	{ id: 'tarde', nombre: 'Tarde', desde: 300 },
	{ id: 'noche', nombre: 'Noche', desde: 700 },
	{ id: 'nubes', nombre: 'Nubes', desde: 1200 },
	{ id: 'espacio', nombre: 'Espacio', desde: 1800 },
];

export const VIDAS = { inicio: 3, max: 5, extraCada: 250 }; // también una cada 10 plumas (fase 4)
export const INVULNERABLE = 1.5;
export const RESCATE = { altura: 140, ancho: 120 }; // rama que aparece al perder una vida

// Puntaje = metros + plumas × 5, y al llegar a la copa un bonus que baja con el tiempo
export const PUNTAJE = { pluma: 5, bonusCopa: 3000, bonusMenosPorSegundo: 10 };

export const PASO = 1 / 120; // pasos fijos: el Worker repite la partida igual
