---
name: musica
description: Música de los juegos web de Gramonia: convertir un tema nuevo para que sea liviano (scripts/musica.mjs con ffmpeg), dónde va el archivo, cómo se toca en el juego (tocarMusica, pausa, fin, silencio con M) y qué revisar del service worker. Usala siempre que llegue una música nueva (en temp/musica/ o pegada), para cambiar o achicar la de un juego o cuando una música pese mucho o suene más fuerte o más bajo que las demás.
---

# Música de los juegos

## Convertir (siempre, antes de ponerla en un juego)
Los temas llegan grandes (192 kbps o más, con carátula). Nunca se copian tal cual a `public/`:
```
node scripts/musica.mjs temp/musica/<Tema>.mp3 public/jugar/<slug>/musica/<nombre>.mp3 [--estereo]
```
- Por defecto: **mono, 64 kbps**, 44,1 kHz (~0,5 MB por minuto). Con `--estereo`: 96 kbps, solo si el estéreo importa.
- Nivela el volumen a **-16 LUFS** y saca metadatos y carátula. Dice cuánto pesaba y cuánto pesa.
- Necesita `ffmpeg`: el devcontainer lo instala al crearse. Si falta, `sudo apt-get install -y ffmpeg`.
- El original queda en `temp/musica/` (ignorado por git, nunca se sube). Si copiar desde `temp/` está bloqueado, pedirle a la persona que corra el comando con `!`.
- Meta: menos de ~1,5 MB por tema. Si pasa, probar primero que el tema no sea muy largo; bajar a 48 kbps mono solo si hace falta (se nota en los agudos).

## Ponerla en el juego
- Archivo en `public/jugar/<slug>/musica/` (no compartir entre juegos copiando: si dos juegos usan el mismo tema, que lo use uno desde la carpeta del otro y anotarlo).
- En `principal.js`, con `../comun/sonido.js`: `tocarMusica(url, volumen)` al empezar la partida (con `activarAudio()` antes, en el toque de "Jugar"), `pausarMusica()` en la pausa, `seguirMusica()` al seguir, `pararMusica()` en la pantalla final. Los temas se repiten solos y al cambiar de tema se funden. `ritmoMusica(r)` la acelera.
- M y el botón 🔊 la silencian junto con los efectos (`configurarSonido` con `musica` en las preferencias).
- Volumen: 0,4–0,45. Las de Caperucita son anteriores a la nivelación (suenan ~5 dB más fuerte, -12 LUFS); si se reconvierten, subirles el volumen en su `config.js` (`MUSICA.volumen`).
- Anotar el tema en el `CLAUDE.md` del juego.

## Si el juego es instalable (skill `pwa`)
El build guarda la carpeta del juego en la caché del service worker: una música pesada se descarga entera al instalar. `comun/sw-base.js` ya responde `Range` desde la caché (Safari no la reproduce si no).
