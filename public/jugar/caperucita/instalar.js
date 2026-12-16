// Juego instalable y sin internet: registra el service worker (sw.js) y maneja el botón "Instalar" del menú.
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) {
	const habiaVersion = Boolean(navigator.serviceWorker.controller);
	navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch((err) => console.warn('Sin modo offline:', err.message));
	// Llegó una versión nueva del juego: se recarga para usarla, pero nunca en medio de una partida
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (habiaVersion) recargarEnElMenu();
	});
}

function recargarEnElMenu() {
	const enElMenu = () => !$('p-inicio').hidden || !$('p-cargando').hidden;
	if (enElMenu()) return location.reload();
	new MutationObserver(() => enElMenu() && location.reload()).observe($('p-inicio'), { attributes: true, attributeFilter: ['hidden'] });
}

const boton = $('b-instalar');
const ayudaIos = $('ayuda-ios');
const instalada = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
// iPhone y iPad no avisan que se puede instalar: se explica cómo hacerlo a mano
const esIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let pedido = null;
addEventListener('beforeinstallprompt', (evento) => {
	evento.preventDefault();
	pedido = evento;
	boton.hidden = false;
});
addEventListener('appinstalled', () => {
	pedido = null;
	boton.hidden = true;
});

if (esIos && !instalada) boton.hidden = false;

boton.addEventListener('click', async () => {
	if (!pedido) {
		ayudaIos.hidden = !ayudaIos.hidden;
		// El cartel se desplaza: que la ayuda quede a la vista en el celu parado
		if (!ayudaIos.hidden) ayudaIos.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
		return;
	}
	pedido.prompt();
	await pedido.userChoice;
	pedido = null;
	boton.hidden = true;
});
