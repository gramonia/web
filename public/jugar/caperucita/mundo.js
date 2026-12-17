// Regla de oro: todo lo que se genera se puede pasar o alcanzar con el salto máximo.
// Se valida con la misma física del juego (fisica.js → salto(velocidad)).
//
// Determinista: con la misma `semilla` sale el mismo mundo. Cada nivel usa su propia serie de números al azar
// (semilla + nivel), así lo que se genera de un nivel no depende de cuánto se adelantó a generar el anterior
// (eso depende del ancho de la pantalla). Lo usa el Worker para verificar las partidas del ranking
// (verificar-partida.js). Cada objeto tiene un `id` único: nivel · 1 000 000 + orden en que se creó en ese nivel.
import { MUNDO, DIFICULTAD, COLORES, PERSONAJE, PODER, PUNTOS, BONUS, TRAMO_FINAL, META_TELA, META_FLORES, VUELO, velocidadDeVuelo } from './config.js';
import { salto } from './fisica.js';

const ALTO_PINCHO = 22;
const ANCHO_PINCHO = 26;
export const GROSOR_PLATAFORMA = 18;
const MARGEN = 0.85; // nunca usar más del 85 % del alcance teórico
const TECHO = 96; // la superficie más alta de una plataforma (y): deja lugar arriba para Regina

export const VUELO_Y_MIN = VUELO.caja.alto / 2 + 6;
export const VUELO_Y_MAX = MUNDO.pisoY - 6 - VUELO.caja.alto / 2;
const PASILLO = VUELO.caja.alto + 34; // alto mínimo libre para pasar entre obstáculos
// Al pasar de nivel corriendo, lo generado hasta acá adelante de Regina se queda (más que el ancho visible más
// grande: así nada desaparece de la pantalla). Lo que viene después ya es del nivel nuevo.
export const ADELANTE_AL_PASAR = 1300;
export const FLORES_POR_TRAMO = 60; // más de las que puede crear un tramo del vuelo (lo comprueban los tests)

export class Mundo {
	constructor({ nivel, debug = false, semilla = null }) {
		this.debug = debug;
		this.semilla = semilla == null ? Math.floor(Math.random() * 2 ** 32) : semilla >>> 0;
		this.alCrear = null; // opcional: se llama con cada objeto nuevo (lo usa la verificación)
		this.pozos = [];
		this.pinchos = []; // {x, ancho, y} (y = superficie donde están: el piso o una viga)
		this.plataformas = [];
		this.objetos = [];
		this.cursor = 0;
		this.finesDeTramo = [];
		this.velocidadPrevia = null;
		this.floresDeVuelo = 0;
		this.corazonesDeVuelo = 0;
		this.plumaPuesta = false;
		this.errores = 0;
		this.setNivel(nivel);
		// Arranque tranquilo: un tramo largo sin nada
		this.cursor = 700;
		if (nivel === VUELO.nivel) this.empezarVuelo(0);
		this.prepararFinal();
		this.programarPoderes();
	}

	// Flor de fuego: `PODER.porNivel` por nivel, repartidas en el largo estimado del nivel
	// (lo que se tarda en juntar las flores, o el tramo final)
	programarPoderes() {
		const d = this.dif;
		let largo;
		if (this.nivel === VUELO.nivel) largo = VUELO.cadaPoder * (PODER.porNivel + 0.5);
		else if (this.nivel === 8) largo = TRAMO_FINAL.distancia;
		else {
			const meta = this.nivel === 0 ? META_TELA : META_FLORES;
			const porMil = d.flores * (this.nivel === 0 ? 1 : d.objetivo) * 0.75; // se agarra más o menos el 75 % de las flores objetivo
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

	prepararFinal() {
		if (this.nivel !== 8) return;
		this.inicioFinal = this.cursor;
		this.metaFinal = this.cursor + TRAMO_FINAL.distancia;
		this.plumaPuesta = false;
	}

	avanceFinal(x) {
		if (this.nivel !== 8) return 0;
		return Math.max(0, Math.min(1, (x - this.inicioFinal) / (this.metaFinal - this.inicioFinal)));
	}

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
		this.finesDeTramo = this.finesDeTramo.filter((f) => f > x);
	}

	// Corriendo, el nivel pasa sin cortar: lo que ya se ve sigue ahí (flores, corazones, vigas) y se recorre a la
	// velocidad con la que se generó. El nivel nuevo empieza en el primer fin de tramo después de
	// x + ADELANTE_AL_PASAR: no depende de cuánto adelantó a generar la pantalla, así el Worker llega al mismo mundo.
	// Lo que se haya generado más allá se descarta (no se llegó a ver). Devuelve dónde empieza el nivel nuevo.
	pasarANivel(nivel, x) {
		const desde = x + ADELANTE_AL_PASAR;
		let corte = this.finesDeTramo.find((f) => f >= desde);
		if (corte == null) {
			this.generarHasta(desde);
			corte = this.cursor;
		}
		this.pozos = this.pozos.filter((p) => p.x0 < corte);
		this.pinchos = this.pinchos.filter((p) => p.x < corte);
		this.plataformas = this.plataformas.filter((p) => p.x < corte);
		this.objetos = this.objetos.filter((o) => o.x < corte);
		this.finesDeTramo = [];
		this.velocidadPrevia = { hasta: corte, velocidad: this.dif.velocidad };
		this.cursor = corte;
		this.setNivel(nivel);
		this.prepararFinal();
		this.programarPoderes();
		return corte;
	}

	velocidadEn(x) {
		const p = this.velocidadPrevia;
		return p && x < p.hasta ? p.velocidad : this.dif.velocidad;
	}

	// Al despegar con el Rocanón se regenera lo que viene adelante para el vuelo, después de un tramo tranquilo.
	reiniciarDesde(x) {
		this.finesDeTramo = [];
		this.velocidadPrevia = null;
		this.pozos = this.pozos.filter((p) => p.x1 < x || p.x0 < x);
		this.pinchos = this.pinchos.filter((p) => p.x + p.ancho < x);
		this.plataformas = this.plataformas.filter((p) => p.x <= x);
		this.objetos = this.objetos.filter((o) => o.x < x);
		// Si estaba sobre un pozo (en una plataforma), el tramo tranquilo arranca después
		const pozo = this.pozos.find((p) => p.x1 >= x);
		this.cursor = Math.max(x, pozo ? pozo.x1 : x) + 500;
		if (this.nivel === VUELO.nivel) this.empezarVuelo(x);
		this.prepararFinal();
		this.programarPoderes();
	}

	tramo() {
		if (this.nivel === 8 && this.cursor >= this.metaFinal) return this.tramoPluma();
		const d = this.dif;
		const r = this.rng();
		let t = 'tramoLlano';
		if (this.nivel === VUELO.nivel) {
			t = 'tramoVueloLibre';
			if (r < d.vigas) t = 'tramoVueloVigas';
			else if (r < d.vigas + d.suelo) t = 'tramoVueloSuelo';
		} else if (r < d.pinchos) t = 'tramoPinchos';
		else if (r < d.pinchos + d.pozos) t = 'tramoPozo';
		else if (r < d.pinchos + d.pozos + d.plataformas) t = 'tramoPlataformas';
		this[t]();
		if (this.rng() < d.corazon) this.enElAire('corazon');
		const sinLimite = this.nivel === VUELO.nivel;
		if (this.cursor >= this.proximoPoder && (sinLimite || this.poderesPuestos < PODER.porNivel)) {
			this.enElAire('poder');
			this.poderesPuestos++;
			this.proximoPoder = this.cursor + this.cadaPoder * this.azar(0.8, 1.2);
		}
		this.finesDeTramo.push(this.cursor);
	}

	tramoLlano() {
		const largo = this.azar(220, 420);
		const x0 = this.cursor;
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
				this.arco(px + pa / 2 - 60, y - 34, 4, 40, 50);
			} else {
				const n = Math.max(2, Math.floor((largo - 30) / 40));
				this.fila(x + 20, y - 26, Math.min(n, this.cantidad(largo) + 1), 40);
			}
			previa = p;
		}
		this.cursor = previa.x + previa.ancho + this.llanoMin * 0.5;
	}

	enElAire(tipo) {
		if (this.nivel === VUELO.nivel) {
			// En el vuelo, a la altura del pasillo libre, ya pasado el último obstáculo. El tramo siguiente
			// calcula desde acá cuánto lugar hace falta para cambiar de altura (por si alguien va a buscarlo).
			const x = Math.max(this.cursor - this.azar(20, 60), this.xLibre + VUELO.caja.ancho);
			this.agregar({ x, y: this.yLibre, tipo, fase: this.rng() * 6 });
			this.xLibre = Math.max(this.xLibre, x);
			this.cursor = Math.max(this.cursor, x + 40);
			return;
		}
		const x = this.cursor - this.azar(60, 160);
		let y = MUNDO.pisoY - this.azar(70, this.salto.altura * 0.7);
		// Que no quede metido adentro (o justo debajo) de una viga: en ese caso, va arriba de la viga
		const viga = this.plataformas.find((p) => x > p.x - 20 && x < p.x + p.ancho + 20);
		if (viga && y > viga.y - 30) y = viga.y - 34;
		this.agregar({ x, y, tipo, fase: this.rng() * 6 });
	}

	// Regla de oro del vuelo: siempre hay un pasillo libre (yLibre) al que se llega a tiempo subiendo o bajando
	// a VUELO.subida mientras se avanza a la velocidad del lugar. Las vigas flotan con pinchos abajo (y a veces
	// arriba): se puede pasar por arriba o por abajo; las flores marcan el pasillo garantizado.

	empezarVuelo(x) {
		this.floresDeVuelo = 0;
		this.corazonesDeVuelo = 0;
		this.yLibre = (VUELO_Y_MIN + VUELO_Y_MAX) / 2;
		this.xLibre = x;
	}

	// La velocidad depende de las flores que junta quien juega, y el mundo se genera antes: se planea con la más
	// alta posible. Cota de flores contadas: cada flor vale doble con la flor de fuego, y cada corazón y cada
	// PUNTOS.vidaCada puntos pueden dar PUNTOS.bonusCorazon flores. Se suman las del tramo que se está armando.
	velocidadPrevista() {
		const flores = this.floresDeVuelo + FLORES_POR_TRAMO;
		const puntos = flores * (PODER.multiplicador * PUNTOS.objetivo + BONUS.racha / BONUS.cadaFlores) + this.corazonesDeVuelo * PUNTOS.corazon;
		const contadas = PODER.multiplicador * flores + PUNTOS.bonusCorazon * (this.corazonesDeVuelo + Math.ceil(puntos / PUNTOS.vidaCada) + 1);
		return velocidadDeVuelo(Math.floor(contadas / (VUELO.floresPorFase * VUELO.fases.length * VUELO.diasPorEscenario)));
	}

	distanciaPara(dy) {
		const v = this.velocidadPrevista();
		return (v * Math.abs(dy)) / (VUELO.subida * MARGEN) + v * 0.25;
	}

	// Primer x (centro del Rocanón) del próximo obstáculo que pide estar a la altura `y`: el cambio de altura
	// empieza cuando el cuerpo entero dejó atrás el anterior (xLibre) y termina antes de que la punta llegue al nuevo
	desdeLibre(y) {
		return this.xLibre + VUELO.caja.ancho + 40 + this.distanciaPara(y - this.yLibre);
	}

	linea(x0, y0, x1, y1, paso = 1000 / this.dif.flores) {
		const n = Math.max(1, Math.floor((x1 - x0) / paso));
		for (let i = 0; i <= n; i++) {
			const t = n ? i / n : 0;
			this.agregar(this.nuevoObjeto(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t));
		}
	}

	tramoVueloLibre() {
		const largo = this.azar(300, 520);
		const x0 = this.cursor;
		const v = this.velocidadPrevista();
		const maxDy = ((VUELO.subida * MARGEN * 0.7) / v) * largo;
		const y1 = Math.min(VUELO_Y_MAX, Math.max(VUELO_Y_MIN, this.yLibre + this.azar(-maxDy, maxDy)));
		this.linea(x0 + 20, this.yLibre, x0 + largo - 20, y1);
		this.yLibre = y1;
		this.cursor = this.xLibre = x0 + largo;
	}

	tramoVueloVigas() {
		const cuantas = 1 + Math.floor(this.rng() * 3);
		for (let i = 0; i < cuantas; i++) this.vigaEnVuelo();
		this.cursor += 60;
	}

	vigaEnVuelo() {
		const conArriba = this.rng() < this.dif.pinchosArriba;
		// y = superficie de la viga. Con lo que sube y baja, ocupa de y − A (− pinchos arriba) a y + A + grosor + pinchos abajo
		const A = VUELO.vigasMoviles.amplitud;
		const yMin = 40 + A + (conArriba ? ALTO_PINCHO : 0);
		const yMax = MUNDO.pisoY - 6 - PASILLO - GROSOR_PLATAFORMA - ALTO_PINCHO - A;
		const y = this.azar(yMin, yMax);
		const arriba = y - A - (conArriba ? ALTO_PINCHO : 0);
		const abajo = y + A + GROSOR_PLATAFORMA + ALTO_PINCHO;
		const libreArriba = arriba - 6, libreAbajo = MUNDO.pisoY - 6 - abajo;
		// Pasillo que marcan las flores: el lado con lugar (si hay en los dos, el más cercano al anterior)
		const centroArriba = Math.max(VUELO_Y_MIN, Math.min(VUELO_Y_MAX, arriba - PASILLO / 2));
		const centroAbajo = Math.max(VUELO_Y_MIN, Math.min(VUELO_Y_MAX, abajo + PASILLO / 2));
		const opciones = [];
		if (libreArriba >= PASILLO) opciones.push(centroArriba);
		if (libreAbajo >= PASILLO) opciones.push(centroAbajo);
		this.validar(opciones.length > 0, `viga en ${y | 0} sin pasillo`);
		if (!opciones.length) return;
		let yc = opciones[0];
		if (opciones.length > 1) yc = this.rng() < 0.7 ? (Math.abs(opciones[0] - this.yLibre) < Math.abs(opciones[1] - this.yLibre) ? opciones[0] : opciones[1]) : opciones[this.rng() < 0.5 ? 0 : 1];
		const x = Math.max(this.cursor + 80, this.desdeLibre(yc));
		const largo = this.azar(160, 320);
		const viga = { x, y, ancho: largo, yBase: y, fase: (x * 0.0137) % (2 * Math.PI) };
		this.plataformas.push(viga);
		this.pinchos.push({ x: x + 6, ancho: largo - 12, y: y + GROSOR_PLATAFORMA - 2, abajo: true, viga, dy: GROSOR_PLATAFORMA - 2 });
		if (conArriba) {
			const pa = Math.min(largo - 40, ANCHO_PINCHO * (2 + Math.floor(this.rng() * 4)));
			this.pinchos.push({ x: x + (largo - pa) / 2, ancho: pa, y, viga, dy: 0 });
		}
		this.linea(this.xLibre + VUELO.caja.ancho + 30, this.yLibre, x - 20, yc);
		this.linea(x + 10, yc, x + largo - 10, yc);
		this.yLibre = yc;
		this.xLibre = x + largo;
		this.cursor = x + largo + this.azar(60, 160);
	}

	// Vigas del vuelo en el ángulo `angulo` de su vaivén; `fuerza` de 0 (quietas) a 1 (recorrido entero)
	moverVigas(angulo, fuerza) {
		const A = VUELO.vigasMoviles.amplitud * fuerza;
		for (const p of this.plataformas) if (p.yBase !== undefined) p.y = p.yBase + A * Math.sin(angulo + p.fase);
		for (const p of this.pinchos) if (p.viga) p.y = p.viga.y + p.dy;
	}

	tramoVueloSuelo() {
		const largo = this.azar(180, 420);
		const techo = MUNDO.pisoY - ALTO_PINCHO - 10 - VUELO.caja.alto / 2; // centro más bajo sin tocarlos
		const yc = Math.min(this.yLibre, techo - this.azar(0, 60));
		const x = Math.max(this.cursor + 60, this.desdeLibre(yc));
		const ancho = Math.round(largo / ANCHO_PINCHO) * ANCHO_PINCHO;
		this.pinchos.push({ x, ancho, y: MUNDO.pisoY });
		this.linea(this.xLibre + VUELO.caja.ancho + 30, this.yLibre, x, yc);
		const n = Math.max(2, Math.round(ancho / (1000 / this.dif.flores)));
		this.arco(x + 10, yc, n, (ancho - 20) / Math.max(1, n - 1), 0);
		this.yLibre = yc;
		this.xLibre = x + ancho;
		this.cursor = x + ancho + 80;
	}

	tramoPluma() {
		if (!this.plumaPuesta) {
			this.agregar({ x: this.cursor + 500, y: MUNDO.pisoY - 60, tipo: 'pluma', fase: 0 });
			this.plumaPuesta = true;
		}
		this.cursor += 600;
	}

	cantidad(largo) {
		const esperadas = (largo / 1000) * this.dif.flores;
		let n = Math.floor(esperadas);
		if (this.rng() < esperadas - n) n++;
		return n;
	}

	nuevoObjeto(x, y) {
		if (this.nivel === 0) return { x, y, tipo: 'tela', fase: this.rng() * 6 };
		if (this.nivel >= 8) return { x, y, tipo: 'flor', color: Math.floor(this.rng() * COLORES.length), fase: this.rng() * 6 };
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

	agregar(o) {
		o.id = this.nivel * 1e6 + this.creados++;
		this.objetos.push(o);
		if (this.nivel === VUELO.nivel) {
			if (o.tipo === 'flor') this.floresDeVuelo++;
			else if (o.tipo === 'corazon') this.corazonesDeVuelo++;
		}
		if (this.alCrear) this.alCrear(o);
	}

	validar(ok, mensaje) {
		if (ok) return;
		this.errores++;
		if (this.debug) console.warn(`[generador] ${mensaje}`);
	}
}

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
