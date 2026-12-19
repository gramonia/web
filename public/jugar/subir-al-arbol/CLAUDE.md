# Subir al Árbol (`/jugar/subir-al-arbol/`)

- **Categoría**: Escalada · **Zona**: Árbol Mágico · **Estado**: Próximamente. Fases 1 (modelo y tests) y 2 (jugable con formas) hechas; el dibujo es pixel art provisorio con formas.
- **Mecánica**: rebote automático; quien juega solo elige el costado. Hay que llegar a la **copa, a 2500 m** (1 m = 20 unidades), y quien llega, gana. Ramas (`TIPOS`): gruesa, fina (rebota 0,9 y se dobla), ramita (un rebote y se quiebra), hoja (no rebota: aguanta 0,4 s y se cae con Regina), mece (va y viene) y luz. La generación usa una cadena de ramas del **camino** (`r.camino`): cada una queda al alcance de la anterior (salto × 0,85, y de costado a 0,7 de la velocidad). Las otras ramas no pueden quedar arriba de la rama del camino de abajo. La dificultad sale de `DIFICULTAD` (por metros, interpolada), con descansos cada 250 m. En el espacio (desde 1800 m) la gravedad es 0,7. Los bordes frenan: no se pasa al otro lado. Al caer por debajo de la cámara se pierde una vida, Regina se pone triste (`e.triste`), aparece una rama de rescate y tiene 1,5 s de invulnerabilidad. 3 vidas, una más cada 250 m (máximo 5). `puntaje(e)` = metros + plumas × 5 + bonus si llega a la copa (baja con el tiempo).
- **Controles**: tocar o mantener la mitad izquierda o derecha (en la compu, ← → o A D). Al modelo solo le llega `controlar(e, izquierda, derecha)`: eso es lo que anotaría el ranking. Espacio empieza, P pausa, M sonido. Con `?debug=1`, U sube 100 m (para ver las etapas de arriba).
- **Tests**: un jugador perfecto (que va a la siguiente rama del camino) llega a la copa con 100 semillas, sin perder vidas y en 1 a 4 minutos. Si cambiás `FISICA`, `DIFICULTAD` o `CAMINO`, ese test te dice si se rompió la regla de oro o el ritmo.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/subir-al-arbol.test.mjs`).
- `pixeles.js`: lienzo chico de 180 px de ancho para la columna, agrandado por un entero sin suavizar; con la pantalla acostada manda el alto (mínimo 320 px) y la columna queda centrada.
- `dibujo.js`: dibuja en píxeles enteros (1 px = 2 unidades); lo que cae da vueltas angostándose, sin rotar. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD (vidas, metros, plumas) y pantallas (`p-inicio`, `p-pausa`, `p-fin` con plumas y tiempo). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
