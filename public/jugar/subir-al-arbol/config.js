// Todo lo ajustable de Subir al Árbol. Unidades del mundo: 360 de ancho fijo (el modelo no depende de la pantalla)
// y 640 de alto visible. La altura crece hacia arriba; 40 unidades = 1 metro.
export const MUNDO = { ancho: 360, alto: 640, anchoMin: 360, anchoMax: 360 };
export const METRO = 40;

export const PERSONAJE = { radio: 16, velocidad: 620, abajo: 260 }; // `abajo`: dónde queda en pantalla al subir
export const FISICA = { gravedad: 1500, rebote: 800 }; // sube hasta ~213 unidades por rebote

// Ramas: cada vez más finas y más separadas; las hojas aguantan un solo rebote y se caen
export const RAMAS = {
	anchoInicial: 120,
	anchoMin: 46,
	afinarCada: 900, // unidades de altura para perder 10 de ancho
	separacionMin: 70,
	separacionMax: 120,
	separacionExtra: 50, // se suma de a poco con la altura (nunca más que lo que sube un rebote)
	hojaDesde: 20, // metros
	probHojaMax: 0.45,
	caidaHoja: 900,
};

// Lo que vuela: aparece según la etapa y cuesta una vida si toca
export const BICHOS = { desde: 30, cadaMin: 2.2, cadaMax: 4.5, velocidadMin: 70, velocidadMax: 170, radio: 18 };

// Etapas del cielo, por metros: cambian el fondo y quién vuela
export const ETAPAS = [
	{ id: 'manana', nombre: 'Mañana', desde: 0, bichos: ['pajaro'] },
	{ id: 'tarde', nombre: 'Tarde', desde: 100, bichos: ['pajaro', 'rocanon'] },
	{ id: 'noche', nombre: 'Noche', desde: 250, bichos: ['pajaro', 'dragon'] },
	{ id: 'nubes', nombre: 'Nubes', desde: 450, bichos: ['dragon', 'rocanon'] },
	{ id: 'espacio', nombre: 'Espacio', desde: 700, bichos: ['dragon'] },
];

export const VIDAS = { inicio: 3, max: 5, extraCada: 100 }; // una vida más cada 100 metros
export const INVULNERABLE = 1.5;

export const PASO = 1 / 120; // pasos fijos: candidato a ranking, el servidor repetiría la partida igual
