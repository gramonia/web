// Ranking: el formulario "¿Guardar en el ranking?" del final de la partida y la tabla del top 20.
// Si no hay red o algo falla, se avisa con un mensaje amable y el juego sigue igual.
import { RANKING, COLORES } from './config.js';
import { PERSONAJES, ADJETIVOS, armarApodo, leerApodo, apodoAlAzar, numeroAlAzar } from './apodos.js';
import { leerUltimoApodo, guardarUltimoApodo } from './guardado.js';

const SIN_RED = 'No pudimos conectarnos con el ranking. ¡No pasa nada! Podés seguir jugando y probar más tarde.';

// ---------- Caperuza según el nivel alcanzado ----------
// nivel: 0 = tutorial (sin caperuza), 1 = buscando el rojo (caperuza blanca), 2..8 = caperuza del color
// anterior (8 = violeta, tramo final), 9 = terminado (arcoíris)
export function caperuzaDeNivel(nivel) {
	if (nivel <= 0) return { nombre: 'Sin caperuza (tutorial)', color: null };
	if (nivel === 1) return { nombre: 'Caperuza blanca', color: '#ffffff' };
	if (nivel >= 9) return { nombre: 'Caperuza arcoíris (¡terminó el juego!)', color: 'url(#caperuza-arcoiris)' };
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

// Caperuza dibujada: capucha con la cara adentro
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

// ---------- Red ----------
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

async function enviarPuntaje(datos) {
	const r = await conTiempo(
		fetch(RANKING.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego: RANKING.juego, ...datos }) }),
	);
	const respuesta = await r.json().catch(() => null);
	return { ok: r.ok, estado: r.status, ...respuesta };
}

// Mensajes amables para chicos, según lo que contestó el Worker
function mensajeDeError(res) {
	if (res.estado === 429) return 'Mandaste muchos puntajes seguidos. Esperá un minutito y probá de nuevo.';
	if (res.error === 'puntaje_imposible') return 'Este puntaje no se pudo guardar.';
	if (res.error === 'verificacion_fallida') return 'No pudimos comprobar el envío. Probá de nuevo.';
	if (res.estado >= 500) return 'El ranking está descansando un ratito. Probá más tarde.';
	return 'No se pudo guardar el puntaje. Probá de nuevo.';
}

// ---------- Formulario "¿Guardar en el ranking?" ----------
function opciones(select, lista, elegida) {
	select.replaceChildren(...lista.map((v) => new Option(v, v, false, v === elegida)));
}

// Arma el formulario en `contenedor` para el puntaje recién hecho. `alVerRanking(posicion)` abre la tabla.
export function ofrecerGuardado(contenedor, { puntaje, nivel, alVerRanking }) {
	contenedor.replaceChildren();
	contenedor.hidden = puntaje <= 0;
	if (puntaje <= 0) return;

	const ultimo = leerApodo(leerUltimoApodo()) ?? apodoAlAzar();
	const form = document.createElement('form');
	form.className = 'guardar-ranking';
	form.noValidate = true;
	form.innerHTML = `
		<p class="pregunta">¿Guardar en el ranking?</p>
		<div class="apodo-campos">
			<label><span>Personaje</span><select name="personaje"></select></label>
			<label><span>¿Cómo es?</span><select name="adjetivo"></select></label>
			<span class="apodo-numero-caja"><span>Número</span><button type="button" class="apodo-numero" title="Cambiar el número"></button></span>
		</div>
		<p class="apodo-vista" aria-live="polite"></p>
		<div class="turnstile"></div>
		<div class="acciones-ranking">
			<button type="submit" class="boton">Enviar</button>
			<button type="button" class="boton claro ver" hidden>Ver ranking</button>
		</div>
		<p class="ranking-estado" role="status"></p>
		<p class="ayuda privacidad">Solo se guardan el apodo, los puntos y hasta dónde llegaste. Nada más.</p>`;
	contenedor.append(form);

	const $ = (sel) => form.querySelector(sel);
	const personaje = $('[name=personaje]');
	const adjetivo = $('[name=adjetivo]');
	const botonNumero = $('.apodo-numero');
	const vista = $('.apodo-vista');
	const estado = $('.ranking-estado');
	const enviar = $('[type=submit]');
	const ver = $('.ver');
	const caja = $('.turnstile');
	let numero = ultimo.numero;
	let posicion = null;

	opciones(personaje, PERSONAJES, ultimo.personaje);
	opciones(adjetivo, ADJETIVOS, ultimo.adjetivo);
	const apodo = () => armarApodo(personaje.value, adjetivo.value, numero);
	const pintar = () => {
		botonNumero.textContent = `🎲 ${numero}`;
		botonNumero.setAttribute('aria-label', `Número ${numero}. Tocá para cambiarlo`);
		vista.textContent = apodo();
	};
	pintar();
	personaje.addEventListener('change', pintar);
	adjetivo.addEventListener('change', pintar);
	botonNumero.addEventListener('click', () => {
		let otro = numeroAlAzar();
		while (otro === numero) otro = numeroAlAzar();
		numero = otro;
		pintar();
	});
	ver.addEventListener('click', () => alVerRanking(posicion));

	form.addEventListener('submit', async (e) => {
		e.preventDefault();
		if (enviar.disabled) return;
		enviar.disabled = true;
		estado.textContent = 'Enviando…';
		estado.className = 'ranking-estado';
		try {
			const token = await pedirToken(caja);
			const res = await enviarPuntaje({ apodo: apodo(), puntaje, nivel, token });
			if (res.ok) {
				guardarUltimoApodo(apodo());
				posicion = res.posicion;
				form.classList.add('guardado');
				$('.pregunta').textContent = `¡Listo, ${apodo()}!`;
				estado.textContent = posicion ? `Quedaste en el puesto ${posicion}.` : 'Tu puntaje ya está en el ranking.';
				enviar.hidden = true;
				ver.hidden = false;
				ver.focus();
				return;
			}
			estado.textContent = mensajeDeError(res);
			estado.className = 'ranking-estado error';
		} catch (err) {
			console.warn('Ranking:', err.message);
			estado.textContent = SIN_RED;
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

// ---------- Tabla del top 20 ----------
// Llena la pantalla del ranking. `resaltar`: posición recién guardada (para marcarla).
export async function mostrarTop({ tabla, estado }, resaltar = null) {
	prepararDegrade();
	const cuerpo = tabla.tBodies[0];
	cuerpo.replaceChildren();
	tabla.hidden = true;
	estado.className = 'ayuda';
	estado.textContent = 'Cargando…';
	let lista;
	try {
		lista = await pedirTop();
	} catch (err) {
		console.warn('Ranking:', err.message);
		estado.className = 'ayuda error';
		estado.textContent = SIN_RED;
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
		tr.insertCell().append(iconoCaperuza(fila.nivel));
		tr.insertCell().textContent = fila.puntaje;
	}
	tabla.hidden = false;
	tabla.querySelector('.resaltada')?.scrollIntoView({ block: 'nearest' });
}
