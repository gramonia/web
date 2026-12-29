# Campos de src/data/juegos.json

Array de juegos. Cada juego lleva solo las plataformas que tiene:
```json
{
  "nombre": "Gramonia a Color",
  "slug": "color",
  "descripcion": "Texto corto para la tarjeta.",
  "portada": "/img/juegos/colores.webp",
  "tipo": "Pintar por números",
  "categoria": "pintar",
  "tags": ["relajado", "android"],
  "zona": "gramonia-total",
  "personajes": ["Gobi", "Mututu"],
  "plataformas": {
    "apk": [{ "etiqueta": "Bajar para Android", "url": "https://github.com/…/releases/latest" }]
  }
}
```

## Obligatorios
- `nombre`, `descripcion`, `portada` (256×256 webp en `public/img/juegos/`).
- `slug`: minúsculas, números y guiones. Define `/jugar/<slug>/` (juegos del repo) o `/juegos/<slug>/` (builds descargados).
- `categoria`: un slug de `categorias.json`. Es la clasificación para filtrar y buscar.
- `tags`: lista (puede ir vacía) de slugs de `tags.json`, sin repetir.
- `zona`: un slug de `zonas.json`.
- `personajes`: lista (puede ir vacía) de nombres como se escriben en los cuentos. Los usa el buscador.
- `plataformas`: objeto con al menos lo que tenga el juego.

## Opcionales
- `tipo`: texto libre corto ("Pintar por números"), arriba del nombre en la tarjeta.
- `requisitos`: "Android 7 o más". Va al pie de la tarjeta.
- `estado`: aviso destacado al lado del tipo ("En desarrollo"). Con `"Próximamente"` la tarjeta sale sin botones (ni Jugar, ni Descargar, ni APK).
- `itch`: `false` si el juego no se sube a itch.io (`scripts/empaquetar-itch.mjs --todos` lo saltea). Si se sube, no se pone.

## Plataformas
- `web`: URL de un zip con el build web (Flutter). Skill `juegos-flutter-web`. Un solo build por juego.
- `local`: `/jugar/<slug>/`, juego que vive en este repo. Botón "Jugar".
- `pwa`: ruta del `manifest.webmanifest` (va junto con `local`). En el celu, botón "Descargar". `/juegos/` enlaza **un solo** manifest (el del primero que lo tenga): por eso Keimy no lo lleva. Skill `pwa`.
- `playStore`: link a la ficha de Google Play.
- `apk`: lista de `{ etiqueta, url }`, un botón por cada uno (variantes, arquitecturas, demo/completo).

## Convenciones
- Dos juegos del mismo Release son dos entradas, cada una con su archivo.
- Preferir `releases/latest/download/<archivo>` con nombre fijo: no hay que tocar el JSON en cada versión (requiere repos públicos).
- Botones de la tarjeta, en orden: "Jugar" (web o local), "Descargar" (pwa, solo táctil), "Google Play", uno por APK.
