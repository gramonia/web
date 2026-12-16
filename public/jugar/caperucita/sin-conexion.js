// Juego sin internet: registra el service worker (sw.js). El botón para instalarlo está en /juegos/.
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
