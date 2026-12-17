function dentroDeRect(f, x, y) {
	if (x < f.x || x > f.x + f.ancho || y < f.y || y > f.y + f.alto) return false;
	const r = Math.min(f.radio ?? 0, f.ancho / 2, f.alto / 2);
	if (r <= 0) return true;
	const cx = Math.min(Math.max(x, f.x + r), f.x + f.ancho - r);
	const cy = Math.min(Math.max(y, f.y + r), f.y + f.alto - r);
	return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

export function contiene(forma, x, y) {
	switch (forma.tipo) {
		case 'rect':
			return dentroDeRect(forma, x, y);
		case 'elipse':
			return ((x - forma.x) / forma.rx) ** 2 + ((y - forma.y) / forma.ry) ** 2 <= 1;
		case 'marco': {
			const b = forma.borde;
			const hueco = { x: forma.x + b, y: forma.y + b, ancho: forma.ancho - 2 * b, alto: forma.alto - 2 * b, radio: Math.max(0, forma.radio - b) };
			return dentroDeRect(forma, x, y) && !dentroDeRect(hueco, x, y);
		}
		case 'puntos':
			return forma.puntos.some(([px, py, r]) => (x - px) ** 2 + (y - py) ** 2 <= r * r);
		default:
			return false;
	}
}

export function caja(forma) {
	switch (forma.tipo) {
		case 'rect':
		case 'marco':
			return { x: forma.x, y: forma.y, ancho: forma.ancho, alto: forma.alto };
		case 'elipse':
			return { x: forma.x - forma.rx, y: forma.y - forma.ry, ancho: forma.rx * 2, alto: forma.ry * 2 };
		case 'puntos': {
			const x0 = Math.min(...forma.puntos.map(([x, , r]) => x - r));
			const y0 = Math.min(...forma.puntos.map(([, y, r]) => y - r));
			const x1 = Math.max(...forma.puntos.map(([x, , r]) => x + r));
			const y1 = Math.max(...forma.puntos.map(([, y, r]) => y + r));
			return { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 };
		}
		default:
			return { x: 0, y: 0, ancho: 0, alto: 0 };
	}
}

export function centro(forma) {
	const c = caja(forma);
	return { x: c.x + c.ancho / 2, y: c.y + c.alto / 2 };
}

export function distanciaASegmento(px, py, ax, ay, bx, by) {
	const dx = bx - ax, dy = by - ay;
	const largo2 = dx * dx + dy * dy;
	const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo2));
	return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
