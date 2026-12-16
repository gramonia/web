// Worker del sitio: atiende /api/* (ranking de los juegos) y deja todo lo demás a los archivos estáticos
// de ./dist (binding ASSETS), igual que antes de tener Worker.
//
// API
//   GET  /api/puntajes?juego=caperucita  → { juego, puntajes: [{ posicion, apodo, puntaje, nivel }] } (top 20)
//   POST /api/puntajes  { juego, apodo, puntaje, nivel, token } → 201 { ok, posicion }
// Los errores son { error: "<código>", mensaje: "<texto en castellano>" }.
//
// Privacidad: solo se guarda juego, apodo, puntaje, nivel y fecha. La IP no se guarda: para el límite de
// envíos se usa un hash de la IP que cambia cada día, y solo vive en el contador del rate limiter.
import { esApodoValido } from '../public/jugar/caperucita/apodos.js';
import { puntajeMaximo, NIVEL_TERMINADO } from '../public/jugar/caperucita/puntaje-maximo.js';

// ---------- Tipos mínimos del runtime (para no sumar dependencias) ----------
interface D1Result<T> { results: T[] }
interface D1PreparedStatement {
	bind(...valores: unknown[]): D1PreparedStatement;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	first<T = Record<string, unknown>>(): Promise<T | null>;
	run(): Promise<unknown>;
}
interface D1Database { prepare(sql: string): D1PreparedStatement }
interface RateLimit { limit(opciones: { key: string }): Promise<{ success: boolean }> }
interface Fetcher { fetch(request: Request): Promise<Response> }

interface Env {
	ASSETS: Fetcher;
	DB: D1Database;
	LIMITE_ENVIOS?: RateLimit;
	TURNSTILE_SECRET?: string;
}

// ---------- Juegos con ranking ----------
const JUEGOS: Record<string, { nivelMax: number; maximo: (nivel: number) => number }> = {
	caperucita: { nivelMax: NIVEL_TERMINADO, maximo: puntajeMaximo },
};

const TOP = 20;
const CUERPO_MAX = 4096; // bytes
const ACCION_TURNSTILE = 'ranking'; // la misma que pone el juego al dibujar el widget

// ---------- Respuestas ----------
const json = (datos: unknown, estado = 200, extra: Record<string, string> = {}) =>
	new Response(JSON.stringify(datos), {
		status: estado,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'no-store',
			...extra,
		},
	});

const error = (estado: number, codigo: string, mensaje: string, extra: Record<string, string> = {}) =>
	json({ error: codigo, mensaje }, estado, extra);

// ---------- Entrada ----------
export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
		try {
			if (url.pathname === '/api/puntajes') {
				if (request.method === 'GET') return await listar(url, env);
				if (request.method === 'POST') return await guardar(request, url, env);
				return error(405, 'metodo_no_permitido', 'Usá GET o POST.', { Allow: 'GET, POST' });
			}
			return error(404, 'no_existe', 'Esa dirección de la API no existe.');
		} catch (e) {
			console.error('Error en la API:', e);
			return error(500, 'error_interno', 'Algo salió mal del lado del servidor. Probá de nuevo más tarde.');
		}
	},
};

// ---------- GET: top 20 ----------
async function listar(url: URL, env: Env): Promise<Response> {
	const juego = url.searchParams.get('juego') ?? '';
	if (!(juego in JUEGOS)) return error(400, 'juego_invalido', 'Falta el juego o no tiene ranking.');
	const { results } = await env.DB.prepare(
		'SELECT apodo, puntaje, nivel FROM puntajes WHERE juego = ?1 ORDER BY puntaje DESC, id ASC LIMIT ?2',
	)
		.bind(juego, TOP)
		.all<{ apodo: string; puntaje: number; nivel: number }>();
	const puntajes = results.map((r, i) => ({ posicion: i + 1, apodo: r.apodo, puntaje: r.puntaje, nivel: r.nivel }));
	return json({ juego, puntajes });
}

// ---------- POST: guardar un puntaje ----------
async function guardar(request: Request, url: URL, env: Env): Promise<Response> {
	// Solo desde el propio sitio (los navegadores mandan Origin en los POST)
	const origen = request.headers.get('Origin');
	if (origen && origen !== url.origin) return error(403, 'origen_invalido', 'Solo se puede guardar desde el juego.');

	// 1) Límite de envíos por IP (hash temporal; no se guarda)
	if (env.LIMITE_ENVIOS) {
		const clave = await hashTemporal(request.headers.get('CF-Connecting-IP') ?? 'sin-ip');
		const { success } = await env.LIMITE_ENVIOS.limit({ key: clave });
		if (!success) return error(429, 'demasiados_envios', 'Muchos envíos seguidos. Esperá un minuto y probá de nuevo.', { 'Retry-After': '60' });
	}

	// 2) Formato del cuerpo
	if (!(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json'))
		return error(415, 'formato_invalido', 'El cuerpo tiene que ser JSON (Content-Type: application/json).');
	if (Number(request.headers.get('Content-Length') ?? 0) > CUERPO_MAX) return error(413, 'muy_grande', 'El envío es demasiado grande.');
	const texto = await request.text();
	if (texto.length > CUERPO_MAX) return error(413, 'muy_grande', 'El envío es demasiado grande.');
	let cuerpo: unknown;
	try {
		cuerpo = JSON.parse(texto);
	} catch {
		return error(400, 'json_invalido', 'El cuerpo no es un JSON válido.');
	}

	// 3) Tipos y rangos
	const v = validar(cuerpo);
	if ('error' in v) return error(400, 'datos_invalidos', v.error);
	const { juego, apodo, puntaje, nivel, token } = v;

	// 4) ¿Es un puntaje posible para ese nivel?
	const maximo = JUEGOS[juego].maximo(nivel);
	if (puntaje > maximo)
		return error(422, 'puntaje_imposible', `Ese puntaje no se puede hacer llegando hasta el nivel ${nivel} (máximo ${maximo}).`);

	// 5) Turnstile
	if (!env.TURNSTILE_SECRET) {
		console.error('Falta el secreto TURNSTILE_SECRET');
		return error(503, 'sin_configurar', 'El ranking todavía no está listo. Probá más tarde.');
	}
	if (!(await verificarTurnstile(token, env.TURNSTILE_SECRET)))
		return error(403, 'verificacion_fallida', 'No pudimos comprobar que el envío viene del juego. Probá de nuevo.');

	// 6) Guardar y calcular la posición
	// Con empates, queda después de los que ya estaban (mismo orden que el GET: puntaje y después id)
	const nuevo = await env.DB.prepare('INSERT INTO puntajes (juego, apodo, puntaje, nivel) VALUES (?1, ?2, ?3, ?4) RETURNING id')
		.bind(juego, apodo, puntaje, nivel)
		.first<{ id: number }>();
	const fila = await env.DB.prepare('SELECT COUNT(*) AS mejores FROM puntajes WHERE juego = ?1 AND (puntaje > ?2 OR (puntaje = ?2 AND id < ?3))')
		.bind(juego, puntaje, nuevo?.id ?? 0)
		.first<{ mejores: number }>();
	return json({ ok: true, posicion: (fila?.mejores ?? 0) + 1 }, 201);
}

type Envio = { juego: string; apodo: string; puntaje: number; nivel: number; token: string };

function validar(c: unknown): Envio | { error: string } {
	if (typeof c !== 'object' || c === null || Array.isArray(c)) return { error: 'El cuerpo tiene que ser un objeto JSON.' };
	const { juego, apodo, puntaje, nivel, token } = c as Record<string, unknown>;
	if (typeof juego !== 'string' || !(juego in JUEGOS)) return { error: '"juego" falta o no tiene ranking.' };
	if (typeof apodo !== 'string' || !esApodoValido(apodo))
		return { error: '"apodo" tiene que armarse con las listas del juego: personaje, adjetivo y un número de 10 a 99.' };
	const { nivelMax } = JUEGOS[juego];
	if (typeof nivel !== 'number' || !Number.isInteger(nivel) || nivel < 0 || nivel > nivelMax)
		return { error: `"nivel" tiene que ser un entero de 0 a ${nivelMax}.` };
	if (typeof puntaje !== 'number' || !Number.isSafeInteger(puntaje) || puntaje < 0) return { error: '"puntaje" tiene que ser un entero mayor o igual a 0.' };
	if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return { error: 'Falta la verificación ("token").' };
	return { juego, apodo: apodo.normalize('NFC'), puntaje, nivel, token };
}

async function verificarTurnstile(token: string, secreto: string): Promise<boolean> {
	const datos = new FormData();
	datos.append('secret', secreto);
	datos.append('response', token);
	const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: datos });
	if (!r.ok) return false;
	const res = (await r.json()) as { success?: boolean; action?: string; 'error-codes'?: string[] };
	if (!res.success) {
		console.warn('Turnstile rechazó el token:', res['error-codes']);
		return false;
	}
	// Las claves de prueba de Turnstile no devuelven acción; las reales sí
	return !res.action || res.action === ACCION_TURNSTILE;
}

// Hash de la IP con el día (UTC): sirve para contar envíos un rato y no permite reconstruir la IP ni seguirla
// de un día al otro. No se guarda en ningún lado.
async function hashTemporal(ip: string): Promise<string> {
	const dia = new Date().toISOString().slice(0, 10);
	const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ranking|${dia}|${ip}`));
	return [...new Uint8Array(bytes).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
