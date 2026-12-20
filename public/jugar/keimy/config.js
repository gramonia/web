// El lienzo en unidades: parado, 360 de ancho (el alto sale de la pantalla). Acostado (celular girado), `altoAcostado`
// de alto y el ancho que dé. El frente y el mostrador, acostado, se dibujan como parados en una columna de
// `altoColumna` achicada al alto de la pantalla, centrada en `centroColumna` (fracción del ancho: a la derecha van los
// carteles).
export const LIENZO = { ancho: 360, altoAcostado: 400, altoColumna: 600, centroColumna: 0.3 };

// Tamaño de cada celda de mugre y espera para que una celda vuelva a contar si el dedo se queda quieto en ella.
// Se ajustan probando en el celular: celdas más chicas y espera más larga hacen la limpieza más lenta.
export const CELDA = 10;
export const REINGRESO_MS = 150;

// Distancia (en unidades del lienzo) a la que una pieza suelta encastra sola en su lugar
export const IMAN = 46;

const COLUMNAS = ['dedo', 'trapo', 'cepillo', 'plumero', 'aguaJabon', 'detergente', 'quitamanchas', 'repasador', 'jabonPetalos', 'aguaPozo'];

// Capas que saca cada pasada de las herramientas de la tienda chica (0 = no sirve). El desteñido solo sale con el
// agua del Pozo Sanador; lo mojado, solo con el repasador; el óxido, solo con el saca brillo, y lo opaco que queda
// debajo (lo último de cada pieza de la vajilla), solo con el trapo.
const TABLA = {
	tierra: { nombre: 'Tierra', capas: 5, saca: [1, 2, 2, 0, 0, 0, 0, 0, 0, 0] },
	telarana: { nombre: 'Telaraña', capas: 3, saca: [0, 1, 1, 2, 0, 0, 0, 0, 0, 0] },
	barro: { nombre: 'Barro', capas: 10, saca: [0, 0, 0, 0, 1, 2, 3, 0, 2, 0] },
	migas: { nombre: 'Migas', capas: 3, saca: [1, 1, 2, 2, 0, 0, 0, 0, 0, 0] },
	pegajosa: { nombre: 'Mancha pegajosa', capas: 6, saca: [0, 0, 0, 0, 1, 2, 3, 0, 0, 0] },
	hollin: { nombre: 'Hollín', capas: 6, saca: [0, 1, 0, 0, 1, 2, 2, 0, 0, 0] },
	cera: { nombre: 'Cera', capas: 4, saca: [0, 0, 0, 0, 0, 1, 2, 0, 0, 0] },
	arenaAlgas: { nombre: 'Arena y algas', capas: 4, saca: [1, 1, 2, 0, 2, 2, 2, 0, 0, 0] },
	harinaChocolate: { nombre: 'Harina y chocolate', capas: 5, saca: [0, 1, 0, 0, 2, 2, 3, 0, 0, 0] },
	grasa: { nombre: 'Grasa', capas: 6, saca: [0, 0, 0, 0, 1, 3, 2, 0, 0, 0] },
	hojas: { nombre: 'Hojas', capas: 3, saca: [1, 1, 0, 0, 0, 0, 0, 0, 2, 0] },
	destenido: { nombre: 'Desteñido', capas: 4, saca: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1] },
	mojado: { nombre: 'Mojado', capas: 2, saca: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0] },
	oxido: { nombre: 'Óxido', capas: 6, saca: [0, 0, 0, 0, 0, 2, 0, 0, 0, 0] },
	opaco: { nombre: 'Opaco', capas: 2, saca: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0] },
};

// Sobre una tela delicada solo sirven estas herramientas: las demás sacan 0, aunque la tabla diga otra cosa
export const TELAS = {
	delicada: { sirven: ['dedo', 'trapo', 'jabonPetalos', 'aguaPozo'] },
};

export const MUGRES = Object.fromEntries(Object.entries(TABLA).map(([id, m]) => [id, { id, nombre: m.nombre, capas: m.capas }]));

const sacaDeLaTabla = (columna) =>
	Object.fromEntries(Object.entries(TABLA).map(([mugre, m]) => [mugre, m.saca[COLUMNAS.indexOf(columna)]]).filter(([, n]) => n > 0));

// `radio`: el ancho de la pasada, en unidades del lienzo. `etapa`: en qué tienda se vende. `loop`: el sonido de frotado
// (sonidos/<loop>.mp3; por defecto, frotar_<herramienta>).
export const HERRAMIENTAS = {
	dedo: { nombre: 'Dedo', etapa: 1, precio: 0, radio: 12, saca: sacaDeLaTabla('dedo') },
	trapo: { nombre: 'Trapo', etapa: 1, precio: 0, radio: 20, saca: sacaDeLaTabla('trapo') },
	cepillo: { nombre: 'Cepillo chico', etapa: 1, precio: 4, radio: 16, saca: sacaDeLaTabla('cepillo'), loop: 'cepillo_barrer' },
	plumero: { nombre: 'Plumero', etapa: 1, precio: 5, radio: 24, saca: sacaDeLaTabla('plumero') },
	aguaJabon: { nombre: 'Agua y jabón', etapa: 1, precio: 8, radio: 20, saca: sacaDeLaTabla('aguaJabon') },
	// El saca brillo: el `id` sigue siendo el de antes para no tocar las partidas guardadas
	detergente: { nombre: 'Saca brillo', etapa: 1, precio: 15, radio: 18, saca: sacaDeLaTabla('detergente') },
	quitamanchas: { nombre: 'Quitamanchas', etapa: 1, precio: 25, radio: 14, saca: sacaDeLaTabla('quitamanchas') },
	aspiradora: { nombre: 'Aspiradora de mano', etapa: 2, precio: 30, radio: 22, saca: { tierra: 3, migas: 3 } },
	cepilloAlfombras: { nombre: 'Cepillo de alfombras', etapa: 2, precio: 25, radio: 26, saca: { tierra: 2, migas: 2, arenaAlgas: 2, harinaChocolate: 1 } },
	pincel: { nombre: 'Pincel', etapa: 2, precio: 20, radio: 10, saca: { tierra: 2, telarana: 2, migas: 1 } },
	gamuza: { nombre: 'Gamuza', etapa: 2, precio: 20, radio: 20, saca: { tierra: 2, hollin: 2, cera: 1, pegajosa: 1 } },
	manguera: { nombre: 'Manguera', etapa: 3, precio: 50, radio: 30, saca: { ...sacaDeLaTabla('aguaJabon'), barro: 3 } },
	canonEspuma: { nombre: 'Cañón de espuma', etapa: 3, precio: 70, radio: 34, saca: { barro: 3, pegajosa: 3, hollin: 2, cera: 1, arenaAlgas: 2, harinaChocolate: 3 } },
	secadorGoma: { nombre: 'Secador de goma', etapa: 3, precio: 40, radio: 30, saca: { tierra: 1, arenaAlgas: 2, barro: 1 } },
	ceraLustradora: { nombre: 'Cera y lustradora', etapa: 3, precio: 60, radio: 28, saca: { cera: 3, hollin: 1 } },
	repasador: { nombre: 'Repasador', etapa: 1, precio: 0, radio: 22, saca: sacaDeLaTabla('repasador'), loop: 'repasador_loop' },
	jabonPetalos: { nombre: 'Jabón de pétalos', etapa: 1, precio: 20, radio: 18, saca: sacaDeLaTabla('jabonPetalos'), loop: 'jabon_petalos_loop' },
	aguaPozo: { nombre: 'Agua del Pozo Sanador', etapa: 1, precio: 30, radio: 16, saca: sacaDeLaTabla('aguaPozo'), loop: 'agua_pozo_loop' },
	// De arreglo: no limpian, se usan sobre las piezas rotas (ver arreglos.js)
	destornillador: { nombre: 'Destornillador', etapa: 1, precio: 20, radio: 8, saca: {}, arreglo: true },
	pegamento: { nombre: 'Pegamento', etapa: 1, precio: 15, radio: 6, saca: {}, arreglo: true },
	// `punta`: dónde agarra, en fracciones del dibujo (ahí va el dedo)
	pinza: { nombre: 'Pinza de depilar', etapa: 1, precio: 10, radio: 6, saca: {}, arreglo: true, punta: { x: 0.1, y: 0.9 } },
};

export const HERRAMIENTAS_INICIALES = ['dedo', 'trapo', 'repasador'];

// Lo que los enanitos tienen a la venta por ahora: el resto del catálogo de abajo está cargado y se va sumando acá.
// Un objeto solo llega al taller si se puede terminar con lo que ya hay o con algo de esta lista.
export const EN_VENTA = ['cepillo', 'cuerdaRepuesto', 'aguaJabon', 'pantallaRepuesto', 'pinza', 'detergente', 'pegamento', 'destornillador', 'jabonPetalos', 'quitamanchas', 'aguaPozo'];

// Todo lo que venden los enanitos. La primera compra es el cepillo chico. `etapa`: en qué tienda aparece. Las ampliaciones desbloquean la etapa `abre`.
// Las herramientas (también las de arreglo) son para siempre; los repuestos se compran de a uno y se gastan al usarlos.
export const PRODUCTOS = [
	{ id: 'cepillo', tipo: 'herramienta', etapa: 1, precio: 4 },
	{ id: 'plumero', tipo: 'herramienta', etapa: 1, precio: 5 },
	{ id: 'aguaJabon', tipo: 'herramienta', etapa: 1, precio: 8 },
	{ id: 'perfume', tipo: 'perfume', nombre: 'Perfume', etapa: 1, precio: 10 },
	{ id: 'detergente', tipo: 'herramienta', etapa: 1, precio: 15 },
	{ id: 'quitamanchas', tipo: 'herramienta', etapa: 1, precio: 25 },
	{ id: 'etapa2', tipo: 'ampliacion', nombre: 'Ampliar la tienda', etapa: 1, precio: 60, abre: 2 },
	{ id: 'aspiradora', tipo: 'herramienta', etapa: 2, precio: 30 },
	{ id: 'cepilloAlfombras', tipo: 'herramienta', etapa: 2, precio: 25 },
	{ id: 'pincel', tipo: 'herramienta', etapa: 2, precio: 20 },
	{ id: 'gamuza', tipo: 'herramienta', etapa: 2, precio: 20 },
	{ id: 'lavadero', tipo: 'ampliacion', nombre: 'Lavadero', etapa: 2, precio: 150, abre: 3 },
	{ id: 'manguera', tipo: 'herramienta', etapa: 3, precio: 50 },
	{ id: 'canonEspuma', tipo: 'herramienta', etapa: 3, precio: 70 },
	{ id: 'secadorGoma', tipo: 'herramienta', etapa: 3, precio: 40 },
	{ id: 'ceraLustradora', tipo: 'herramienta', etapa: 3, precio: 60 },
	{ id: 'destornillador', tipo: 'arreglo', etapa: 1, precio: 20 },
	{ id: 'pegamento', tipo: 'arreglo', etapa: 1, precio: 15 },
	{ id: 'pinza', tipo: 'arreglo', etapa: 1, precio: 10 },
	{ id: 'lijaPinturas', tipo: 'arreglo', nombre: 'Lija y pinturas', etapa: 1, precio: 25, oculto: true },
	{ id: 'pantallaRepuesto', tipo: 'repuesto', nombre: 'Pantalla de repuesto', etapa: 1, precio: 8 },
	{ id: 'cuerdaRepuesto', tipo: 'repuesto', nombre: 'Cuerda de repuesto', etapa: 1, precio: 5 },
	{ id: 'jabonPetalos', tipo: 'herramienta', etapa: 1, precio: 20 },
	{ id: 'aguaPozo', tipo: 'herramienta', etapa: 1, precio: 30 },
];

export const REPUESTOS = PRODUCTOS.filter((p) => p.tipo === 'repuesto').map((p) => p.id);

// Encargos que se pueden guardar para después, sin terminar
export const MAX_PENDIENTES = 3;

// Cada arreglo distinto (pantalla rajada, tornillos flojos…) suma estas piedras al pago
export const PIEDRAS_POR_ARREGLO = 2;

export const ETAPAS = {
	1: { nombre: 'Tienda chica', pago: [3, 6] },
	2: { nombre: 'Tienda ampliada', pago: [8, 12] },
	3: { nombre: 'Lavadero', pago: [15, 25] },
};

// El perfume es un toque final opcional: suma una piedra más al pago
export const PIEDRA_PERFUME = 1;

export const PIEDRAS = [
	{ id: 'rojo', nombre: 'Roja', css: '#e5383b' },
	{ id: 'naranja', nombre: 'Naranja', css: '#f3842a' },
	{ id: 'amarillo', nombre: 'Amarilla', css: '#f6c90e' },
	{ id: 'verde', nombre: 'Verde', css: '#3fae4a' },
	{ id: 'celeste', nombre: 'Celeste', css: '#4fb8ec' },
	{ id: 'azul', nombre: 'Azul', css: '#2d5bd0' },
	{ id: 'violeta', nombre: 'Violeta', css: '#a347c9' },
];

export const COLORES_MUGRE = {
	tierra: { base: '#8a6a45', grano: '#5e4428' },
	telarana: { base: '#e9e6ef', grano: '#b9b4c4' },
	barro: { base: '#6b4a2b', grano: '#45301b' },
	migas: { base: '#f2c94c', grano: '#d49a1e' },
	pegajosa: { base: '#c8283f', grano: '#8f1328' },
	hollin: { base: '#3a3532', grano: '#1d1a19' },
	cera: { base: '#f4ecd2', grano: '#dccb98' },
	arenaAlgas: { base: '#e2c98f', grano: '#5f8a3c' },
	harinaChocolate: { base: '#f4efe6', grano: '#5a3520' },
	grasa: { base: '#e8c35a', grano: '#b8892a' },
	hojas: { base: '#8a9a3a', grano: '#b5651d' },
	// El desteñido no se dibuja: es la misma tela, lavada en gris
	destenido: { base: '#a8a29c', grano: '#a8a29c' },
	mojado: { base: '#bfe6ff', grano: '#ffffff' },
	oxido: { base: '#b5612a', grano: '#7a3a14' },
	// Opaco: un velo gris sobre el metal, que se va con el trapo
	opaco: { base: '#cfcac0', grano: '#f4f1ea' },
};

// Partículas que suelta cada mugre al limpiarse y el tope de partículas en pantalla
export const PARTICULAS = {
	tope: 140,
	topeMovimientoReducido: 30,
	porMugre: {
		tierra: 'polvo', telarana: 'hilos', barro: 'gotas', migas: 'migas', pegajosa: 'gotas',
		hollin: 'polvo', cera: 'escamas', arenaAlgas: 'polvo', harinaChocolate: 'polvo',
		grasa: 'gotas', hojas: 'hojas', destenido: 'destellos', mojado: 'gotas', oxido: 'escamas', opaco: 'destellos',
	},
	// Migas sueltas dibujadas: ../comun/img/migas/miga_1.webp … miga_N.webp (las comparte con Los quesos de Kiribiki)
	dibujosDeMiga: 8,
	porHerramienta: { aguaJabon: 'burbujas', detergente: 'burbujas', quitamanchas: 'burbujas', manguera: 'gotas', canonEspuma: 'burbujas', jabonPetalos: 'florcitas', aguaPozo: 'destellos', repasador: 'gotas' },
};

// La garrita de Keimy (img/personajes/garrita.webp), que hace de cursor y sostiene la herramienta: ancho en pantalla,
// la punta de la uña del medio (en fracción del dibujo: ahí va el dedo cuando frota con la garra), dónde se apoya
// cuando sostiene una herramienta (corrida desde la punta de la herramienta, en unidades del lienzo) y qué tan rápido
// alcanza al dedo.
export const GARRITA = { ancho: 60, punta: { x: 0.5, y: 0.04 }, sosteniendo: { x: 16, y: 20 }, seguimiento: 22 };

// Fondos dibujados (img/fondos/, los recorta scripts/sprites-keimy.mjs). Las medidas son fracciones de cada imagen.
// Frente: alto en pantalla (fracción del alto del lienzo; va apoyado abajo y centrado en la puerta), la puerta y el
// cartel que cuelga encima (queda adelante cuando la puerta se abre).
export const FRENTE = {
	alto: 1.51,
	puerta: { x: 0.42, y: 0.496, ancho: 0.1581, alto: 0.2394 },
	cartel: { x: 0.4014, y: 0.5159, ancho: 0.1935, alto: 0.078 },
};
// Taller por dentro: Keimy ya está dibujado detrás del mostrador. El borde del mostrador queda en el piso de la escena
// del cliente y, más abajo, se repite el frente del mostrador (`frenteMostrador`, la franja de abajo del dibujo);
// `puerta` es el pedazo con Keimy que se ve al abrir la puerta del frente.
export const ADENTRO = { mostrador: 0.76, frenteMostrador: 0.14, centro: 0.5, objeto: 215, puerta: { x: 0.2657, y: 0.19, ancho: 0.2253, alto: 0.6 } };
// Estantería: dónde empiezan y terminan los estantes a lo ancho y, para cada estante, el techo y el piso donde se
// apoyan los objetos. Cada objeto del catálogo tiene su lugar fijo, en orden, POR_ESTANTE por estante.
export const ESTANTERIA = {
	x: [0.11, 0.89],
	porEstante: 3,
	estantes: [[0.07, 0.236], [0.255, 0.416], [0.43, 0.595], [0.61, 0.765], [0.78, 0.93]],
};

export const MUSICA = 'sonidos/musica_taller.mp3';
