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

// Lo que hace cada rama. Gruesa, fina y luz son comunes (con follaje): no se rompen. `quiebre`: segundos desde que
// se pisa la rama seca (sin follaje) hasta que se parte, o al saltar desde ella. `desaparece`: la nube se vuelve
// invisible ese tiempo después de pisarla y, si Sofía no saltó, se cae. Dura menos que la seca.
export const TIPOS = {
	gruesa: {},
	fina: {},
	luz: {},
	seca: { quiebre: 0.6 },
	nube: { desaparece: 0.4, hundimiento: 10 },
	copa: {},
};
export const CAIDA = 1400; // aceleración de lo que se cae de una rama seca al partirse
export const GOLPE = { dura: 0.3 }; // cuánto dura la curva de la fina al pisarla (solo dibujo)

// Regla de oro: cada rama del camino se alcanza desde la anterior con el salto × `margenSalto`; para cruzar al otro
// lado del tronco, además, de costado a `margenCostado` de la velocidad máxima.
export const CAMINO = { margenSalto: 0.85, margenCostado: 0.7, bordePantalla: 4 };

// Dificultad por etapa: desde qué metro rige cada fila (entre filas se interpola). `sep`: distancia vertical entre
// ramas del camino; `largo`: lo que mide cada rama desde el tronco; `cruce`: probabilidad de pasar al otro lado;
// `camino`: de qué tipo son las ramas comunes; `extras`: probabilidad de una rama más entre dos del camino.
export const DIFICULTAD = [
	{ desde: 0, sep: [80, 135], largo: [95, 120], cruce: 0.35, camino: { gruesa: 1 }, extras: 0.5 },
	{ desde: 300, sep: [100, 155], largo: [80, 115], cruce: 0.45, camino: { gruesa: 2, fina: 2 }, extras: 0.45 },
	{ desde: 700, sep: [115, 170], largo: [70, 105], cruce: 0.5, camino: { gruesa: 1, fina: 3 }, extras: 0.4 },
	{ desde: 1200, sep: [125, 185], largo: [60, 95], cruce: 0.55, camino: { gruesa: 1, fina: 3 }, extras: 0.35 },
	{ desde: 1800, sep: [170, 270], largo: [55, 90], cruce: 0.6, camino: { luz: 2, fina: 1 }, extras: 0.35 },
	{ desde: 2400, sep: [200, 280], largo: [45, 70], cruce: 0.65, camino: { luz: 1, fina: 1 }, extras: 0.2 },
];

// Cuántas ramas (del camino y de más) son secas o nubes, desde qué metro (sin interpolar); el resto son comunes.
// Las de los descansos siempre son comunes.
export const FRAGILES = [
	{ desde: 0, seca: 0, nube: 0 },
	{ desde: 200, seca: 0.1, nube: 0 },
	{ desde: 500, seca: 0.2, nube: 0.05 },
	{ desde: 1500, seca: 0.5, nube: 0.15 },
	{ desde: 2000, seca: 0.6, nube: 0.3 },
	{ desde: 2400, seca: 0.65, nube: 0.35 },
];

// Cada `cada` metros, `largo` metros de ramas gruesas y largas, más juntas, para respirar
export const DESCANSO = { cada: 250, largo: 25, desde: 300, hasta: 2000, sep: 90, largoRama: 115 };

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

// En el espacio. El casco: espera en la primera rama común del camino desde que empieza el espacio y se agarra
// tocándolo; si Sofía lo deja atrás (o se va de la pantalla por abajo), vuela solo hasta ella a `vuelo` unidades
// por segundo. Con el casco puesto, Sofía usa su dibujo de astronauta hasta el final.
export const CASCO = { radio: 18, vuelo: 320, dejado: 60 };

// Estrellas fugaces: adorno que cruza la pantalla de costado, subiendo un poco, sin chocar con nada. Salen de la
// semilla con su propio azar (el árbol y las plumas son los mismos que sin ellas), cada `separacion` unidades de
// altura en el espacio, y arrancan al entrar en la pantalla (a `entra` del borde de arriba). Tocar una da `plumas`
// plumas, que suman al puntaje pero no a las vidas (cada 3 plumas cuenta solo las que caen).
export const ESTRELLAS = {
	separacion: [350, 700],
	entra: 120,
	subida: 0.3, // lo que sube por cada unidad de costado (la inclinación del dibujo)
	chica: { radio: 10, velocidad: [150, 210] },
	grande: { radio: 17, velocidad: [90, 140] },
	grandes: 0.4,
	plumas: 2,
};

// Puntaje = metros + plumas × 5 + vidas que quedan × 10
export const PUNTAJE = { pluma: 5, vida: 10 }; // la pluma de una estrella vale lo mismo

export const PASO = 1 / 120; // pasos fijos: el Worker repetiría la partida igual
