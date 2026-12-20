// Deja una música lista para un juego web: liviana, con el volumen nivelado y sin metadatos ni carátula.
//
//   node scripts/musica.mjs <original> <salida.mp3> [--estereo]
//
// Se corre a mano (no en el build) y necesita ffmpeg. El original queda en temp/musica/ y nunca se sube. Por defecto
// sale en mono a 64 kbps (~0,5 MB por minuto): en el parlante del celu no se nota la diferencia y carga rápido.
// Con --estereo, 96 kbps en estéreo, para temas donde el estéreo importa. El volumen se nivela a -16 LUFS, así todas
// las músicas de los juegos suenan parejas. Al final dice cuánto pesaba y cuánto pesa.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

const [entrada, salida] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const estereo = process.argv.includes('--estereo');
if (!entrada || !salida?.endsWith('.mp3')) {
	console.error('Uso: node scripts/musica.mjs <original> <salida.mp3> [--estereo]');
	process.exit(1);
}

const NIVEL = 'loudnorm=I=-16:TP=-1.5:LRA=11';
const CALIDAD = estereo ? ['-ac', '2', '-b:a', '96k'] : ['-ac', '1', '-b:a', '64k'];

execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-i', entrada, '-vn', '-map_metadata', '-1', '-af', NIVEL, '-ar', '44100', ...CALIDAD, '-codec:a', 'libmp3lame', salida], { stdio: 'inherit' });

const mb = (archivo) => (statSync(archivo).size / 1024 / 1024).toFixed(2);
const duracion = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', salida], { encoding: 'utf8' }));
console.log(`${salida}: ${mb(entrada)} MB → ${mb(salida)} MB (${Math.floor(duracion / 60)}:${String(Math.round(duracion % 60)).padStart(2, '0')}, ${estereo ? 'estéreo 96' : 'mono 64'} kbps)`);
