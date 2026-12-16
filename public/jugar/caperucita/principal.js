// Candela y las flores del arcoíris: estados del juego, bucle principal y reglas.
import { PERSONAJE, ROCANON, OBJETOS, COLORES, MUNDO, FISICA, VIDAS, META_TELA, META_FLORES, PUNTOS, PODER, MUSICA, FLOR, FONDOS, VIOLETA_FINAL } from './config.js';
import { pasoVertical, cortarSalto } from './fisica.js';
import { Mundo, ALTO_PINCHO, GROSOR_PLATAFORMA, probarGenerador } from './mundo.js';
import { cargarSheets, cargarImagen, tintarCaperuza, tintarFlor, arcoirisPorMatiz, cuadroADataUrl } from './sprites.js';
import { crearDibujo } from './dibujo.js';
import { crearEntrada } from './entrada.js';
import { activarAudio, alternarSilencio, estaSilenciado, sonidos, tocarMusica, pausarMusica, seguirMusica, pararMusica } from './sonido.js';
import { leerProgreso, guardarNivel, guardarRecord, guardarCompleto } from './guardado.js';
import { ofrecerGuardado, mostrarTop, prepararPartida, tomarPartida } from './ranking.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const PASO = 1 / 120; // la física avanza en pasos fijos; el dibujo, una vez por cuadro de pantalla
const $ = (id) => document.getElementById(id);

const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d', { alpha: false });

// ---------- Vista: el mundo mide 360 de alto; el ancho visible depende de la pantalla ----------
const vista = { escala: 1, dpr: 1, ancho: MUNDO.anchoMin, offY: 0, cssW: 0, cssH: 0 };

function redimensionar() {
	const cssW = window.innerWidth, cssH = window.innerHeight;
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	// En horizontal manda el alto; en vertical, el ancho mínimo (y el mundo queda centrado, con cielo y piso de más)
	const vertical = cssH > cssW;
	const escala = Math.min(cssH / MUNDO.alto, cssW / (vertical ? MUNDO.anchoMinVertical : MUNDO.anchoMin));
	Object.assign(vista, {
		escala, dpr, cssW, cssH,
		ancho: Math.min(cssW / escala, MUNDO.anchoMax * 1.6),
		offY: (cssH - MUNDO.alto * escala) / 2,
		pos: vertical ? MUNDO.posJugadoraVertical : MUNDO.posJugadora,
	});
	lienzo.width = Math.round(cssW * dpr);
	lienzo.height = Math.round(cssH * dpr);
}
window.addEventListener('resize', redimensionar);
redimensionar();

// ---------- Estado ----------
const juego = {
	estado: 'cargando', // cargando | inicio | empezando | jugando | pausa | festejo | final | llorando | gameover | fin | ranking
	pasos: 0, // pasos de física desde que empezó la partida (los cuenta el registro del ranking)
	registro: null, // { partida, nivelInicial, eventos, prueba }: lo que se manda al ranking (ver verificar-partida.js)
	nivel: 0, // 0 = tela, 1..7 = colores, 8 = tramo final hasta la pluma
	contador: 0,
	vidas: VIDAS.inicio,
	puntos: 0,
	mundo: null,
	camX: 0,
	t: 0,
	temblor: 0,
	particulas: [],
	festejo: null,
	final: null,
	rocanon: null,
};

const candela = {
	x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0,
	enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0,
	caperuza: null, anim: 'correr', cuadro: 0, tAnim: 0, saltito: 0, triste: 0, poder: 0,
	caja() {
		const m = (PERSONAJE.caja.ancho / 2) * 0.8;
		return { x0: this.x - m, x1: this.x + m, y0: this.y - PERSONAJE.caja.alto, y1: this.y - 4 };
	},
};

// caperuza que lleva Candela mientras busca el color del nivel n (en el 8, la violeta)
const caperuzaDeNivel = (n) => (n === 0 ? null : n === 1 ? 'blanca' : n - 2);
const enTramoFinal = () => juego.nivel === 8;
const meta = () => (juego.nivel === 0 ? META_TELA : enTramoFinal() ? Infinity : META_FLORES);

let recursos = null;
let avisoHasta = 0;
let dibujo = null;
let entrada = null;

// ---------- Carga ----------
async function cargar() {
	const [candelaSheets, rocanon, objetos] = await Promise.all([
		cargarSheets(PERSONAJE.cuadros, PERSONAJE.carpeta),
		cargarSheets(ROCANON.cuadros, ROCANON.carpeta),
		cargarSheets(OBJETOS.cuadros, OBJETOS.carpeta),
	]);
	const flores = COLORES.map((_, i) => tintarFlor((objetos[FLOR.imagen] || objetos.flor).img, i));
	recursos = {
		candela: candelaSheets,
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
	// Corazones del HUD: el de acuarela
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

// ---------- Interfaz ----------
const hud = {
	vidas: $('vidas'),
	icono: $('icono-objetivo'),
	cuenta: $('cuenta'),
	contador: $('contador'),
	arcoiris: $('arcoiris'),
	puntos: $('puntos'),
	poder: $('poder'),
	poderSeg: $('poder-seg'),
};

COLORES.forEach((c) => {
	const s = document.createElement('span');
	s.title = c.titulo;
	hud.arcoiris.append(s);
});

// Cada PUNTOS.vidaCada puntos, una vida más
function vidaPorPuntos() {
	const tramos = Math.floor(juego.puntos / PUNTOS.vidaCada);
	if (tramos <= juego.vidasPorPuntos) return;
	juego.vidasPorPuntos = tramos;
	if (juego.vidas >= VIDAS.max || juego.estado !== 'jugando') return;
	juego.vidas++;
	sonidos.corazon();
	brillos(candela.x, candela.y - 60, '#e5383b', 8, 'corazon');
	aviso('¡Una vida más!', `Llegaste a ${tramos * PUNTOS.vidaCada} puntos.`, 1.8);
}

function actualizarHud() {
	vidaPorPuntos();
	[...hud.vidas.children].forEach((el, i) => {
		el.classList.toggle('vacio', i >= juego.vidas);
		el.style.display = i < Math.max(VIDAS.inicio, juego.vidas) ? '' : 'none';
	});
	hud.vidas.setAttribute('aria-label', `${juego.vidas} vidas`);
	if (juego.nivel === 0) {
		hud.icono.src = recursos.iconoTela;
		hud.icono.alt = 'Tela';
	} else if (enTramoFinal()) {
		hud.icono.src = recursos.iconoPluma;
		hud.icono.alt = 'Distancia hasta la pluma';
	} else {
		hud.icono.src = recursos.iconoFlor[juego.nivel - 1];
		hud.icono.alt = `Flor ${COLORES[juego.nivel - 1].nombre}`;
	}
	hud.cuenta.textContent = enTramoFinal() ? `${Math.round(juego.mundo.avanceFinal(candela.x) * 100)}%` : `${Math.min(juego.contador, meta())}/${meta()}`;
	const completos = Math.max(0, juego.nivel - 1);
	[...hud.arcoiris.children].forEach((el, i) => {
		el.style.background = i < completos ? COLORES[i].css : '';
		el.classList.toggle('actual', i === juego.nivel - 1 && i >= completos);
	});
	hud.puntos.textContent = `${juego.puntos} pts`;
}

function mostrar(id) {
	for (const p of document.querySelectorAll('.pantalla')) p.hidden = p.id !== id;
	if (id && id !== 'p-pausa') {
		$('aviso').hidden = true;
		avisoHasta = 0;
	}
	$('hud').hidden = !['jugando', 'pausa', 'festejo', 'final', 'llorando'].includes(juego.estado);
}

function aviso(texto, detalle = '', segundos = 2.6) {
	const el = $('aviso');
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

// Imagen de Candela para las pantallas (de frente o, si `triste`, llorando), con la caperuza que tenga.
function imagenCandela(caperuza, { triste = false } = {}) {
	const c = recursos.candela;
	const sheet = caperuza == null ? (triste ? c.llorando : c.frente) : triste ? c.triste : c.frente_caperuza;
	const fuente = caperuza == null ? sheet.img : tintarCaperuza(sheet, caperuza);
	return cuadroADataUrl(fuente, sheet, 0, 200);
}

const musicaDeNivel = (n) => MUSICA.carpeta + (n >= MUSICA.desdeNivel ? MUSICA.rapido : MUSICA.juego);

function pantallaInicio() {
	const prog = leerProgreso();
	juego.estado = 'inicio';
	juego.nivel = prog.nivel;
	juego.rocanon = null;
	juego.particulas = [];
	pararMusica();
	$('inicio-candela').src = imagenCandela(caperuzaDeNivel(prog.nivel));
	$('inicio-texto').textContent =
		prog.nivel === 8
			? 'Seguís donde quedaste: ya tenés los siete colores. ¡Falta llegar a la pluma del Rocanón!'
			: prog.nivel > 0
			? `Seguís donde quedaste: ahora toca juntar flores ${COLORES[prog.nivel - 1].plural}.`
			: 'Juntá las flores de los siete colores para teñir la caperuza de Candela.';
	$('b-de-cero').hidden = prog.nivel === 0;
	$('inicio-record').textContent = [prog.completo ? '¡Ya completaste el arcoíris!' : '', prog.record ? `Récord: ${prog.record} puntos.` : ''].filter(Boolean).join(' ');
	// Mundo de fondo, quieto
	juego.mundo = new Mundo({ nivel: prog.nivel, debug: DEBUG });
	reiniciarCandela(caperuzaDeNivel(prog.nivel));
	mostrar('p-inicio');
	prepararPartida();
}

// ---------- Registro para el ranking ----------
// El servidor repite la partida con estos eventos para calcular el puntaje (verificar-partida.js).
function anotar(...evento) {
	if (juego.registro) juego.registro.eventos.push(evento);
}

// ---------- Partida ----------
function reiniciarCandela(caperuza) {
	Object.assign(candela, { x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0, enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0, caperuza, saltito: 0, triste: 0, poder: 0, oculta: false });
	hud.poder.hidden = true;
	candela.anim = caperuza == null ? 'correr' : 'correrCaperuza';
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
	juego.puntos = 0;
	juego.vidasPorPuntos = 0; // cuántas veces se pasó de PUNTOS.vidaCada
	juego.vidas = VIDAS.inicio;
	juego.rocanon = null;
	juego.particulas = [];
	empezarNivel(nivel);
}

function empezarNivel(nivel) {
	juego.nivel = nivel;
	juego.contador = 0;
	juego.mundo = new Mundo({ nivel, debug: DEBUG, semilla: juego.semilla });
	reiniciarCandela(caperuzaDeNivel(nivel));
	juego.estado = 'jugando';
	mostrar(null);
	actualizarHud();
	tocarMusica(musicaDeNivel(nivel), MUSICA.volumen);
	if (nivel === 0) aviso(`Juntá ${META_TELA} pedazos de tela`, 'Tocá o apretá Espacio para saltar. Si lo mantenés, saltás más alto.', 4);
	else if (nivel === 8) avisoTramoFinal();
	else aviso(`¡A juntar flores ${COLORES[nivel - 1].plural}!`, `Necesitás ${META_FLORES}. Las de otros colores suman puntos.`, 3.2);
}

function saltar() {
	candela.vy = -FISICA.impulso;
	candela.tSosten = 0;
	candela.enPiso = false;
	candela.superficie = null;
	candela.coyote = 0;
	candela.memoria = 0;
	// Si ya soltó (salto "guardado" de antes de aterrizar), sale un salto corto
	if (!entrada.apretado) cortarSalto(candela);
	sonidos.salto();
}

// ---------- Choques con las vigas (sólidas) ----------
const medioAncho = () => (PERSONAJE.caja.ancho / 2) * 0.8;

// De costado: no la deja atravesar, la empuja un poco para atrás y cae pegada a la viga
function choqueLateral(prevX) {
	const c = candela, m = medioAncho();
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

// De abajo: la cabeza rebota y vuelve a caer
function choqueCabeza(prevY) {
	const c = candela, m = medioAncho();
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
	candela.enPiso = false;
	candela.superficie = null;
	candela.coyote = FISICA.coyote;
	candela.vy = 0;
	candela.tSosten = FISICA.sostenMax; // caer de un borde no da "impulso extra"
}

function aterrizar(prevY) {
	const m = medioAncho();
	for (const p of juego.mundo.plataformas) {
		if (candela.x + m > p.x && candela.x - m < p.x + p.ancho && prevY <= p.y + 1 && candela.y >= p.y) {
			return posar(p.y, p);
		}
	}
	if (prevY <= MUNDO.pisoY + 1 && candela.y >= MUNDO.pisoY && hayPisoPara(candela.x)) posar(MUNDO.pisoY, null);
}

function posar(y, superficie) {
	candela.y = y;
	candela.vy = 0;
	candela.enPiso = true;
	candela.superficie = superficie;
	polvo(candela.x, y, 5);
}

function sigueApoyada() {
	const s = candela.superficie;
	if (s) {
		const m = medioAncho();
		return candela.x - m < s.x + s.ancho && candela.x + m > s.x;
	}
	return hayPisoPara(candela.x);
}

// Con la flor de fuego, Candela corre por encima de los pozos
const hayPisoPara = (x) => candela.poder > 0 || juego.mundo.hayPiso(x);

function perderVida(motivo) {
	anotar('d', juego.pasos);
	juego.vidas--;
	juego.temblor = 0.3;
	sonidos.dano();
	actualizarHud();
	if (motivo === 'pozo') reaparecer();
	if (juego.vidas <= 0) return llorar();
	// Se frena un momento, triste; después sigue, parpadeando mientras es invulnerable
	candela.triste = PERSONAJE.tristeza;
	candela.invul = PERSONAJE.tristeza + FISICA.invulnerable;
}

// Pose triste: la imagen llorando, con la caperuza del color que tenga (o sin caperuza en el nivel 0)
function poseTriste() {
	candela.anim = candela.caperuza == null ? 'llorando' : 'triste';
	candela.cuadro = 0;
}

// Sin corazones: Candela se queda llorando un ratito y después aparece la pantalla de game over
function llorar() {
	juego.estado = 'llorando';
	juego.llanto = 0;
	candela.invul = 0;
	candela.triste = 0;
	candela.poder = 0;
	candela.vy = 0;
	poseTriste();
	pararMusica();
	sonidos.llanto();
}

// Después de caer en un pozo: una nube segura un poco más arriba, larga hasta pasar el pozo
function reaparecer() {
	const m = juego.mundo;
	const v = m.dif.velocidad;
	let x0 = candela.x - 60;
	let x1 = candela.x + Math.max(220, v * 1.3);
	for (const p of m.pozos) if (p.x1 > x0 && p.x0 < x1 + 40) x1 = Math.max(x1, p.x1 + 80);
	const nube = { x: x0, y: MUNDO.pisoY - 110, ancho: x1 - x0, nube: true };
	m.plataformas.push(nube);
	Object.assign(candela, { y: nube.y, vy: 0, enPiso: true, superficie: nube, coyote: 0 });
	brillos(candela.x, nube.y - 40, '#fff', 12);
}

function gameOver() {
	juego.estado = 'gameover';
	guardarRecord(juego.puntos);
	$('gameover-candela').src = imagenCandela(candela.caperuza, { triste: true });
	$('gameover-texto').textContent =
		juego.nivel === 0
			? 'Volvés a empezar a juntar tela, con 3 corazones.'
			: enTramoFinal()
			? 'Volvés a correr hasta la pluma desde el principio del tramo, con 3 corazones. Los siete colores ya los tenés.'
			: `Volvés a buscar flores ${COLORES[juego.nivel - 1].plural} desde 0, con 3 corazones. Los colores que ya tenés no se pierden.`;
	mostrar('p-gameover');
	ofrecerGuardado($('gameover-ranking'), { registro: juego.registro, puntaje: juego.puntos, alVerRanking: abrirRanking });
	prepararPartida();
	$('b-reintentar').focus();
}

function tomar(o) {
	o.tomado = true;
	o.borrar = true;
	const x = candela.poder > 0 ? PODER.multiplicador : 1; // con la flor de fuego, todo vale doble
	if (x > 1) anotar('o', juego.pasos, o.id, x);
	else anotar('o', juego.pasos, o.id);
	if (o.tipo === 'tela') {
		juego.contador += x;
		juego.puntos += PUNTOS.tela * x;
		sonidos.tela();
		brillos(o.x, o.y, '#fff', 6);
		pulsarContador();
	} else if (o.tipo === 'flor') {
		if (o.color === juego.nivel - 1) {
			juego.contador += x;
			juego.puntos += PUNTOS.objetivo * x;
			sonidos.flor(o.color);
			pulsarContador();
		} else {
			juego.puntos += PUNTOS.otraFlor * x;
			sonidos.otraFlor();
		}
		brillos(o.x, o.y, COLORES[o.color].css, 6);
	} else if (o.tipo === 'corazon') {
		juego.puntos += PUNTOS.corazon;
		if (juego.vidas < VIDAS.max) juego.vidas++;
		else if (enTramoFinal()) {
			juego.puntos += PUNTOS.bonusCorazon * 10;
			aviso(`+${PUNTOS.bonusCorazon * 10} puntos`, '¡Ya tenías todos los corazones!', 1.6);
		} else {
			juego.contador += PUNTOS.bonusCorazon;
			aviso(`+${PUNTOS.bonusCorazon} ${juego.nivel === 0 ? 'telas' : 'flores'}`, '¡Ya tenías todos los corazones!', 1.6);
		}
		sonidos.corazon();
		brillos(o.x, o.y, '#e5383b', 8, 'corazon');
	} else if (o.tipo === 'poder') {
		candela.poder = PODER.duracion;
		sonidos.poder();
		COLORES.forEach((c) => brillos(o.x, o.y, c.css, 3));
		aviso('¡Flor de fuego!', `${PODER.duracion} segundos sin pincharte ni caerte, atravesando todo. ¡Las flores valen doble!`, 2.6);
	} else if (o.tipo === 'pluma') {
		juego.puntos += PUNTOS.pluma;
		return empezarFinal();
	}
	actualizarHud();
}

function pulsarContador() {
	hud.contador.classList.remove('festeja');
	void hud.contador.offsetWidth;
	hud.contador.classList.add('festeja');
}

// ---------- Festejo al completar un color ----------
function empezarFestejo() {
	const n = juego.nivel;
	const nueva = n === 0 ? 'blanca' : n - 1;
	// Cambio de color píxel por píxel: se tintan ahora los sheets que se van a usar
	tintarCaperuza(recursos.candela.correr_caperuza, nueva);
	tintarCaperuza(recursos.candela.frente_caperuza, nueva);
	juego.estado = 'festejo';
	juego.festejo = { t: 0, dur: 3.2, nueva, cambiada: false };
	candela.anim = n === 0 ? 'quieta' : 'quietaCaperuza';
	candela.cuadro = 0;
	sonidos.festejo();
	if (n === 0) aviso('¡Candela tiene su caperuza!', 'Ahora, a buscar los colores del arcoíris.', 3.2);
	else if (n < 7) aviso(`¡Caperuza ${COLORES[n - 1].nombre}!`, `Ahora tocan las flores ${COLORES[n].plural}.`, 3.2);
	else aviso('¡Completaste el arcoíris!', 'Ahora corré hasta la pluma del Rocanón. ¡Ojo, que se pone difícil!', 3.2);
}

function pasoFestejo(dt) {
	const f = juego.festejo;
	f.t += dt;
	candela.saltito = -Math.abs(Math.sin(f.t * 7)) * 16 * Math.max(0, 1 - f.t / f.dur);
	if (!f.cambiada && f.t > 0.7) {
		f.cambiada = true;
		candela.caperuza = f.nueva;
		candela.anim = 'quietaCaperuza';
		brillos(candela.x, candela.y - 60, f.nueva === 'blanca' ? '#fff' : COLORES[f.nueva].css, 24);
		brillos(candela.x, candela.y - 60, '#f6b73c', 10);
	}
	if (f.t >= f.dur) terminarFestejo();
}

function terminarFestejo() {
	const n = juego.nivel;
	candela.saltito = 0;
	candela.anim = 'correrCaperuza';
	juego.estado = 'jugando';
	// Del violeta (7) pasa al tramo final (8)
	juego.nivel = n + 1;
	juego.contador = 0;
	guardarNivel(juego.nivel);
	anotar('n', juego.pasos, candela.x);
	juego.mundo.setNivel(juego.nivel);
	juego.mundo.reiniciarDesde(candela.x);
	if (juego.nivel === MUSICA.desdeNivel) tocarMusica(musicaDeNivel(juego.nivel), MUSICA.volumen);
	actualizarHud();
}

// ---------- Final: la pluma y el Rocanón ----------
function avisoTramoFinal() {
	aviso('¡A buscar la pluma del Rocanón!', 'Corré hasta el final, sin perder los corazones.', 3.2);
}

// Agarró la pluma: se frena todo, llega volando el Rocanón y se van volando juntos
function empezarFinal() {
	juego.estado = 'final';
	juego.final = { t: 0, mostrado: false, juntos: false };
	// La pluma vuelve multicolor la caperuza (también en las imágenes de los dos volando y del final)
	candela.caperuza = 'arcoiris';
	tintarCaperuza(recursos.candela.frente_caperuza, 'arcoiris');
	for (const k of ['con_candela', 'abrazo', 'subiendo']) if (recursos.rocanon[k]) arcoirisPorMatiz(recursos.rocanon[k], VIOLETA_FINAL);
	candela.anim = 'quietaCaperuza';
	candela.cuadro = 0;
	candela.saltito = 0;
	candela.poder = 0;
	candela.invul = 0;
	// Por si la agarró saltando: baja al piso
	candela.y = MUNDO.pisoY;
	candela.enPiso = true;
	sonidos.pluma();
	tocarMusica(MUSICA.carpeta + MUSICA.final, MUSICA.volumen);
	brillos(candela.x, candela.y - 60, '#f6b73c', 30);
	brillos(candela.x, candela.y - 60, '#e8572a', 12);
	const x0 = juego.camX + vista.ancho + 200;
	juego.rocanon = { sheet: 'volando', x: x0, y: -120, x0, y0: -120 };
	aviso('¡La pluma del Rocanón!', '', 2.4);
	actualizarHud();
}

// Final: el Rocanón baja volando, se abrazan, Candela se sube y se van volando juntos.
function pasoFinal(dt) {
	const f = juego.final;
	const r = juego.rocanon;
	const T = ROCANON.tiempos;
	const conEscena = recursos.rocanon.abrazo && recursos.rocanon.subiendo;
	f.t += dt;
	// 1) Baja volando desde arriba a la derecha y se posa al lado de Candela
	const tx = candela.x + 75, ty = MUNDO.pisoY - 125;
	if (f.t < T.baja) {
		const p = 1 - (1 - f.t / T.baja) ** 3;
		r.x = r.x0 + (tx - r.x0) * p;
		r.y = r.y0 + (ty - r.y0) * p + Math.sin(f.t * 5) * 10 * (1 - p);
		return;
	}
	let k = f.t - T.baja;
	if (conEscena) {
		// 2) Se abrazan
		if (k < T.abrazo) {
			if (r.sheet !== 'abrazo') {
				Object.assign(r, { sheet: 'abrazo', x: candela.x, y: MUNDO.pisoY });
				candela.oculta = true;
				sonidos.corazon();
				brillos(candela.x + 60, MUNDO.pisoY - 110, '#f6b73c', 18);
			}
			if (Math.random() < dt * 4) brillos(candela.x + 20 + Math.random() * 60, MUNDO.pisoY - 110 - Math.random() * 40, '#e5383b', 1, 'corazon');
			return;
		}
		k -= T.abrazo;
		// 3) Candela se sube
		if (k < T.subida) {
			if (r.sheet !== 'subiendo') {
				Object.assign(r, { sheet: 'subiendo', x: candela.x, y: MUNDO.pisoY });
				sonidos.salto();
				brillos(candela.x + 40, MUNDO.pisoY - 60, '#f6b73c', 8);
			}
			return;
		}
		k -= T.subida;
	}
	// 4) Se van volando juntos hacia arriba a la derecha
	if (!f.juntos) {
		f.juntos = true;
		sonidos.final();
		Object.assign(r, { sheet: 'con_candela', x: candela.x + 55, y: MUNDO.pisoY - 115, vx: 0 });
		candela.oculta = true;
		brillos(r.x, r.y, '#f6b73c', 20);
	}
	if (k > 0.4) {
		r.vx = Math.min(520, (r.vx || 0) + 260 * dt);
		r.x += r.vx * dt;
		r.y -= (60 + k * 50) * dt;
	} else {
		r.y -= 40 * dt; // despega
	}
	if (Math.random() < dt * 10) brillos(r.x - 60, r.y + 10, Math.random() < 0.5 ? '#f6b73c' : '#e8572a', 1);
	if (k > T.vuelo && !f.mostrado) {
		f.mostrado = true;
		juego.estado = 'fin';
		guardarRecord(juego.puntos);
		guardarCompleto();
		const fin = recursos.candela.final;
		$('final-candela').src = cuadroADataUrl(arcoirisPorMatiz(fin, VIOLETA_FINAL), fin, 0, fin.alto);
		$('final-puntos').textContent = `Hiciste ${juego.puntos} puntos.`;
		mostrar('p-final');
		ofrecerGuardado($('final-ranking'), { registro: juego.registro, puntaje: juego.puntos, alVerRanking: abrirRanking });
		prepararPartida();
		$('b-otra-vez').focus();
	}
}

// ---------- Partículas ----------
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

// ---------- Paso de juego ----------
function pasoJugando(dt) {
	const m = juego.mundo;
	const c = candela;
	const v = m.dif.velocidad;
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

	// Pozo
	if (c.y > MUNDO.alto + 140) return perderVida('pozo');

	// Pinchos (en el piso o arriba de una viga)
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

	// Objetos
	const cx = c.x, cy = c.y - PERSONAJE.caja.alto / 2;
	for (const o of m.objetos) {
		if (o.tomado || o.x < cx - 60) continue;
		if (o.x > cx + 60) continue;
		if (Math.abs(o.x - cx) < PERSONAJE.caja.ancho / 2 + 16 && Math.abs(o.y - cy) < PERSONAJE.caja.alto / 2 + 18) {
			tomar(o);
			if (juego.estado !== 'jugando') return;
		}
	}

	// Animación
	c.tAnim += dt;
	const con = c.caperuza != null;
	if (triste && c.enPiso) {
		poseTriste();
	} else if (c.enPiso) {
		c.anim = con ? 'correrCaperuza' : 'correr';
		const sheet = recursos.candela[PERSONAJE.animaciones[c.anim].sheet];
		c.cuadro = Math.floor(c.tAnim * sheet.fps * (v / 240)) % sheet.cuadros;
	} else {
		c.anim = con ? 'saltarCaperuza' : 'saltar';
		c.cuadro = PERSONAJE.animaciones[c.anim].cuadros[c.vy < 0 ? 0 : 1];
	}

	// Tramo final: el porcentaje recorrido en el HUD
	if (enTramoFinal()) {
		const pct = `${Math.round(m.avanceFinal(c.x) * 100)}%`;
		if (hud.cuenta.textContent !== pct) hud.cuenta.textContent = pct;
	}

	// ¿Completó el color? Festeja apenas pisa algo firme
	if (juego.contador >= meta() && c.enPiso) empezarFestejo();
}

// Flor de fuego: cuenta regresiva, brillitos de colores y el contador en el HUD
function pasoPoder(dt) {
	const c = candela;
	if (c.poder <= 0) return;
	c.poder -= dt;
	// Si se termina justo cuando corre sobre un pozo, aguanta hasta pisar tierra
	if (c.poder <= 0 && c.enPiso && !c.superficie && !juego.mundo.hayPiso(c.x)) c.poder = 0.001;
	if (Math.random() < dt * 25) brillos(c.x - 10, c.y - 20 - Math.random() * 60, COLORES[(Math.random() * COLORES.length) | 0].css, 1);
	const seg = String(Math.ceil(Math.max(0, c.poder)));
	hud.poder.hidden = c.poder <= 0;
	if (hud.poderSeg.textContent !== seg) hud.poderSeg.textContent = seg;
}

let ultimoDescarte = -Infinity;
function seguirCamara() {
	juego.camX = candela.x - vista.ancho * vista.pos;
	juego.mundo.generarHasta(juego.camX + vista.ancho + 600);
	// Descartar lo que quedó atrás cada tanto (no en cada paso: evita crear arrays nuevos 120 veces por segundo)
	if (Math.abs(juego.camX - ultimoDescarte) > 200) {
		ultimoDescarte = juego.camX;
		juego.mundo.descartarAntes(juego.camX - 300);
	}
}

function paso(dt) {
	juego.t += dt;
	juego.pasos++;
	juego.temblor = Math.max(0, juego.temblor - dt);
	if (juego.estado === 'jugando') pasoJugando(dt);
	else if (juego.estado === 'festejo') pasoFestejo(dt);
	else if (juego.estado === 'final') pasoFinal(dt);
	else if (juego.estado === 'llorando') {
		candela.tAnim += dt;
		juego.llanto += dt;
		if (juego.llanto > 2) gameOver();
	} else if (juego.estado === 'gameover') candela.tAnim += dt;
	if (juego.mundo) seguirCamara();
	pasoParticulas(dt);
	if (avisoHasta && juego.t > avisoHasta) {
		avisoHasta = 0;
		$('aviso').hidden = true;
	}
}

// ---------- Dibujo ----------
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
	dibujo.fondo(camX, { ancho, alto: cssH / escala, top: -offY / escala }, FONDOS.porNivel[juego.nivel], juego.t);
	if (!juego.mundo) return;
	dibujo.plataformas(juego.mundo, camX, ancho);
	dibujo.piso(juego.mundo, camX, ancho);
	dibujo.pinchos(juego.mundo, camX, ancho);
	dibujo.objetos(juego.mundo, camX, ancho, juego.t);
	const parpadea = candela.invul > 0 && candela.triste <= 0 && Math.floor(candela.invul * 12) % 2 === 0;
	if (!parpadea && !candela.oculta) dibujo.candela(candela, camX);
	if (juego.rocanon) dibujo.rocanon(juego.rocanon, camX, juego.t);
	dibujo.particulas(juego.particulas, camX);
	if (DEBUG) {
		dibujo.cajas(juego.mundo, candela, camX);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.fillStyle = '#000';
		ctx.font = '12px monospace';
		ctx.fillText(`${fps} fps · nivel ${juego.nivel} · x ${candela.x | 0} · objetos ${juego.mundo.objetos.length} · F: +10`, 10, cssH - 10);
	}
}

let ultimo = performance.now();
let acumulado = 0;
function cuadro(ahora) {
	const dt = Math.min(0.1, (ahora - ultimo) / 1000);
	ultimo = ahora;
	if (juego.estado !== 'pausa' && juego.estado !== 'cargando') {
		acumulado += dt;
		while (acumulado >= PASO) {
			paso(PASO);
			acumulado -= PASO;
		}
	}
	if (dibujo) dibujar();
	if (DEBUG) {
		fpsCuadros++;
		if (ahora - fpsDesde > 1000) {
			fps = fpsCuadros;
			fpsCuadros = 0;
			fpsDesde = ahora;
		}
	}
	requestAnimationFrame(cuadro);
}

// ---------- Ranking ----------
// Se abre desde el inicio o después de guardar un puntaje; "Volver" deja todo como estaba.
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

// ---------- Pausa y sonido ----------
let estadoAntesDePausa = null;
function pausar() {
	if (!['jugando', 'festejo', 'final'].includes(juego.estado)) return;
	estadoAntesDePausa = juego.estado;
	juego.estado = 'pausa';
	pausarMusica();
	mostrar('p-pausa');
	$('b-seguir').focus();
}
function seguir() {
	if (juego.estado !== 'pausa') return;
	juego.estado = estadoAntesDePausa;
	seguirMusica();
	mostrar(null);
	ultimo = performance.now();
}

function pintarSonido() {
	const b = $('b-sonido');
	b.textContent = estaSilenciado() ? '🔇' : '🔊';
	b.setAttribute('aria-label', estaSilenciado() ? 'Activar sonido' : 'Silenciar');
}

// ---------- Arranque ----------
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

	entrada = crearEntrada($('juego'), {
		alApretar() {
			activarAudio();
			if (juego.estado === 'inicio') empezar(juego.nivel);
			else if (juego.estado === 'jugando') candela.memoria = FISICA.memoria;
		},
		alSoltar() {
			if (juego.estado === 'jugando' && candela.vy < 0) cortarSalto(candela);
		},
		alTecla(e) {
			if (juego.estado === 'ranking') {
				if (e.code === 'Escape') cerrarRanking();
			} else if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
			else if (e.code === 'KeyM') {
				alternarSilencio();
				pintarSonido();
			} else if (DEBUG && e.code === 'KeyK' && juego.estado === 'jugando') {
				candela.poder = PODER.duracion;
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
	$('b-otra-vez').addEventListener('click', () => {
		activarAudio();
		pantallaInicio();
	});
	$('b-de-cero').addEventListener('click', () => {
		activarAudio();
		guardarNivel(0);
		empezar(0);
	});
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) pausar();
	});
	pintarSonido();
	pantallaInicio();

	if (DEBUG) {
		window.juego = juego;
		window.candela = candela;
		console.table(probarGenerador(20000));
	}
}

requestAnimationFrame(cuadro);
iniciar();
