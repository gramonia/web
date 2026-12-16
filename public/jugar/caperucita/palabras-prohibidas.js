// Filtro de palabras feas para los apodos del ranking. Lo usan el juego (para avisar mientras se escribe) y el
// Worker (que es el que decide). Lo juegan chicos: ante la duda, se bloquea.
//
// Cómo funciona (buscarPalabraFea):
// 1. Se "pliega" el texto: minúsculas, sin acentos (la ñ queda), números como letras (4→a, 3→e, 0→o, 1→i/l,
//    5→s, 7→t, 8→b, 9→g), la v también como u, ortografía de oído (v→b, z→s, ce/ci→se/si, c/k/qu→k, ll/y→i, h muda afuera) y
//    letras repetidas juntas en una (puuuta → puta).
// 2. Se arman candidatos: cada palabra, las letras sueltas pegadas ("p u t a" → puta) y cada par de palabras
//    seguidas pegadas ("pelo tudo" → pelotudo).
// 3. RAICES se buscan adentro de cualquier candidato. ENTERAS solo cuentan si son una palabra entera
//    (para no bloquear "cálculo" por culo ni "pijama" por pija). Las palabras de PERMITIDAS no se revisan.
// Las listas se escriben normal: se pliegan solas al cargar.
//
// Ningún filtro de palabras es perfecto: siempre se puede inventar una forma nueva. Para eso está la moderación
// (scripts/ranking.mjs). Si aparece una palabra que se escapó, agregarla acá.

// Se buscan adentro de cualquier palabra: tienen que ser raíces que no aparezcan en palabras comunes
const RAICES = [
	// insultos
	'puta', 'puto', 'putit', 'pelotud', 'bolud', 'boluda', 'mierd', 'conchud', 'conchetu', 'conchatu', 'conchasu', 'conchade',
	'forrit', 'pajer', 'pajin', 'garch', 'poronga', 'chupal', 'chupam', 'chupapij', 'petera', 'mogolic',
	'retrasad', 'imbecil', 'idiot', 'estupid', 'tarad', 'culiad', 'culiao', 'cagon', 'caguen', 'cagad', 'pendej',
	'gilipoll', 'cabron', 'hijodep', 'hijaep', 'malparid', 'carajo', 'joder', 'jodid', 'chinga', 'verga',
	'ojete', 'sorete', 'lacra', 'negrodemier',
	// odio y discriminación
	'maricon', 'marica', 'trolo', 'trola', 'puñal', 'sudaca', 'nazi', 'hitler', 'judiomier', 'bolitamier',
	// sexo y drogas
	'porno', 'sexo', 'sexi', 'xxx', 'vagin', 'tetona', 'violad', 'violar', 'violacion', 'falopa', 'cocain',
	'marihuan', 'droga', 'suicid',
	// inglés
	'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'nigg', 'nigga', 'faggot', 'whore', 'slut', 'dick', 'porn', 'asshole',
	'bastard', 'motherf',
	// contacto y redes (no dar datos), y hacerse pasar por el sitio
	'instagram', 'tiktok', 'whatsapp', 'whatsap', 'telegram', 'discord', 'snapchat', 'facebook', 'youtube',
	'gmail', 'hotmail', 'admin', 'moderador',
];

// Solo cuentan como palabra entera (aparecen adentro de palabras inocentes)
const ENTERAS = [
	'culo', 'culos', 'culito', 'ano', 'anal', 'teta', 'tetas', 'pito', 'pitos', 'pija', 'pijas', 'paja', 'pajas',
	'coger', 'cogio', 'cojer', 'forro', 'forra', 'forros', 'pete', 'petes', 'gil', 'giles', 'nabo', 'naba', 'tonto',
	'tonta', 'feo', 'fea', 'caca', 'pis', 'pedo', 'pedos', 'mierda', 'hdp', 'lpm', 'ctm', 'ptm', 'qlo', 'ql', 'mrd',
	'wtf', 'stfu', 'ass', 'sex', 'orto', 'pene', 'penes', 'mogo', 'mongo', 'merca', 'faso', 'porro', 'pinche',
	'matar', 'muerte', 'muerto', 'morite', 'insta', 'ig', 'wsp', 'wpp', 'tel', 'cel', 'celu', 'dni', 'mail', 'oficial',
];

// Palabras inocentes que contienen alguna raíz
const PERMITIDAS = [
	'computadora', 'computadoras', 'computo', 'computar', 'disputa', 'disputar', 'reputacion', 'diputado', 'diputada',
	'imputado', 'amputar', 'putativo', 'pijama', 'pijamas', 'carajillo', 'sexto', 'sexta',
];

// ---------- Plegado ----------
const LEET = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' };

// Devuelve las formas plegadas de una palabra: un 1 se lee como i y como l; una v, como b y como u (pvta)
function plegar(palabra) {
	let t = palabra.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ');
	t = t.replace(/[0345-9]/g, (d) => LEET[d]);
	let formas = t.includes('1') ? [t.replace(/1/g, 'i'), t.replace(/1/g, 'l')] : [t];
	if (t.includes('v')) formas = formas.flatMap((f) => [f, f.replace(/v/g, 'u')]);
	return formas.map((f) =>
		f
			.replace(/qu/g, 'k')
			.replace(/c(?=[ei])/g, 's')
			.replace(/c/g, 'k')
			.replace(/z/g, 's')
			.replace(/v/g, 'b')
			.replace(/w/g, 'u')
			.replace(/ll/g, 'i')
			.replace(/y/g, 'i')
			.replace(/h/g, '')
			.replace(/(.)\1+/g, '$1'),
	);
}

const plegarLista = (lista) => [...new Set(lista.flatMap(plegar))];
const RAICES_P = plegarLista(RAICES);
const ENTERAS_P = new Set(plegarLista(ENTERAS));
const PERMITIDAS_P = new Set(plegarLista(PERMITIDAS));

// Devuelve true si el texto tiene alguna palabra fea (en cualquiera de sus formas)
export function tienePalabraFea(texto) {
	const palabras = texto.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
	// Cada palabra en todas sus formas plegadas
	const formas = palabras.map(plegar);
	const candidatos = [];
	formas.forEach((fs) => candidatos.push(...fs));
	// Letras sueltas pegadas: "p u t a"
	let suelta = '';
	for (const p of palabras) {
		if (p.length === 1) suelta += p;
		else {
			if (suelta.length > 1) candidatos.push(...plegar(suelta));
			suelta = '';
		}
	}
	if (suelta.length > 1) candidatos.push(...plegar(suelta));
	// Pares de palabras seguidas pegadas: "pelo tudo"
	for (let i = 0; i + 1 < palabras.length; i++) candidatos.push(...plegar(palabras[i] + palabras[i + 1]));

	for (const c of candidatos) {
		if (ENTERAS_P.has(c)) return true;
		if (PERMITIDAS_P.has(c)) continue;
		if (RAICES_P.some((r) => c.includes(r))) return true;
	}
	return false;
}
