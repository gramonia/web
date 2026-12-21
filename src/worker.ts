// Worker del sitio: atiende /api/* (ranking de los juegos) y deja todo lo demás a los archivos estáticos
// de ./dist (binding ASSETS), igual que antes de tener Worker.
//
// API
//   POST /api/partidas  { juego }  → 201 { partida, semilla }
//        Abre una partida: id de un solo uso y la semilla con la que el juego genera el mundo.
//        En un ranking diario devuelve también { dia } ('AAAA-MM-DD', en Argentina): la partida es de ese día.
//   GET  /api/puntajes?juego=caperucita  → { juego, puntajes: [{ posicion, apodo, puntaje, nivel }] } (top 20)
//        En un ranking diario, solo los de hoy (en Argentina), y devuelve también { dia }.
//   POST /api/puntajes  { juego, partida, nivelInicial, eventos, apodo, token } → 201 { ok, posicion, puntaje, nivel }
//        El puntaje y el nivel NO los manda el juego: salen de repetir la partida (verificar-partida.js).
// Los errores son { error: "<código>", mensaje: "<texto en castellano>" }.
//
// nivel (caperucita): 0 tutorial, 1 a 7 colores, 8 tramo final, 9 + (día − 1) volando con el Rocanón.
// nivel (subir-al-arbol): metros alcanzados (2500 = llegó a la copa).
// nivel (quesos-de-kiribiki): nivel de la máquina al terminar (empieza en 0, uno más cada 20 s o 10 kg); el puntaje,
// en gramos.
// laberinto-de-hormigas (infinito): puntaje = laberintos pasados; nivel = segundos que duró (desempata: menos es mejor).
// laberinto-de-hormigas-dia (diario): puntaje = pasos del modelo hasta salir (120 por segundo; menos es mejor);
// nivel = veces que lo atraparon.
// Privacidad: en el ranking solo se guarda juego, apodo, puntaje, nivel y fecha (y en los diarios, el día del ranking). Una partida guarda su id al azar,
// la semilla, la hora en que empezó y si ya se usó (nada de quien juega), y se borra al día siguiente.
// La IP no se guarda: para los límites de envíos se usa un hash de la IP que cambia cada día, y solo vive en
// el contador del rate limiter.
import { validarApodo } from '../public/jugar/comun/apodos.js';
import { puntajeMaximo, NIVEL_INICIAL_MAX } from '../public/jugar/caperucita/puntaje-maximo.js';
import { verificarPartida, EVENTOS_MAX } from '../public/jugar/caperucita/verificar-partida.js';
import { puntajeMaximo as maximoArbol } from '../public/jugar/subir-al-arbol/puntaje-maximo.js';
import {
	verificarPartida as verificarArbol,
	EVENTOS_MAX as EVENTOS_MAX_ARBOL,
	NIVEL_INICIAL_MAX as NIVEL_INICIAL_MAX_ARBOL,
} from '../public/jugar/subir-al-arbol/verificar-partida.js';
import { puntajeMaximo as maximoQuesos } from '../public/jugar/quesos-de-kiribiki/puntaje-maximo.js';
import {
	verificarPartida as verificarQuesos,
	EVENTOS_MAX as EVENTOS_MAX_QUESOS,
	NIVEL_INICIAL_MAX as NIVEL_INICIAL_MAX_QUESOS,
} from '../public/jugar/quesos-de-kiribiki/verificar-partida.js';
import {
	verificarInfinito as verificarLaberinto,
	verificarDia as verificarLaberintoDelDia,
	laberintosMaximos,
	EVENTOS_MAX as EVENTOS_MAX_LABERINTO,
	NIVEL_INICIAL_MAX as NIVEL_INICIAL_MAX_LABERINTO,
} from '../public/jugar/laberinto-de-hormigas/verificar-partida.js';
import { fechaArgentina, semillaDelDia } from '../public/jugar/laberinto-de-hormigas/reglas.js';

// ---------- Tipos mínimos del runtime (para no sumar dependencias) ----------
interface D1Result<T> { results: T[] }
interface D1PreparedStatement {
	bind(...valores: unknown[]): D1PreparedStatement;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
	first<T = Record<string, unknown>>(): Promise<T | null>;
	run(): Promise<unknown>;
}
interface D1Database {
	prepare(sql: string): D1PreparedStatement;
	batch(sentencias: D1PreparedStatement[]): Promise<unknown[]>;
}
interface RateLimit { limit(opciones: { key: string }): Promise<{ success: boolean }> }
interface Fetcher { fetch(request: Request): Promise<Response> }

interface Env {
	ASSETS: Fetcher;
	DB: D1Database;
	LIMITE_ENVIOS?: RateLimit;
	LIMITE_PARTIDAS?: RateLimit;
	TURNSTILE_SECRET?: string;
}

type Verificador = (datos: { semilla: number; nivelInicial: number; eventos: unknown[]; segundosReales: number }) =>
	| { puntaje: number; nivel: number }
	| { error: string };

// Cómo se ordena cada ranking: `por` es el ORDER BY y `mejor`, las filas que quedan antes de una nueva
// (?2 puntaje, ?3 id, ?4 nivel). Texto fijo del código, nunca de lo que llega.
const ORDENES = {
	masPuntos: { por: 'puntaje DESC, id ASC', mejor: '(puntaje > ?2 OR (puntaje = ?2 AND id < ?3))' },
	masPuntosEnMenosTiempo: {
		por: 'puntaje DESC, nivel ASC, id ASC',
		mejor: '(puntaje > ?2 OR (puntaje = ?2 AND (nivel < ?4 OR (nivel = ?4 AND id < ?3))))',
	},
	menosTiempo: { por: 'puntaje ASC, id ASC', mejor: '(puntaje < ?2 OR (puntaje = ?2 AND id < ?3))' },
};

type Juego = {
	maximo: (nivel: number) => number;
	verificar: Verificador;
	eventosMax: number;
	nivelInicialMax: number;
	orden: keyof typeof ORDENES;
	// Ranking del día (en Argentina): cada partida es del día en que se abrió y el top muestra solo el de hoy.
	// `semillaDelDia`: la misma semilla para todos ese día (si no, una al azar).
	diario?: { semillaDelDia?: (dia: string) => number };
};

// Cada juego tiene su ranking: los puntajes se guardan y se listan con su slug y no se mezclan
const JUEGOS: Record<string, Juego> = {
	caperucita: { maximo: puntajeMaximo, verificar: verificarPartida as Verificador, eventosMax: EVENTOS_MAX, nivelInicialMax: NIVEL_INICIAL_MAX, orden: 'masPuntos' },
	'subir-al-arbol': { maximo: maximoArbol, verificar: verificarArbol as Verificador, eventosMax: EVENTOS_MAX_ARBOL, nivelInicialMax: NIVEL_INICIAL_MAX_ARBOL, orden: 'masPuntos' },
	'quesos-de-kiribiki': { maximo: maximoQuesos, verificar: verificarQuesos as Verificador, eventosMax: EVENTOS_MAX_QUESOS, nivelInicialMax: NIVEL_INICIAL_MAX_QUESOS, orden: 'masPuntos' },
	'laberinto-de-hormigas': {
		maximo: laberintosMaximos,
		verificar: verificarLaberinto as Verificador,
		eventosMax: EVENTOS_MAX_LABERINTO,
		nivelInicialMax: NIVEL_INICIAL_MAX_LABERINTO,
		orden: 'masPuntosEnMenosTiempo',
	},
	// El tiempo más corto ya lo limita la verificación (el camino de la entrada a la salida): no hay máximo
	'laberinto-de-hormigas-dia': {
		maximo: () => Infinity,
		verificar: verificarLaberintoDelDia as Verificador,
		eventosMax: EVENTOS_MAX_LABERINTO,
		nivelInicialMax: NIVEL_INICIAL_MAX_LABERINTO,
		orden: 'menosTiempo',
		diario: { semillaDelDia },
	},
};

const TOP = 20;
const CUERPO_MAX = 1024 * 1024; // bytes: una partida completa anota unos pocos miles de eventos (~50 KB); el vuelo, más
const PARTIDA_VIGENCIA = 12 * 3600 * 1000; // una partida se puede guardar hasta 12 h después de empezar
const PARTIDA_BORRADO = 24 * 3600 * 1000; // y se borra de la base al día siguiente
const ACCION_TURNSTILE = 'ranking'; // la misma que pone el juego al dibujar el widget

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
			if (url.pathname === '/api/partidas') {
				if (request.method === 'POST') return await abrirPartida(request, url, env);
				return error(405, 'metodo_no_permitido', 'Usá POST.', { Allow: 'POST' });
			}
			return error(404, 'no_existe', 'Esa dirección de la API no existe.');
		} catch (e) {
			console.error('Error en la API:', e);
			return error(500, 'error_interno', 'Algo salió mal del lado del servidor. Probá de nuevo más tarde.');
		}
	},
};

async function listar(url: URL, env: Env): Promise<Response> {
	const juego = url.searchParams.get('juego') ?? '';
	if (!(juego in JUEGOS)) return error(400, 'juego_invalido', 'Falta el juego o no tiene ranking.');
	const { orden, diario } = JUEGOS[juego];
	const dia = diario ? fechaArgentina(Date.now()) : null;
	const { results } = await env.DB.prepare(
		`SELECT apodo, puntaje, nivel FROM puntajes WHERE juego = ?1 AND dia IS ?3 ORDER BY ${ORDENES[orden].por} LIMIT ?2`,
	)
		.bind(juego, TOP, dia)
		.all<{ apodo: string; puntaje: number; nivel: number }>();
	const puntajes = results.map((r, i) => ({ posicion: i + 1, apodo: r.apodo, puntaje: r.puntaje, nivel: r.nivel }));
	return json(diario ? { juego, dia, puntajes } : { juego, puntajes });
}

async function leerPost(request: Request, url: URL, limite: RateLimit | undefined, maximo: number): Promise<Record<string, unknown> | Response> {
	// Solo desde el propio sitio (los navegadores mandan Origin en los POST)
	const origen = request.headers.get('Origin');
	if (origen && origen !== url.origin) return error(403, 'origen_invalido', 'Solo se puede usar desde el juego.');
	if (limite) {
		const clave = await hashTemporal(request.headers.get('CF-Connecting-IP') ?? 'sin-ip');
		const { success } = await limite.limit({ key: clave });
		if (!success) return error(429, 'demasiados_envios', 'Muchos envíos seguidos. Esperá un minuto y probá de nuevo.', { 'Retry-After': '60' });
	}
	if (!(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json'))
		return error(415, 'formato_invalido', 'El cuerpo tiene que ser JSON (Content-Type: application/json).');
	if (Number(request.headers.get('Content-Length') ?? 0) > maximo) return error(413, 'muy_grande', 'El envío es demasiado grande.');
	const texto = await request.text();
	if (texto.length > maximo) return error(413, 'muy_grande', 'El envío es demasiado grande.');
	let cuerpo: unknown;
	try {
		cuerpo = JSON.parse(texto);
	} catch {
		return error(400, 'json_invalido', 'El cuerpo no es un JSON válido.');
	}
	if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) return error(400, 'datos_invalidos', 'El cuerpo tiene que ser un objeto JSON.');
	return cuerpo as Record<string, unknown>;
}

async function abrirPartida(request: Request, url: URL, env: Env): Promise<Response> {
	const cuerpo = await leerPost(request, url, env.LIMITE_PARTIDAS, 1024);
	if (cuerpo instanceof Response) return cuerpo;
	const { juego } = cuerpo;
	if (typeof juego !== 'string' || !(juego in JUEGOS)) return error(400, 'datos_invalidos', '"juego" falta o no tiene ranking.');
	const partida = crypto.randomUUID();
	const ahora = Date.now();
	const { diario } = JUEGOS[juego];
	const dia = diario ? fechaArgentina(ahora) : null;
	const semilla = dia && diario?.semillaDelDia ? diario.semillaDelDia(dia) : crypto.getRandomValues(new Uint32Array(1))[0];
	await env.DB.batch([
		env.DB.prepare('DELETE FROM partidas WHERE creada < ?1').bind(ahora - PARTIDA_BORRADO),
		env.DB.prepare('INSERT INTO partidas (id, juego, semilla, creada) VALUES (?1, ?2, ?3, ?4)').bind(partida, juego, semilla, ahora),
	]);
	return json(dia ? { partida, semilla, dia } : { partida, semilla }, 201);
}

async function guardar(request: Request, url: URL, env: Env): Promise<Response> {
	// Límite de envíos por IP con un hash temporal, que no se guarda
	const cuerpo = await leerPost(request, url, env.LIMITE_ENVIOS, CUERPO_MAX);
	if (cuerpo instanceof Response) return cuerpo;

	const v = validar(cuerpo);
	if ('error' in v) return error(400, v.codigo ?? 'datos_invalidos', v.error);
	const { juego, partida, nivelInicial, eventos, apodo, token } = v;

	if (!env.TURNSTILE_SECRET) {
		console.error('Falta el secreto TURNSTILE_SECRET');
		return error(503, 'sin_configurar', 'El ranking todavía no está listo. Probá más tarde.');
	}
	if (!(await verificarTurnstile(token, env.TURNSTILE_SECRET)))
		return error(403, 'verificacion_fallida', 'No pudimos comprobar que el envío viene del juego. Probá de nuevo.');

	// Se marca usada antes de verificar: así no se puede probar una y otra vez con la misma partida.
	const ahora = Date.now();
	const fila = await env.DB.prepare(
		'UPDATE partidas SET usada = 1 WHERE id = ?1 AND juego = ?2 AND usada = 0 AND creada >= ?3 RETURNING semilla, creada',
	)
		.bind(partida, juego, ahora - PARTIDA_VIGENCIA)
		.first<{ semilla: number; creada: number }>();
	if (!fila) return error(409, 'partida_invalida', 'Esa partida no existe, ya se guardó o venció.');

	// El puntaje y el nivel salen de repetir la partida, no de lo que manda el juego
	const r = JUEGOS[juego].verificar({ semilla: fila.semilla, nivelInicial, eventos, segundosReales: (ahora - fila.creada) / 1000 });
	if ('error' in r) {
		console.warn('Partida rechazada:', r.error);
		return error(422, 'partida_rechazada', `La partida no pasó la verificación: ${r.error}.`);
	}
	const { puntaje, nivel } = r;
	if (puntaje <= 0) return error(422, 'sin_puntos', 'Una partida sin puntos no va al ranking.');
	// Control extra, por si la verificación tuviera un agujero: el máximo creíble para el nivel
	if (puntaje > JUEGOS[juego].maximo(nivel)) return error(422, 'puntaje_imposible', 'Ese puntaje no se puede hacer en ese nivel.');

	// En un ranking diario, el día de la partida es el día (en Argentina) en que el servidor la abrió
	const { orden, diario } = JUEGOS[juego];
	const dia = diario ? fechaArgentina(fila.creada) : null;
	// Con empates, queda después de los que ya estaban (mismo orden que el GET)
	const nuevo = await env.DB.prepare('INSERT INTO puntajes (juego, apodo, puntaje, nivel, dia) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id')
		.bind(juego, apodo, puntaje, nivel, dia)
		.first<{ id: number }>();
	const mejores = await env.DB.prepare(`SELECT COUNT(*) AS n FROM puntajes WHERE juego = ?1 AND dia IS ?5 AND ${ORDENES[orden].mejor}`)
		.bind(juego, puntaje, nuevo?.id ?? 0, nivel, dia)
		.first<{ n: number }>();
	return json(dia ? { ok: true, posicion: (mejores?.n ?? 0) + 1, puntaje, nivel, dia } : { ok: true, posicion: (mejores?.n ?? 0) + 1, puntaje, nivel }, 201);
}

type Envio = { juego: string; partida: string; nivelInicial: number; eventos: unknown[]; apodo: string; token: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function validar(c: Record<string, unknown>): Envio | { error: string; codigo?: string } {
	const { juego, partida, nivelInicial, eventos, apodo, token } = c;
	if (typeof juego !== 'string' || !(juego in JUEGOS)) return { error: '"juego" falta o no tiene ranking.' };
	if (typeof partida !== 'string' || !UUID.test(partida)) return { error: '"partida" falta o no es válida.' };
	const nivelMax = JUEGOS[juego].nivelInicialMax;
	if (typeof nivelInicial !== 'number' || !Number.isInteger(nivelInicial) || nivelInicial < 0 || nivelInicial > nivelMax)
		return { error: `"nivelInicial" tiene que ser un entero de 0 a ${nivelMax}.` };
	if (!Array.isArray(eventos) || eventos.length === 0 || eventos.length > JUEGOS[juego].eventosMax)
		return { error: '"eventos" tiene que ser la lista de lo que pasó en la partida.' };
	// Apodo libre: largo, caracteres, números y palabras feas (apodos.js y palabras-prohibidas.js)
	const a = validarApodo(apodo);
	if ('error' in a) return { error: a.error, codigo: 'apodo_invalido' };
	if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return { error: 'Falta la verificación ("token").' };
	return { juego, partida, nivelInicial, eventos, apodo: a.apodo, token };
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
