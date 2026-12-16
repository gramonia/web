// Ranking: el formulario "¿Guardar en el ranking?" del final de la partida y la tabla del top 20.
// Si no hay red o algo falla, se avisa con un mensaje amable y el juego sigue igual.
import { RANKING, COLORES } from './config.js';
import { apodoAlAzar, validarApodo, APODO } from './apodos.js';
import { leerUltimoApodo, guardarUltimoApodo } from './guardado.js';

const SIN_RED = 'No pudimos conectarnos con el ranking. ¡No pasa nada! Podés seguir jugando y probar más tarde.';
// El juego anda sin internet (sw.js); el ranking no
const SIN_CONEXION = 'Sin conexión, probá más tarde.';
const sinConexion = () => navigator.onLine === false;
// fetch falla con TypeError cuando no llega a la red (navigator.onLine a veces sigue en true)
const mensajeSinRed = (err) => (sinConexion() || err instanceof TypeError ? SIN_CONEXION : SIN_RED);

// nivel: 0 = tutorial (sin caperuza), 1 = buscando el rojo (caperuza blanca), 2..8 = caperuza del color
// anterior (8 = violeta, tramo final), 9 en adelante = caperuza arcoíris, volando con el Rocanón (día nivel − 8)
export const diaDelNivel = (nivel) => (nivel >= 9 ? nivel - 8 : 0);
export function caperuzaDeNivel(nivel) {
	if (nivel <= 0) return { nombre: 'Sin caperuza (tutorial)', color: null };
	if (nivel === 1) return { nombre: 'Caperuza blanca', color: '#ffffff' };
	if (nivel >= 9) return { nombre: `Caperuza arcoíris, volando con el Rocanón: día ${diaDelNivel(nivel)}`, color: 'url(#caperuza-arcoiris)' };
	const c = COLORES[nivel - 2];
	return { nombre: `Caperuza ${c.nombre}`, color: c.css };
}

const SVG = 'http://www.w3.org/2000/svg';

// El degradé arcoíris se define una sola vez en la página
function prepararDegrade() {
	if (document.getElementById('caperuza-arcoiris')) return;
	const svg = document.createElementNS(SVG, 'svg');
	svg.setAttribute('width', '0');
	svg.setAttribute('height', '0');
	svg.setAttribute('aria-hidden', 'true');
	svg.style.position = 'absolute';
	const paradas = COLORES.map((c, i) => `<stop offset="${(i / (COLORES.length - 1)) * 100}%" stop-color="${c.css}"/>`).join('');
	svg.innerHTML = `<defs><linearGradient id="caperuza-arcoiris" x1="0" y1="0" x2="1" y2="1">${paradas}</linearGradient></defs>`;
	document.body.append(svg);
}

function iconoCaperuza(nivel) {
	const { nombre, color } = caperuzaDeNivel(nivel);
	const span = document.createElement('span');
	span.className = 'caperuza-icono';
	span.title = nombre;
	const capucha = color
		? `<path d="M16 3C9 3 5.5 9 5.5 16c0 4-1.2 8-3.5 12h9c-1-3-1.2-6-1.2-8a6.2 6.2 0 0 1 12.4 0c0 2-.2 5-1.2 8h9c-2.3-4-3.5-8-3.5-12C26.5 9 23 3 16 3z" fill="${color}" stroke="#3b2a14" stroke-width="2" stroke-linejoin="round"/>`
		: `<path d="M16 3C9 3 5.5 9 5.5 16c0 4-1.2 8-3.5 12h9c-1-3-1.2-6-1.2-8a6.2 6.2 0 0 1 12.4 0c0 2-.2 5-1.2 8h9c-2.3-4-3.5-8-3.5-12C26.5 9 23 3 16 3z" fill="none" stroke="#9b8a74" stroke-width="2" stroke-dasharray="3 3" stroke-linejoin="round"/>`;
	span.innerHTML = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">${capucha}<circle cx="16" cy="20.5" r="5.2" fill="#f6d7b8" stroke="#3b2a14" stroke-width="1.5"/></svg>`;
	const texto = document.createElement('span');
	texto.className = 'solo-lector';
	texto.textContent = nombre;
	span.append(texto);
	return span;
}

function conTiempo(promesa, segundos = RANKING.espera) {
	let t;
	return Promise.race([promesa, new Promise((_, mal) => (t = setTimeout(() => mal(new Error('tiempo')), segundos * 1000)))]).finally(() => clearTimeout(t));
}

export async function pedirTop() {
	const r = await conTiempo(fetch(`${RANKING.api}?juego=${encodeURIComponent(RANKING.juego)}`, { cache: 'no-store' }));
	if (!r.ok) throw new Error(`HTTP ${r.status}`);
	const datos = await r.json();
	return Array.isArray(datos.puntajes) ? datos.puntajes : [];
}

// Turnstile se carga recién cuando alguien quiere guardar un puntaje (no antes)
let turnstile = null;
function cargarTurnstile() {
	if (window.turnstile) return Promise.resolve(window.turnstile);
	if (!turnstile) {
		turnstile = new Promise((ok, mal) => {
			window.alCargarTurnstile = () => ok(window.turnstile);
			const s = document.createElement('script');
			s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=alCargarTurnstile';
			s.async = true;
			s.onerror = () => {
				turnstile = null;
				s.remove();
				mal(new Error('turnstile'));
			};
			document.head.append(s);
		});
	}
	return turnstile;
}

// Desarrollo local: localhost, 127.x, ::1, IPs privadas (10.x, 172.16–31.x, 192.168.x) o *.local
function esLocal(host) {
	return (
		host === 'localhost' || host === '[::1]' || host.endsWith('.local') ||
		/^(127|10)\.\d+\.\d+\.\d+$/.test(host) || /^192\.168\.\d+\.\d+$/.test(host) || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
	);
}
const sitekey = () => (esLocal(location.hostname) ? RANKING.sitekeyPrueba : RANKING.sitekey);

// Pide un token nuevo (cada uno sirve una sola vez). Si Turnstile necesita que toquen algo, el widget aparece en `caja`.
async function pedirToken(caja) {
	const ts = await conTiempo(cargarTurnstile());
	return conTiempo(
		new Promise((ok, mal) => {
			if (caja.widget != null) ts.remove(caja.widget);
			caja.widget = ts.render(caja, {
				sitekey: sitekey(),
				action: 'ranking',
				appearance: 'interaction-only',
				language: 'es',
				callback: ok,
				'error-callback': () => mal(new Error('turnstile')),
				'expired-callback': () => mal(new Error('turnstile vencido')),
			});
		}),
		60, // si hay que tocar el cuadrito, darles tiempo
	);
}

// Cada partida la abre el servidor (POST /api/partidas): devuelve un id de un solo uso y la semilla del mundo.
// Se pide por adelantado, cuando se muestra un menú, así empezar a jugar no espera a la red.
const PARTIDA_FRESCA = 6 * 3600 * 1000; // más vieja que esto, se pide otra (el servidor las acepta hasta 12 h)
let proxima = null;

export function prepararPartida() {
	if (proxima && Date.now() - proxima.pedida < PARTIDA_FRESCA) return;
	const pedida = Date.now();
	const promesa = conTiempo(
		fetch(RANKING.apiPartidas, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego: RANKING.juego }) }),
	)
		.then((r) => (r.ok ? r.json() : null))
		.then((d) => (d && typeof d.partida === 'string' && Number.isInteger(d.semilla) ? { partida: d.partida, semilla: d.semilla } : null))
		.catch(() => null);
	proxima = { pedida, promesa };
}

// La partida preparada para empezar a jugar ({ partida, semilla }), o null si no hay red. Espera un poquito
// si todavía no llegó; cada una se usa una sola vez.
export async function tomarPartida(segundos = 2) {
	if (!proxima || Date.now() - proxima.pedida >= PARTIDA_FRESCA) prepararPartida();
	const { promesa } = proxima;
	proxima = null;
	return conTiempo(promesa, segundos).catch(() => null);
}

async function enviarPuntaje(datos) {
	const r = await conTiempo(
		fetch(RANKING.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego: RANKING.juego, ...datos }) }),
	);
	const respuesta = await r.json().catch(() => null);
	return { ok: r.ok, estado: r.status, ...respuesta };
}

function mensajeDeError(res) {
	if (res.estado === 429) return 'Mandaste muchos puntajes seguidos. Esperá un minutito y probá de nuevo.';
	if (res.error === 'apodo_invalido') return res.mensaje || 'Ese apodo no se puede usar. ¡Probá con otro!';
	if (res.error === 'partida_invalida') return 'Esta partida ya se guardó o es muy vieja.';
	if (res.error === 'partida_rechazada' || res.error === 'puntaje_imposible') return 'Esta partida no se pudo comprobar, así que no va al ranking.';
	if (res.error === 'sin_puntos') return 'Una partida sin puntos no va al ranking.';
	if (res.error === 'verificacion_fallida') return 'No pudimos comprobar el envío. Probá de nuevo.';
	if (res.estado >= 500) return 'El ranking está descansando un ratito. Probá más tarde.';
	return 'No se pudo guardar el puntaje. Probá de nuevo.';
}

const sugerencia = apodoAlAzar;

// Arma el formulario en `contenedor` para la partida recién terminada. `registro` es lo que anotó el juego
// ({ partida, nivelInicial, eventos, prueba }); el puntaje lo recalcula el servidor. `alVerRanking(posicion)` abre la tabla.
export function ofrecerGuardado(contenedor, { registro, puntaje, alVerRanking }) {
	contenedor.replaceChildren();
	contenedor.hidden = puntaje <= 0;
	if (puntaje <= 0) return;
	const nota = (texto) => {
		const p = document.createElement('p');
		p.className = 'ayuda nota-ranking';
		p.textContent = texto;
		contenedor.append(p);
	};
	if (!registro || registro.prueba) return nota('En el modo de prueba los puntajes no van al ranking.');
	if (!registro.partida) return nota(sinConexion() ? `${SIN_CONEXION} Esta partida no va al ranking: empezó sin internet.` : 'Esta partida no se puede guardar en el ranking: no había conexión cuando empezó.');

	const guardado = leerUltimoApodo();
	const inicial = guardado && !('error' in validarApodo(guardado)) ? guardado : sugerencia();
	const form = document.createElement('form');
	form.className = 'guardar-ranking';
	form.noValidate = true;
	form.innerHTML = `
		<p class="pregunta">¿Guardar en el ranking?</p>
		<p class="puntos-partida">Tus puntos: <strong></strong></p>
		<div class="apodo-campos">
			<label class="apodo-texto"><span>Tu apodo</span><input name="apodo" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="send" minlength="${APODO.min}" maxlength="${APODO.max}" /></label>
			<button type="button" class="apodo-numero" title="Sugerir un apodo" aria-label="Sugerir un apodo">🎲</button>
		</div>
		<p class="apodo-vista">No pongas tu nombre real.</p>
		<div class="turnstile"></div>
		<div class="acciones-ranking">
			<button type="submit" class="boton">Enviar</button>
			<button type="button" class="boton claro ver" hidden>Ver ranking</button>
		</div>
		<p class="ranking-estado" role="status"></p>
		<p class="ayuda privacidad">Solo se guardan el apodo, los puntos y hasta dónde llegaste. Nada más.</p>`;
	contenedor.append(form);

	const $ = (sel) => form.querySelector(sel);
	const campo = $('[name=apodo]');
	const dado = $('.apodo-numero');
	const vista = $('.apodo-vista');
	const estado = $('.ranking-estado');
	const enviar = $('[type=submit]');
	const ver = $('.ver');
	const caja = $('.turnstile');
	let posicion = null;
	campo.value = inicial;
	// El puntaje no se edita: es el de la partida (y el servidor lo vuelve a calcular)
	$('.puntos-partida strong').textContent = puntaje;
	const apodo = () => validarApodo(campo.value).apodo;
	// Aviso mientras escribe (el que decide es el servidor, con las mismas reglas)
	const revisar = () => {
		const r = validarApodo(campo.value);
		const malo = 'error' in r && campo.value.trim().length >= APODO.min;
		vista.textContent = malo ? r.error : 'No pongas tu nombre real.';
		vista.classList.toggle('error', malo);
		campo.setAttribute('aria-invalid', String('error' in r));
		return !('error' in r);
	};
	revisar();
	campo.addEventListener('input', revisar);
	dado.addEventListener('click', () => {
		campo.value = sugerencia();
		revisar();
	});
	ver.addEventListener('click', () => alVerRanking(posicion));

	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		if (enviar.disabled) return;
		if (!revisar()) {
			vista.textContent = validarApodo(campo.value).error;
			vista.classList.add('error');
			campo.focus();
			return;
		}
		enviar.disabled = true;
		estado.textContent = 'Enviando…';
		estado.className = 'ranking-estado';
		try {
			const token = await pedirToken(caja);
			const res = await enviarPuntaje({ partida: registro.partida, nivelInicial: registro.nivelInicial, eventos: registro.eventos, apodo: apodo(), token });
			if (res.ok) {
				guardarUltimoApodo(apodo());
				posicion = res.posicion;
				form.classList.add('guardado');
				$('.pregunta').textContent = `¡Listo, ${apodo()}!`;
				estado.textContent = posicion ? `Quedaste en el puesto ${posicion} con ${res.puntaje ?? puntaje} puntos.` : 'Tu puntaje ya está en el ranking.';
				enviar.hidden = true;
				ver.hidden = false;
				ver.focus();
				return;
			}
			estado.textContent = mensajeDeError(res);
			// La partida ya se gastó (o no existe): no tiene sentido volver a intentar
			if (['partida_invalida', 'partida_rechazada', 'puntaje_imposible', 'sin_puntos'].includes(res.error)) enviar.hidden = true;
			estado.className = 'ranking-estado error';
		} catch (err) {
			console.warn('Ranking:', err.message);
			estado.textContent = mensajeSinRed(err);
			estado.className = 'ranking-estado error';
		} finally {
			if (caja.widget != null && window.turnstile) {
				window.turnstile.remove(caja.widget);
				caja.widget = null;
			}
			if (!enviar.hidden) enviar.disabled = false;
		}
	});
}

// Llena la pantalla del ranking. `resaltar`: posición recién guardada (para marcarla).
export async function mostrarTop({ tabla, estado }, resaltar = null) {
	prepararDegrade();
	const cuerpo = tabla.tBodies[0];
	cuerpo.replaceChildren();
	tabla.hidden = true;
	if (sinConexion()) {
		estado.className = 'ayuda error';
		estado.textContent = SIN_CONEXION;
		return;
	}
	estado.className = 'ayuda';
	estado.textContent = 'Cargando…';
	let lista;
	try {
		lista = await pedirTop();
	} catch (err) {
		console.warn('Ranking:', err.message);
		estado.className = 'ayuda error';
		estado.textContent = mensajeSinRed(err);
		return;
	}
	if (!lista.length) {
		estado.textContent = '¡Todavía no hay nadie! Jugá y sé la primera persona del ranking.';
		return;
	}
	estado.textContent = '';
	for (const fila of lista) {
		const tr = cuerpo.insertRow();
		if (fila.posicion === resaltar) tr.className = 'resaltada';
		tr.insertCell().textContent = fila.posicion;
		tr.insertCell().textContent = fila.apodo;
		const celda = tr.insertCell();
		celda.append(iconoCaperuza(fila.nivel));
		if (fila.nivel >= 9) {
			const dia = document.createElement('span');
			dia.className = 'dia-ranking';
			dia.textContent = `día ${diaDelNivel(fila.nivel)}`;
			celda.append(dia);
		}
		tr.insertCell().textContent = fila.puntaje;
	}
	tabla.hidden = false;
	tabla.querySelector('.resaltada')?.scrollIntoView({ block: 'nearest' });
}
