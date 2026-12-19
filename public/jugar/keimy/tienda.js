import { PRODUCTOS, HERRAMIENTAS, ETAPAS, PIEDRAS, PIEDRA_PERFUME } from './config.js';

// Azar con semilla guardada en la partida (mulberry32): el modelo no usa Math.random, así los tests repiten
export function azar(partida) {
	partida.azar = (partida.azar + 0x6d2b79f5) >>> 0;
	let t = partida.azar;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const entero = (partida, min, max) => min + Math.floor(azar(partida) * (max - min + 1));

export const nombreDeProducto = (p) => p.nombre ?? HERRAMIENTAS[p.id]?.nombre ?? p.id;

export function tiene(partida, id) {
	const p = PRODUCTOS.find((x) => x.id === id);
	if (p?.tipo === 'ampliacion') return partida.etapa >= p.abre;
	if (p?.tipo === 'repuesto') return false;
	return partida.herramientas.includes(id);
}

// Los enanitos muestran lo de las etapas abiertas; lo de la siguiente, con candado
export function vidriera(partida) {
	return PRODUCTOS.filter((p) => !p.oculto && p.etapa <= partida.etapa + 1).map((p) => ({
		...p,
		nombre: nombreDeProducto(p),
		...(p.tipo === 'repuesto' ? { cantidad: partida.repuestos[p.id] ?? 0 } : {}),
		estado: tiene(partida, p.id) ? 'comprado' : p.etapa > partida.etapa ? 'candado' : partida.piedras.total >= p.precio ? 'disponible' : 'caro',
	}));
}

// Se gastan primero las piedras del color del que hay más: así la cuenta por color siempre suma el total
export function gastar(partida, cantidad) {
	const { porColor } = partida.piedras;
	for (let i = 0; i < cantidad; i++) {
		const color = PIEDRAS.map((c) => c.id).reduce((a, b) => (porColor[b] > porColor[a] ? b : a));
		porColor[color]--;
	}
	partida.piedras.total -= cantidad;
}

export function comprar(partida, id) {
	const p = PRODUCTOS.find((x) => x.id === id);
	if (!p || p.oculto) return { ok: false, motivo: 'no-existe' };
	if (tiene(partida, id)) return { ok: false, motivo: 'comprado' };
	if (p.etapa > partida.etapa) return { ok: false, motivo: 'candado' };
	if (partida.piedras.total < p.precio) return { ok: false, motivo: 'faltan', faltan: p.precio - partida.piedras.total };
	gastar(partida, p.precio);
	if (p.tipo === 'ampliacion') partida.etapa = p.abre;
	else if (p.tipo === 'repuesto') partida.repuestos[p.id] = (partida.repuestos[p.id] ?? 0) + 1;
	else partida.herramientas.push(p.id);
	return { ok: true, producto: p };
}

export function usarRepuesto(partida, id) {
	partida.repuestos[id] = Math.max(0, (partida.repuestos[id] ?? 0) - 1);
}

export function sumarPiedras(partida, colores) {
	for (const c of colores) partida.piedras.porColor[c]++;
	partida.piedras.total += colores.length;
}

// `extra`: las piedras de los arreglos
export function pago(partida, etapa, perfume = false, extra = 0) {
	const [min, max] = ETAPAS[etapa].pago;
	const cantidad = entero(partida, min, max) + (perfume ? PIEDRA_PERFUME : 0) + extra;
	return Array.from({ length: cantidad }, () => PIEDRAS[entero(partida, 0, PIEDRAS.length - 1)].id);
}
