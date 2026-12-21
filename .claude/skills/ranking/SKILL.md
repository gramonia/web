---
name: ranking
description: Ranking de los juegos web de Gramonia: partidas con semilla abiertas por el Worker, verificación del puntaje repitiendo la partida (verificar-partida.js), apodos y palabras prohibidas, Turnstile, privacidad de chicos, moderación (scripts/ranking.mjs) y la D1 gramonia-ranking. Usala para sumar ranking a un juego, tocar src/worker.ts, el modelo de Caperucita, apodos.js o borrar entradas.
---

# Ranking

## Privacidad (no se negocia: lo usan chicos)
- Sin login ni datos personales. Tabla `puntajes`: solo juego, apodo, puntaje, nivel y fecha (y en los rankings del día, el día del ranking). Ni IP, ni navegador, ni identificadores.
- Tabla `partidas`: id al azar, semilla, hora de inicio y si se usó. Nada de quien juega. Se borran al día siguiente.
- El límite de envíos usa un hash de la IP con la fecha del día, solo en el rate limiter de Cloudflare.
- Turnstile se carga recién cuando alguien aprieta "Enviar".
- Apodo (`public/jugar/comun/apodos.js` → `validarApodo`): 3 a 20 caracteres, solo letras latinas y espacios, sin números (no se confunde con el puntaje ni entran teléfonos o años), sin palabras feas ni de redes/contacto (`palabras-prohibidas.js`). El juego avisa mientras se escribe; el Worker decide. El formulario pide no poner el nombre real.

## Cómo funciona
- El juego **no manda el puntaje**: pide partida (`POST /api/partidas` → `{ partida, semilla }`), genera el mundo con esa semilla, anota los eventos y al final manda `{ juego, partida, nivelInicial, eventos, apodo, token }`. El Worker repite la partida (`verificar-partida.js` del juego) y guarda el puntaje que calcula él.
- Por eso el **modelo de un juego con ranking no cambia de comportamiento** (reglas, mundo, física, azar, paso fijo `1 / 120`): si cambia, las partidas dejan de verificar. Moverlo está bien si `npm test` pasa sin tocar los tests salvo imports.
- Cliente común: `comun/ranking.js` → `crearRanking({ juego, apodo: { leer, guardar }, celdaNivel })` → `prepararPartida`, `tomarPartida`, `ofrecerGuardado`, `mostrarTop`. Sin red: "Sin conexión, probá más tarde." y el juego sigue; si la partida empezó sin red, no se ofrece guardar.

## Sumar ranking a un juego
1. Modelo determinista con semilla y paso fijo; `verificar-partida.js` y `puntaje-maximo.js` (ver los de Caperucita) con sus tests.
2. En `src/worker.ts`, sumar el juego a `JUEGOS` con `maximo`, `verificar`, `eventosMax`, `nivelInicialMax` y `orden` (`ORDENES`: más puntos, más puntos en menos tiempo o menos tiempo). Un ranking del día lleva `diario` (columna `dia` de `puntajes`, en Argentina; ver el laberinto del día). El `juego` es el slug: cada juego tiene su ranking y no se mezclan. `nivel` es un entero que documenta cada juego.
   - La verificación corre en el Worker gratis (10 ms de CPU por pedido): que no repita la física paso a paso si es cara (unos ms como mucho). Caperucita, Subir al Árbol y Tomás y el Laberinto del Bosque comprueban eventos contra el mundo de la semilla (ver sus `verificar-partida.js`).
3. En el juego, `crearRanking` y las pantallas del formulario y el top (estilos en `comun/juego.css`).
4. `tests/worker.test.mjs` carga el Worker: si un import se rompe, falla. En CI también corre `wrangler deploy --dry-run`.

## Probar en local
`.dev.vars` (copia de `.dev.vars.ejemplo`, secreto de prueba de Turnstile que siempre aprueba), `npm run build`, `npx wrangler d1 migrations apply gramonia-ranking --local` y `npx wrangler dev`. Jugar en `http://127.0.0.1:8787/jugar/<slug>/` (en local usa la sitekey de prueba). Probar guardar, ver el top y el mensaje sin conexión.

## Moderación
Si se escapa una palabra: agregarla a `palabras-prohibidas.js` y borrar la entrada:
```
node scripts/ranking.mjs listar --remote
node scripts/ranking.mjs borrar <id> --remote
```
Sin `--remote`, trabaja sobre la base local de `wrangler dev`. Detalle de la API y errores: comentario al principio de `src/worker.ts`.
