// Guardado en localStorage. Siempre con try/catch: en modo privado (o sin lugar) falla, y el juego sigue igual.
// Cada juego usa su propia clave (`gramonia-<slug>`).
export function crearAlmacen(clave) {
	const leerTexto = () => {
		try {
			return localStorage.getItem(clave);
		} catch {
			return null;
		}
	};
	const escribirTexto = (texto) => {
		try {
			localStorage.setItem(clave, texto);
			return true;
		} catch {
			return false;
		}
	};
	const leer = () => {
		try {
			const datos = JSON.parse(leerTexto());
			return datos && typeof datos === 'object' ? datos : {};
		} catch {
			return {};
		}
	};
	// Mezcla los cambios con lo que ya había
	const escribir = (cambios) => escribirTexto(JSON.stringify({ ...leer(), ...cambios }));

	return {
		leer,
		escribir,
		leerTexto,
		escribirTexto,
		leerRecord: () => leer().record | 0,
		// Devuelve true si es récord nuevo
		guardarRecord(puntos) {
			if (puntos <= (leer().record | 0)) return false;
			escribir({ record: puntos });
			return true;
		},
	};
}
