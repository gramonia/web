// Candela y las flores del arcoíris: estados del juego, bucle principal y reglas.
import { PERSONAJE, ROCANON, OBJETOS, COLORES, MUNDO, FISICA, VIDAS, META_TELA, META_FLORES, PUNTOS, DIFICULTAD, MUSICA } from './config.js';
import { pasoVertical, cortarSalto } from './fisica.js';
import { Mundo, ALTO_PINCHO, GROSOR_PLATAFORMA, probarGenerador } from './mundo.js';
import { cargarSheets, tintarCaperuza, tintarFlor, cuadroADataUrl } from './sprites.js';
import { crearDibujo } from './dibujo.js';
import { crearEntrada } from './entrada.js';
import { activarAudio, alternarSilencio, estaSilenciado, sonidos, tocarMusica, pausarMusica, seguirMusica, pararMusica } from './sonido.js';
import { leerProgreso, guardarNivel, guardarRecord, guardarCompleto } from './guardado.js';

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
	estado: 'cargando', // cargando | inicio | jugando | pausa | festejo | final | llorando | gameover | fin
	nivel: 0,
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
	buscandoPluma: false,
	rocanon: null,
};

const candela = {
	x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0,
	enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0,
	caperuza: null, anim: 'correr', cuadro: 0, tAnim: 0, saltito: 0, triste: 0,
	caja() {
		const m = (PERSONAJE.caja.ancho / 2) * 0.8;
		return { x0: this.x - m, x1: this.x + m, y0: this.y - PERSONAJE.caja.alto, y1: this.y - 4 };
	},
};

// caperuza que lleva Candela mientras busca el color del nivel n
const caperuzaDeNivel = (n) => (n === 0 ? null : n === 1 ? 'blanca' : n - 2);
const meta = () => (juego.nivel === 0 ? META_TELA : META_FLORES);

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
	const flores = COLORES.map((_, i) => tintarFlor(objetos.flor.img, i));
	recursos = {
		candela: candelaSheets,
		rocanon,
		objetos,
		flores,
		tinte: tintarCaperuza,
		iconoFlor: flores.map((c) => c.toDataURL()),
		iconoTela: objetos.tela.img.src,
	};
	dibujo = crearDibujo(ctx, recursos);
}

// ---------- Interfaz ----------
const hud = {
	vidas: $('vidas'),
	icono: $('icono-objetivo'),
	cuenta: $('cuenta'),
	contador: $('contador'),
	arcoiris: $('arcoiris'),
	puntos: $('puntos'),
};

const SVG_CORAZON = '<svg class="corazon" viewBox="0 0 26 24" aria-hidden="true"><path d="M13 22C-1 13 2 3 8 2c3-.5 4.5 1.5 5 3 .5-1.5 2-3.5 5-3 6 1 9 11-5 20Z" fill="#e5383b" stroke="#3b2a14" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="7.5" cy="7" rx="2" ry="1.3" fill="#fff" opacity=".7" transform="rotate(-35 7.5 7)"/></svg>';
for (let i = 0; i < VIDAS.max; i++) hud.vidas.insertAdjacentHTML('beforeend', SVG_CORAZON);
COLORES.forEach((c) => {
	const s = document.createElement('span');
	s.title = c.titulo;
	hud.arcoiris.append(s);
});

function actualizarHud() {
	[...hud.vidas.children].forEach((el, i) => {
		el.classList.toggle('vacio', i >= juego.vidas);
		el.style.display = i < Math.max(VIDAS.inicio, juego.vidas) ? '' : 'none';
	});
	hud.vidas.setAttribute('aria-label', `${juego.vidas} vidas`);
	if (juego.nivel === 0) {
		hud.icono.src = recursos.iconoTela;
		hud.icono.alt = 'Tela';
	} else {
		hud.icono.src = recursos.iconoFlor[juego.nivel - 1];
		hud.icono.alt = `Flor ${COLORES[juego.nivel - 1].nombre}`;
	}
	hud.cuenta.textContent = `${Math.min(juego.contador, meta())}/${meta()}`;
	const completos = juego.buscandoPluma || juego.estado === 'final' ? 7 : Math.max(0, juego.nivel - 1);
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

// Imagen de Candela para las pantallas. Triste: la imagen llorando, que siempre trae caperuza
// (en el nivel 0, que todavía no tiene, se ve con la caperuza blanca del dibujo original).
function imagenCandela(caperuza, { triste = false } = {}) {
	const sheet = triste ? recursos.candela.triste : caperuza == null ? recursos.candela.frente : recursos.candela.frente_caperuza;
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
	juego.buscandoPluma = false;
	pararMusica();
	$('inicio-candela').src = imagenCandela(caperuzaDeNivel(prog.nivel));
	$('inicio-texto').textContent =
		prog.nivel > 0
			? `Seguís donde quedaste: ahora toca juntar flores ${COLORES[prog.nivel - 1].plural}.`
			: 'Juntá las flores de los siete colores para teñir la caperuza de Candela.';
	$('b-de-cero').hidden = prog.nivel === 0;
	$('inicio-record').textContent = [prog.completo ? '¡Ya completaste el arcoíris!' : '', prog.record ? `Récord: ${prog.record} puntos.` : ''].filter(Boolean).join(' ');
	// Mundo de fondo, quieto
	juego.mundo = new Mundo({ nivel: prog.nivel, debug: DEBUG });
	reiniciarCandela(caperuzaDeNivel(prog.nivel));
	mostrar('p-inicio');
}

// ---------- Partida ----------
function reiniciarCandela(caperuza) {
	Object.assign(candela, { x: 0, y: MUNDO.pisoY, vy: 0, tSosten: 0, enPiso: true, superficie: null, coyote: 0, memoria: 0, invul: 0, caperuza, saltito: 0, triste: 0 });
	candela.anim = caperuza == null ? 'correr' : 'correrCaperuza';
}

function empezar(nivel) {
	juego.puntos = 0;
	juego.vidas = VIDAS.inicio;
	juego.buscandoPluma = false;
	juego.rocanon = null;
	juego.particulas = [];
	empezarNivel(nivel);
}

function empezarNivel(nivel) {
	juego.nivel = nivel;
	juego.contador = 0;
	juego.mundo = new Mundo({ nivel, debug: DEBUG });
	reiniciarCandela(caperuzaDeNivel(nivel));
	juego.estado = 'jugando';
	mostrar(null);
	actualizarHud();
	tocarMusica(musicaDeNivel(nivel), MUSICA.volumen);
	if (nivel === 0) aviso(`Juntá ${META_TELA} pedazos de tela`, 'Tocá o apretá Espacio para saltar. Si lo mantenés, saltás más alto.', 4);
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
	if (prevY <= MUNDO.pisoY + 1 && candela.y >= MUNDO.pisoY && juego.mundo.hayPiso(candela.x)) posar(MUNDO.pisoY, null);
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
	return juego.mundo.hayPiso(candela.x);
}

function perderVida(motivo) {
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

// Pose triste: la imagen llorando, con la caperuza del color que tenga
function poseTriste() {
	candela.anim = 'triste';
	candela.cuadro = 0;
}

// Sin corazones: Candela se queda llorando un ratito y después aparece la pantalla de game over
function llorar() {
	juego.estado = 'llorando';
	juego.llanto = 0;
	candela.invul = 0;
	candela.triste = 0;
	candela.vy = 0;
	poseTriste();
	pararMusica();
	sonidos.llanto();
}

// Después de caer en un pozo: una nube segura un poco más arriba, larga hasta pasar el pozo
function reaparecer() {
	const m = juego.mundo;
	const v = DIFICULTAD[juego.nivel].velocidad;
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
			: `Volvés a buscar flores ${COLORES[juego.nivel - 1].plural} desde 0, con 3 corazones. Los colores que ya tenés no se pierden.`;
	mostrar('p-gameover');
	$('b-reintentar').focus();
}

function tomar(o) {
	o.tomado = true;
	o.borrar = true;
	if (o.tipo === 'tela') {
		juego.contador++;
		juego.puntos += PUNTOS.tela;
		sonidos.tela();
		brillos(o.x, o.y, '#fff', 6);
		pulsarContador();
	} else if (o.tipo === 'flor') {
		if (o.color === juego.nivel - 1) {
			juego.contador++;
			juego.puntos += PUNTOS.objetivo;
			sonidos.flor(o.color);
			pulsarContador();
		} else {
			juego.puntos += PUNTOS.otraFlor;
			sonidos.otraFlor();
		}
		brillos(o.x, o.y, COLORES[o.color].css, 6);
	} else if (o.tipo === 'corazon') {
		juego.puntos += PUNTOS.corazon;
		if (juego.vidas < VIDAS.max) juego.vidas++;
		else {
			juego.contador += PUNTOS.bonusCorazon;
			aviso(`+${PUNTOS.bonusCorazon} ${juego.nivel === 0 ? 'telas' : 'flores'}`, '¡Ya tenías todos los corazones!', 1.6);
		}
		sonidos.corazon();
		brillos(o.x, o.y, '#e5383b', 8, 'corazon');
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
	else aviso('¡Completaste el arcoíris!', 'Buscá la pluma del Rocanón.', 3.2);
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
	if (n === 7) {
		juego.buscandoPluma = true;
		juego.mundo.reiniciarDesde(candela.x, { final: true });
	} else {
		juego.nivel = n + 1;
		juego.contador = 0;
		guardarNivel(juego.nivel);
		juego.mundo.setNivel(juego.nivel);
		juego.mundo.reiniciarDesde(candela.x);
		if (juego.nivel === MUSICA.desdeNivel) tocarMusica(musicaDeNivel(juego.nivel), MUSICA.volumen);
	}
	actualizarHud();
}

// ---------- Final: la pluma y el Rocanón ----------
function empezarFinal() {
	juego.estado = 'final';
	juego.final = { t: 0, mostrado: false, abrazo: false };
	candela.caperuza = 'arcoiris';
	candela.anim = 'quietaCaperuza';
	candela.cuadro = 0;
	candela.saltito = 0;
	// Por si la agarró saltando: baja al piso
	candela.y = MUNDO.pisoY;
	sonidos.pluma();
	tocarMusica(MUSICA.carpeta + MUSICA.final, MUSICA.volumen);
	brillos(candela.x, candela.y - 60, '#f6b73c', 30);
	COLORES.forEach((c) => brillos(candela.x, candela.y - 60, c.css, 4));
	juego.rocanon = { x: juego.camX + vista.ancho + 160, y: -80, x0: juego.camX + vista.ancho + 160, y0: -80 };
	aviso('¡La pluma del Rocanón!', '', 2.4);
	actualizarHud();
}

function pasoFinal(dt) {
	const f = juego.final;
	const r = juego.rocanon;
	f.t += dt;
	const llegada = 2.6;
	const tx = candela.x + 64, ty = candela.y - 66;
	if (f.t < llegada) {
		const p = 1 - (1 - f.t / llegada) ** 3;
		r.x = r.x0 + (tx - r.x0) * p;
		r.y = r.y0 + (ty - r.y0) * p + Math.sin(f.t * 5) * 10 * (1 - p);
	} else {
		// Abrazo: se acerca a Candela y salen corazones
		if (!f.abrazo) {
			f.abrazo = true;
			sonidos.final();
		}
		const k = Math.min(1, (f.t - llegada) / 0.8);
		r.x = tx - 30 * k;
		r.y = ty + Math.sin(f.t * 3) * 3;
		if (Math.random() < dt * 8) brillos(candela.x + 15, candela.y - 80, '#e5383b', 1, 'corazon');
	}
	if (f.t > 6 && !f.mostrado) {
		f.mostrado = true;
		juego.estado = 'fin';
		guardarRecord(juego.puntos);
		guardarCompleto();
		$('final-candela').src = imagenCandela('arcoiris');
		$('final-puntos').textContent = `Hiciste ${juego.puntos} puntos.`;
		mostrar('p-final');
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
	const v = DIFICULTAD[juego.nivel].velocidad;
	const triste = c.triste > 0;
	c.triste -= dt;
	c.memoria -= dt;
	c.coyote -= dt;
	c.invul -= dt;

	// Triste: se queda quieta (el mundo también) hasta que se le pasa
	const prevX = c.x;
	if (!triste) {
		c.x += v * dt;
		choqueLateral(prevX);
		if (c.memoria > 0 && (c.enPiso || c.coyote > 0)) saltar();
	}

	const prevY = c.y;
	if (c.enPiso) {
		if (!sigueApoyada()) soltarPiso();
	}
	if (!c.enPiso) {
		c.y += pasoVertical(c, !triste && entrada.apretado, dt);
		if (c.vy < 0) choqueCabeza(prevY);
		else aterrizar(prevY);
	}

	// Pozo
	if (c.y > MUNDO.alto + 140) return perderVida('pozo');

	// Pinchos
	if (c.invul <= 0) {
		const b = c.caja();
		for (const p of m.pinchos) {
			if (b.x1 > p.x + 4 && b.x0 < p.x + p.ancho - 4 && b.y1 > MUNDO.pisoY - ALTO_PINCHO + 6 && b.y0 < MUNDO.pisoY) {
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

	// ¿Completó el color? Festeja apenas pisa algo firme
	if (!juego.buscandoPluma && juego.contador >= meta() && c.enPiso) empezarFestejo();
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
	dibujo.fondo(camX, { ancho, alto: cssH / escala, top: -offY / escala });
	if (!juego.mundo) return;
	dibujo.plataformas(juego.mundo, camX, ancho);
	dibujo.piso(juego.mundo, camX, ancho);
	dibujo.pinchos(juego.mundo, camX, ancho);
	dibujo.objetos(juego.mundo, camX, ancho, juego.t);
	const parpadea = candela.invul > 0 && candela.triste <= 0 && Math.floor(candela.invul * 12) % 2 === 0;
	if (!parpadea) dibujo.candela(candela, camX);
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
			if (e.code === 'KeyP' || e.code === 'Escape') juego.estado === 'pausa' ? seguir() : pausar();
			else if (e.code === 'KeyM') {
				alternarSilencio();
				pintarSonido();
			} else if (DEBUG && e.code === 'KeyF' && juego.estado === 'jugando' && !juego.buscandoPluma) {
				juego.contador = Math.min(meta(), juego.contador + 10);
				juego.puntos += 10 * PUNTOS.objetivo;
				actualizarHud();
			}
		},
	});

	$('b-pausa').addEventListener('click', pausar);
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
