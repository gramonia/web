// Moderación del ranking (base D1 "gramonia-ranking"). Usa wrangler por npx.
//
//   node scripts/ranking.mjs listar [juego] [--remote]     últimas 50 entradas, con su id
//   node scripts/ranking.mjs borrar <id> [--remote]        borra una entrada por id
//
// Sin --remote trabaja sobre la base local de `wrangler dev` (.wrangler/). Con --remote, sobre la de Cloudflare.
// Es lo mismo que correr a mano, por ejemplo:
//   npx wrangler d1 execute gramonia-ranking --remote --command "DELETE FROM puntajes WHERE id = 123"
import { spawnSync } from 'node:child_process';

const BASE = 'gramonia-ranking';
const args = process.argv.slice(2);
const remoto = args.includes('--remote');
const [accion, valor] = args.filter((a) => !a.startsWith('--'));

function d1(sql) {
	const r = spawnSync('npx', ['wrangler', 'd1', 'execute', BASE, remoto ? '--remote' : '--local', '--command', sql], { stdio: 'inherit' });
	process.exit(r.status ?? 1);
}

if (accion === 'listar') {
	const juego = valor ?? 'caperucita';
	if (!/^[a-z0-9-]+$/.test(juego)) {
		console.error('Juego inválido (minúsculas, números y guiones).');
		process.exit(1);
	}
	d1(`SELECT id, apodo, puntaje, nivel, dia, creado FROM puntajes WHERE juego = '${juego}' ORDER BY id DESC LIMIT 50`);
} else if (accion === 'borrar') {
	if (!/^\d+$/.test(valor ?? '')) {
		console.error('Uso: node scripts/ranking.mjs borrar <id> [--remote]   (el id sale de "listar")');
		process.exit(1);
	}
	d1(`DELETE FROM puntajes WHERE id = ${Number(valor)}`);
} else {
	console.log('Uso:\n  node scripts/ranking.mjs listar [juego] [--remote]\n  node scripts/ranking.mjs borrar <id> [--remote]');
	process.exit(accion ? 1 : 0);
}
