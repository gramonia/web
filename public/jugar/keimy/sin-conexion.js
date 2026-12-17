// Juego sin internet: registra el service worker (sw.js).
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) {
	const habiaVersion = Boolean(navigator.serviceWorker.controller);
	navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch((err) => console.warn('Sin modo offline:', err.message));
	// Llegó una versión nueva del juego: se recarga para usarla, pero solo con la persiana todavía cerrada
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (habiaVersion) recargarEnElInicio();
	});
}

function recargarEnElInicio() {
	const enElInicio = () => !$('p-inicio').hidden || !$('p-cargando').hidden;
	if (enElInicio()) return location.reload();
	new MutationObserver(() => enElInicio() && location.reload()).observe($('p-inicio'), { attributes: true, attributeFilter: ['hidden'] });
}
