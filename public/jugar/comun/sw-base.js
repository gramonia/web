// Service worker común de los juegos instalables. Cada juego tiene su sw.js (en su carpeta, para que su scope sea
// /jugar/<slug>/) que define VERSION y ARCHIVOS, importa este archivo y llama a servirJuego.
// VERSION y ARCHIVOS los completa el build (scripts/pwa-juegos.mjs); en `npm run dev` no se guarda nada.
// Script clásico (no módulo): importScripts no acepta módulos en todos los navegadores.

function servirJuego({ prefijo, version, archivos }) {
	const CACHE = prefijo + version;

	self.addEventListener('install', (evento) => {
		evento.waitUntil(
			caches
				.open(CACHE)
				// `reload`: directo del servidor, para no guardar una copia vieja que haya quedado en el navegador
				.then((cache) => cache.addAll(archivos.map((url) => new Request(url, { cache: 'reload' }))))
				.then(() => self.skipWaiting()),
		);
	});

	self.addEventListener('activate', (evento) => {
		evento.waitUntil(
			caches
				.keys()
				.then((claves) => Promise.all(claves.filter((c) => c.startsWith(prefijo) && c !== CACHE).map((c) => caches.delete(c))))
				.then(() => self.clients.claim()),
		);
	});

	self.addEventListener('fetch', (evento) => {
		const { request } = evento;
		const url = new URL(request.url);
		// El ranking (/api/) y Turnstile (otro dominio) van siempre a la red y nunca se guardan
		if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
		evento.respondWith(responder(request));
	});

	async function responder(request) {
		// Si ya la borró una versión nueva, esta queda solo como paso a la red (la página se recarga enseguida)
		if (!(await caches.has(CACHE))) return fetch(request);
		const cache = await caches.open(CACHE);
		// La página se abre también con parámetros (?debug): es la misma. ignoreVary: los módulos y las fuentes se
		// piden con Origin y se guardaron sin él; si el servidor responde con Vary: Origin, no coincidirían
		const guardada = await cache.match(request, { ignoreSearch: request.mode === 'navigate', ignoreVary: true });
		if (!guardada) return fetch(request);
		const rango = request.headers.get('range');
		return rango ? recortar(guardada, rango) : guardada;
	}
}

// La música se pide por partes (Range). Safari no la reproduce si le llega el archivo entero.
async function recortar(respuesta, rango) {
	const partes = /^bytes=(\d*)-(\d*)$/.exec(rango.trim());
	if (!partes || (!partes[1] && !partes[2])) return respuesta;
	const datos = await respuesta.arrayBuffer();
	const total = datos.byteLength;
	const inicio = partes[1] ? Number(partes[1]) : Math.max(0, total - Number(partes[2]));
	const fin = partes[1] && partes[2] ? Math.min(Number(partes[2]), total - 1) : total - 1;
	if (inicio >= total || inicio > fin) {
		return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
	}
	return new Response(datos.slice(inicio, fin + 1), {
		status: 206,
		headers: {
			'Content-Type': respuesta.headers.get('Content-Type') || 'application/octet-stream',
			'Content-Range': `bytes ${inicio}-${fin}/${total}`,
			'Content-Length': String(fin - inicio + 1),
		},
	});
}
