// Generador procedural del mundo: piso con pinchos y pozos, plataformas flotantes y objetos.
// Se genera por tramos a medida que avanza la cámara y se descarta lo que quedó atrás.
//
// Regla de oro: todo lo que se genera se puede pasar o alcanzar con el salto máximo.
// Se valida con la misma física del juego (fisica.js → salto(velocidad)).
//
// Determinista: con la misma `semilla` sale el mismo mundo. Cada nivel usa su propia serie de números al azar
// (semilla + nivel), así lo que se genera de un nivel no depende de cuánto se adelantó a generar el anterior
// (eso depende del ancho de la pantalla). Lo usa el Worker para verificar las partidas del ranking
// (verificar-partida.js). Cada objeto tiene un `id` único: nivel · 1 000 000 + orden en que se creó en ese nivel.
import { MUNDO, DIFICULTAD, COLORES, PERSONAJE, PODER, TRAMO_FINAL, META_TELA, META_FLORES } from './config.js';
import { salto } from './fisica.js';

const ALTO_PINCHO = 22;
const ANCHO_PINCHO = 26;
export const GROSOR_PLATAFORMA = 18;
const MARGEN = 0.85; // nunca usar más del 85 % del alcance teórico
const TECHO = 96; // la superficie más alta de una plataforma (y): deja lugar arriba para Candela

export class Mundo {
	constructor({ nivel, debug = false, semilla = null }) {
		this.debug = debug;
		this.semilla = semilla == null ? Math.floor(Math.random() * 2 ** 32) : semilla >>> 0;
		this.alCrear = null; // opcional: se llama con cada objeto nuevo (lo usa la verificación)
		this.pozos = []; // {x0, x1}
		this.pinchos = []; // {x, ancho, y} (y = superficie donde están: el piso o una viga)
		this.plataformas = []; // {x, y, ancho, nube?}
		this.objetos = []; // {x, y, tipo: 'flor'|'tela'|'corazon'|'poder'|'pluma', color, tomado}
		this.cursor = 0;
		this.plumaPuesta = false;
		this.errores = 0;
		this.setNivel(nivel);
		// Arranque tranquilo: un tramo largo sin nada
		this.cursor = 700;
		this.prepararFinal();
		this.programarPoderes();
	}

	// Flor de fuego: `PODER.porNivel` por nivel, repartidas en el largo estimado del nivel
	// (lo que se tarda en juntar las flores, o el tramo final)
	programarPoderes() {
		const d = this.dif;
		let largo;
		if (this.nivel === 8) largo = TRAMO_FINAL.distancia;
		else {
			const meta = this.nivel === 0 ? META_TELA : META_FLORES;
			const porMil = d.flores * (this.nivel === 0 ? 1 : d.objetivo) * 0.75; // objetivo agarrado cada 1000 unidades
			largo = (meta / porMil) * 1000;
		}
		this.cadaPoder = largo / (PODER.porNivel + 0.5);
		this.poderesPuestos = 0;
		this.proximoPoder = this.cursor + this.cadaPoder * this.azar(0.4, 0.7);
	}

	setNivel(nivel) {
		this.nivel = nivel;
		this.rng = generadorDeNivel(this.semilla, nivel);
		this.creados = 0;
		this.dif = DIFICULTAD[nivel];
		this.salto = salto(this.dif.velocidad);
	}

	// Nivel 8 (tramo final): la pluma aparece después de TRAMO_FINAL.distancia
	prepararFinal() {
		if (this.nivel !== 8) return;
		this.inicioFinal = this.cursor;
		this.metaFinal = this.cursor + TRAMO_FINAL.distancia;
		this.plumaPuesta = false;
	}

	// Avance del tramo final, de 0 a 1
	avanceFinal(x) {
		if (this.nivel !== 8) return 0;
		return Math.max(0, Math.min(1, (x - this.inicioFinal) / (this.metaFinal - this.inicioFinal)));
	}

	// ¿Hay piso en x?
	hayPiso(x) {
		for (const p of this.pozos) if (x > p.x0 && x < p.x1) return false;
		return true;
	}

	pozoEn(x) {
		for (const p of this.pozos) if (x > p.x0 && x < p.x1) return p;
		return null;
	}

	// Distancia de llano que hace falta entre dos obstáculos para aterrizar y reaccionar
	get llanoMin() {
		return this.dif.velocidad * 0.5 + PERSONAJE.caja.ancho + 20;
	}

	generarHasta(xMax) {
		while (this.cursor < xMax) this.tramo();
	}

	descartarAntes(x) {
		const filtro = (fin) => (o) => fin(o) > x;
		this.pozos = this.pozos.filter(filtro((p) => p.x1));
		this.pinchos = this.pinchos.filter(filtro((p) => p.x + p.ancho));
		this.plataformas = this.plataformas.filter(filtro((p) => p.x + p.ancho));
		this.objetos = this.objetos.filter((o) => o.x > x && !o.borrar);
	}

	// Al pasar de nivel: borra lo que viene adelante (salvo lo que está pisando) y regenera
	// con la dificultad nueva, después de un tramo tranquilo.
	reiniciarDesde(x) {
		this.pozos = this.pozos.filter((p) => p.x1 < x || p.x0 < x);
		this.pinchos = this.pinchos.filter((p) => p.x + p.ancho < x);
		this.plataformas = this.plataformas.filter((p) => p.x <= x);
		this.objetos = this.objetos.filter((o) => o.x < x);
		// Si estaba sobre un pozo (en una plataforma), el tramo tranquilo arranca después
		const pozo = this.pozos.find((p) => p.x1 >= x);
		this.cursor = Math.max(x, pozo ? pozo.x1 : x) + 500;
		this.prepararFinal();
		this.programarPoderes();
	}

	// ---------- tramos ----------

	tramo() {
		if (this.nivel === 8 && this.cursor >= this.metaFinal) return this.tramoPluma();
		const d = this.dif;
		const r = this.rng();
		let t = 'tramoLlano';
		if (r < d.pinchos) t = 'tramoPinchos';
		else if (r < d.pinchos + d.pozos) t = 'tramoPozo';
		else if (r < d.pinchos + d.pozos + d.plataformas) t = 'tramoPlataformas';
		this[t]();
		if (this.rng() < d.corazon) this.enElAire('corazon');
		if (this.cursor >= this.proximoPoder && this.poderesPuestos < PODER.porNivel) {
			this.enElAire('poder');
			this.poderesPuestos++;
			this.proximoPoder = this.cursor + this.cadaPoder * this.azar(0.8, 1.2);
		}
	}

	tramoLlano() {
		const largo = this.azar(220, 420);
		const x0 = this.cursor;
		// Fila de flores en el piso o en arco en el aire
		const n = this.cantidad(largo);
		if (this.rng() < 0.55) this.fila(x0 + 40, MUNDO.pisoY - 28, n, 46);
		else this.arco(x0 + 40, MUNDO.pisoY - 28, n, 44, Math.min(90, this.salto.altura * 0.7));
		this.cursor += largo;
	}

	tramoPinchos() {
		const maxAncho = Math.max(ANCHO_PINCHO, this.salto.alcance(ALTO_PINCHO + 6) * this.dif.separacion * 0.7);
		const unidades = Math.max(1, Math.min(4, Math.floor(this.azar(ANCHO_PINCHO, maxAncho) / ANCHO_PINCHO)));
		const ancho = unidades * ANCHO_PINCHO;
		const x = this.cursor + this.llanoMin * 0.6;
		this.validar(ancho + PERSONAJE.caja.ancho <= this.salto.alcance(ALTO_PINCHO + 4), `pinchos de ${ancho} no se pueden saltar`);
		this.pinchos.push({ x, ancho, y: MUNDO.pisoY });
		// Premio arriba de los pinchos, a la altura del salto
		const n = Math.min(4, unidades + 1);
		this.arco(x + ancho / 2 - ((n - 1) * 36) / 2, MUNDO.pisoY - 40, n, 36, Math.min(70, this.salto.altura * 0.5));
		this.cursor = x + ancho + this.llanoMin;
	}

	tramoPozo() {
		const max = this.salto.alcance(0) * this.dif.separacion;
		const ancho = Math.round(this.azar(Math.min(70, max), Math.max(70, max)));
		const x0 = this.cursor + this.llanoMin * 0.6;
		this.validar(ancho <= this.salto.alcance(0) * MARGEN, `pozo de ${ancho} demasiado ancho`);
		this.pozos.push({ x0, x1: x0 + ancho });
		// Flores sobre el pozo, en arco
		const n = Math.max(2, Math.round(ancho / 50));
		this.arco(x0 + ancho / 2 - ((n - 1) * 40) / 2, MUNDO.pisoY - 45, n, 40, Math.min(80, this.salto.altura * 0.6));
		this.cursor = x0 + ancho + this.llanoMin;
	}

	tramoPlataformas() {
		const s = this.salto;
		const cuantas = 1 + Math.floor(this.rng() * (this.nivel === 0 ? 2 : 3));
		// Las vigas son sólidas: van siempre por encima de BAJA para que se pueda pasar corriendo por debajo
		const BAJA = MUNDO.pisoY - MUNDO.libreDebajo - GROSOR_PLATAFORMA;
		const maxPrimera = s.altura * MARGEN;
		this.validar(MUNDO.pisoY - BAJA <= maxPrimera, `el salto (${s.altura | 0}) no alcanza la altura mínima de una viga`);
		// Primera: desde el piso. Hay que despegar antes del borde y llegar con los pies por encima.
		const h = this.azar(MUNDO.pisoY - BAJA, Math.max(MUNDO.pisoY - BAJA, maxPrimera));
		let y = MUNDO.pisoY - h;
		let x = this.cursor + Math.max(80, s.subida(h) * 1.15);
		this.validar(s.subida(h) <= x - this.cursor, `no hay piso suficiente para subir a la viga en ${x | 0}`);
		this.validar(h <= maxPrimera, `viga a ${h | 0} de altura, más alta que el salto`);
		let previa = null;
		for (let i = 0; i < cuantas; i++) {
			const ancho = this.azar(130, 230);
			if (previa) {
				// Siguiente: altura relativa a la anterior y hueco dentro del alcance del salto
				const sube = this.rng() < 0.5;
				let dy = sube ? this.azar(20, s.altura * 0.6) : -this.azar(20, 90);
				y = Math.min(BAJA, Math.max(TECHO, previa.y - dy));
				dy = previa.y - y;
				const max = s.alcance(dy) * MARGEN;
				// Mínimo 60: si choca el costado de la viga siguiente, cae sin volver a la anterior
				const hueco = Math.max(60, max * this.azar(0.4, 1) * this.dif.separacion * 1.3);
				x = previa.x + previa.ancho + Math.min(hueco, max);
				this.validar(alcanzable(previa, { x, y }, s), `viga en ${x | 0},${y | 0} inalcanzable`);
			}
			// En el tramo final, algunas vigas tienen pinchos arriba: más larga, con lugar para aterrizar
			// antes de los pinchos y para volver a pisar después del salto
			const conPinchos = this.rng() < this.dif.pinchosEnVigas;
			const largo = conPinchos ? this.azar(280, 340) : ancho;
			const p = { x, y, ancho: largo };
			this.plataformas.push(p);
			if (conPinchos) {
				const unidades = 1 + (this.rng() < 0.4 ? 1 : 0);
				const pa = unidades * ANCHO_PINCHO;
				const px = x + largo * 0.55 - pa / 2;
				this.validar(px - x >= PERSONAJE.caja.ancho * 3, 'sin lugar para aterrizar antes de los pinchos de la viga');
				this.validar(pa + PERSONAJE.caja.ancho <= s.alcance(ALTO_PINCHO + 4) * MARGEN, `pinchos de ${pa} en viga no se pueden saltar`);
				this.pinchos.push({ x: px, ancho: pa, y });
				// Las flores van en arco por encima de los pinchos
				this.arco(px + pa / 2 - 60, y - 34, 4, 40, 50);
			} else {
				// Flores sobre la viga
				const n = Math.max(2, Math.floor((largo - 30) / 40));
				this.fila(x + 20, y - 26, Math.min(n, this.cantidad(largo) + 1), 40);
			}
			previa = p;
		}
		this.cursor = previa.x + previa.ancho + this.llanoMin * 0.5;
	}

	// Un corazón o una flor de fuego, flotando a una altura alcanzable con el salto
	enElAire(tipo) {
		const x = this.cursor - this.azar(60, 160);
		let y = MUNDO.pisoY - this.azar(70, this.salto.altura * 0.7);
		// Que no quede metido adentro (o justo debajo) de una viga: en ese caso, va arriba de la viga
		const viga = this.plataformas.find((p) => x > p.x - 20 && x < p.x + p.ancho + 20);
		if (viga && y > viga.y - 30) y = viga.y - 34;
		this.agregar({ x, y, tipo, fase: this.rng() * 6 });
	}

	// Fin del tramo final: piso llano y la pluma del Rocanón
	tramoPluma() {
		if (!this.plumaPuesta) {
			this.agregar({ x: this.cursor + 500, y: MUNDO.pisoY - 60, tipo: 'pluma', fase: 0 });
			this.plumaPuesta = true;
		}
		this.cursor += 600;
	}

	// ---------- objetos ----------

	// Cuántas flores le tocan a un tramo de cierto largo según la densidad del nivel
	cantidad(largo) {
		const esperadas = (largo / 1000) * this.dif.flores;
		let n = Math.floor(esperadas);
		if (this.rng() < esperadas - n) n++;
		return n;
	}

	nuevoObjeto(x, y) {
		if (this.nivel === 0) return { x, y, tipo: 'tela', fase: this.rng() * 6 };
		// Tramo final: flores de todos los colores, solo dan puntos
		if (this.nivel === 8) return { x, y, tipo: 'flor', color: Math.floor(this.rng() * COLORES.length), fase: this.rng() * 6 };
		const objetivo = this.nivel - 1;
		let color = objetivo;
		if (this.rng() > this.dif.objetivo) {
			color = Math.floor(this.rng() * (COLORES.length - 1));
			if (color >= objetivo) color++;
		}
		return { x, y, tipo: 'flor', color, fase: this.rng() * 6 };
	}

	fila(x, y, n, paso) {
		for (let i = 0; i < n; i++) this.agregar(this.nuevoObjeto(x + i * paso, y));
	}

	arco(x, y, n, paso, alto) {
		for (let i = 0; i < n; i++) {
			const t = n === 1 ? 0.5 : i / (n - 1);
			this.agregar(this.nuevoObjeto(x + i * paso, y - Math.sin(t * Math.PI) * alto));
		}
	}

	azar(a, b) {
		return a + this.rng() * (b - a);
	}

	// Todo objeto nuevo pasa por acá: le pone el id y avisa a quien escuche
	agregar(o) {
		o.id = this.nivel * 1e6 + this.creados++;
		this.objetos.push(o);
		if (this.alCrear) this.alCrear(o);
	}

	validar(ok, mensaje) {
		if (ok) return;
		this.errores++;
		if (this.debug) console.warn(`[generador] ${mensaje}`);
	}
}

// ¿Se llega de la plataforma `a` a la `b` saltando desde el borde de `a`?
export function alcanzable(a, b, s) {
	const dy = a.y - b.y; // positivo: b está más arriba
	if (dy > s.altura * MARGEN) return false;
	const hueco = b.x - (a.x + a.ancho);
	return hueco <= s.alcance(dy) * MARGEN + 1;
}

// Números al azar con semilla (mulberry32): rápido, 32 bits, igual en todos los navegadores y en el Worker
export function generadorDeSemilla(semilla) {
	let a = semilla >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const generadorDeNivel = (semilla, nivel) => generadorDeSemilla((semilla ^ Math.imul(nivel + 1, 0x9e3779b1)) >>> 0);

// Para pruebas: genera mucho mundo en cada nivel y cuenta las validaciones fallidas.
export function probarGenerador(largo = 50000) {
	const res = [];
	for (let n = 0; n < DIFICULTAD.length; n++) {
		const m = new Mundo({ nivel: n });
		m.generarHasta(largo);
		res.push({ nivel: n, errores: m.errores, pozos: m.pozos.length, pinchos: m.pinchos.length, plataformas: m.plataformas.length, objetos: m.objetos.length, poderes: m.objetos.filter((o) => o.tipo === 'poder').length, cadaPoder: Math.round(m.cadaPoder) });
	}
	return res;
}

export { ALTO_PINCHO, ANCHO_PINCHO };
