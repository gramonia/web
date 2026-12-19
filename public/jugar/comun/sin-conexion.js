// Juego sin internet: registra el service worker del juego (sw.js, en su carpeta).
// Cuando llega una versión nueva, recarga para usarla, pero solo en el menú (#p-inicio o #p-cargando visibles),
// nunca en medio de una partida. Todos los juegos instalables tienen esas dos pantallas.
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) {
	const habiaVersion = Boolean(navigator.serviceWorker.controller);
	// Las rutas se resuelven contra la página del juego, no contra este archivo
	navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch((err) => console.warn('Sin modo offline:', err.message));
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (habiaVersion) recargarEnElMenu();
	});
}

function recargarEnElMenu() {
	const enElMenu = () => !$('p-inicio').hidden || !$('p-cargando').hidden;
	if (enElMenu()) return location.reload();
	new MutationObserver(() => enElMenu() && location.reload()).observe($('p-inicio'), { attributes: true, attributeFilter: ['hidden'] });
}
