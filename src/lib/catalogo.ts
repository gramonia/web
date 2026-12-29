import juegosData from '../data/juegos.json';
import categoriasData from '../data/categorias.json';
import tagsData from '../data/tags.json';
import zonasData from '../data/zonas.json';

export interface Apk {
	etiqueta: string;
	url: string;
}

export interface Juego {
	nombre: string;
	slug: string;
	descripcion: string;
	portada: string;
	tipo?: string;
	requisitos?: string;
	estado?: string;
	itch?: false;
	categoria: string;
	tags: string[];
	zona: string;
	personajes: string[];
	plataformas: {
		web?: string;
		local?: string;
		pwa?: string;
		playStore?: string;
		apk?: Apk[];
	};
}

export interface Etiqueta {
	slug: string;
	nombre: string;
}

export interface Zona extends Etiqueta {
	descripcion: string;
	idMapa: string;
}

export const juegos: Juego[] = juegosData;
export const categorias: Etiqueta[] = categoriasData;
export const tags: Etiqueta[] = tagsData;
export const zonas: Zona[] = zonasData;

// Los esqueletos de juegos nuevos se publican con este estado: se listan, pero sin botón "Jugar"
export const PROXIMAMENTE = 'Próximamente';
export const esProximamente = (j: Juego) => j.estado === PROXIMAMENTE;
export const esWeb = (j: Juego) => Boolean(j.plataformas.web || j.plataformas.local);

const porSlug = <T extends Etiqueta>(lista: T[]) => new Map(lista.map((e) => [e.slug, e]));
export const categoriaPorSlug = porSlug(categorias);
export const tagPorSlug = porSlug(tags);
export const zonaPorSlug = porSlug(zonas);

export const juegosDeCategoria = (slug: string) => juegos.filter((j) => j.categoria === slug);
export const juegosDeZona = (slug: string) => juegos.filter((j) => j.zona === slug);
export const categoriasConJuegos = categorias.filter((c) => juegosDeCategoria(c.slug).length > 0);
export const tagsConJuegos = tags.filter((t) => juegos.some((j) => j.tags.includes(t.slug)));

export const normalizar = (texto: string) =>
	texto
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '');

// Todo lo que el buscador de /juegos/ mira de un juego, ya normalizado
export function textoParaBuscar(j: Juego) {
	const categoria = categoriaPorSlug.get(j.categoria);
	const partes = [
		j.nombre,
		j.descripcion,
		j.tipo,
		j.requisitos,
		j.estado,
		j.categoria,
		categoria?.nombre,
		...j.tags,
		...j.tags.map((t) => tagPorSlug.get(t)?.nombre),
		...j.personajes,
		zonaPorSlug.get(j.zona)?.nombre,
	];
	return normalizar(partes.filter(Boolean).join(' '));
}

export const cantidadDeJuegos = (n: number) => (n === 1 ? '1 juego' : `${n} juegos`);
