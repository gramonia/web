# Subir al Árbol (`/jugar/subir-al-arbol/`)

- **Categoría**: Escalada · **Zona**: Árbol Mágico · **Estado**: Próximamente (esqueleto jugable, dibujos provisorios con formas simples)
- **Mecánica**: Escalada infinita hacia arriba. Se rebota solo al caer sobre una rama; se elige adónde ir de costado. Etapas por metros (`ETAPAS`: mañana, tarde, noche, nubes, espacio). Las ramas se afinan con la altura y desde los 20 m algunas son hojas: aguantan un rebote y se caen. Desde los 30 m cruzan pájaros, dragones y el Rocanón (según la etapa). Caerse por debajo de la cámara o chocar un bicho cuesta una vida; al caer aparece una rama de rescate. 3 vidas, una más cada 100 m (hasta 5). Puntaje: metros (`metros(e)`). Candidato a ranking: el modelo ya es determinista con semilla.
- **Controles**: dedo apoyado = ir hacia el dedo (`crearMandoHorizontal`); ← → o A D; Espacio empieza; P pausa, M sonido.

## Archivos
- `config.js`: todo lo ajustable. `reglas.js`: modelo sin DOM (lo testea `tests/subir-al-arbol.test.mjs`).
- `dibujo.js`: canvas en unidades del mundo. `principal.js`: une todo con `../comun/` (ver `../comun/README.md`).
- `index.html`: HUD y pantallas (`p-inicio`, `p-pausa`, `p-fin`). `estilos.css`: importa `../comun/juego.css`.

## Para publicarlo
Cambiar `estado` en `src/data/juegos.json`, sacar el `noindex` de `index.html`, sumarlo a `customPages` del sitemap (`astro.config.mjs`), portada e imagen para compartir.
