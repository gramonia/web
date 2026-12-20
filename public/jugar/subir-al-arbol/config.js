// Todo lo ajustable de Subir al Árbol. Unidades del mundo: 360 de ancho (el modelo no depende de la pantalla);
// la altura crece hacia arriba y 20 unidades = 1 metro.
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 360 };
export const METRO = 20;
export const COPA = 2500; // metros: quien llega, gana

// El tronco va al medio y no se pisa: las ramas salen de sus costados
export const TRONCO = { ancho: 110 };

// Caja de Sofía (pies en el centro de abajo). `abajo`: a cuántas unidades del borde inferior la sigue la cámara.
export const PERSONAJE = { ancho: 30, alto: 66, velocidad: 280, aceleracion: 2200, aceleracionAire: 1500, frenado: 2600, abajo: 240 };

// Salto: sube salto² / (2 · gravedad) ≈ 233 unidades (11 m) con el botón apretado. Soltarlo antes corta la subida.
// `coyote`: se puede saltar hasta este tiempo después de salir del borde. `anticipado`: un toque hecho este tiempo
// antes de apoyarse cuenta al apoyarse.
export const FISICA = { gravedad: 2600, salto: 1100, corte: 0.45, coyote: 0.1, anticipado: 0.1, gravedadEspacio: 0.7 };

// Lo que hace cada rama. `quiebre`: segundos desde que se la pisa hasta que la ramita (la punta de la rama quebrada)
// se parte, o al saltar desde ella. `desaparece`: la nube se vuelve invisible ese tiempo después de pisarla y, si
// Sofía no saltó, se cae. Dura menos que la ramita.
export const TIPOS = {
	gruesa: {},
	fina: {},
	luz: {},
	ramita: { quiebre: 0.6 },
	nube: { desaparece: 0.4, hundimiento: 10 },
	copa: {},
};
export const CAIDA = 1400; // aceleración de las ramitas quebradas
export const GOLPE = { dura: 0.3 }; // cuánto dura la curva de la fina al pisarla (solo dibujo)

// Regla de oro: cada rama del camino se alcanza desde la anterior con el salto × `margenSalto`; para cruzar al otro
// lado del tronco, además, de costado a `margenCostado` de la velocidad máxima.
export const CAMINO = { margenSalto: 0.85, margenCostado: 0.7, bordePantalla: 4 };

// Dificultad por etapa: desde qué metro rige cada fila (entre filas se interpola). `sep`: distancia vertical entre
// ramas del camino; `largo`: lo que mide cada rama desde el tronco; `cruce`: probabilidad de pasar al otro lado;
// `camino`: tipos de las ramas del camino; `extras`: probabilidad de una rama más (sólida); `punta`: probabilidad de
// que una rama lleve en la punta una ramita o una nube (`enPunta`), que no aguantan.
export const DIFICULTAD = [
	{ desde: 0, sep: [80, 135], largo: [95, 120], cruce: 0.35, camino: { gruesa: 1 }, extras: 0.5, punta: 0, enPunta: { ramita: 1 } },
	{ desde: 300, sep: [100, 155], largo: [80, 115], cruce: 0.45, camino: { gruesa: 2, fina: 2 }, extras: 0.45, punta: 0.4, enPunta: { ramita: 1 } },
	{ desde: 700, sep: [115, 170], largo: [70, 105], cruce: 0.5, camino: { gruesa: 1, fina: 3 }, extras: 0.4, punta: 0.5, enPunta: { ramita: 1, nube: 2 } },
	{ desde: 1200, sep: [125, 185], largo: [60, 95], cruce: 0.55, camino: { gruesa: 1, fina: 3 }, extras: 0.35, punta: 0.6, enPunta: { ramita: 1, nube: 2 } },
	{ desde: 1800, sep: [170, 270], largo: [55, 90], cruce: 0.6, camino: { luz: 2, fina: 1 }, extras: 0.35, punta: 0.6, enPunta: { nube: 1 } },
	{ desde: 2400, sep: [200, 280], largo: [45, 70], cruce: 0.65, camino: { luz: 1, fina: 1 }, extras: 0.2, punta: 0.7, enPunta: { nube: 2, ramita: 1 } },
];
export const PUNTA = { largo: [40, 60] }; // ramitas y nubes de la punta

// Cada `cada` metros, `largo` metros de ramas gruesas y largas, más juntas, para respirar
export const DESCANSO = { cada: 250, largo: 25, desde: 300, hasta: 2350, sep: 90, largoRama: 115 };

// Etapas del cielo, por metros. Las nubes son de noche.
export const ETAPAS = [
	{ id: 'manana', nombre: 'Mañana', desde: 0 },
	{ id: 'tarde', nombre: 'Tarde', desde: 300 },
	{ id: 'noche', nombre: 'Noche', desde: 700 },
	{ id: 'nubes', nombre: 'Nubes de noche', desde: 1200 },
	{ id: 'espacio', nombre: 'Espacio', desde: 1800 },
];

export const VIDAS = { inicio: 3, max: 5, porPlumas: 3 }; // una vida más cada 3 plumas
export const INVULNERABLE = 1.5;
export const RESCATE = { altura: 160, largo: 110 }; // rama que aparece al perder una vida

// Plumas que caen despacito, meciéndose. Salen con las ramas del camino (`probabilidad` por rama), a `alto` de la
// rama y separadas al menos `separacion` en altura. Empiezan a caer cuando entran en la pantalla, a `caida`
// unidades por segundo; se agarran tocándolas (`radio`).
export const PLUMAS = { probabilidad: 0.3, separacion: 400, alto: [90, 240], margen: 40, caida: 32, vaiven: 22, radio: 16 };

// Puntaje = metros + plumas × 5 + vidas que quedan × 10
export const PUNTAJE = { pluma: 5, vida: 10 };

export const PASO = 1 / 120; // pasos fijos: el Worker repetiría la partida igual
