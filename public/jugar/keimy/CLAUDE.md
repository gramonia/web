# Taller de limpieza de Keimy (`/jugar/keimy/`)

- **Categoría**: limpiar · **Zona**: reino-animal · **Estado**: en desarrollo; instalable desde el navegador (sin "Descargar": `/juegos/` enlaza un solo manifest). Sin ranking ni servidor.
- **Mecánica**: ASMR vertical para el celu. Entra un cliente del canon, deja un objeto, se desarma (la pieza se arrastra a la bandeja; tocándola ahí se limpia de cerca), se limpia con el dedo y se rearma (encastra) → «¡Reluciente!» → paga con piedras → tienda del Lobo y siguiente. Lo limpio queda en la estantería. Sin forma de perder.
- **Limpieza por capas** (`limpieza.js`): cada mancha es una grilla de celdas (`CELDA`) con capas; una celda cuenta al entrar el dedo o cada `REINGRESO_MS` si se queda quieto. Si la herramienta no sirve, tiembla y avisa cuál sirve.
- **Solo llegan objetos que se pueden limpiar con lo que hay** (`sePuedeLimpiar`): teclado; con agua y jabón, teléfono; con detergente, cajita de música. No hay forma de quedar trabado.
- `?debug=1`: `L` deja el objeto limpio, `P` suma 50 piedras, `window.juego`.

## Guardado (regla que no se rompe)
Todo el progreso en `localStorage` `gramonia_keimy`, con `version`. Al cambiar el formato: subir `VERSION` en `partida.js` y leer las versiones viejas en `migrar()` (`guardado.js`) con `>=`. La partida v1 de `tests/keimy-guardado.test.mjs` se tiene que seguir abriendo igual.
No cambiar las piezas o manchas de un objeto sin pensar en los encargos guardados (si no coinciden, el encargo vuelve a empezar sucio).

## Archivos
- Modelo sin DOM y con tests (`tests/keimy-*.test.mjs`): `limpieza.js`, `piezas.js`, `tienda.js`, `partida.js`, `guardado.js`, `gestos.js`, `arreglos.js`. Tabla de mugres y herramientas, precios, pagos, `CELDA` y `REINGRESO_MS` en `config.js`; objetos (3 etapas; jugables: teclado, teléfono, cajita) y clientes en `catalogo.js`. Las piezas ya traen `rota` y `arreglos` para la etapa de arreglos.
- `principal.js` (bucle, fases, HUD), `dibujo.js`, `mugre.js`, `formas.js`, `particulas.js`, `imagenes.js`, `entrada.js` (gestos sobre `comun/entrada.js`), `sonido.js` (sobre `comun/sonido.js`).
- Dibujos y sonidos: los nombres que busca el juego están en `img/README.md` y `sonidos/README.md`. Lo que no tiene dibujo se dibuja por código y suena sintetizado. El build escribe `recursos.json` con los que existen (en `npm run dev` aparecen 404, es normal).
- Maestros en `temp/` (ignorado, nunca se sube). `node scripts/sprites-keimy.mjs [paso]` escribe los webp de `img/` y `teclado-migas.js`, `vajilla-manchas.js`, `telefono-antiguo.js` (no editarlos a mano); usa `ag-psd`. Sonidos grabados (`temp/sonidos/*.m4a`): `node scripts/sonidos-keimy.mjs` (necesita ffmpeg).
