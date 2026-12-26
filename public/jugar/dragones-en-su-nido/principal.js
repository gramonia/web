// Cada dragón en su nido: sus jugadas y su tablero. Los modos, el guardado y las pantallas, en ../comun/partidas.js.
// Cada casilla: 0 vacía, 1 cruz ("acá no"), 2 dragón.
import { NIVELES, TRAMOS, NIDOS } from './config.js';
import { choca, deducir, porQueNo, sinLugar } from './reglas.js';
import { armarPartida, dificultad, textoDelDia, textoDeSubida } from './modos.js';
import { crearTablero } from '../comun/tablero.js';
import { crearPartidas } from '../comun/partidas.js';

const $ = (id) => document.getElementById(id);
const VACIA = 0, ACA_NO = 1, DRAGON = 2;
// Qué dragón duerme en cada nido, en el orden de NIDOS: en los cuatro primeros colores que tienen el suyo, ese
const DRAGONES = ['rojo', 'amarillo', 'verde', 'amarillo', 'violeta', 'verde', 'rojo', 'violeta'];
let tablero = null;

const dragonesEn = (t) => [...t.keys()].filter((i) => t[i] === DRAGON);

const juego = crearPartidas({
	slug: 'dragones-en-su-nido',
	tramos: TRAMOS,
	niveles: NIVELES,
	armarPartida,
	dificultad,
	inicial: (p) => Array(p.n * p.n).fill(VACIA),
	sirve({ n, zonas }, t) {
		if (t.length !== n * n || !t.every((v) => [VACIA, ACA_NO, DRAGON].includes(v))) return false;
		const ds = dragonesEn(t);
		return ds.every((a) => ds.every((b) => a === b || !choca(n, zonas, a, b)));
	},
	resuelta: ({ t, n }) => dragonesEn(t).length === n,
	alAbrir,
	pintar,
	alTecla: (e) => tablero.flecha(e.key),
	preferencias: { ayudita: true },
	textos: {
		idea: 'Un toque pone una cruz: "acá no hay dragón". Otro toque pone el dragón.',
		dia: 'Nido del día',
		resuelto: '¡Shhh! Duermen todos.',
		final: 'Cada dragón encontró su nido y nadie molesta a nadie.',
		finalDia: 'Resolviste el nido del día. ¡Mañana hay otro!',
		compartirDia: textoDelDia,
		compartirSubida: textoDeSubida,
	},
});
const { guardado, decir, sonar, jugando, terminada } = juego;

// ---------- Tablero ----------
function alAbrir({ n, p }) {
	tablero = crearTablero($('tablero'), { n, separa: (a, b) => p.zonas[a] !== p.zonas[b], alTocar: tocarCasilla });
}

function pintar() {
	const { p, n, t, pista } = juego.actual;
	const ds = dragonesEn(t);
	const trabado = pista ? null : sinLugar(p, ds);
	t.forEach((v, i) => {
		const zona = p.zonas[i];
		const tomada = guardado.ayudita && v === VACIA && ds.some((d) => choca(n, p.zonas, d, i));
		const clases = [];
		if (tomada) clases.push('tomada');
		if (pista?.casillas.includes(i)) clases.push('grupo');
		if (trabado?.casillas.includes(i)) clases.push('sin-lugar');
		if (pista?.i === i) clases.push('mira');
		const contenido = v === DRAGON ? `<img src="/img/montana-dragon/dragon-${DRAGONES[zona]}.webp" alt="" draggable="false">` : v === ACA_NO || tomada ? '<span class="aca-no"></span>' : '';
		tablero.pintar(i, {
			clases: clases.join(' '),
			contenido,
			etiqueta: `${v === DRAGON ? 'dragón' : contenido ? 'cruz, acá no' : 'vacía'}, nido ${zona + 1}`,
			fondo: NIDOS[zona],
		});
	});
	$('b-ayudita').setAttribute('aria-pressed', guardado.ayudita);
}

// ---------- Jugadas ----------
const POR_QUE_NO = {
	fila: 'En esta fila ya duerme un dragón.',
	columna: 'En esta columna ya duerme un dragón.',
	nido: 'Este nido ya tiene su dragón.',
	pegado: 'Muy pegados: los ronquidos no lo dejarían dormir.',
};

const nombreDe = ({ tipo }) => (tipo === 'nido' ? 'este nido' : `esta ${tipo}`);

// Cada toque: vacía → cruz → dragón → vacía. Donde otro dragón no deja, dice por qué.
function tocarCasilla(i) {
	if (!jugando()) return;
	const { p, t, n } = juego.actual;
	const otro = dragonesEn(t).find((d) => d !== i && choca(n, p.zonas, d, i));
	if (otro !== undefined && (guardado.ayudita || t[i] === ACA_NO)) {
		if (t[i] !== VACIA) {
			juego.recordar();
			t[i] = VACIA;
			juego.guardar();
		}
		decir(POR_QUE_NO[choca(n, p.zonas, otro, i)]);
		sonar(220, 180);
		juego.repintar();
		return tablero.animar(otro, 'choca');
	}
	juego.recordar();
	t[i] = (t[i] + 1) % 3;
	if (t[i] === DRAGON) sonar(330, 495);
	else sonar(t[i] === ACA_NO ? 420 : 300);
	juego.guardar();
	juego.repintar();
	tablero.animar(i, 'nueva');
	if (terminada()) return juego.ganar();
	if (t[i] !== DRAGON) return;
	const trabado = sinLugar(p, dragonesEn(t));
	if (trabado) return decir(`¡Ojo! Así, ${nombreDe(trabado)} se queda sin lugar para su dragón.`);
	const faltan = n - dragonesEn(t).length;
	decir(faltan === 1 ? 'Falta 1 dragón.' : `Faltan ${faltan} dragones.`);
}

// Primer toque: explica dónde mirar y por qué. Segundo: lo hace. Si hay algo mal puesto, lo señala antes.
function pedirPista() {
	if (!jugando()) return;
	const { p, t, pista } = juego.actual;
	if (pista) {
		juego.recordar();
		t[pista.i] = pista.v;
		sonar(600, 800);
		juego.guardar();
		juego.repintar();
		tablero.animar(pista.i, 'nueva');
		decir('¡Listo! Seguí vos.');
		if (terminada()) juego.ganar();
		return;
	}
	const mal = t.findIndex((v, i) => v !== VACIA && p.solucion.includes(i) !== (v === DRAGON));
	if (mal >= 0) {
		if (t[mal] === ACA_NO) return juego.mostrarPista({ i: mal, v: VACIA, casillas: [] }, 'Ojo: acá sí va un dragón. ¿Borramos la cruz?');
		const motivo = porQueNo(p, mal, dragonesEn(t).filter((i) => p.solucion.includes(i)));
		return juego.mostrarPista({ i: mal, v: VACIA, casillas: motivo.casillas },
			`Este dragón no va acá: ${motivo.enseguida ? '' : 'si seguís, '}${nombreDe(motivo)} se queda sin lugar. ¿Lo sacamos?`);
	}
	const d = deducir(p, dragonesEn(t), new Set([...t.keys()].filter((i) => t[i] === ACA_NO)));
	const grupo = nombreDe(d);
	juego.mostrarPista({ i: d.i, v: d.poner ? DRAGON : ACA_NO, casillas: d.casillas }, d.poner
		? `En ${grupo} queda un solo lugar para el dragón.`
		: `Acá no: si pusieras un dragón, ${grupo} se quedaría sin lugar.`);
}

$('b-pista').addEventListener('click', pedirPista);
$('b-ayudita').addEventListener('click', () => {
	juego.preferir({ ayudita: !guardado.ayudita });
	decir(guardado.ayudita ? 'Con cada dragón se marcan solos los lugares que ya no sirven.' : 'Sin ayudita: marcás vos los lugares.');
	juego.repintar();
});

juego.iniciar();
