import { PERSONAJE, ROCANON, OBJETOS, COLORES, MUNDO, FISICA, VIDAS, META_TELA, META_FLORES, PUNTOS, BONUS, PODER, MUSICA, FLOR, FONDOS, VIOLETA_FINAL, VUELO, velocidadDeVigas } from './config.js';
import { pasoVertical, cortarSalto } from './fisica.js';
import { Mundo, ALTO_PINCHO, GROSOR_PLATAFORMA, VUELO_Y_MIN, VUELO_Y_MAX, probarGenerador } from './mundo.js';
import { cargarSheets, cargarImagen, tintarCaperuza, tintarFlor, arcoirisPorMatiz, cuadroADataUrl } from './sprites.js';
import { crearDibujo } from './dibujo.js';
import { crearBoton } from '../comun/entrada.js';
import { mostrar as mostrarPantalla } from '../comun/pantallas.js';
import { ofrecerCompartir } from '../comun/compartir.js';
import { ajustarLienzo } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { paleta } from '../comun/estetica.js';
import { activarAudio, alternarSilencio, estaSilenciado, sonidos, tocarMusica, pausarMusica, seguirMusica, pararMusica, ritmoMusica } from './sonido.js';
import { leerProgreso, guardarNivel, guardarRecord, guardarCompleto } from './guardado.js';
import { nuevoEstado, tomarObjeto, perderCorazon, pasarDeNivel, premiosPorPuntos, empezarVuelo, diaDeVuelo, faseDelCielo, escenarioDeVuelo, velocidadActualDeVuelo, sumarFlores, floresDeLaFase } from './reglas.js';
import { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } from './ranking.js';

const PALETA = paleta();

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const tactil = () => matchMedia('(any-pointer: coarse)').matches;
const PASO = 1 / 120; // Pasos fijos: el servidor repite la partida paso a paso para verificar el puntaje
const $ = (id) => document.getElementById(id);

const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });

const vista = { escala: 1, dpr: 1, ancho: MUNDO.anchoMin, offY: 0, cssW: 0, cssH: 0 };

function redimensionar() {
	const cssW = window.innerWidth, cssH = window.innerHeight;
	// En horizontal manda el alto; en vertical, el ancho mínimo (y el mundo queda centrado, con cielo y piso de más)
	const vertical = cssH > cssW;
	const escala = Math.min(cssH / MUNDO.alto, cssW / (vertical ? MUNDO.anchoMinVertical : MUNDO.anchoMin));
	const dpr = ajustarLienzo(lienzo, cssW, cssH);
	Object.assign(vista, {
		escala, dpr, cssW, cssH,
		ancho: Math.min(cssW / escala, MUNDO.anchoMax * 1.6),
		offY: (cssH - MUNDO.alto * escala) / 2,
		pos: vertical ? MUNDO.posJugadoraVertical : MUNDO.posJugadora,
	});
}
window.addEventListener('resize', redimensionar);
redimensionar();

const juego = {
	estado: 'cargando',
	pasos: 0,
	registro: null,
	nivel: 0, // 0 = tela, 1..7 = colores, 8 = tramo final hasta la pluma, 9 = vuelo con el Rocanón
	contador: 0,
	vidas: VIDAS.inicio,
	puntos: 0,
	mundo: null,
	camX: 0,
	t: 0,
	temblor: 0,
	particulas: [],
	final: null,
	rocanon: null,
	tVuelo: 0,
	escalaVuelo: VUELO.escala,
	faseVista: 0,
	camDesfase: 0, // al despegar, el centro del Rocanón queda más adelante que Regina
};

const regina = {
	x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0,
	enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0,
	caperuza: null, anim: 'correr', cuadro: 0, tAnim: 0, saltito: 0, triste: 0, poder: 0,
	caja() {
		if (this.vuelo) {
			const w = VUELO.caja.ancho / 2, h = VUELO.caja.alto / 2;
			return { x0: this.x - w, x1: this.x + w, y0: this.y - h, y1: this.y + h };
		}
		const m = (PERSONAJE.caja.ancho / 2) * 0.8;
		return { x0: this.x - m, x1: this.x + m, y0: this.y - PERSONAJE.caja.alto, y1: this.y - 4 };
	},
};

const caperuzaDeNivel = (n) => (n === 0 ? null : n === 1 ? 'blanca' : n - 2);
const enTramoFinal = () => juego.nivel === 8;
const enVuelo = () => juego.nivel === VUELO.nivel;
const meta = () => (juego.nivel === 0 ? META_TELA : juego.nivel >= 8 ? Infinity : META_FLORES);

let recursos = null;
let avisoHasta = 0;
let dibujo = null;
let entrada = null;

async function cargar() {
	const [reginaSheets, rocanon, objetos] = await Promise.all([
		cargarSheets(PERSONAJE.cuadros, PERSONAJE.carpeta),
		cargarSheets(ROCANON.cuadros, ROCANON.carpeta),
		cargarSheets(OBJETOS.cuadros, OBJETOS.carpeta),
	]);
	const flores = COLORES.map((_, i) => tintarFlor((objetos[FLOR.imagen] || objetos.flor).img, i));
	recursos = {
		regina: reginaSheets,
		rocanon,
		objetos,
		flores,
		fondos: await cargarFondos(),
		tinte: tintarCaperuza,
		iconoFlor: flores.map((c) => c.toDataURL()),
		iconoTela: objetos.tela.img.src,
		iconoPluma: objetos.pluma.img.src,
	};
	dibujo = crearDibujo(ctx, recursos);
	for (let i = 0; i < VIDAS.max; i++) {
		const img = new Image();
		img.className = 'corazon';
		img.alt = '';
		img.src = objetos.corazon ? objetos.corazon.img.src : '';
		hud.vidas.append(img);
	}
}

// Fondos en acuarela. Si no cargan, el juego sigue con el cielo dibujado.
async function cargarFondos() {
	try {
		const r = await fetch(FONDOS.json);
		if (!r.ok) return null;
		const defs = await r.json();
		const fondos = {};
		await Promise.all(Object.entries(defs).map(async ([k, d]) => (fondos[k] = { ...d, img: await cargarImagen(FONDOS.carpeta + d.imagen) })));
		return fondos;
	} catch (e) {
		console.warn('Sin fondos:', e.message);
		return null;
	}
}

const hud = {
	vidas: $('vidas'),
	icono: $('icono-objetivo'),
	cuenta: $('cuenta'),
	contador: $('contador'),
	arcoiris: $('arcoiris'),
	puntos: $('puntos'),
	poder: $('poder'),
	poderSeg: $('poder-seg'),
	dia: $('dia'),
};

COLORES.forEach((c) => {
	const s = document.createElement('span');
	s.title = c.titulo;
	hud.arcoiris.append(s);
});

function vidaPorPuntos() {
	for (const p of premiosPorPuntos(juego, juego.estado === 'jugando')) {
		sonidos.corazon();
		brillos(regina.x, regina.y - 60, '#e5383b', 8, 'corazon');
		if (p.vida) aviso('¡Una vida más!', `Llegaste a ${p.marca} puntos.`, 1.8, { chico: true });
		else avisoBonusCorazon(p, `¡Llegaste a ${p.marca} puntos con todos los corazones!`);
		pulsarContador();
	}
}

function avisoBonusCorazon(b, motivo) {
	aviso(b.puntos ? `+${b.puntos} puntos` : `+${b.flores} ${juego.nivel === 0 ? 'telas' : 'flores'}`, motivo, 1.8, { chico: true });
}

function actualizarHud() {
	vidaPorPuntos();
	[...hud.vidas.children].forEach((el, i) => {
		el.classList.toggle('vacio', i >= juego.vidas);
		el.style.display = i < Math.max(VIDAS.inicio, juego.vidas) ? '' : 'none';
	});
	hud.vidas.setAttribute('aria-label', `${juego.vidas} vidas`);
	hud.dia.hidden = !enVuelo();
	if (enVuelo()) {
		hud.icono.src = recursos.iconoFlor[juego.fase % COLORES.length];
		hud.icono.alt = 'Flores hasta que cambie el cielo';
		hud.dia.textContent = `${VUELO.fases[faseDelCielo(juego)].icono} Día ${diaDeVuelo(juego)}`;
		avisarFase();
	} else if (juego.nivel === 0) {
		hud.icono.src = recursos.iconoTela;
		hud.icono.alt = 'Tela';
	} else if (enTramoFinal()) {
		hud.icono.src = recursos.iconoPluma;
		hud.icono.alt = 'Distancia hasta la pluma';
	} else {
		hud.icono.src = recursos.iconoFlor[juego.nivel - 1];
		hud.icono.alt = `Flor ${COLORES[juego.nivel - 1].nombre}`;
	}
	hud.cuenta.textContent = enVuelo()
		? `${juego.contador}/${floresDeLaFase(juego)}`
		: enTramoFinal()
		? `${Math.round(juego.mundo.avanceFinal(regina.x) * 100)}%`
		: `${Math.min(juego.contador, meta())}/${meta()}`;
	const completos = Math.max(0, juego.nivel - 1);
	[...hud.arcoiris.children].forEach((el, i) => {
		el.style.background = i < completos ? COLORES[i].css : '';
		el.classList.toggle('actual', i === juego.nivel - 1 && i >= completos);
	});
	hud.puntos.textContent = `${juego.puntos} pts`;
}

function avisarFase() {
	if (juego.fase === juego.faseVista) return;
	juego.faseVista = juego.fase;
	const f = VUELO.fases[faseDelCielo(juego)];
	const dia = diaDeVuelo(juego);
	const nuevoEscenario = faseDelCielo(juego) === 0 && (dia - 1) % VUELO.diasPorEscenario === 0;
	if (nuevoEscenario) aviso(`${f.icono} ${VUELO.escenarios[escenarioDeVuelo(juego)].aviso}`, `Día ${dia}: ¡ya van ${dia} días volando con el Rocanón!`, 3);
	else if (faseDelCielo(juego) === 0 && dia === VUELO.vigasMoviles.desdeDia) aviso(`${f.icono} ${f.aviso} Día ${dia}`, '¡Cuidado: ahora las vigas suben y bajan!', 3);
	else if (faseDelCielo(juego) === 0) {
		const masRapido = velocidadDeVigas(dia) > velocidadDeVigas(dia - 1) ? ' Las vigas se mueven más rápido.' : '';
		aviso(`${f.icono} ${f.aviso} Día ${dia}`, `¡Ya van ${dia} días volando con el Rocanón!${masRapido}`, 2.6);
	}
	else aviso(`${f.icono} ${f.aviso}`, `${floresDeLaFase(juego)} flores más y cambia el cielo.`, 2.2);
	sonidos.festejo();
	brillos(regina.x, regina.y, PALETA.oro, 18);
}

function mostrar(id) {
	mostrarPantalla(id);
	if (id && id !== 'p-pausa') {
		$('aviso').hidden = true;
		avisoHasta = 0;
	}
	$('hud').hidden = !['jugando', 'pausa', 'final', 'llorando'].includes(juego.estado);
}

// `chico`: premios en medio de la partida (corazón, flor de fuego, puntos extra), que no tapen el juego
function aviso(texto, detalle = '', segundos = 2.6, { chico = false } = {}) {
	const el = $('aviso');
	el.classList.toggle('chico', chico);
	el.innerHTML = '';
	el.append(texto);
	if (detalle) {
		const s = document.createElement('small');
		s.textContent = detalle;
		el.append(s);
	}
	el.hidden = false;
	// Reinicia la animación de entrada
	el.style.animation = 'none';
	void el.offsetWidth;
	el.style.animation = '';
	avisoHasta = juego.t + segundos;
}

function imagenRegina(caperuza, { triste = false } = {}) {
	const c = recursos.regina;
	const sheet = caperuza == null ? (triste ? c.llorando : c.frente) : triste ? c.triste : c.frente_caperuza;
	const fuente = caperuza == null ? sheet.img : tintarCaperuza(sheet, caperuza);
	return cuadroADataUrl(fuente, sheet, 0, 200);
}

const musicaDeNivel = (n) => MUSICA.carpeta + (n === VUELO.nivel ? MUSICA.final : n >= MUSICA.desdeNivel ? MUSICA.rapido : MUSICA.juego);

function pantallaInicio() {
	const prog = leerProgreso();
	juego.estado = 'inicio';
	juego.nivel = prog.nivel;
	juego.rocanon = null;
	juego.particulas = [];
	pararMusica();
	$('inicio-regina').src = imagenRegina(caperuzaDeNivel(prog.nivel));
	$('inicio-texto').textContent =
		prog.nivel === 8
			? 'Seguís donde quedaste: ya tenés los siete colores. ¡Falta llegar a la pluma del Rocanón!'
			: prog.nivel > 0
			? `Seguís donde quedaste: ahora toca juntar flores ${COLORES[prog.nivel - 1].plural}.`
			: 'Juntá las flores de los siete colores para teñir la caperuza de Regina.';
	$('b-de-cero').hidden = prog.nivel === 0;
	// Quien ya llegó a la pluma alguna vez puede volar directo con el Rocanón
	$('b-volar').hidden = !prog.completo;
	$('inicio-record').textContent = [prog.completo ? '¡Ya completaste el arcoíris!' : '', prog.record ? `Récord: ${prog.record} puntos.` : ''].filter(Boolean).join(' ');
	juego.mundo = new Mundo({ nivel: prog.nivel, debug: DEBUG });
	reiniciarRegina(caperuzaDeNivel(prog.nivel));
	mostrar('p-inicio');
	prepararPartida();
}

// El servidor repite la partida con estos eventos para calcular el puntaje (verificar-partida.js).
function anotar(...evento) {
	if (juego.registro) juego.registro.eventos.push(evento);
}

function reiniciarRegina(caperuza) {
	Object.assign(regina, { x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0, enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0, caperuza, saltito: 0, triste: 0, poder: 0, oculta: false, vuelo: false });
	hud.poder.hidden = true;
	regina.anim = caperuza == null ? 'correr' : 'correrCaperuza';
}

// Empieza una partida. La semilla del mundo la da el servidor (pedida de antemano); sin red, se juega igual
// con una semilla cualquiera, pero esa partida no va al ranking.
async function empezar(nivel) {
	if (juego.estado === 'empezando') return;
	const antes = juego.estado;
	juego.estado = 'empezando';
	const p = await tomarPartida();
	if (juego.estado !== 'empezando') return;
	juego.estado = antes;
	juego.pasos = 0;
	juego.registro = { partida: p ? p.partida : null, nivelInicial: nivel, eventos: [], prueba: DEBUG };
	juego.semilla = p ? p.semilla : null;
	Object.assign(juego, nuevoEstado(nivel));
	juego.rocanon = null;
	juego.particulas = [];
	empezarNivel(nivel);
}

function empezarNivel(nivel) {
	juego.nivel = nivel;
	juego.contador = 0;
	juego.mundo = new Mundo({ nivel, debug: DEBUG, semilla: juego.semilla });
	reiniciarRegina(caperuzaDeNivel(nivel));
	juego.camDesfase = 0;
	if (nivel === VUELO.nivel) {
		arcoirisPorMatiz(recursos.rocanon.con_regina, VIOLETA_FINAL);
		Object.assign(regina, { caperuza: 'arcoiris', vuelo: true, enPiso: false, y: (VUELO_Y_MIN + VUELO_Y_MAX) / 2 });
		Object.assign(juego, { tVuelo: 0, escalaVuelo: VUELO.escala, faseVista: 0, anguloVigas: 0, fuerzaVigas: 0 });
	}
	juego.estado = 'jugando';
	mostrar(null);
	actualizarHud();
	tocarMusica(musicaDeNivel(nivel), MUSICA.volumen);
	pretintarSiguiente();
	if (nivel === 0) aviso(`Juntá ${META_TELA} pedazos de tela`, tactil() ? 'Tocá ↑ para saltar. Si lo mantenés, saltás más alto.' : 'Hacé clic o apretá Espacio para saltar. Si lo mantenés, saltás más alto.', 4);
	else if (nivel === 8) avisoTramoFinal();
	else if (nivel === VUELO.nivel) avisoVuelo();
	else aviso(`¡A juntar flores ${COLORES[nivel - 1].plural}!`, `Necesitás ${META_FLORES}. Las de otros colores suman puntos.`, 3.2);
}

function saltar() {
	regina.vy = -FISICA.impulso;
	regina.tSosten = 0;
	regina.enPiso = false;
	regina.superficie = null;
	regina.coyote = 0;
	regina.memoria = 0;
	// Si ya soltó (salto "guardado" de antes de aterrizar), sale un salto corto
	if (!entrada.apretado) cortarSalto(regina);
	sonidos.salto();
}

const medioAncho = () => (PERSONAJE.caja.ancho / 2) * 0.8;

// De costado: no la deja atravesar, la empuja un poco para atrás y cae pegada a la viga
function choqueLateral(prevX) {
	const c = regina, m = medioAncho();
	for (const p of juego.mundo.plataformas) {
		if (p.nube) continue;
		const verticalmente = c.y > p.y + 1 && c.y - PERSONAJE.caja.alto < p.y + GROSOR_PLATAFORMA;
		if (verticalmente && prevX + m <= p.x + 0.5 && c.x + m > p.x) {
			c.x = p.x - m - MUNDO.empujon;
			if (c.enPiso) continue; // (no pasa: las vigas dejan lugar para correr por debajo)
			c.vy = Math.max(c.vy, 60);
			c.tSosten = FISICA.sostenMax;
			rebotar(p.x, c.y - PERSONAJE.caja.alto / 2);
			return;
		}
	}
}

function choqueCabeza(prevY) {
	const c = regina, m = medioAncho();
	for (const p of juego.mundo.plataformas) {
		if (p.nube) continue;
		const abajo = p.y + GROSOR_PLATAFORMA;
		const encima = c.x + m > p.x && c.x - m < p.x + p.ancho;
		if (encima && prevY - PERSONAJE.caja.alto >= abajo - 1 && c.y - PERSONAJE.caja.alto < abajo) {
			c.y = abajo + PERSONAJE.caja.alto;
			c.vy = MUNDO.rebote;
			c.tSosten = FISICA.sostenMax;
			rebotar(c.x, abajo);
			return;
		}
	}
}

let ultimoRebote = 0;
function rebotar(x, y) {
	juego.temblor = Math.max(juego.temblor, 0.12);
	if (juego.t - ultimoRebote > 0.25) sonidos.viga();
	ultimoRebote = juego.t;
	brillos(x, y, '#d9c7b0', 5);
}

function soltarPiso() {
	regina.enPiso = false;
	regina.superficie = null;
	regina.coyote = FISICA.coyote;
	regina.vy = 0;
	regina.tSosten = FISICA.sostenMax; // caer de un borde no da "impulso extra"
}

function aterrizar(prevY) {
	const m = medioAncho();
	for (const p of juego.mundo.plataformas) {
		if (regina.x + m > p.x && regina.x - m < p.x + p.ancho && prevY <= p.y + 1 && regina.y >= p.y) {
			return posar(p.y, p);
		}
	}
	if (prevY <= MUNDO.pisoY + 1 && regina.y >= MUNDO.pisoY && hayPisoPara(regina.x)) posar(MUNDO.pisoY, null);
}

function posar(y, superficie) {
	regina.y = y;
	regina.vy = 0;
	regina.enPiso = true;
	regina.superficie = superficie;
	polvo(regina.x, y, 5);
}

function sigueApoyada() {
	const s = regina.superficie;
	if (s) {
		const m = medioAncho();
		return regina.x - m < s.x + s.ancho && regina.x + m > s.x;
	}
	return hayPisoPara(regina.x);
}

// Con la flor de fuego, Regina corre por encima de los pozos
const hayPisoPara = (x) => regina.poder > 0 || juego.mundo.hayPiso(x);

function perderVida(motivo) {
	anotar('d', juego.pasos);
	perderCorazon(juego);
	juego.temblor = 0.3;
	sonidos.dano();
	actualizarHud();
	if (motivo === 'pozo') reaparecer();
	if (juego.vidas <= 0) return llorar();
	if (regina.vuelo) {
		// Volando no se frena: sigue, parpadeando mientras es invulnerable
		brillos(regina.x, regina.y, '#e5383b', 8, 'corazon');
		regina.invul = FISICA.invulnerable + 0.5;
		return;
	}
	regina.triste = PERSONAJE.tristeza;
	regina.invul = PERSONAJE.tristeza + FISICA.invulnerable;
}

function poseTriste() {
	regina.anim = regina.caperuza == null ? 'llorando' : 'triste';
	regina.cuadro = 0;
}

function llorar() {
	juego.estado = 'llorando';
	juego.llanto = 0;
	regina.invul = 0;
	regina.triste = 0;
	regina.poder = 0;
	regina.vy = 0;
	if (!regina.vuelo) poseTriste();
	pararMusica();
	sonidos.llanto();
}

// Después de caer en un pozo: una nube segura un poco más arriba, larga hasta pasar el pozo
function reaparecer() {
	const m = juego.mundo;
	const v = m.velocidadEn(regina.x);
	let x0 = regina.x - 60;
	let x1 = regina.x + Math.max(220, v * 1.3);
	for (const p of m.pozos) if (p.x1 > x0 && p.x0 < x1 + 40) x1 = Math.max(x1, p.x1 + 80);
	const nube = { x: x0, y: MUNDO.pisoY - 110, ancho: x1 - x0, nube: true };
	m.plataformas.push(nube);
	Object.assign(regina, { y: nube.y, vy: 0, enPiso: true, superficie: nube, coyote: 0 });
	brillos(regina.x, nube.y - 40, '#fff', 12);
}

function gameOver() {
	juego.estado = 'gameover';
	guardarRecord(juego.puntos);
	$('gameover-regina').src = imagenRegina(regina.caperuza, { triste: true });
	const dias = diaDeVuelo(juego);
	$('gameover-texto').textContent = enVuelo()
		? `Volaste ${dias} ${dias === 1 ? 'día' : 'días'} con el Rocanón. Reintentá para volar de nuevo desde el día 1, con 3 corazones.`
		: juego.nivel === 0
			? 'Volvés a empezar a juntar tela, con 3 corazones.'
			: enTramoFinal()
			? 'Volvés a correr hasta la pluma desde el principio del tramo, con 3 corazones. Los siete colores ya los tenés.'
			: `Volvés a buscar flores ${COLORES[juego.nivel - 1].plural} desde 0, con 3 corazones. Los colores que ya tenés no se pierden.`;
	mostrar('p-gameover');
	if (juego.puntos > 0) ofrecerCompartir($('gameover-compartir'), { texto: `🌸 Regina y las flores del arcoíris: hice ${juego.puntos} puntos. ¿Me ganás?` });
	else $('gameover-compartir').hidden = true;
	ofrecerGuardado($('gameover-ranking'), { registro: juego.registro, puntaje: juego.puntos, alVerRanking: abrirRanking });
	prepararPartida();
	$('b-reintentar').focus();
}

function tomar(o) {
	o.tomado = true;
	o.borrar = true;
	const x = regina.poder > 0 ? PODER.multiplicador : 1;
	if (x > 1) anotar('o', juego.pasos, o.id, x);
	else anotar('o', juego.pasos, o.id);
	const r = tomarObjeto(juego, o, x);
	if (r.tipo === 'tela') {
		sonidos.tela();
		brillos(o.x, o.y, '#fff', 6);
		if (juego.nivel === 0) pulsarContador();
	} else if (r.tipo === 'objetivo' || r.tipo === 'otra') {
		if (r.tipo === 'objetivo') {
			sonidos.flor(o.color);
			pulsarContador();
		} else sonidos.otraFlor();
		brillos(o.x, o.y, COLORES[o.color].css, 6);
	} else if (r.tipo === 'corazon') {
		if (r.bonusCorazon) {
			avisoBonusCorazon(r.bonusCorazon, '¡Ya tenías todos los corazones!');
			pulsarContador();
		}
		sonidos.corazon();
		brillos(o.x, o.y, '#e5383b', 8, 'corazon');
	} else if (r.tipo === 'poder') {
		regina.poder = PODER.duracion;
		sonidos.poder();
		COLORES.forEach((c) => brillos(o.x, o.y, c.css, 3));
		aviso('¡Flor de fuego!', `${PODER.duracion} segundos invencible. ¡Flores x${PODER.multiplicador}!`, 2.2, { chico: true });
	} else if (r.tipo === 'pluma') {
		juego.bonusFinal = r;
		return empezarFinal();
	}
	if (r.racha) {
		aviso(`+${BONUS.racha} puntos`, `¡${juego.racha} seguidas sin perder corazones!`, 1.6, { chico: true });
		brillos(regina.x, regina.y - 60, PALETA.oro, 10);
	}
	actualizarHud();
}

function pulsarContador() {
	hud.contador.classList.remove('festeja');
	void hud.contador.offsetWidth;
	hud.contador.classList.add('festeja');
}

// Sin frenar: Regina sigue corriendo, la caperuza cambia de color en el momento y lo que ya se ve sigue ahí
function completarNivel() {
	const n = juego.nivel;
	const nueva = n === 0 ? 'blanca' : n - 1;
	regina.caperuza = nueva;
	brillos(regina.x, regina.y - 60, nueva === 'blanca' ? '#fff' : COLORES[nueva].css, 24);
	brillos(regina.x, regina.y - 60, PALETA.oro, 10);
	sonidos.festejo();
	const sinDano = pasarDeNivel(juego);
	guardarNivel(juego.nivel);
	anotar('n', juego.pasos, regina.x);
	juego.mundo.pasarANivel(juego.nivel, regina.x);
	if (juego.nivel === MUSICA.desdeNivel) tocarMusica(musicaDeNivel(juego.nivel), MUSICA.volumen);
	const premio = sinDano ? ` ¡+${BONUS.nivelSinDano} puntos por no perder corazones!` : '';
	if (sinDano) brillos(regina.x, regina.y - 60, PALETA.oro, 16);
	if (n === 0) aviso('¡Regina tiene su caperuza!', `Ahora, a buscar los colores del arcoíris.${premio}`, 3.2);
	else if (n < 7) aviso(`¡Caperuza ${COLORES[n - 1].nombre}!`, `Ahora tocan las flores ${COLORES[n].plural}.${premio}`, 3.2);
	else aviso('¡Completaste el arcoíris!', `Ahora corré hasta la pluma del Rocanón. ¡Ojo, que se pone difícil!${premio}`, 3.4);
	actualizarHud();
	pretintarSiguiente();
}

// Teñir la caperuza lleva un momento: se hace de antemano con el color que viene, no justo al cambiar
function pretintarSiguiente() {
	const siguiente = juego.nivel >= 1 && juego.nivel <= 7 ? juego.nivel - 1 : null;
	if (siguiente == null) return;
	setTimeout(() => {
		for (const k of ['correr_caperuza', 'triste']) if (recursos.regina[k]) tintarCaperuza(recursos.regina[k], siguiente);
	}, 300);
}

function avisoTramoFinal() {
	aviso('¡A buscar la pluma del Rocanón!', 'Corré hasta el final, sin perder los corazones.', 3.2);
}

function empezarFinal() {
	juego.estado = 'final';
	juego.final = { t: 0, mostrado: false, juntos: false };
	// La pluma vuelve multicolor la caperuza (también en las imágenes de los dos volando y del final)
	regina.caperuza = 'arcoiris';
	tintarCaperuza(recursos.regina.frente_caperuza, 'arcoiris');
	for (const k of ['con_regina', 'abrazo', 'subiendo']) if (recursos.rocanon[k]) arcoirisPorMatiz(recursos.rocanon[k], VIOLETA_FINAL);
	regina.anim = 'quietaCaperuza';
	regina.cuadro = 0;
	regina.saltito = 0;
	regina.poder = 0;
	regina.invul = 0;
	// Por si la agarró saltando: baja al piso
	regina.y = MUNDO.pisoY;
	regina.enPiso = true;
	sonidos.pluma();
	tocarMusica(MUSICA.carpeta + MUSICA.final, MUSICA.volumen);
	brillos(regina.x, regina.y - 60, PALETA.oro, 30);
	brillos(regina.x, regina.y - 60, PALETA.fuego, 12);
	const x0 = juego.camX + vista.ancho + 200;
	juego.rocanon = { sheet: 'volando', x: x0, y: -120, x0, y0: -120 };
	const b = juego.bonusFinal || {};
	const extras = [b.bonusNivel && `+${BONUS.nivelSinDano} por el tramo sin perder corazones`, b.perfecta && `+${BONUS.partidaPerfecta} por la partida perfecta`].filter(Boolean);
	aviso('¡La pluma del Rocanón!', extras.join(' · '), extras.length ? 3.4 : 2.4);
	actualizarHud();
}

function avisoVuelo() {
	aviso('¡A volar con el Rocanón!', `${tactil() ? 'Tocá ↑ para subir y ↓ para bajar.' : 'Con ↑ y ↓ subís y bajás (o con clic arriba o abajo).'} Con ${floresDeLaFase(juego)} flores cambia el cielo.`, 4.5);
}

// Desde acá vuela quien juega. El vuelo solo termina al quedarse sin corazones.
function despegar() {
	const r = juego.rocanon;
	const sheet = recursos.rocanon.con_regina;
	const esc = ROCANON.escalaMontada;
	// El centro del cuerpo, en el mismo lugar del dibujo (así no salta). El final lo dibuja con ancla [0.5, 0.6].
	regina.x = r.x + (VUELO.ancla[0] - 0.5) * sheet.ancho * esc;
	regina.y = Math.max(VUELO_Y_MIN, Math.min(VUELO_Y_MAX, r.y + (VUELO.ancla[1] - 0.6) * sheet.alto * esc));
	Object.assign(regina, { vuelo: true, oculta: false, vy: 0, invul: 0, poder: 0, enPiso: false, superficie: null });
	juego.rocanon = null;
	const camAntes = juego.camX;
	Object.assign(juego, { tVuelo: 0, escalaVuelo: esc, faseVista: 0, anguloVigas: 0, fuerzaVigas: 0, estado: 'jugando' });
	empezarVuelo(juego);
	anotar('n', juego.pasos, regina.x);
	juego.mundo.setNivel(VUELO.nivel);
	juego.mundo.reiniciarDesde(regina.x);
	juego.camDesfase = camAntes - (regina.x - vista.ancho * posCamara());
	guardarCompleto();
	avisoVuelo();
	actualizarHud();
}

function pasoFinal(dt) {
	const f = juego.final;
	const r = juego.rocanon;
	const T = ROCANON.tiempos;
	const conEscena = recursos.rocanon.abrazo && recursos.rocanon.subiendo;
	f.t += dt;
	const tx = regina.x + 75, ty = MUNDO.pisoY - 125;
	if (f.t < T.baja) {
		const p = 1 - (1 - f.t / T.baja) ** 3;
		r.x = r.x0 + (tx - r.x0) * p;
		r.y = r.y0 + (ty - r.y0) * p + Math.sin(f.t * 5) * 10 * (1 - p);
		return;
	}
	let k = f.t - T.baja;
	if (conEscena) {
		if (k < T.abrazo) {
			if (r.sheet !== 'abrazo') {
				Object.assign(r, { sheet: 'abrazo', x: regina.x, y: MUNDO.pisoY });
				regina.oculta = true;
				sonidos.corazon();
				brillos(regina.x + 60, MUNDO.pisoY - 110, PALETA.oro, 18);
			}
			if (Math.random() < dt * 4) brillos(regina.x + 20 + Math.random() * 60, MUNDO.pisoY - 110 - Math.random() * 40, '#e5383b', 1, 'corazon');
			return;
		}
		k -= T.abrazo;
		if (k < T.subida) {
			if (r.sheet !== 'subiendo') {
				Object.assign(r, { sheet: 'subiendo', x: regina.x, y: MUNDO.pisoY });
				sonidos.salto();
				brillos(regina.x + 40, MUNDO.pisoY - 60, PALETA.oro, 8);
			}
			return;
		}
		k -= T.subida;
	}
	if (!f.juntos) {
		f.juntos = true;
		sonidos.final();
		Object.assign(r, { sheet: 'con_regina', x: regina.x + 55, y: MUNDO.pisoY - 115, vx: 0 });
		regina.oculta = true;
		brillos(r.x, r.y, PALETA.oro, 20);
	}
	if (k > 0.4) {
		r.vx = Math.min(520, (r.vx || 0) + 260 * dt);
		r.x += r.vx * dt;
		r.y -= (60 + k * 50) * dt;
	} else {
		r.y -= 40 * dt;
	}
	if (Math.random() < dt * 10) brillos(r.x - 60, r.y + 10, Math.random() < 0.5 ? PALETA.oro : PALETA.fuego, 1);
	if (k > T.vuelo) despegar();
}

function brillos(x, y, color, n, forma = 'estrella') {
	for (let i = 0; i < n; i++) {
		const a = Math.random() * Math.PI * 2;
		const v = 60 + Math.random() * 140;
		const vida = 0.5 + Math.random() * 0.6;
		juego.particulas.push({
			x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (forma === 'corazon' ? 80 : 40), vida, vidaMax: vida,
			r: forma === 'corazon' ? 7 + Math.random() * 4 : 3 + Math.random() * 4, color, forma, giro: Math.random() * 3,
		});
	}
}

function polvo(x, y, n) {
	for (let i = 0; i < n; i++) {
		const vida = 0.25 + Math.random() * 0.2;
		juego.particulas.push({ x: x + (Math.random() - 0.5) * 20, y, vx: -60 - Math.random() * 60, vy: -20 - Math.random() * 40, vida, vidaMax: vida, r: 2 + Math.random() * 2, color: '#d9c7b0', forma: 'estrella', giro: 0 });
	}
}

function pasoParticulas(dt) {
	const lista = juego.particulas;
	for (let i = lista.length - 1; i >= 0; i--) {
		const p = lista[i];
		p.vida -= dt;
		if (p.vida <= 0) {
			lista[i] = lista[lista.length - 1];
			lista.pop();
			continue;
		}
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vy += (p.forma === 'corazon' ? -20 : 300) * dt;
		p.giro += dt * 4;
	}
}

function pasoJugando(dt) {
	if (regina.vuelo) return pasoVuelo(dt);
	const m = juego.mundo;
	const c = regina;
	const v = m.velocidadEn(c.x);
	const triste = c.triste > 0;
	c.triste -= dt;
	c.memoria -= dt;
	c.coyote -= dt;
	c.invul -= dt;
	pasoPoder(dt);
	const inmortal = c.poder > 0;

	// Triste: se queda quieta (el mundo también) hasta que se le pasa
	const prevX = c.x;
	if (!triste) {
		c.x += v * dt;
		if (!inmortal) choqueLateral(prevX);
		if (c.memoria > 0 && (c.enPiso || c.coyote > 0)) saltar();
	}

	const prevY = c.y;
	if (c.enPiso) {
		if (!sigueApoyada()) soltarPiso();
	}
	if (!c.enPiso) {
		c.y += pasoVertical(c, !triste && entrada.apretado, dt);
		if (c.vy < 0) {
			if (!inmortal) choqueCabeza(prevY);
		} else aterrizar(prevY);
	}

	if (c.y > MUNDO.alto + 140) return perderVida('pozo');

	if (c.invul <= 0 && !inmortal) {
		const b = c.caja();
		for (const p of m.pinchos) {
			if (b.x1 > p.x + 4 && b.x0 < p.x + p.ancho - 4 && b.y1 > p.y - ALTO_PINCHO + 6 && b.y0 < p.y) {
				// Si se los llevó por delante, se queda triste justo antes de los pinchos (no parada encima)
				if (c.enPiso && c.x < p.x + 4) c.x = p.x + 2 - medioAncho();
				perderVida('pincho');
				if (juego.estado !== 'jugando') return;
				break;
			}
		}
	}

	const cx = c.x, cy = c.y - PERSONAJE.caja.alto / 2;
	for (const o of m.objetos) {
		if (o.tomado || o.x < cx - 60) continue;
		if (o.x > cx + 60) continue;
		if (Math.abs(o.x - cx) < PERSONAJE.caja.ancho / 2 + 16 && Math.abs(o.y - cy) < PERSONAJE.caja.alto / 2 + 18) {
			tomar(o);
			if (juego.estado !== 'jugando') return;
		}
	}

	c.tAnim += dt;
	const con = c.caperuza != null;
	if (triste && c.enPiso) {
		poseTriste();
	} else if (c.enPiso) {
		c.anim = con ? 'correrCaperuza' : 'correr';
		const sheet = recursos.regina[PERSONAJE.animaciones[c.anim].sheet];
		c.cuadro = Math.floor(c.tAnim * sheet.fps * (v / 240)) % sheet.cuadros;
	} else {
		c.anim = con ? 'saltarCaperuza' : 'saltar';
		c.cuadro = PERSONAJE.animaciones[c.anim].cuadros[c.vy < 0 ? 0 : 1];
	}

	if (enTramoFinal()) {
		const pct = `${Math.round(m.avanceFinal(c.x) * 100)}%`;
		if (hud.cuenta.textContent !== pct) hud.cuenta.textContent = pct;
	}

	if (juego.contador >= meta()) completarNivel();
}

// Las vigas se pueden pisar desde arriba; chocarlas de frente o de abajo, o tocar un pincho, cuesta un corazón.
function pasoVuelo(dt) {
	const m = juego.mundo;
	const c = regina;
	juego.tVuelo += dt;
	juego.escalaVuelo += (VUELO.escala - juego.escalaVuelo) * Math.min(1, dt * 2.5);
	c.invul -= dt;
	pasoPoder(dt);
	const inmortal = c.poder > 0;

	c.x += velocidadActualDeVuelo(juego) * Math.min(1, juego.tVuelo / VUELO.arranque) * dt;
	const vaiven = velocidadDeVigas(diaDeVuelo(juego));
	juego.fuerzaVigas = vaiven ? Math.min(1, juego.fuerzaVigas + dt / VUELO.vigasMoviles.entrada) : 0;
	juego.anguloVigas += vaiven * dt;
	m.moverVigas(juego.anguloVigas, juego.fuerzaVigas);
	const objetivo = entrada.direccion * VUELO.subida;
	const dv = VUELO.aceleracion * dt;
	c.vy = c.vy < objetivo ? Math.min(objetivo, c.vy + dv) : Math.max(objetivo, c.vy - dv);
	const prevY = c.y;
	c.y += c.vy * dt;
	if (c.y < VUELO_Y_MIN) (c.y = VUELO_Y_MIN), (c.vy = Math.max(0, c.vy));
	if (c.y > VUELO_Y_MAX) (c.y = VUELO_Y_MAX), (c.vy = Math.min(0, c.vy));
	const h = VUELO.caja.alto / 2;

	if (!inmortal) {
		for (const p of m.plataformas) {
			const b = c.caja();
			if (b.x1 < p.x || b.x0 > p.x + p.ancho || b.y1 < p.y - 2 || b.y0 > p.y + GROSOR_PLATAFORMA) continue;
			if (prevY + h <= p.y + 1) {
				c.y = p.y - 2 - h;
				c.vy = Math.min(0, c.vy);
				continue;
			}
			if (c.invul > 0) break;
			perderVida('viga');
			if (juego.estado !== 'jugando') return;
			break;
		}
		if (c.invul <= 0) {
			const b = c.caja();
			for (const p of m.pinchos) {
				const y0 = p.abajo ? p.y : p.y - ALTO_PINCHO + 6;
				const y1 = p.abajo ? p.y + ALTO_PINCHO - 6 : p.y;
				if (b.x1 > p.x + 4 && b.x0 < p.x + p.ancho - 4 && b.y1 > y0 && b.y0 < y1) {
					perderVida('pincho');
					if (juego.estado !== 'jugando') return;
					break;
				}
			}
		}
	}

	// Objetos (mismo alcance que verificar-partida.js)
	const ax = VUELO.caja.ancho / 2 + 16;
	for (const o of m.objetos) {
		if (o.tomado || o.x < c.x - ax || o.x > c.x + ax) continue;
		if (Math.abs(o.y - c.y) < h + 18) {
			tomar(o);
			if (juego.estado !== 'jugando') return;
		}
	}
	c.tAnim += dt;
}

function pasoPoder(dt) {
	const c = regina;
	if (c.poder <= 0) return;
	c.poder -= dt;
	// Si se termina justo cuando corre sobre un pozo, aguanta hasta pisar tierra
	if (c.poder <= 0 && c.enPiso && !c.superficie && !juego.mundo.hayPiso(c.x)) c.poder = 0.001;
	if (Math.random() < dt * 25) brillos(c.x - 10, c.y - 20 - Math.random() * 60, COLORES[(Math.random() * COLORES.length) | 0].css, 1);
	const seg = String(Math.ceil(Math.max(0, c.poder)));
	hud.poder.hidden = c.poder <= 0;
	if (hud.poderSeg.textContent !== seg) hud.poderSeg.textContent = seg;
}

// Volando, un poco más adelante para que entre la cola del Rocanón
const posCamara = () => (regina.vuelo ? Math.max(vista.pos, (VUELO.ancla[0] * recursos.rocanon.con_regina.ancho * VUELO.escala + 12) / vista.ancho) : vista.pos);

let ultimoDescarte = -Infinity;
function seguirCamara(dt) {
	juego.camDesfase *= Math.exp(-dt * 2.5);
	if (Math.abs(juego.camDesfase) < 0.5) juego.camDesfase = 0;
	juego.camX = regina.x - vista.ancho * posCamara() + juego.camDesfase;
	juego.mundo.generarHasta(juego.camX + vista.ancho + 600);
	// Descartar lo que quedó atrás cada tanto (no en cada paso: evita crear arrays nuevos 120 veces por segundo)
	if (Math.abs(juego.camX - ultimoDescarte) > 200) {
		ultimoDescarte = juego.camX;
		juego.mundo.descartarAntes(juego.camX - 300);
	}
}

// Los botones táctiles solo durante la partida; corriendo, ↓ queda apagado
const controles = $('controles');
function actualizarControles() {
	const ver = juego.estado === 'jugando';
	if (controles.hidden === ver) controles.hidden = !ver;
	const corriendo = !regina.vuelo;
	if (controles.classList.contains('corriendo') !== corriendo) controles.classList.toggle('corriendo', corriendo);
}

let musicaRapida = false;
function paso(dt) {
	juego.t += dt;
	juego.pasos++;
	juego.temblor = Math.max(0, juego.temblor - dt);
	if (juego.estado === 'jugando') pasoJugando(dt);
	else if (juego.estado === 'final') pasoFinal(dt);
	else if (juego.estado === 'llorando') {
		regina.tAnim += dt;
		juego.llanto += dt;
		if (regina.vuelo) regina.y = Math.min(VUELO_Y_MAX, regina.y + 90 * dt);
		if (juego.llanto > 2) gameOver();
	} else if (juego.estado === 'gameover') regina.tAnim += dt;
	if (juego.mundo) seguirCamara(dt);
	pasoParticulas(dt);
	actualizarControles();
	const rapida = juego.estado === 'jugando' && regina.poder > 0;
	if (rapida !== musicaRapida) {
		musicaRapida = rapida;
		ritmoMusica(rapida ? PODER.ritmoMusica : 1);
	}
	if (avisoHasta && juego.t > avisoHasta) {
		avisoHasta = 0;
		$('aviso').hidden = true;
	}
}

let fps = 60, fpsCuadros = 0, fpsDesde = 0;

function dibujar() {
	const { dpr, escala, offY, ancho, cssH } = vista;
	let sx = 0, sy = 0;
	if (juego.temblor > 0) {
		sx = (Math.random() - 0.5) * 8 * juego.temblor;
		sy = (Math.random() - 0.5) * 8 * juego.temblor;
	}
	ctx.setTransform(dpr * escala, 0, 0, dpr * escala, dpr * sx, dpr * (offY + sy));
	const camX = juego.camX;
	const fondo = enVuelo() ? VUELO.escenarios[escenarioDeVuelo(juego)].fondos[faseDelCielo(juego)] : FONDOS.porNivel[juego.nivel];
	dibujo.fondo(camX, { ancho, alto: cssH / escala, top: -offY / escala }, fondo, juego.t);
	if (!juego.mundo) return;
	dibujo.plataformas(juego.mundo, camX, ancho);
	dibujo.piso(juego.mundo, camX, ancho);
	dibujo.pinchos(juego.mundo, camX, ancho);
	dibujo.objetos(juego.mundo, camX, ancho, juego.t);
	const parpadea = regina.invul > 0 && regina.triste <= 0 && Math.floor(regina.invul * 12) % 2 === 0;
	if (!parpadea && !regina.oculta) regina.vuelo ? dibujo.vuelo(regina, camX, juego.t, juego.escalaVuelo) : dibujo.regina(regina, camX);
	if (juego.rocanon) dibujo.rocanon(juego.rocanon, camX, juego.t);
	dibujo.particulas(juego.particulas, camX);
	if (DEBUG) {
		dibujo.cajas(juego.mundo, regina, camX);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.fillStyle = '#000';
		ctx.font = '12px monospace';
		ctx.fillText(`${fps} fps · nivel ${juego.nivel} · x ${regina.x | 0} · objetos ${juego.mundo.objetos.length} · F: +10`, 10, cssH - 10);
	}
}

const bucle = crearBucle({
	paso: PASO,
	maxDt: 0.1,
	activo: () => juego.estado !== 'pausa' && juego.estado !== 'cargando',
	actualizar: paso,
	dibujar(dt, ahora) {
		if (dibujo) dibujar();
		if (DEBUG) {
			fpsCuadros++;
			if (ahora - fpsDesde > 1000) {
				fps = fpsCuadros;
				fpsCuadros = 0;
				fpsDesde = ahora;
			}
		}
	},
});

let antesDelRanking = null;
function abrirRanking(resaltar = null) {
	if (juego.estado === 'ranking') return;
	const pantalla = [...document.querySelectorAll('.pantalla')].find((p) => !p.hidden);
	antesDelRanking = { estado: juego.estado, pantalla: pantalla ? pantalla.id : null, foco: document.activeElement };
	juego.estado = 'ranking';
	mostrar('p-ranking');
	$('b-ranking-volver').focus();
	mostrarTop({ tabla: $('ranking-tabla'), estado: $('ranking-estado') }, resaltar);
}
function cerrarRanking() {
	if (juego.estado !== 'ranking') return;
	// Con teclado, el foco vuelve a donde estaba; con toque o mouse, a ningún lado (así Espacio sigue siendo saltar)
	const conTeclado = document.activeElement?.matches?.(':focus-visible');
	const { estado, pantalla, foco } = antesDelRanking;
	juego.estado = estado;
	mostrar(pantalla);
	if (conTeclado && foco?.isConnected && !foco.hidden) foco.focus();
	else document.activeElement?.blur?.();
}

let estadoAntesDePausa = null;
function pausar() {
	if (!['jugando', 'final'].includes(juego.estado)) return;
	estadoAntesDePausa = juego.estado;
	juego.estado = 'pausa';
	actualizarControles();
	pausarMusica();
	mostrar('p-pausa');
	$('b-seguir').focus();
}
function seguir() {
	if (juego.estado !== 'pausa') return;
	juego.estado = estadoAntesDePausa;
	seguirMusica();
	mostrar(null);
	bucle.reiniciarReloj();
}

function pintarSonido() {
	const b = $('b-sonido');
	b.textContent = estaSilenciado() ? '🔇' : '🔊';
	b.setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

async function iniciar() {
	try {
		await cargar();
	} catch (e) {
		console.error(e);
		juego.estado = 'error';
		$('error-detalle').textContent = `${e.name}: ${e.message}`;
		mostrar('p-error');
		return;
	}

	entrada = crearBoton($('juego'), {
		// Los botones ↑ y ↓ (#controles) tienen su propia escucha
		ignorar: 'button, a, [data-sin-salto], #controles',
		botones: { contenedor: $('controles'), arriba: $('b-arriba'), abajo: $('b-abajo') },
		alApretar() {
			activarAudio();
			if (juego.estado === 'inicio') empezar(juego.nivel);
			else if (juego.estado === 'jugando') regina.memoria = FISICA.memoria;
		},
		alSoltar() {
			if (juego.estado === 'jugando' && !regina.vuelo && regina.vy < 0) cortarSalto(regina);
		},
		alTecla(e) {
			if (juego.estado === 'ranking') {
				if (e.code === 'Escape') cerrarRanking();
			} else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
			else if (e.code === 'KeyM') {
				alternarSilencio();
				pintarSonido();
			} else if (DEBUG && e.code === 'KeyK' && juego.estado === 'jugando') {
				regina.poder = PODER.duracion;
			} else if (DEBUG && e.code === 'KeyF' && juego.estado === 'jugando' && enVuelo()) {
				sumarFlores(juego, 50);
				actualizarHud();
			} else if (DEBUG && e.code === 'KeyF' && juego.estado === 'jugando' && enTramoFinal()) {
				// Saltear el tramo final: la pluma aparece enseguida
				juego.mundo.metaFinal = Math.min(juego.mundo.metaFinal, juego.mundo.cursor);
			} else if (DEBUG && e.code === 'KeyF' && juego.estado === 'jugando') {
				juego.contador = Math.min(meta(), juego.contador + 10);
				juego.puntos += 10 * PUNTOS.objetivo;
				actualizarHud();
			}
		},
	});

	$('b-pausa').addEventListener('click', pausar);
	// En el menú, el toque no arranca la partida (se puede deslizar el cartel): se empieza con este botón o con Espacio
	$('b-jugar').addEventListener('click', () => {
		activarAudio();
		sonidos.boton();
		empezar(juego.nivel);
	});
	$('b-ranking').addEventListener('click', () => {
		activarAudio();
		sonidos.boton();
		abrirRanking();
	});
	$('b-ranking-volver').addEventListener('click', cerrarRanking);
	$('b-seguir').addEventListener('click', seguir);
	$('b-sonido').addEventListener('click', () => {
		activarAudio();
		alternarSilencio();
		pintarSonido();
	});
	$('b-reintentar').addEventListener('click', () => {
		activarAudio();
		sonidos.boton();
		empezar(juego.nivel);
	});
	$('b-volar').addEventListener('click', () => {
		activarAudio();
		sonidos.boton();
		empezar(VUELO.nivel);
	});
	$('b-de-cero').addEventListener('click', () => {
		activarAudio();
		guardarNivel(0);
		empezar(0);
	});
	alOcultar(pausar);
	pintarSonido();
	pantallaInicio();

	if (DEBUG) {
		window.juego = juego;
		window.regina = regina;
		console.table(probarGenerador(20000));
	}
}

bucle.arrancar();
iniciar();
