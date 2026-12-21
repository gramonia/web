// Prueba que un juego web sea instalable y ande sin internet, contra el build servido en local.
//
//   python3 -m http.server 4330 --bind 127.0.0.1 --directory dist   (en otra terminal)
//   NODE_PATH=<carpeta con playwright>/node_modules node probar-pwa.mjs http://127.0.0.1:4330/jugar/<slug>/ [#boton-jugar]
//
// Chequea: service worker activo, manifest sin errores, instalable según Chrome, todo lo que pide el juego
// guardado en la caché, y que sin conexión cargue el menú, se pueda jugar y el ranking avise.
// Supone las convenciones de los juegos de Gramonia: #p-inicio (menú), #b-jugar (o el botón que se pase), #hud y, si hay ranking,
// #b-ranking / #ranking-estado / #b-ranking-volver.
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2];
const JUGAR = process.argv[3] ?? '#b-jugar';
if (!url) {
	console.error('Uso: node probar-pwa.mjs http://127.0.0.1:4330/jugar/<slug>/');
	process.exit(1);
}
const origen = new URL(url).origin;
let fallas = 0;
const ok = (cond, msg) => {
	if (!cond) fallas++;
	console.log(cond ? '✔' : '✘', msg);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 900, height: 500 } });
const page = await context.newPage();
const erroresJs = [];
page.on('pageerror', (e) => erroresJs.push(e.message));
const pedidos = new Set();
page.on('request', (r) => {
	const u = new URL(r.url());
	if (u.origin === origen && !u.pathname.startsWith('/api/')) pedidos.add(u.pathname);
});

try {
	// ---------- Primera visita, con red ----------
	await page.goto(url);
	await page.waitForSelector('#p-inicio:not([hidden])', { timeout: 15000 });
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
	ok(true, 'Service worker activo y controlando la página');

	const cdp = await context.newCDPSession(page);
	const manifest = await cdp.send('Page.getAppManifest');
	ok(manifest.errors.length === 0, `Manifest sin errores ${manifest.errors.length ? JSON.stringify(manifest.errors) : ''}`);
	const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
	ok(installabilityErrors.length === 0, `Instalable según Chrome ${installabilityErrors.length ? JSON.stringify(installabilityErrors) : ''}`);

	// Jugar un rato para que pida todo lo que usa (música incluida)
	await page.click(JUGAR);
	await page.waitForTimeout(3000);
	const guardados = await page.evaluate(async () => {
		const urls = [];
		for (const clave of await caches.keys()) for (const r of await (await caches.open(clave)).keys()) urls.push(new URL(r.url).pathname);
		return urls;
	});
	const faltan = [...pedidos].filter((p) => !guardados.includes(p) && !p.endsWith('/sw.js') && !p.includes('/iconos/') && p !== '/favicon.ico');
	ok(faltan.length === 0, `Todo lo que pidió el juego está en la caché (${guardados.length} archivos) ${faltan.length ? '— faltan: ' + JSON.stringify(faltan) : ''}`);

	// ---------- Sin conexión ----------
	await context.setOffline(true);
	const fallidos = [];
	page.on('requestfailed', (r) => {
		const u = new URL(r.url());
		if (u.origin === origen && !u.pathname.startsWith('/api/') && u.pathname !== '/favicon.ico') fallidos.push(u.pathname);
	});
	await page.reload();
	await page.waitForSelector('#p-inicio:not([hidden])', { timeout: 15000 });
	ok(true, 'Sin conexión: carga el menú');

	if (await page.$('#b-ranking')) {
		await page.click('#b-ranking');
		await page.waitForFunction(() => {
			const t = document.getElementById('ranking-estado')?.textContent.trim();
			return t && t !== 'Cargando…';
		}, null, { timeout: 20000 });
		const msj = await page.textContent('#ranking-estado');
		ok(msj.includes('Sin conexión'), `Sin conexión: el ranking avisa ("${msj.trim()}")`);
		await page.click('#b-ranking-volver');
	}

	await page.click(JUGAR);
	await page.waitForTimeout(2500);
	ok(await page.isVisible('#hud'), 'Sin conexión: se puede jugar');
	ok(fallidos.length === 0, `Sin conexión: no falló ningún archivo propio ${fallidos.length ? JSON.stringify(fallidos) : ''}`);
	ok(erroresJs.length === 0, `Sin errores de JavaScript ${erroresJs.length ? JSON.stringify(erroresJs) : ''}`);
} catch (err) {
	ok(false, `La prueba se cortó: ${err.message.split('\n')[0]}`);
} finally {
	await browser.close();
}
process.exit(fallas ? 1 : 0);
