// Service worker de Keimy: la lógica es la común (../comun/sw-base.js).
// VERSION y ARCHIVOS los completa el build (scripts/pwa-juegos.mjs); estos valores son los de `npm run dev`,
// donde no se guarda nada y todo sale de la red.
const VERSION = 'dev';
const ARCHIVOS = [];

importScripts('../comun/sw-base.js');
servirJuego({ prefijo: 'keimy-', version: VERSION, archivos: ARCHIVOS });
