# Los quesos de Kiribiki (`/jugar/quesos-de-kiribiki/`)

- **Categoría**: Atrapar · **Zona**: Reino Animal (el tambo de Vaca) · **Estado**: Próximamente. Fase 1 hecha (modelo y tests); el dibujo y `principal.js` son todavía los de la plantilla, apenas adaptados.
- **Historia**: sale del cuento "León y el queso" (`cuentos/leon-y-el-queso.md`). Kiribiki se mete de noche al tambo, aprieta el botón rojo "PRESIONA" y una máquina del techo tira quesos sin parar; los atrapa con un bolso que nunca se llena.
- **Mecánica**: la máquina va y viene por el techo y suelta quesos (puntaje = peso, en gramos enteros; se muestra en kilos con `kilos()`) y cosas sucias (mugre, migas que se abren, telaraña que se hamaca). Queso en el bolso = suma; algo sucio = el bolso se mancha, se pierde una vida y 1 s sin perder otra; un queso en el piso no castiga. 3 vidas, sin vidas extra. El gruyere con chocolate prende un imán de 5 s que atrae quesos (no lo sucio). Antes de soltar algo grande, la máquina avisa (`avisando`).
- **Dificultad**: un nivel cada 20 s o cada 10 kg, lo que pase primero; cada nivel cae más rápido, más seguido y más sucio, con topes en `config.js`. Desde el nivel 3 (el primero es 0), a veces suelta un queso y una cosa sucia juntos.
- **Regla de justicia**: un queso y una cosa sucia nunca quedan pegados: o se separan de costado (con el bolso centrado en el queso, lo sucio no entra, contando la hamaca y las migas abiertas) o llegan al bolso con `JUSTICIA.tiempo` de diferencia. Si lo próximo no cumple, la máquina sigue andando y espera. Se revisa al soltar; después el imán solo acerca quesos al bolso.
- **Controles**: el dedo, en cualquier parte, marca la x adonde ir (`controlar(e, xObjetivo)`, redondeada a enteros); Kiribiki va con velocidad máxima e inercia. ← → o A D en la compu.

## Modelo (`reglas.js` + `config.js`, sin DOM)
- `avanzar(e)` avanza **un `PASO` fijo** (1/120 s) y devuelve lo que pasó (`soltadas`, `atrapados`, `sucio`, `aplastados`, `nivel`, `iman`, `aviso`, `fin`). Azar con semilla (`comun/azar.js`) y sin `Math.sin`/`cos` (la telaraña usa una onda polinómica): pensado para que el Worker repita la partida del ranking (fase 4) con los `xObjetivo` anotados solo cuando cambian.
- Tests: `tests/quesos-de-kiribiki.test.mjs`, con un jugador "bueno" (evita lo sucio en el camino), uno "goloso" y uno "malo" (quieto).

## Archivos
- `dibujo.js`: canvas en unidades del mundo (360 × 640). `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Fases que faltan
2. Jugable con formas (arrastre, máquina, HUD con kg, fin, temblor, "¡Más rápido!"). 3. Intro (oscuro, luz, botón "PRESIONA"; corta desde la segunda vez, en `localStorage`). 4. Ranking (`juego: "quesos-de-kiribiki"`, puntaje en gramos, `puntaje-maximo.js`, Worker) y cromos. 5. Arte (`temp/kiribiki/` → `scripts/sprites-kiribiki.mjs`) y sonido. 6. Integración (catálogo, sitemap, OG, PWA).
