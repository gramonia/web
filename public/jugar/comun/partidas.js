// Lo que comparten los juegos de pensar con tablero (Las gemas de los dragones, Cada dragón en su nido): los modos
// (la subida, el del día y los niveles), el guardado, las pantallas, el globo, deshacer y el final. Cada juego pone sus
// reglas, su tablero y sus textos. El index.html de los dos tiene los mismos ids.
import { escucharTeclas, pintarNiveles } from './tablero.js';
import { mostrar, pantallaVisible } from './pantallas.js';
import { fechaArgentina, fechaCorta, anotarDia, conAyudas, resueltoHoy } from './dia.js';
import { ofrecerCompartir, linkDelJuego } from './compartir.js';
import { crearAlmacen } from './guardado.js';
import { semillaNueva } from './azar.js';
import { configurarSonido, activarAudio, alternarSilencio, estaSilenciado, melodia } from './sonido.js';

const $ = (id) => document.getElementById(id);

/**
 * - `tramos` y `niveles`: los de config.js. `armarPartida(que)`: el tablero de `{ modo: 'subida', paso, semilla }`,
 *   `{ modo: 'dia', fecha }` o `{ modo: 'niveles', nivel | tramo, semilla }`; trae `n`.
 * - `dificultad(paso)`: el escalón de la subida (el mismo objeto mientras no sube).
 * - `inicial(p)`: las casillas al empezar. `sirve(p, t)`: si unas casillas guardadas son de ese tablero.
 * - `resuelta(partida)`; `alAbrir(partida)`: arma el tablero en pantalla; `pintar()`; `alTecla(e)`: devuelve si la usó.
 * - `preferencias`: las propias del juego, con su valor inicial.
 * - `textos`: { idea, resuelto, dia ("Gemas del día"), final, finalDia, compartirDia(dia), compartirSubida(cuantos) }.
 */
export function crearPartidas({ slug, tramos, niveles, armarPartida: armar, dificultad, inicial, sirve, resuelta, alAbrir, pintar, alTecla, preferencias = {}, textos }) {
	const parametros = new URLSearchParams(location.search);
	const almacen = crearAlmacen(`gramonia-${slug}`);
	// `subida`: tableros resueltos subiendo. `dia`: { fecha, ayudas } del último día resuelto. `partidas`: la empezada
	// de cada modo, así jugar el del día no pisa la subida.
	const guardado = { hechos: [], subida: 0, dia: null, partidas: {}, silencio: false, ...preferencias, ...almacen.leer() };
	configurarSonido({
		preferencias: { efectos: !guardado.silencio, musica: !guardado.silencio },
		volumen: 0.5,
		alCambiar: ({ efectos }) => almacen.escribir({ silencio: !efectos }),
	});
	// { que, p (tablero armado), n, t (las casillas), notas, ayudas (pistas pedidas), pasos, pista } y lo que sume el juego
	let partida = null;

	// El último tablero armado: al retomar se pide dos veces el mismo, y los difíciles tardan
	let armado = { clave: null, p: null };
	const armarPartida = (que) => {
		const clave = JSON.stringify(que);
		if (armado.clave !== clave) armado = { clave, p: armar(que) };
		return armado.p;
	};

	const hoy = () => fechaArgentina(Date.now());
	const sonar = (...notas) => melodia(notas, 0.11, 'triangle', 0.18);
	const decir = (texto) => { $('globo').textContent = texto; };
	const terminada = () => !partida || resuelta(partida);
	const jugando = () => Boolean(partida) && pantallaVisible() === null && !terminada();

	const titulo = ({ modo, paso, fecha, nivel }) => {
		if (modo === 'subida') return `Tablero ${paso + 1}`;
		if (modo === 'dia') return `Del día · ${fechaCorta(fecha)}`;
		return nivel == null ? 'Al azar' : `Nivel ${nivel + 1}`;
	};

	function guardar() {
		const { que, t, notas, ayudas } = partida;
		if (terminada()) delete guardado.partidas[que.modo];
		else guardado.partidas[que.modo] = { que, t, notas, ayudas };
		almacen.escribir({ partidas: guardado.partidas });
	}

	function abrir(que, { t, notas = {}, ayudas = 0 } = {}) {
		activarAudio();
		const p = armarPartida(que);
		partida = { que, p, n: p.n, t: t ?? inicial(p), notas, ayudas, pasos: [], pista: null };
		alAbrir(partida);
		$('nivel').textContent = titulo(que);
		$('mesa').hidden = false;
		mostrar(null);
		decir(t ? 'Seguimos donde estabas.' : textos.idea);
		guardar();
		repintar();
	}

	// La partida empezada de un modo, si sirve: la del día, solo hoy; y si no se puede leer (otra versión, datos rotos),
	// se empieza de nuevo en vez de trabar el juego.
	function empezada(modo) {
		const g = guardado.partidas[modo];
		if (!g || !Array.isArray(g.t) || g.que?.modo !== modo) return null;
		if (modo === 'dia' && g.que.fecha !== hoy()) return null;
		if (modo === 'subida' && g.que.paso !== guardado.subida) return null;
		if (modo === 'niveles' && !niveles[g.que.nivel] && !tramos[g.que.tramo]) return null;
		return sirve(armarPartida(g.que), g.t) ? g : null;
	}
	const seguirOAbrir = (modo, nueva) => {
		const g = empezada(modo);
		if (g) abrir(g.que, g);
		else abrir({ modo, ...nueva() });
	};
	const jugarSubida = () => seguirOAbrir('subida', () => ({ paso: guardado.subida, semilla: semillaNueva() }));
	const jugarDia = () => seguirOAbrir('dia', () => ({ fecha: hoy() }));
	const jugarNivel = (nivel) => abrir({ modo: 'niveles', nivel });
	const jugarAlAzar = (tramo) => abrir({ modo: 'niveles', tramo, semilla: semillaNueva() });

	// ---------- Pantallas ----------
	function repintar() {
		pintar();
		$('b-deshacer').disabled = !partida.pasos.length;
	}

	function pintarSonido() {
		$('b-sonido').textContent = estaSilenciado() ? '🔇' : '🔊';
		$('b-sonido').setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
	}

	function irAlInicio() {
		$('mesa').hidden = true;
		const { subida } = guardado;
		$('b-dia').textContent = `📅 ${textos.dia} · ${fechaCorta(hoy())}`;
		$('inicio-estado').textContent = subida ? `Subiendo la montaña, vas por el tablero ${subida + 1}.` : 'Subiendo la montaña, los tableros se ponen cada vez más difíciles.';
		mostrar('p-inicio');
	}

	const compartirDia = (contenedor, dia) => ofrecerCompartir(contenedor, { texto: textos.compartirDia(dia), url: linkDelJuego('?modo=dia') });

	function irAlDia() {
		$('mesa').hidden = true;
		const resuelto = resueltoHoy(guardado.dia, hoy()), aMedias = empezada('dia');
		$('dia-fecha').textContent = fechaCorta(hoy());
		$('dia-estado').textContent = resuelto ? `Hoy ya lo resolviste: ${conAyudas(resuelto.ayudas)} · Mañana hay otro` : aMedias ? 'Lo dejaste empezado.' : 'Mañana hay otro.';
		$('b-dia-jugar').textContent = aMedias ? '▶ Seguir' : resuelto ? '▶ Volver a jugar' : '▶ Jugar';
		if (resuelto) compartirDia($('dia-compartir'), resuelto);
		else $('dia-compartir').hidden = true;
		mostrar('p-dia');
		$('b-dia-jugar').focus();
	}

	function irANiveles() {
		$('mesa').hidden = true;
		pintarNiveles($('niveles'), { tramos, hechos: guardado.hechos, alElegir: jugarNivel, alAzar: jugarAlAzar });
		const g = empezada('niveles');
		$('b-seguir-nivel').hidden = !g;
		if (g) {
			$('b-seguir-nivel').textContent = `▶ Seguir: ${titulo(g.que)}`;
			$('b-seguir-nivel').onclick = () => abrir(g.que, g);
		}
		mostrar('p-niveles');
	}

	function pausar() {
		if (!jugando()) return;
		mostrar('p-pausa');
		$('b-seguir').focus();
	}
	const seguir = () => mostrar(null);

	function cambiarSonido() {
		activarAudio();
		alternarSilencio();
		pintarSonido();
	}

	// ---------- Jugadas ----------
	/** Antes de cada cambio: guarda el paso para deshacerlo y cierra la pista abierta. */
	function recordar() {
		partida.pasos.push([partida.t.slice(), structuredClone(partida.notas)]);
		partida.pista = null;
	}

	function deshacer() {
		if (!jugando() || !partida.pasos.length) return;
		[partida.t, partida.notas] = partida.pasos.pop();
		partida.pista = null;
		sonar(300);
		guardar();
		repintar();
		decir('Un paso para atrás.');
	}

	/** Muestra una pista ({ i, casillas, … }) y la cuenta. El segundo toque la hace el juego. */
	function mostrarPista(pista, texto) {
		partida.pista = pista;
		partida.ayudas++;
		guardar();
		sonar(660);
		repintar();
		decir(texto);
	}

	// Guarda lo logrado y prepara el cartel del final. Devuelve [texto, acción] del botón para seguir, o null.
	function anotarResultado({ modo, fecha, nivel, tramo }, ayudas) {
		const compartir = $('fin-compartir');
		compartir.hidden = true;
		$('fin-texto').textContent = textos.final;
		if (modo === 'subida') {
			guardado.subida++;
			almacen.escribir({ subida: guardado.subida });
			const sube = dificultad(guardado.subida) !== dificultad(guardado.subida - 1);
			$('fin-texto').textContent = `Ya subiste ${guardado.subida} ${guardado.subida === 1 ? 'tablero' : 'tableros'} de la montaña.${sube ? ' ¡Ojo, el que sigue es más difícil!' : ''}`;
			ofrecerCompartir(compartir, { texto: textos.compartirSubida(guardado.subida) });
			return ['Seguir subiendo', jugarSubida];
		}
		if (modo === 'dia') {
			guardado.dia = anotarDia(guardado.dia, fecha, ayudas);
			almacen.escribir({ dia: guardado.dia });
			$('fin-texto').textContent = textos.finalDia;
			compartirDia(compartir, guardado.dia);
			return null;
		}
		if (nivel == null) return ['Otro al azar', () => jugarAlAzar(tramo)];
		if (!guardado.hechos.includes(nivel)) {
			guardado.hechos.push(nivel);
			almacen.escribir({ hechos: guardado.hechos });
		}
		return nivel + 1 < niveles.length ? ['Siguiente', () => jugarNivel(nivel + 1)] : null;
	}

	function ganar() {
		const esta = partida, { que, ayudas } = partida;
		const siguiente = anotarResultado(que, ayudas);
		partida.pasos = [];
		repintar();
		decir(textos.resuelto);
		sonar(523, 659, 784, 1047);
		$('b-siguiente').hidden = !siguiente;
		if (siguiente) [$('b-siguiente').textContent, $('b-siguiente').onclick] = siguiente;
		$('b-fin-niveles').hidden = que.modo !== 'niveles';
		setTimeout(() => {
			if (partida !== esta) return;
			mostrar('p-fin');
			$('p-fin').querySelector('button:not([hidden])').focus();
		}, 700);
	}

	// ---------- Botones y teclado ----------
	$('b-subida').addEventListener('click', jugarSubida);
	$('b-dia').addEventListener('click', irAlDia);
	$('b-dia-jugar').addEventListener('click', jugarDia);
	$('b-pausa').addEventListener('click', pausar);
	$('b-seguir').addEventListener('click', seguir);
	$('b-sonido').addEventListener('click', cambiarSonido);
	$('b-deshacer').addEventListener('click', deshacer);
	for (const b of document.querySelectorAll('[data-ir]')) b.addEventListener('click', b.dataset.ir === 'niveles' ? irANiveles : irAlInicio);
	escucharTeclas({
		alEspacio() {
			if (pantallaVisible() === 'p-inicio') jugarSubida();
			else if (pantallaVisible() === 'p-dia') jugarDia();
		},
		alPausa: () => (pantallaVisible() === 'p-pausa' ? seguir() : pausar()),
		alSonido: cambiarSonido,
		alTecla: (e) => jugando() && alTecla(e),
	});

	const partidas = {
		get actual() { return partida; },
		guardado,
		preferir(cambios) {
			Object.assign(guardado, cambios);
			almacen.escribir(cambios);
		},
		/** La primera pantalla: el menú, o el del día con `?modo=dia` (el link que se comparte). */
		iniciar() {
			pintarSonido();
			if (parametros.get('modo') === 'dia') irAlDia();
			else irAlInicio();
		},
		abrir, jugando, terminada, guardar, repintar, recordar, mostrarPista, ganar, decir, sonar,
	};
	if (parametros.get('debug') === '1') window.juego = { get partida() { return partida; }, abrir };
	return partidas;
}
