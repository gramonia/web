# Los quesos de Kiribiki (`/jugar/quesos-de-kiribiki/`)

- **Categoría**: Atrapar · **Zona**: Reino Animal (el tambo de Vaca) · **Estado**: En desarrollo (con "Jugar" en la tarjeta; todavía `noindex` y fuera del sitemap). Hechas las fases 1 (modelo), 2 (jugable), 3 (intro) y los dibujos de la 5.
- **Historia**: sale del cuento "León y el queso" (`cuentos/leon-y-el-queso.md`). Kiribiki se mete de noche al tambo, aprieta el botón rojo "PRESIONA" y una máquina del techo tira quesos sin parar; los atrapa con un bolso que nunca se llena.
- **Quesos**: roquefort 0,5 kg (muy común, lento), Mar del Plata 1 kg, gruyere 2 kg, sardo 5 kg (raro, ancho) y el gruyere con chocolate del cuento, 10 kg (muy raro, imán). Las próximas sueltas (`MAQUINA.cola`) se planean por adelantado y sus quesos esperan en el estante de arriba de todo (`quesosQueVienen`).
- **Mecánica**: la máquina va y viene colgada de la viga y suelta quesos (puntaje = peso, en gramos enteros; se muestra en kilos con `kilos()`) y cosas sucias (mugre, migas que se abren, telaraña que se hamaca). Queso en el bolso = suma; algo sucio = el bolso se mancha, se pierde una vida y 1 s sin perder otra; un queso en el piso no castiga. 3 vidas, sin vidas extra. El gruyere con chocolate prende un imán de 5 s que atrae quesos (no lo sucio). Antes de soltar algo grande, la máquina avisa (`avisando`).
- **Dificultad**: un nivel cada 20 s o cada 10 kg, lo que pase primero; cada nivel cae más rápido, más seguido y más sucio, con topes en `config.js`. Desde el nivel 3 (el primero es 0), a veces suelta un queso y una cosa sucia juntos.
- **Regla de justicia**: un queso y una cosa sucia nunca quedan pegados: o se separan de costado (con el bolso centrado en el queso, lo sucio no entra, contando la hamaca y las migas abiertas) o llegan al bolso con `JUSTICIA.tiempo` de diferencia. Si lo próximo no cumple, la máquina sigue andando y espera. Se revisa al soltar; después el imán solo acerca quesos al bolso.
- **Controles**: el dedo (o el mouse apretado), en cualquier parte, marca la x adonde ir (`crearArrastre` → `controlar(e, xObjetivo)`, redondeada a enteros); Kiribiki va con velocidad máxima e inercia. ← → o A D apuntan a la pared y, al soltarlas, a donde está (así el objetivo cambia poco). Espacio empieza, P pausa, M sonido.

## Modelo (`reglas.js` + `config.js`, sin DOM)
- `avanzar(e)` avanza **un `PASO` fijo** (1/120 s) y devuelve lo que pasó (`soltadas`, `atrapados`, `sucio`, `aplastados`, `nivel`, `iman`, `aviso`, `fin`). Azar con semilla (`comun/azar.js`) y sin `Math.sin`/`cos` (la telaraña usa una onda polinómica): pensado para que el Worker repita la partida del ranking (fase 4) con los `xObjetivo` anotados solo cuando cambian.
- Tests: `tests/quesos-de-kiribiki.test.mjs`, con un jugador "bueno" (evita lo sucio en el camino), uno "goloso" y uno "malo" (quieto).

## Intro
"Jugar" lleva al tambo a oscuras, con la cámara (`juego.camara`) sobre el botón rojo de la izquierda del dibujo (`BOTON`). La primera vez, antes, cruzan los ojitos de Kiribiki con pasitos (un toque o Espacio lo saltea). Después aparece el cartel `#b-presiona` arriba del botón (se aprieta el cartel, el botón del dibujo o Espacio): se prende la luz, tiembla, la cámara va hasta los estantes y arranca la partida. Ya vista, queda `introVista` en el almacén y va directo al botón.

## Dibujos
- `node scripts/sprites-kiribiki.mjs` pasa `temp/kiribiki/` a `img/` (fondo, Kiribiki con el bolso y triste, telaraña, los cuatro quesos) y escribe la portada del catálogo. No editar `img/` a mano.
- El fondo es apaisado y ocupa el alto del mundo: en vertical se ve el medio; acostado, más tambo a los costados. Lleva un velo claro para que lo que cae resalte.
- Kiribiki es un solo dibujo que se hamaca y se espeja; la boca del bolso (`KIRIBIKI.boca` en `dibujo.js`) cae en `BOLSO.y`. El gruyere con chocolate es el gruyere con la cobertura pintada en código. Las migas son las de Keimy (`../comun/img/migas/`), oscurecidas. La máquina y la mugre siguen dibujadas en código.

## Archivos
- `dibujo.js`: canvas en unidades del mundo (360 × 640). Recibe `ef`, lo que es solo del dibujo (manchas en el piso, pesos que flotan, vapor, destello, temblor, oscuridad, ojitos, hacia dónde mira, festejo).
- `principal.js`: carga de dibujos, intro, control, efectos, HUD (vidas y kg) y fin (primero se ve a Kiribiki triste o festejando y después el cartel). Sonidos provisorios con `tono`/`melodia`. El récord se guarda en gramos.
- `index.html`: HUD, cartel de la intro y pantallas (`p-cargando`, `p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: el cartel de la intro.

## Fases que faltan
4. Ranking (`juego: "quesos-de-kiribiki"`, puntaje en gramos, `puntaje-maximo.js`, Worker) y cromos. 5. Sonido y música; faltan dibujos de la máquina, la mugre, el gruyere con chocolate y las caras de asco y festejo. 6. Integración (catálogo, sitemap, OG, PWA).
