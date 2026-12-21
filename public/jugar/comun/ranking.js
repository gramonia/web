// Ranking de los juegos: abre partidas en el servidor, ofrece guardar el puntaje al final y muestra el top 20.
// Si no hay red o algo falla, se avisa con un mensaje amable y el juego sigue igual.
// Privacidad (lo usan chicos): solo apodo, puntaje y nivel; Turnstile se carga recién al tocar "Enviar".
// El puntaje no lo manda el juego: manda los eventos de la partida y el Worker la repite (ver src/worker.ts).
import { validarApodo, APODO } from './apodos.js';

const API = '/api/puntajes';
const API_PARTIDAS = '/api/partidas';
const SITEKEY = '0x4AAAAAAGylioSbWdcwkxyk'; // widget "Gramonia ranking" (README → "Ranking" → paso 3)
const SITEKEY_PRUEBA = '1x00000000000000000000BB';
const ESPERA = 15; // segundos máximos esperando a la red o a Turnstile antes de rendirse

const SIN_RED = 'No pudimos conectarnos con el ranking. ¡No pasa nada! Podés seguir jugando y probar más tarde.';
// Los juegos andan sin internet (sw.js); el ranking no
const SIN_CONEXION = 'Sin conexión, probá más tarde.';
const sinConexion = () => navigator.onLine === false;
// fetch falla con TypeError cuando no llega a la red (navigator.onLine a veces sigue en true)
const mensajeSinRed = (err) => (sinConexion() || err instanceof TypeError ? SIN_CONEXION : SIN_RED);

function conTiempo(promesa, segundos = ESPERA) {
	let t;
	return Promise.race([promesa, new Promise((_, mal) => (t = setTimeout(() => mal(new Error('tiempo')), segundos * 1000)))]).finally(() => clearTimeout(t));
}

async function pedirTop(juego) {
	const r = await conTiempo(fetch(`${API}?juego=${encodeURIComponent(juego)}`, { cache: 'no-store' }));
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
const sitekey = () => (esLocal(location.hostname) ? SITEKEY_PRUEBA : SITEKEY);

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

// `juego`: el slug (el mismo que en el mapa JUEGOS de src/worker.ts).
// `apodo`: { leer, guardar } del último apodo usado, para no tener que escribirlo cada vez.
// `celdaNivel(celda, nivel)` (opcional): cómo se muestra el nivel en la tabla (si no, el número).
// `textoPuntaje`: cómo se muestra un puntaje con su unidad (por ejemplo, gramos en kilos); si no, en puntos.
// `conNivel: false`: la tabla no tiene la columna del nivel (solo apodo y puntaje).
// `nombrePuntaje`: cómo se llama el puntaje en el formulario (si no, "Tus puntos"; por ejemplo, "Tu tiempo").
// `puntajeConUnidad`: el puntaje en "Quedaste en el puesto 3 con …", si no es `textoPuntaje` (por ejemplo, "5 laberintos").
export function crearRanking({ juego, apodo: apodoGuardado = { leer: () => null, guardar: () => {} }, celdaNivel, textoPuntaje, conNivel = true, nombrePuntaje = 'Tus puntos', puntajeConUnidad } = {}) {
	const numero = textoPuntaje ?? String;
	const conUnidad = puntajeConUnidad ?? textoPuntaje ?? ((n) => `${n} puntos`);
	// Cada partida la abre el servidor (POST /api/partidas): devuelve un id de un solo uso y la semilla del mundo
	// (en un ranking diario, también el día: la partida es de ese día).
	// Se pide por adelantado, cuando se muestra un menú, así empezar a jugar no espera a la red.
	const PARTIDA_FRESCA = 6 * 3600 * 1000; // más vieja que esto, se pide otra (el servidor las acepta hasta 12 h)
	let proxima = null;

	function prepararPartida() {
		if (proxima && Date.now() - proxima.pedida < PARTIDA_FRESCA) return;
		const pedida = Date.now();
		const promesa = conTiempo(
			fetch(API_PARTIDAS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego }) }),
		)
			.then((r) => (r.ok ? r.json() : null))
			.then((d) => (d && typeof d.partida === 'string' && Number.isInteger(d.semilla) ? { partida: d.partida, semilla: d.semilla, ...(typeof d.dia === 'string' && { dia: d.dia }) } : null))
			.catch(() => null);
		proxima = { pedida, promesa };
	}

	// La partida preparada para empezar a jugar ({ partida, semilla } y el `dia` si es diario), o null si no hay red. Espera un poquito
	// si todavía no llegó; cada una se usa una sola vez.
	async function tomarPartida(segundos = 2) {
		if (!proxima || Date.now() - proxima.pedida >= PARTIDA_FRESCA) prepararPartida();
		const { promesa } = proxima;
		proxima = null;
		return conTiempo(promesa, segundos).catch(() => null);
	}

	async function enviarPuntaje(datos) {
		const r = await conTiempo(
			fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ juego, ...datos }) }),
		);
		const respuesta = await r.json().catch(() => null);
		return { ok: r.ok, estado: r.status, ...respuesta };
	}

	// Arma el formulario en `contenedor` para la partida recién terminada. `registro` es lo que anotó el juego
	// ({ partida, nivelInicial, eventos, prueba }); el puntaje lo recalcula el servidor. `alVerRanking(posicion)` abre la tabla.
	function ofrecerGuardado(contenedor, { registro, puntaje, alVerRanking }) {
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

		const guardado = apodoGuardado.leer();
		const inicial = guardado && !('error' in validarApodo(guardado)) ? guardado : '';
		const form = document.createElement('form');
		form.className = 'guardar-ranking';
		form.noValidate = true;
		form.innerHTML = `
			<p class="pregunta">¿Guardar en el ranking?</p>
			<p class="puntos-partida"><span class="nombre-puntaje"></span>: <strong></strong></p>
			<div class="apodo-campos">
				<label class="apodo-texto"><span>Tu apodo</span><input name="apodo" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="send" minlength="${APODO.min}" maxlength="${APODO.max}" /></label>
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
		const vista = $('.apodo-vista');
		const estado = $('.ranking-estado');
		const enviar = $('[type=submit]');
		const ver = $('.ver');
		const caja = $('.turnstile');
		let posicion = null;
		campo.value = inicial;
		// El puntaje no se edita: es el de la partida (y el servidor lo vuelve a calcular)
		$('.nombre-puntaje').textContent = nombrePuntaje;
		$('.puntos-partida strong').textContent = numero(puntaje);
		const apodo = () => validarApodo(campo.value).apodo;
		// Aviso mientras escribe (el que decide es el servidor, con las mismas reglas)
		const revisar = () => {
			const r = validarApodo(campo.value);
			const malo = 'error' in r && campo.value.trim().length >= APODO.min;
			vista.textContent = malo ? r.error : 'No pongas tu nombre real.';
			vista.classList.toggle('error', malo);
			campo.setAttribute('aria-invalid', String('error' in r && campo.value.trim() !== ''));
			return !('error' in r);
		};
		revisar();
		campo.addEventListener('input', revisar);
		ver.addEventListener('click', () => alVerRanking(posicion));

		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			if (enviar.disabled) return;
			if (!revisar()) {
				vista.textContent = validarApodo(campo.value).error;
				vista.classList.add('error');
				campo.setAttribute('aria-invalid', 'true');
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
					apodoGuardado.guardar(apodo());
					posicion = res.posicion;
					form.classList.add('guardado');
					$('.pregunta').textContent = `¡Listo, ${apodo()}!`;
					estado.textContent = posicion ? `Quedaste en el puesto ${posicion} con ${conUnidad(res.puntaje ?? puntaje)}.` : 'Tu puntaje ya está en el ranking.';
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
	async function mostrarTop({ tabla, estado }, resaltar = null) {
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
			lista = await pedirTop(juego);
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
			if (conNivel) {
				const celda = tr.insertCell();
				if (celdaNivel) celdaNivel(celda, fila.nivel);
				else celda.textContent = fila.nivel;
			}
			tr.insertCell().textContent = numero(fila.puntaje);
		}
		tabla.hidden = false;
		tabla.querySelector('.resaltada')?.scrollIntoView({ block: 'nearest' });
	}

	return { prepararPartida, tomarPartida, ofrecerGuardado, mostrarTop };
}
