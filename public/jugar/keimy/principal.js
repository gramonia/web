import { LIENZO, HERRAMIENTAS, MUGRES, PIEDRAS, ETAPAS, IMAN, GARRITA, ADENTRO, ESTANTERIA, EN_VENTA, PRODUCTOS } from './config.js';
import { CLIENTES, OBJETOS, objetoPorId } from './catalogo.js';
import { pasada, nuevoTrazo, levantar, progreso, progresoDePieza, capasQueSaca, limpiarTodo, aLaVista } from './limpieza.js';
import { piezaEn, puedeSacar, sueltas, quitables, visible, lugarLibre, lugarPropio, montada, enLaPila, tomarDeLaPila } from './piezas.js';
import * as arreglos from './arreglos.js';
import { fraccionDeVuelta } from './gestos.js';
import { nuevoEncargo, disculparse, faltaParaEncargo, sePuedeTerminar, empezarLimpieza, revisar, perfumar, entregar, productoQueFalta, apartar, puedeApartar } from './partida.js';
import { vidriera, comprar, sumarPiedras, nombreDeProducto } from './tienda.js';
import { cargar, guardar } from './guardado.js';
import * as sonido from './sonido.js';
import * as particulas from './particulas.js';
import { dibujarMugre, marcarSucia, marcarTodo, olvidar } from './mugre.js';
import * as dibujo from './dibujo.js';
import { crearEntrada } from './entrada.js';
import { mostrar as mostrarPantalla } from '../comun/pantallas.js';
import { ajustarLienzo } from '../comun/lienzo.js';
import { crearBucle, alOcultar } from '../comun/bucle.js';
import { paleta, letra } from '../comun/estetica.js';
import { caja, centro, contiene } from './formas.js';
import { cargarRecursos } from './recursos.js';
import { alCargar, imagen } from './imagenes.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const PANTALLAS = ['p-cargando', 'p-inicio', 'p-cliente', 'p-reluciente', 'p-cobro', 'p-tienda', 'p-estanteria', 'p-error'];
const ORDEN_HERRAMIENTAS = Object.keys(HERRAMIENTAS);

const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d');
// Celular acostado: el taller se reparte a lo ancho, con las herramientas en una columna a la derecha (ver estilos.css)
const ACOSTADO = matchMedia('(orientation: landscape) and (max-height: 500px)');
const vista = { escala: 1, dpr: 1, alto: 640, ancho: LIENZO.ancho, acostado: false };

function redimensionar() {
	const r = lienzo.getBoundingClientRect();
	vista.acostado = ACOSTADO.matches;
	vista.escala = (vista.acostado ? r.height / LIENZO.altoAcostado : r.width / LIENZO.ancho) || 1;
	vista.ancho = r.width / vista.escala;
	vista.alto = r.height / vista.escala;
	vista.dpr = ajustarLienzo(lienzo, r.width, r.height);
}
window.addEventListener('resize', () => {
	redimensionar();
	actualizarAlObjeto();
});

const aMundo = (cx, cy) => {
	const r = lienzo.getBoundingClientRect();
	return { x: (cx - r.left) / vista.escala, y: (cy - r.top) / vista.escala };
};

let partida = cargar();
sonido.configurar(partida.sonido);

const juego = {
	escena: 'inicio',
	t: 0,
	persiana: 0,
	abriendo: false,
	llegada: 0,
	herramienta: 'dedo',
	disculpas: [],
	suelta: null,
	arrastre: null,
	frotando: false,
	puntero: null,
	ultimo: null,
	trazo: nuevoTrazo(),
	temblor: 0,
	festejo: 0,
	rebote: null,
	cobro: null,
	piedrasMostradas: partida.piedras.total,
	ultimaPista: 0,
	ultimoConsejo: new Map(),
	ultimaBurbuja: 0,
	guardarPendiente: false,
	volver: null,
	panel: null,
	avisoSuelta: false,
	avisoGrupo: false,
	recienGuardado: null,
	herramientaNueva: null,
	// El gesto de arreglo en curso: { tipo: 'girar' | 'trazar' | 'apretar', pieza, … }
	gesto: null,
	// El pedazo que se lleva con la pinza: { pieza, n }
	pinza: null,
	tFinal: 0,
	avisos: new Set(),
	ultimoBrillo: 0,
};

const burbujasFrasco = Array.from({ length: 9 }, (_, i) => ({ x: 0.15 + ((i * 0.37) % 0.7), r: 1.5 + (i % 3), vel: 0.18 + (i % 4) * 0.07, fase: i * 0.29 }));

const encargo = () => partida.encargo;
const objetoActual = () => (encargo() ? objetoPorId(encargo().objeto) : null);
const nombreCliente = (id) => CLIENTES[id]?.nombre ?? 'Un vecino';
const plural = (id, una, varias) => (CLIENTES[id]?.plural ? varias : una);
const conMayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function mostrar(id) {
	mostrarPantalla(id);
}

// Un globito del cliente del encargo, con el borde de su color
function avisarCliente(texto, ms = 3000) {
	const id = encargo()?.cliente;
	avisar(`${conMayuscula(nombreCliente(id))}: «${texto}»`, ms);
	const a = $('aviso');
	a.classList.add('del-cliente');
	a.style.setProperty('--color-cliente', CLIENTES[id]?.color ?? '');
}

// Una sola vez por encargo (se olvidan al volver al taller)
function avisarUnaVez(clave, texto, ms) {
	if (juego.avisos.has(clave)) return;
	juego.avisos.add(clave);
	avisar(texto, ms);
}

// Al arreglo le falta algo de la tienda: candado y globito del cliente
function avisarFalta(falta) {
	const p = PRODUCTOS.find((x) => x.id === (falta.herramienta ?? falta.repuesto));
	sonido.tocar('pista', { volumen: 0.8 });
	avisarCliente(`Esto lo arreglan los enanitos… digo, lo venden los enanitos.${p ? ` (${nombreDeProducto(p)})` : ''}`, 3400);
}

const enLista = (cosas) => (cosas.length > 1 ? `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}` : cosas[0]);

const visibleAhora = () => PANTALLAS.find((p) => !$(p).hidden) ?? null;

let avisoHasta = 0;
function avisar(texto, ms = 2200) {
	const a = $('aviso');
	a.classList.remove('del-cliente');
	a.textContent = texto;
	a.hidden = false;
	a.style.animation = 'none';
	void a.offsetWidth;
	a.style.animation = '';
	avisoHasta = performance.now() + ms;
}

function guardarYa() {
	juego.guardarPendiente = false;
	guardar(partida);
}

function actualizarHud() {
	$('piedras-total').textContent = juego.piedrasMostradas;
	$('b-efectos').setAttribute('aria-pressed', String(partida.sonido.efectos));
	$('b-musica').setAttribute('aria-pressed', String(partida.sonido.musica));
}

function zonas() {
	const A = vista.alto;
	const hud = 64 / vista.escala;
	const barra = $('herramientas');
	if (vista.acostado) {
		const ancho = vista.ancho - (barra.offsetWidth ? (barra.offsetWidth + 12) / vista.escala : 0);
		const bandeja = { x: 12, y: A - 80, ancho: ancho - 24, alto: 70 };
		const frasco = { x: ancho - 54, y: hud + 4, ancho: 40, alto: 64 };
		const trabajo = { x: 70, y: hud + 28, ancho: ancho - 140, alto: bandeja.y - hud - 38 };
		return { hud, bandeja, frasco, trabajo };
	}
	const alto = (barra.offsetHeight + 18) / vista.escala;
	const bandeja = { x: 12, y: A - alto - 80, ancho: 336, alto: 70 };
	const frasco = { x: LIENZO.ancho - 54, y: hud + 4, ancho: 40, alto: 64 };
	const trabajo = { x: 20, y: hud + 74, ancho: 320, alto: bandeja.y - hud - 86 };
	return { hud, bandeja, frasco, trabajo };
}

// La caja donde se dibuja una pieza: fuera del objeto, la de su dibujo suelto si tiene uno
const cajaDe = (pieza, estado) => (pieza.cajaSuelta && !montada(estado, pieza.id) ? pieza.cajaSuelta : caja(pieza.forma));

function transformacion(objeto) {
	const { trabajo } = zonas();
	if (juego.suelta) {
		const c = cajaDe(objeto.piezas.find((p) => p.id === juego.suelta), encargo().limpieza);
		const s = Math.min((trabajo.ancho * 0.85) / c.ancho, (trabajo.alto * 0.8) / c.alto, 3.2);
		return { s, ox: trabajo.x + trabajo.ancho / 2 - (c.x + c.ancho / 2) * s, oy: trabajo.y + trabajo.alto / 2 - (c.y + c.alto / 2) * s };
	}
	const s = Math.min((trabajo.ancho * 0.92) / objeto.ancho, (trabajo.alto * 0.82) / objeto.alto, 2);
	return { s, ox: trabajo.x + trabajo.ancho / 2 - (objeto.ancho * s) / 2, oy: trabajo.y + trabajo.alto * 0.46 - (objeto.alto * s) / 2 };
}

const aObjeto = (T, p) => ({ x: (p.x - T.ox) / T.s, y: (p.y - T.oy) / T.s });
const desdeObjeto = (T, x, y) => ({ x: T.ox + x * T.s, y: T.oy + y * T.s });

// Las piezas intercambiables (las teclas de un mismo tipo) se apilan en una sola casilla
function casillasBandeja(objeto) {
	const { bandeja } = zonas();
	const pilas = new Map();
	for (const p of sueltas(encargo().limpieza, objeto)) {
		const k = p.grupo ?? p.id;
		if (pilas.has(k)) pilas.get(k).cantidad++;
		else pilas.set(k, { pieza: p, cantidad: 1 });
	}
	const lista = [...pilas.values()];
	// Un repuesto que no es pieza (la cuerda nueva) tiene su casilla, con cuántos hay
	for (const a of arreglos.pendientes(encargo().limpieza, objeto)) {
		if (a.paso === 'poner' && a.def.repuesto && a.def.tipo !== 'reemplazar') lista.push({ pieza: null, repuesto: a.def.repuesto, objetivo: a.pieza, cantidad: partida.repuestos[a.def.repuesto] ?? 0 });
	}
	const ancho = Math.min(68, (bandeja.ancho - 16) / Math.max(1, lista.length) - 6);
	return lista.map((pila, i) => ({ ...pila, x: bandeja.x + 8 + i * (ancho + 6), y: bandeja.y + 5, ancho, alto: bandeja.alto - 10 }));
}


function armarBarra() {
	const barra = $('herramientas');
	barra.replaceChildren();
	const objeto = objetoActual();
	// Todo lo comprado está siempre a mano, se use o no con este objeto
	const lista = ORDEN_HERRAMIENTAS.filter((h) => partida.herramientas.includes(h));
	if (objeto && quitables(objeto)) lista.unshift('mano');
	if (!lista.includes(juego.herramienta)) juego.herramienta = 'dedo';
	for (const id of lista) {
		const b = document.createElement('button');
		b.type = 'button';
		// La recién comprada aparece con un saltito al lado de las otras
		b.className = 'herramienta' + (id === juego.herramientaNueva ? ' nueva' : '');
		b.dataset.herramienta = id;
		b.setAttribute('aria-pressed', String(id === juego.herramienta));
		const icono = document.createElement('canvas');
		icono.width = icono.height = 96;
		dibujo.iconoHerramienta(icono, id);
		const texto = document.createElement('span');
		texto.textContent = id === 'mano' ? 'Desarmar' : HERRAMIENTAS[id].nombre;
		b.title = texto.textContent;
		b.append(icono, texto);
		b.addEventListener('click', () => elegirHerramienta(id));
		barra.append(b);
	}
	juego.herramientaNueva = null;
}

function elegirHerramienta(id) {
	sonido.activar();
	juego.herramienta = id;
	sonido.tocar('clic');
	for (const b of $('herramientas').children) b.setAttribute('aria-pressed', String(b.dataset.herramienta === id));
	if (id === 'mano') avisar(juego.suelta ? 'Volvé al objeto para desarmarlo.' : 'Tocá una pieza y va a la bandeja; tocala en la bandeja y vuelve a su lugar.');
	if (id === 'destornillador') avisar('Apoyalo en un tornillo flojo y girá alrededor.');
	if (id === 'pegamento') avisar('Trazá una línea de pegamento sobre la base.');
}

function actualizarApartar() {
	$('b-apartar').hidden = juego.escena !== 'taller' || Boolean(juego.panel) || !puedeApartar(partida);
}


function irAInicio() {
	juego.escena = 'inicio';
	mostrar('p-inicio');
	const ocupado = ['limpiando', 'reluciente'].includes(encargo()?.fase);
	$('b-inicio-tienda').hidden = ocupado;
	$('herramientas').hidden = true;
	actualizarApartar();
}

function abrirTaller() {
	if (juego.abriendo || juego.escena !== 'inicio') return;
	sonido.activar();
	$('p-inicio').hidden = true;
	if (particulas.pocoMovimiento()) {
		juego.persiana = 1;
		continuar();
		return;
	}
	juego.abriendo = true;
	sonido.tocar('persiana', { variacion: 0 });
}

function continuar() {
	const e = encargo();
	if (!e) siguienteCliente();
	else if (e.fase === 'llega') irACliente();
	else irATaller();
}

function irACliente() {
	juego.escena = 'cliente';
	juego.llegada = particulas.pocoMovimiento() ? 1 : 0;
	$('herramientas').hidden = true;
	$('b-al-objeto').hidden = true;
	const e = encargo();
	const objeto = objetoActual();
	$('cliente-nombre').textContent = `${conMayuscula(nombreCliente(e.cliente))} ${plural(e.cliente, 'trae', 'traen')}: ${objeto.nombre.toLowerCase()}`;
	$('cliente-pedido').textContent = `«${objeto.pedido}»`;
	// Si falta algo para terminarlo, Keimy pide perdón (y dice qué le falta) y pasa otro cliente
	const falta = sePuedeTerminar(partida, objeto, e.limpieza) ? [] : faltaParaEncargo(partida);
	$('cliente-perdon').hidden = !falta.length;
	$('cliente-perdon').textContent = falta.length ? `Keimy: «¡Perdón! Todavía no tengo ${enLista(falta.map((p) => p.nombre.toLowerCase()))}. Los enanitos ${falta.length > 1 ? 'los' : 'lo'} venden.»` : '';
	$('b-manos').hidden = falta.length > 0;
	$('b-otro').hidden = !falta.length;
	mostrar(null);
	actualizarApartar();
	sonido.tocar('campanita', { variacion: 0.03 });
}

function irATaller() {
	empezarLimpieza(partida);
	guardarYa();
	juego.escena = 'taller';
	juego.suelta = null;
	juego.arrastre = null;
	juego.festejo = 0;
	juego.avisoGrupo = false;
	juego.avisos.clear();
	juego.gesto = null;
	juego.pinza = null;
	olvidar();
	particulas.vaciar();
	mostrar(null);
	$('herramientas').hidden = false;
	armarBarra();
	actualizarAlObjeto();
	actualizarApartar();
	if (encargo().fase === 'reluciente') mostrarReluciente(false);
	else if (partida.atendidos === 0) avisar('Frotá con el dedo para limpiar.', 3000);
}

function actualizarAlObjeto() {
	const boton = $('b-al-objeto');
	boton.hidden = !juego.suelta || juego.escena !== 'taller';
	// Acostado va arriba a la izquierda (ver estilos.css): abajo taparía la pieza
	boton.style.top = boton.hidden || vista.acostado ? '' : `${(zonas().bandeja.y - 52) * vista.escala}px`;
}

function mostrarReluciente(festejar = true) {
	$('herramientas').hidden = true;
	juego.suelta = null;
	actualizarAlObjeto();
	$('b-perfumar').hidden = !partida.herramientas.includes('perfume') || encargo().perfume;
	mostrar('p-reluciente');
	actualizarApartar();
	juego.tFinal = festejar ? juego.t : juego.t - 10;
	if (!festejar) return;
	const final = objetoActual().final;
	if (final) setTimeout(() => sonido.tocar(final.sonido, { variacion: 0 }), 600);
	juego.festejo = 1;
	sonido.pararFrotar();
	sonido.tocar('reluciente', { variacion: 0 });
	sonido.vibrar(30);
	const T = transformacion(objetoActual());
	const o = objetoActual();
	for (let i = 0; i < 14; i++) {
		const p = desdeObjeto(T, Math.random() * o.ancho, Math.random() * o.alto);
		particulas.soltar('destellos', p.x, p.y, 2, i % 2 ? paleta().resaltado : '#ffffff');
	}
}

function irACobro() {
	const objetoEntregado = encargo()?.objeto;
	const res = entregar(partida, new Date().toISOString().slice(0, 10));
	if (!res) return;
	juego.recienGuardado = objetoEntregado;
	guardarYa();
	juego.escena = 'cobro';
	juego.llegada = 1;
	juego.cobro = { ...res, inicio: juego.t, entregadas: 0 };
	juego.piedrasMostradas = partida.piedras.total - res.piedras.length;
	$('cobro-titulo').textContent = `¡Gracias, Keimy!`;
	$('cobro-texto').textContent = `${conMayuscula(nombreCliente(res.cliente))} te ${plural(res.cliente, 'pagó', 'pagaron')} ${res.piedras.length} piedras de colores.`;
	$('cobro-piedras').replaceChildren();
	actualizarConsejo();
	mostrar('p-cobro');
	sonido.tocar('campanita', { variacion: 0.03 });
}

// Solo se recomienda lo que los enanitos ya tienen a la venta
function consejoDeCompra() {
	const consejo = productoQueFalta(partida);
	return consejo && EN_VENTA.includes(consejo.id) ? consejo : null;
}

function actualizarConsejo() {
	const consejo = consejoDeCompra();
	$('cobro-consejo').textContent = consejo ? `Los enanitos venden ${consejo.nombre.toLowerCase()} (${consejo.precio} piedras): con eso vas a poder limpiar cosas nuevas.` : '';
}

// Si vuelve un encargo guardado, ya empezado, va directo al taller. `juego.disculpas`: los clientes a los que Keimy
// les pidió perdón desde el último que se quedó, para que no vuelvan enseguida.
function siguienteCliente() {
	const e = nuevoEncargo(partida, juego.disculpas);
	guardarYa();
	if (e.fase === 'llega') return irACliente();
	irATaller();
	avisar(`¡Volvió ${objetoActual().nombre.toLowerCase()}: ahora tenés lo que faltaba!`, 3200);
}


function abrirPanel(id) {
	sonido.activar();
	if (!juego.panel) juego.volver = visibleAhora();
	juego.panel = id;
	mostrar(id);
	actualizarApartar();
	if (id === 'p-tienda') armarTienda();
	else armarEstanteria();
}

function cerrarPanel() {
	juego.panel = null;
	if (juego.escena === 'taller') armarBarra();
	if (juego.volver === 'p-cobro') actualizarConsejo();
	mostrar(juego.volver);
	actualizarApartar();
}

function armarTienda() {
	const lista = $('tienda-lista');
	lista.replaceChildren();
	const consejo = consejoDeCompra();
	$('tienda-consejo').textContent = consejo ? `Un consejo: con ${consejo.nombre.toLowerCase()} vas a poder atender a más vecinos.` : '';
	for (const p of vidriera(partida).filter((x) => EN_VENTA.includes(x.id)).sort((a, b) => EN_VENTA.indexOf(a.id) - EN_VENTA.indexOf(b.id))) {
		const fila = document.createElement('div');
		fila.className = 'producto';
		fila.dataset.estado = p.estado;
		let icono;
		if (p.tipo === 'ampliacion') {
			icono = document.createElement('span');
			icono.textContent = p.abre === 3 ? '🚗' : '🏠';
			icono.style.fontSize = '34px';
			icono.style.textAlign = 'center';
		} else {
			icono = document.createElement('canvas');
			icono.width = icono.height = 96;
			dibujo.iconoHerramienta(icono, p.id);
		}
		const texto = document.createElement('div');
		const nombre = document.createElement('p');
		nombre.className = 'nombre';
		nombre.textContent = p.nombre;
		const precio = document.createElement('p');
		precio.className = 'precio';
		precio.innerHTML =
			`<span class="gema chica"></span> ${p.precio}` +
			(p.tipo === 'ampliacion' ? ` · abre: ${ETAPAS[p.abre].nombre.toLowerCase()}` : '') +
			(p.tipo === 'repuesto' ? ` · se gasta al usarlo · tenés ${p.cantidad}` : '');
		texto.append(nombre, precio);
		const boton = document.createElement('button');
		boton.type = 'button';
		boton.className = 'boton' + (p.estado === 'disponible' ? '' : ' claro');
		boton.disabled = p.estado !== 'disponible';
		boton.textContent = { disponible: 'Comprar', comprado: '✓ Listo', candado: `🔒 Etapa ${p.etapa}`, caro: `Faltan ${p.precio - partida.piedras.total}` }[p.estado];
		boton.addEventListener('click', () => {
			const r = comprar(partida, p.id);
			if (!r.ok) return;
			if (p.tipo === 'herramienta' || p.tipo === 'arreglo') juego.herramientaNueva = p.id;
			guardarYa();
			juego.piedrasMostradas = partida.piedras.total;
			actualizarHud();
			sonido.tocar('compra');
			armarTienda();
			avisar(p.tipo === 'ampliacion' ? `¡Se abrió: ${ETAPAS[p.abre].nombre.toLowerCase()}!` : `¡${p.nombre} para el taller!`);
		});
		fila.append(icono, texto, boton);
		lista.append(fila);
	}
}

// `apoyado`: el objeto queda abajo de todo, como sobre un estante
function miniatura(lienzoChico, objeto, silueta, apoyado = false) {
	const c = lienzoChico.getContext('2d');
	const W = lienzoChico.width, H = lienzoChico.height;
	c.clearRect(0, 0, W, H);
	if (!objeto.piezas) {
		c.fillStyle = 'rgba(90,80,100,.35)';
		c.font = `${H * 0.6}px "Luckiest Guy", system-ui, sans-serif`;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText('?', W / 2, H / 2 + H * 0.05);
		return;
	}
	const s = Math.min((W * 0.9) / objeto.ancho, (H * 0.9) / objeto.alto);
	c.save();
	c.translate((W - objeto.ancho * s) / 2, apoyado ? H - objeto.alto * s : (H - objeto.alto * s) / 2);
	c.scale(s, s);
	if (!dibujo.dibujarEntero(c, objeto)) for (const p of objeto.piezas) dibujo.dibujarPieza(c, objeto, p);
	c.restore();
	if (silueta) {
		c.globalCompositeOperation = 'source-atop';
		c.fillStyle = 'rgba(90,80,100,.92)';
		c.fillRect(0, 0, W, H);
		c.globalCompositeOperation = 'source-over';
	}
}

// Cada objeto del catálogo tiene su lugar fijo en la estantería: los limpios aparecen ahí, apoyados en su estante
function armarEstanteria() {
	const cont = $('estantes');
	cont.replaceChildren();
	const mueble = document.createElement('div');
	mueble.className = 'mueble';
	const fondo = document.createElement('img');
	fondo.src = 'img/fondos/estanteria.webp';
	fondo.alt = '';
	fondo.onerror = () => {
		fondo.remove();
		mueble.classList.add('sin-dibujo');
	};
	mueble.append(fondo);
	const [x0, x1] = ESTANTERIA.x;
	const ancho = (x1 - x0) / ESTANTERIA.porEstante;
	OBJETOS.forEach((objeto, i) => {
		const guardado = partida.estanteria.find((e) => e.objeto === objeto.id);
		const estante = ESTANTERIA.estantes[Math.floor(i / ESTANTERIA.porEstante)];
		if (!guardado || !estante) return;
		const [techo, piso] = estante;
		const item = document.createElement('button');
		item.type = 'button';
		item.className = 'recuerdo' + (juego.recienGuardado === objeto.id ? ' nuevo' : '');
		Object.assign(item.style, {
			left: `${(x0 + (i % ESTANTERIA.porEstante) * ancho) * 100}%`,
			width: `${ancho * 100}%`,
			top: `${techo * 100}%`,
			height: `${(piso - techo) * 100}%`,
		});
		const detalle = `${objeto.nombre}, de ${nombreCliente(guardado.cliente)}` + (guardado.veces > 1 ? ` · ×${guardado.veces}` : '');
		item.setAttribute('aria-label', detalle);
		const c = document.createElement('canvas');
		c.width = 168;
		c.height = 128;
		miniatura(c, objeto, false, true);
		item.append(c);
		item.addEventListener('click', () => {
			$('estanteria-ayuda').textContent = detalle;
			sonido.tocar('clic');
		});
		mueble.append(item);
	});
	juego.recienGuardado = null;
	$('estanteria-ayuda').textContent = partida.estanteria.length
		? 'Todo lo que dejaste reluciente. Tocá un objeto para ver de quién era.'
		: 'Todavía está vacía: lo que dejes reluciente va a quedar acá.';
	cont.append(mueble);
}

const sobreLaBandeja = (p) => {
	const { bandeja: b } = zonas();
	return p.x >= b.x && p.x <= b.x + b.ancho && p.y >= b.y && p.y <= b.y + b.alto;
};

function enCasilla(p) {
	return casillasBandeja(objetoActual()).find((c) => p.x >= c.x && p.x <= c.x + c.ancho && p.y >= c.y && p.y <= c.y + c.alto) ?? null;
}

function alApoyar(p) {
	sonido.activar();
	juego.puntero = p;
	if (juego.escena !== 'taller' || encargo()?.fase !== 'limpiando') return;
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const T = transformacion(objeto);
	const casilla = enCasilla(p);
	if (casilla?.repuesto) {
		if (!casilla.cantidad) return avisarFalta({ repuesto: casilla.repuesto });
		juego.arrastre = { pieza: null, repuesto: casilla.repuesto, objetivo: casilla.objetivo, origen: 'bandeja', inicio: p, movido: false };
		return;
	}
	if (casilla) {
		juego.arrastre = { pieza: casilla.pieza.id, origen: 'bandeja', inicio: p, movido: false };
		return;
	}
	const o = aObjeto(T, p);
	if (juego.suelta && empezarPinza(objeto, estado, o)) return;
	if (!juego.suelta && objeto.pila && contiene(objeto.pila.zona, o.x, o.y)) return tomarPieza(objeto, estado);
	if (!juego.suelta && empezarArreglo(objeto, estado, T, o)) return;
	if (juego.herramienta === 'mano') {
		if (juego.suelta) return avisar('Volvé al objeto para desarmarlo.');
		const pieza = piezaEn(estado, objeto, o.x, o.y);
		if (!pieza) return;
		const puede = puedeSacar(estado, objeto, pieza.id);
		if (puede.motivo === 'sucio') return avisar('Primero limpialo entero: después se desarma.');
		if (puede.motivo === 'encima') return avisar(`Primero sacá: ${objeto.piezas.find((x) => x.id === puede.encima).nombre.toLowerCase()}.`);
		if (!puede.ok) return avisar(`${pieza.nombre}: esa parte no se saca.`);
		const rota = arreglos.actual(estado, objeto, pieza.id);
		const falta = rota?.paso === 'sacar' && arreglos.falta(partida, rota);
		if (falta) return avisarFalta(falta);
		juego.arrastre = { pieza: pieza.id, origen: 'objeto', inicio: p, inicioObjeto: o, movido: false };
		sonido.tocar('pieza', { volumen: 0.6 });
		return;
	}
	if (HERRAMIENTAS[juego.herramienta]?.arreglo) {
		const pendientes = arreglos.pendientes(estado, objeto).filter((a) => a.def.herramienta === juego.herramienta);
		if (!pendientes.length) return avisar('Acá no hay nada para arreglar con eso.');
		if (juego.herramienta === 'pinza') return avisar(juego.suelta ? 'Agarrá un pedacito con la pinza y llevalo a su lugar.' : 'Con la pinza se arregla cada pieza aparte: desarmalo y tocá la pieza en la bandeja.');
		return avisar(juego.herramienta === 'pegamento' ? 'El pegamento va en la base, donde se apoya lo despegado.' : 'Apoyalo en un tornillo flojo.');
	}
	// Apretar una tecla con el dedo hace su clic, como un teclado de verdad
	if (!juego.suelta) {
		const apretada = piezaEn(estado, objeto, o.x, o.y);
		if (apretada?.sonido) {
			sonido.tocar(apretada.sonido, { volumen: 0.9 });
			sonido.vibrar(6);
		}
	}
	juego.frotando = true;
	juego.ultimo = o;
	sonido.empezarFrotar(juego.herramienta);
}

// Se toma siempre la pieza de arriba de la pila sucia y se mira de cerca para lavarla
function tomarPieza(objeto, estado) {
	const id = tomarDeLaPila(estado, objeto);
	if (!id) return;
	juego.suelta = id;
	juego.avisoSuelta = false;
	juego.guardarPendiente = true;
	olvidar();
	sonido.tocar('loza_clinc', { volumen: 0.6 });
	actualizarAlObjeto();
	avisarUnaVez('pila', objeto.avisos?.tomar ?? 'Lavala, secala con el repasador y ponela en la pila limpia.', 3200);
}

// Dónde se toca cada arreglo: su `zona` (la llave, la base para el pegamento) o la pieza. Lo recién pegado se
// mantiene apretado sobre la pieza misma.
const zonaDeArreglo = (objeto, a) => (a.paso !== 'apretar' && a.def.zona) || objeto.piezas.find((p) => p.id === a.pieza).forma;

function arregloEn(objeto, estado, o) {
	return arreglos.pendientes(estado, objeto).find((a) => {
		const pieza = objeto.piezas.find((p) => p.id === a.pieza);
		if (a.paso === 'trazar' && pieza.debajoDe && montada(estado, pieza.debajoDe)) return false;
		if (a.paso === 'apretar' && !montada(estado, a.pieza)) return false;
		if (!['girar', 'trazar', 'apretar'].includes(a.paso)) return false;
		const z = zonaDeArreglo(objeto, a);
		const c = caja(z);
		// Los tornillos son chicos: vale tocar cerca
		return contiene(z, o.x, o.y) || Math.hypot(o.x - (c.x + c.ancho / 2), o.y - (c.y + c.alto / 2)) < Math.max(c.ancho, c.alto) / 2 + 14;
	});
}

// Un toque sobre un arreglo empieza su gesto (girar, trazar la línea, mantener apretado). Devuelve si lo tomó.
function empezarArreglo(objeto, estado, T, o) {
	const a = arregloEn(objeto, estado, o);
	if (!a) return false;
	// Con otra herramienta se sigue limpiando ahí mismo: el arreglo solo avisa qué le falta
	const falta = arreglos.falta(partida, a);
	const otra = a.def.herramienta && a.paso !== 'apretar' && juego.herramienta !== a.def.herramienta;
	if (falta || otra) {
		if (juego.t - (juego.ultimoConsejo.get(a.def.id) ?? -99) > 4) {
			juego.ultimoConsejo.set(a.def.id, juego.t);
			if (falta) avisarFalta(falta);
			else if (!HERRAMIENTAS[juego.herramienta]?.arreglo) avisarUnaVez(`otra-${a.def.id}`, `Esto se arregla con el ${HERRAMIENTAS[a.def.herramienta].nombre.toLowerCase()}.`);
		}
		return Boolean(falta) && HERRAMIENTAS[juego.herramienta]?.arreglo;
	}
	const convertir = (p) => aObjeto(T, p);
	const z = zonaDeArreglo(objeto, a);
	const c = centro(z);
	if (a.paso === 'girar') {
		const r = Math.max(caja(z).ancho, caja(z).alto) / 2;
		const giro = entrada.seguirGiro(c, convertir, () => alDarVuelta(objeto, estado, a, c), { radioMin: 2, radioMax: r + 70 });
		juego.gesto = { tipo: 'girar', pieza: a.pieza, giro };
		if (a.def.tipo === 'dar_cuerda') sonido.empezarFrotar('cuerda', 'cuerda_llave_loop');
		avisarUnaVez(`girar-${a.def.id}`, a.def.tipo === 'dar_cuerda' ? 'Girá alrededor de la llave para darle cuerda.' : 'Girá alrededor del tornillo: 3 vueltas.', 2400);
		return true;
	}
	if (a.paso === 'trazar') {
		sonido.tocar('pegamento_pomo');
		const linea = entrada.seguirLinea(z, convertir, (d) => alTrazar(objeto, estado, a, d));
		juego.gesto = { tipo: 'trazar', pieza: a.pieza, linea };
		juego.pegamento = linea.puntos;
		return true;
	}
	entrada.seguirApretado(z, convertir, (segundos) => alApretar(objeto, estado, a, segundos, c));
	juego.gesto = { tipo: 'apretar', pieza: a.pieza, segundos: 0 };
	return true;
}

function terminarGesto() {
	if (juego.gesto?.tipo === 'girar') sonido.pararFrotar();
	juego.gesto = null;
	entrada.dejarGesto();
}

// El arreglo con pinza de la pieza que se mira de cerca, si le falta
function pinzaEnCurso(objeto, estado) {
	if (!juego.suelta || montada(estado, juego.suelta)) return null;
	const a = arreglos.actual(estado, objeto, juego.suelta);
	return a?.paso === 'pinzar' ? a : null;
}

// Hasta dónde se puede tocar un pedazo para agarrarlo, y qué tan cerca de su lugar hay que soltarlo (las puntas del
// cable están cerca una de otra: hay que llevarla de verdad)
const alcancePedazo = (pd) => Math.max(7, ((pd.ancho ?? 0) + (pd.alto ?? 0)) * 0.45);
const llegadaPedazo = (pd) => Math.min(alcancePedazo(pd) * 1.6, Math.hypot(pd.desde.x - pd.hasta.x, pd.desde.y - pd.hasta.y) * 0.5);

// Un toque sobre un pedazo que falta poner lo agarra con la pinza. Devuelve si lo tomó.
function empezarPinza(objeto, estado, o) {
	const a = pinzaEnCurso(objeto, estado);
	if (!a) return false;
	const puestos = a.estado.puestos ?? [];
	const n = a.def.pedazos.findIndex((pd, i) => !puestos.includes(i) && Math.hypot(o.x - pd.desde.x, o.y - pd.desde.y) <= alcancePedazo(pd));
	if (n < 0) return false;
	const falta = arreglos.falta(partida, a);
	if (falta) {
		avisarFalta(falta);
		return true;
	}
	if (juego.herramienta !== a.def.herramienta) {
		avisar(`Eso se agarra con la ${HERRAMIENTAS[a.def.herramienta].nombre.toLowerCase()}.`);
		return true;
	}
	juego.pinza = { pieza: a.pieza, n };
	sonido.tocar('pieza', { volumen: 0.6 });
	return true;
}

function soltarPinza(p) {
	const { pieza, n } = juego.pinza;
	juego.pinza = null;
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const a = arreglos.actual(estado, objeto, pieza);
	if (a?.paso !== 'pinzar') return;
	const pd = a.def.pedazos[n];
	const T = transformacion(objeto);
	const o = aObjeto(T, p);
	if (Math.hypot(o.x - pd.hasta.x, o.y - pd.hasta.y) > llegadaPedazo(pd)) return avisarUnaVez(`pinza-lejos-${pieza}`, 'Llevalo hasta donde marca el círculo.');
	const r = arreglos.pinzar(partida, estado, objeto, pieza, n);
	if (!r.ok) return r.motivo === 'candado' ? avisarFalta(r.falta) : undefined;
	const w = desdeObjeto(T, pd.hasta.x, pd.hasta.y);
	particulas.soltar('destellos', w.x, w.y, r.listo ? 12 : 5);
	sonido.tocar(r.listo ? 'pieza_encastra' : 'clic', { volumen: 1.2 });
	sonido.vibrar(r.listo ? 20 : 8);
	despuesDeCambio();
	if (r.listo) {
		juego.avisoSuelta = true;
		avisar('¡Arreglado! Ahora con «Desarmar», tocala en la bandeja y vuelve a su lugar.', 3200);
	}
}

// De cerca: los pedazos que faltan (en su lugar al costado, o en la pinza), el círculo donde van y los ya puestos
function dibujarPedazos(objeto, estado, T) {
	const a = pinzaEnCurso(objeto, estado);
	if (!a) return;
	const puestos = a.estado.puestos ?? [];
	const enMano = juego.pinza?.pieza === a.pieza && juego.puntero ? aObjeto(T, juego.puntero) : null;
	const late = particulas.pocoMovimiento() ? 0 : Math.sin(juego.t * 5) * 0.8;
	ctx.save();
	ctx.translate(T.ox, T.oy);
	ctx.scale(T.s, T.s);
	a.def.pedazos.forEach((pd, i) => {
		const puesto = puestos.includes(i);
		const agarrado = enMano && juego.pinza.n === i;
		if (!puesto) {
			ctx.setLineDash([3, 2.5]);
			ctx.strokeStyle = '#3fae4a';
			ctx.lineWidth = 1.6 / T.s * 1.5;
			ctx.beginPath();
			ctx.arc(pd.hasta.x, pd.hasta.y, llegadaPedazo(pd) + late, 0, Math.PI * 2);
			ctx.stroke();
			ctx.setLineDash([]);
		}
		const en = puesto ? pd.hasta : agarrado ? enMano : pd.desde;
		if (!pd.dibujo) {
			// La punta del cable: se estira desde donde estaba hasta la pinza
			ctx.lineCap = 'round';
			ctx.strokeStyle = CONTORNO_PUNTA;
			ctx.lineWidth = 5;
			ctx.beginPath();
			ctx.moveTo(pd.desde.x, pd.desde.y);
			ctx.lineTo(en.x, en.y);
			ctx.stroke();
			ctx.strokeStyle = '#f3e2b8';
			ctx.lineWidth = 3;
			ctx.stroke();
			ctx.fillStyle = '#e5383b';
			ctx.beginPath();
			ctx.arc(en.x, en.y, 2.2, 0, Math.PI * 2);
			ctx.fill();
			return;
		}
		const img = imagen(pd.dibujo);
		if (agarrado) {
			ctx.shadowColor = 'rgba(59,42,20,.35)';
			ctx.shadowBlur = 6;
			ctx.shadowOffsetY = 3;
		}
		if (img) ctx.drawImage(img, en.x - pd.ancho / 2, en.y - pd.alto / 2, pd.ancho, pd.alto);
		else {
			ctx.fillStyle = objeto.piezas.find((x) => x.id === a.pieza).color;
			ctx.fillRect(en.x - pd.ancho / 2, en.y - pd.alto / 2, pd.ancho, pd.alto);
		}
		ctx.shadowColor = 'transparent';
	});
	ctx.restore();
	if (arreglos.falta(partida, a)) {
		const c = centro(objeto.piezas.find((x) => x.id === a.pieza).cajaSuelta);
		const w = desdeObjeto(T, c.x, c.y);
		dibujo.candado(ctx, w.x, w.y, 1.2);
	}
}

const CONTORNO_PUNTA = '#8a6a45';

function festejarArreglo(objeto, c) {
	const T = transformacion(objeto);
	const w = desdeObjeto(T, c.x, c.y);
	particulas.soltar('destellos', w.x, w.y, 8);
	sonido.tocar('pieza_encastra', { volumen: 1.2 });
	sonido.vibrar(20);
	terminarGesto();
}

function alDarVuelta(objeto, estado, a, c) {
	const r = arreglos.vuelta(partida, estado, objeto, a.pieza, juego.herramienta);
	if (!r.ok) return;
	sonido.tocar(a.def.tipo === 'atornillar' ? 'destornillador_tric' : 'clic', { volumen: 1.1 });
	sonido.vibrar(8);
	if (r.listo) festejarArreglo(objeto, c);
	despuesDeCambio();
}

function alTrazar(objeto, estado, a, largo) {
	const r = arreglos.trazar(partida, estado, objeto, a.pieza, largo);
	if (!r.listo) return;
	sonido.tocar('pegamento_pomo', { volumen: 1.2 });
	terminarGesto();
	avisar(`¡Listo el pegamento! Ahora arrastrá «${objeto.piezas.find((p) => p.id === a.pieza).nombre}» a su lugar.`, 2800);
	despuesDeCambio();
}

function alApretar(objeto, estado, a, segundos, c) {
	if (juego.gesto) juego.gesto.segundos = segundos;
	const r = arreglos.apretar(estado, objeto, a.pieza, segundos);
	if (!r.listo) return;
	festejarArreglo(objeto, c);
	avisar('¡Quedó pegada!');
	despuesDeCambio();
}

// El mouse sin apretar: la garrita lo sigue (en el celular no hay)
function alPasar(p) {
	juego.mouse = p;
}

function alMover(p) {
	juego.puntero = p;
	const a = juego.arrastre;
	if (a && Math.hypot(p.x - a.inicio.x, p.y - a.inicio.y) > 8) a.movido = true;
}

function alSoltar(p) {
	juego.puntero = null;
	if (juego.gesto) terminarGesto();
	if (juego.frotando) {
		juego.frotando = false;
		levantar(juego.trazo);
		sonido.pararFrotar();
	}
	if (juego.pinza) return soltarPinza(p);
	const a = juego.arrastre;
	juego.arrastre = null;
	if (!a || juego.escena !== 'taller') return;
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const T = transformacion(objeto);
	const nombre = (id) => objeto.piezas.find((x) => x.id === id).nombre;
	if (a.repuesto) {
		const destino = arreglos.actual(estado, objeto, a.objetivo);
		const c = destino && centro(zonaDeArreglo(objeto, destino));
		const o = aObjeto(T, p);
		if (!a.movido || juego.suelta || !c || Math.hypot(o.x - c.x, o.y - c.y) > IMAN) return avisar('Arrastrala hasta la llave.');
		const r = arreglos.ponerRepuesto(partida, estado, objeto, a.objetivo);
		if (!r.ok) return r.motivo === 'candado' ? avisarFalta(r.falta) : undefined;
		festejarArreglo(objeto, c);
		avisar('Ahora girá alrededor de la llave para darle cuerda.', 2800);
		despuesDeCambio();
		return;
	}
	if (a.origen === 'bandeja') {
		// Un toque que tiembla un poco sigue siendo un toque: soltada en la bandeja, la pieza no encastra aunque su
		// lugar quede cerca (el imán alcanza la bandeja en los objetos chicos, que se ven más grandes)
		if (sobreLaBandeja(p) && a.movido && !juego.suelta) {
			if (enCasilla(p)?.pieza?.id !== a.pieza) return;
			a.movido = false;
		}
		if (!a.movido && juego.herramienta === 'mano') {
			const lugar = lugarPropio(estado, objeto, a.pieza);
			if (lugar && encastrarEn(objeto, estado, lugar) && juego.suelta === a.pieza) {
				juego.suelta = null;
				actualizarAlObjeto();
			}
			return;
		}
		if (!a.movido || juego.suelta) {
			juego.suelta = juego.suelta === a.pieza ? null : a.pieza;
			juego.avisoSuelta = false;
			olvidar();
			sonido.tocar('clic');
			actualizarAlObjeto();
			const ayuda = pinzaEnCurso(objeto, estado)?.def.ayuda;
			if (ayuda) avisarUnaVez(`ayuda-${a.pieza}`, ayuda, 3200);
			return;
		}
		const o = aObjeto(T, p);
		const lugar = lugarLibre(estado, objeto, a.pieza, o.x, o.y);
		if (lugar) encastrarEn(objeto, estado, lugar);
		return;
	}
	// Con «Desarmar», un toque manda la pieza a la bandeja; arrastrada, sale con un tirón (corto si es chica: una tecla)
	if (a.origen === 'objeto') {
		const o = aObjeto(T, p);
		const c = caja(objeto.piezas.find((x) => x.id === a.pieza).forma);
		if (a.movido && Math.hypot(o.x - a.inicioObjeto.x, o.y - a.inicioObjeto.y) < Math.min(IMAN * 0.6, Math.max(c.ancho, c.alto))) return;
		const sacada = arreglos.sacar(partida, estado, objeto, a.pieza);
		if (!sacada.ok) return sacada.motivo === 'candado' ? avisarFalta(sacada.falta) : undefined;
		sonido.tocar(objeto.sonidoSacar ?? 'pop');
		marcarTodo();
		despuesDeCambio();
		if (sacada.guardada) return avisar(`Guardamos la ${nombre(a.pieza).toLowerCase()} rota. ¡Ahora poné la nueva!`, 3000);
		const debajo = objeto.piezas.some((x) => x.manchas.some((m) => m.debajoDe === a.pieza) || x.debajoDe === a.pieza);
		const grupo = objeto.piezas.find((x) => x.id === a.pieza).grupo;
		if (grupo && juego.avisoGrupo) return;
		if (grupo) juego.avisoGrupo = true;
		if (debajo || grupo) avisar('¡Mirá lo que había abajo!');
		else if (arreglos.actual(estado, objeto, a.pieza)?.paso === 'pinzar') avisar('Para arreglarla, elegí la pinza y tocala en la bandeja.', 3000);
		else if (progresoDePieza(estado, objeto, a.pieza) < 1) avisar('Para limpiarla de cerca, elegí una herramienta y tocala en la bandeja.', 3000);
	}
}

function encastrarEn(objeto, estado, lugar) {
	const nombre = (id) => objeto.piezas.find((x) => x.id === id).nombre;
	const r = arreglos.encastrar(partida, estado, objeto, lugar);
	if (!r.ok) {
		avisoDeEncastre(r, nombre);
		return false;
	}
	juego.rebote = { pieza: lugar, t0: juego.t };
	const puesta = objeto.piezas.find((x) => x.id === lugar);
	sonido.tocar(puesta.sonidoPoner ?? puesta.sonido ?? 'clic', { volumen: 1.4 });
	sonido.vibrar(12);
	const c = centro(objeto.piezas.find((x) => x.id === lugar).forma);
	const w = desdeObjeto(transformacion(objeto), c.x, c.y);
	particulas.soltar('destellos', w.x, w.y, 6);
	marcarTodo();
	if (r.repuesto) avisar(`¡${nombre(lugar)} nueva!`);
	if (arreglos.actual(estado, objeto, lugar)?.paso === 'apretar') avisar('¡Ahora mantenela apretada un segundo!', 2600);
	despuesDeCambio();
	return true;
}

function avisoDeEncastre(r, nombre) {
	if (r.motivo === 'antes') avisar(`Primero va: ${nombre(r.antes).toLowerCase()}.`);
	else if (r.motivo === 'sucia') avisar(objetoActual().avisos?.sucia ?? 'Primero lavala y secala con el repasador.');
	else if (r.motivo === 'rota') avisar('Primero arreglala: elegí la pinza y tocala en la bandeja.');
	else if (r.motivo === 'pegamento') avisar('Primero, una línea de pegamento sobre la base.');
	else if (r.motivo === 'candado') avisarFalta(r.falta);
}

function cortarGesto() {
	if (juego.gesto) terminarGesto();
	juego.arrastre = null;
	juego.pinza = null;
	juego.puntero = null;
	juego.frotando = false;
	levantar(juego.trazo);
	sonido.pararFrotar();
}

const entrada = crearEntrada(lienzo, aMundo, { alApoyar, alMover, alSoltar, alPasar });

if (DEBUG) {
	const aPantalla = (x, y) => {
		const r = lienzo.getBoundingClientRect();
		return { x: r.left + x * vista.escala, y: r.top + y * vista.escala };
	};
	window.juego = {
		juego,
		get partida() {
			return partida;
		},
		enObjeto(x, y) {
			const T = transformacion(objetoActual());
			const w = desdeObjeto(T, x, y);
			return aPantalla(w.x, w.y);
		},
		casillas: () => casillasBandeja(objetoActual()).map((c) => ({ pieza: c.pieza.id, ...aPantalla(c.x + c.ancho / 2, c.y + c.alto / 2) })),
	};
}

function despuesDeCambio() {
	juego.guardarPendiente = true;
	actualizarApartar();
	if (revisar(partida) === 'reluciente') {
		guardarYa();
		mostrarReluciente();
		return;
	}
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const pieza = juego.suelta && objeto.piezas.find((p) => p.id === juego.suelta);
	const mojada = pieza?.manchas.find((m) => m.alFinal);
	if (mojada && aLaVista(estado, pieza, mojada) && estado.piezas[pieza.id].manchas[mojada.id].some((n) => n > 0)) {
		avisarUnaVez(`secar-${pieza.id}`, objeto.avisos?.alFinal ?? '¡Limpia! Ahora secala con el repasador.', 2600);
	} else if (pieza && progresoDePieza(estado, objeto, juego.suelta) >= 1 && !juego.avisoSuelta && !arreglos.actual(estado, objeto, pieza.id)) {
		juego.avisoSuelta = true;
		avisar(objeto.pila ? (objeto.avisos?.lista ?? '¡Limpia y seca! Volvé y ponela en la pila limpia.') : '¡Limpia! Volvé al objeto y ponela en su lugar.', 2600);
	} else if (objeto.limpiarAntes && progreso(estado, objeto) >= 1 && !sueltas(estado, objeto).length && !arreglos.arreglado(estado)) {
		avisarUnaVez('desarmar', '¡Limpio! Ahora desarmalo con «Desarmar» y arreglá cada pieza aparte.', 3200);
	} else if (progreso(estado, objeto) >= 1 && sueltas(estado, objeto).some((p) => arreglos.actual(estado, objeto, p.id))) {
		if (!juego.suelta) avisarUnaVez('arreglar-sueltas', 'Para arreglar una pieza, elegí la pinza y tocala en la bandeja.', 3000);
	} else if (progreso(estado, objeto) >= 1 && sueltas(estado, objeto).length) {
		avisar('¡Todo limpio! Falta rearmarlo: arrastrá las piezas a su lugar.', 3000);
	} else if (progreso(estado, objeto) >= 1 && !arreglos.arreglado(estado)) {
		avisarUnaVez('falta-arreglar', '¡Todo limpio! Falta arreglarlo.', 2600);
	}
}

function mejorHerramienta(mugre, tela) {
	return partida.herramientas.filter((h) => capasQueSaca(h, mugre, tela) > 0).sort((a, b) => capasQueSaca(b, mugre, tela) - capasQueSaca(a, mugre, tela))[0];
}

// Lo más barato que venden los enanitos para esa mugre
const deLaTienda = (mugre, tela) =>
	PRODUCTOS.filter((p) => p.tipo === 'herramienta' && EN_VENTA.includes(p.id) && capasQueSaca(p.id, mugre, tela) > 0).sort((a, b) => a.precio - b.precio)[0];

function frotar(dt) {
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const T = transformacion(objeto);
	const hasta = aObjeto(T, juego.puntero);
	const r = pasada(estado, objeto, juego.trazo, { herramienta: juego.herramienta, desde: juego.ultimo, hasta, ahora: performance.now(), suelta: juego.suelta });
	juego.ultimo = hasta;
	const vel = entrada.velocidad(dt);
	sonido.velocidadFrotar(vel);
	if (r.sacadas > 0) {
		const piezas = new Set(r.tocadas.map((x) => x.pieza));
		for (const id of piezas) marcarSucia(objeto, id);
		for (const tocada of r.tocadas.slice(0, 3)) {
			const w = desdeObjeto(T, tocada.x, tocada.y);
			particulas.soltarDeMugre(tocada.mugre, juego.herramienta, w.x, w.y);
		}
		sonido.vibrar(5);
		if (r.tocadas.some((t) => t.mugre === 'destenido') && juego.t - juego.ultimoBrillo > 0.3) {
			juego.ultimoBrillo = juego.t;
			sonido.tocar('brillo_color', { volumen: 0.7, variacion: 0.15 });
		}
		if (['aguaJabon', 'detergente', 'quitamanchas', 'canonEspuma', 'jabonPetalos'].includes(juego.herramienta) && juego.t - juego.ultimaBurbuja > 0.12) {
			juego.ultimaBurbuja = juego.t;
			sonido.tocar('burbuja', { volumen: 0.5, variacion: 0.2 });
		}
		for (const fin of r.terminadas) {
			const pieza = objeto.piezas.find((x) => x.id === fin.pieza);
			const c = centro(pieza.manchas.find((m) => m.id === fin.mancha).forma);
			const w = desdeObjeto(T, c.x, c.y);
			particulas.soltar('destellos', w.x, w.y, 5);
			sonido.tocar(['mojado', 'opaco'].includes(pieza.manchas.find((m) => m.id === fin.mancha).mugre) ? 'chirrido_limpio' : 'destello');
		}
		despuesDeCambio();
	} else if (r.noSirve) {
		juego.temblor = 0.3;
		if (juego.t - juego.ultimaPista > 0.5) {
			juego.ultimaPista = juego.t;
			sonido.tocar('pista', { volumen: 0.8 });
		}
		const mugre = r.noSale[0];
		if (juego.t - (juego.ultimoConsejo.get(mugre) ?? -99) > 5) {
			juego.ultimoConsejo.set(mugre, juego.t);
			const tela = objeto.piezas.find((p) => p.manchas.some((m) => m.mugre === mugre))?.tela ?? null;
			if (r.porLaTela && objeto.avisoTela) return avisarCliente(objeto.avisoTela);
			const mejor = mejorHerramienta(mugre, tela);
			const tienda = mejor ? null : deLaTienda(mugre, tela);
			const con = juego.herramienta === 'dedo' ? 'Con el dedo' : `Con ${HERRAMIENTAS[juego.herramienta].nombre.toLowerCase()}`;
			avisar(
				`${con} no sale: ${MUGRES[mugre].nombre.toLowerCase()}.` +
					(mejor ? ` Probá con ${HERRAMIENTAS[mejor].nombre.toLowerCase()}.` : tienda ? ` Los enanitos venden ${nombreDeProducto(tienda).toLowerCase()}.` : ''),
			);
		}
	}
}


// Lo que pasa al quedar reluciente: la cajita se abre y la bailarina gira; la pantalla del celular se prende
function efectoFinal(c, objeto, p, k) {
	const efecto = objeto.final?.efecto;
	if (efecto === 'cajita' && p.id === 'tapa') {
		const f = caja(p.forma);
		c.translate(f.x, f.y + f.alto);
		c.rotate(-0.5 * k);
		c.translate(-f.x, -f.y - f.alto - 26 * k);
	}
	if (efecto === 'cajita' && p.id === 'bailarina') {
		const m = centro(p.forma);
		c.translate(m.x, m.y);
		c.scale(Math.cos(juego.t * 4) || 0.01, 1);
		c.translate(-m.x, -m.y);
	}
}

function pantallaPrendida(c, p, k) {
	c.save();
	dibujo.trazarForma(c, p.forma);
	c.clip();
	const f = caja(p.forma);
	const g = c.createRadialGradient(f.x + f.ancho / 2, f.y + f.alto / 2, 4, f.x + f.ancho / 2, f.y + f.alto / 2, f.alto * 0.7);
	g.addColorStop(0, `rgba(220,245,255,${0.85 * k})`);
	g.addColorStop(1, `rgba(120,200,255,${0.45 * k})`);
	c.fillStyle = g;
	c.fillRect(f.x, f.y, f.ancho, f.alto);
	c.restore();
}

// El set de platos: la pila sucia (dibujada, según cuántas piezas quedan) y la pila limpia, que arma el juego
function dibujarPilas(c, objeto, estado, T) {
	c.save();
	c.translate(T.ox, T.oy);
	c.scale(T.s, T.s);
	const quedan = enLaPila(estado, objeto);
	const z = caja(objeto.pila.zona);
	const img = quedan.length > 1 && objeto.pila.dibujo ? imagen(`${objeto.pila.dibujo}_${objeto.pila.orden.length - quedan.length + 1}`) : null;
	if (img) {
		const alto = (z.ancho * img.height) / img.width;
		c.drawImage(img, z.x, z.y + z.alto - alto, z.ancho, alto);
	} else if (quedan.length) dibujo.pilaDeVajilla(c, objeto, quedan, z.x + z.ancho / 2, z.y + z.alto - 6, z.ancho * 0.8, { sucia: true });
	const ap = objeto.apilado;
	c.strokeStyle = 'rgba(59,42,20,.35)';
	c.lineWidth = 2;
	c.setLineDash([6, 5]);
	c.beginPath();
	c.ellipse(ap.x, ap.y - ap.ancho * 0.2, ap.ancho / 2, ap.ancho * 0.2, 0, 0, Math.PI * 2);
	c.stroke();
	c.setLineDash([]);
	dibujo.pilaDeVajilla(c, objeto, objeto.piezas.filter((p) => montada(estado, p.id)).map((p) => p.id), ap.x, ap.y, ap.ancho);
	c.fillStyle = dibujo.CONTORNO;
	c.font = '800 11px Nunito, system-ui, sans-serif';
	c.textAlign = 'center';
	if (quedan.length) c.fillText('Tocá la pila para tomar una', z.x + z.ancho / 2, z.y - 6);
	c.fillText('Pila limpia', ap.x, ap.y + 12);
	c.restore();
}

function dibujarObjeto(c, objeto, estado, T, { suelta = null, arrastrando = null } = {}) {
	if (objeto.pila && !suelta) return dibujarPilas(c, objeto, estado, T);
	c.save();
	c.translate(T.ox, T.oy);
	c.scale(T.s, T.s);
	const final = encargo()?.fase === 'reluciente' && objeto.final ? Math.min(1, Math.max(0, (juego.t - juego.tFinal - 0.3) / 0.6)) : 0;
	const abierta = final > 0 && objeto.final.efecto === 'cajita';
	const piezas = suelta
		? objeto.piezas.filter((p) => p.id === suelta)
		: objeto.piezas.filter((p) => (abierta ? montada(estado, p.id) : visible(estado, objeto, p.id)) && p.id !== arrastrando);
	if (!suelta && !arrastrando && piezas.length === objeto.piezas.length && dibujarArmado(c, objeto, estado)) {
		c.restore();
		return;
	}
	for (const p of piezas) {
		c.save();
		const r = juego.rebote;
		if (r?.pieza === p.id && juego.t - r.t0 < 0.4 && !particulas.pocoMovimiento()) {
			const k = 1 + Math.sin(((juego.t - r.t0) / 0.4) * Math.PI) * 0.08;
			const m = centro(p.forma);
			c.translate(m.x, m.y);
			c.scale(k, k);
			c.translate(-m.x, -m.y);
		}
		if (final) efectoFinal(c, objeto, p, final);
		dibujo.dibujarPieza(c, objeto, p, estado.piezas[p.id]);
		dibujarMugre(c, estado, objeto, p, Boolean(suelta));
		if (final && objeto.final.efecto === 'pantalla' && p.id === (objeto.final.pieza ?? 'pantalla')) pantallaPrendida(c, p, final);
		if (juego.festejo > 0 || encargo()?.fase === 'reluciente') dibujo.brillo(c, p, juego.t, 1);
		c.restore();
	}
	c.restore();
}

// Con todas las piezas puestas, un objeto con dibujo `entero` se ve con ese dibujo y su mugre encima. Al quedar
// reluciente, el teléfono antiguo suena y tiembla un poco.
function dibujarArmado(c, objeto, estado) {
	const reluciente = encargo()?.fase === 'reluciente';
	const desde = juego.t - juego.tFinal;
	c.save();
	if (reluciente && objeto.final?.efecto === 'ring' && desde < 1.6 && !particulas.pocoMovimiento()) {
		c.translate(objeto.ancho / 2, objeto.alto);
		c.rotate(Math.sin(juego.t * 60) * 0.015);
		c.translate(-objeto.ancho / 2 + Math.sin(juego.t * 75) * 1.2, -objeto.alto);
	}
	const dibujado = dibujo.dibujarEntero(c, objeto, objeto.piezas.some((p) => estado.piezas[p.id].rota));
	if (dibujado) {
		for (const p of objeto.piezas) {
			dibujarMugre(c, estado, objeto, p);
			if (juego.festejo > 0 || reluciente) dibujo.brillo(c, p, juego.t, 1);
		}
	}
	c.restore();
	return dibujado;
}

const iconos = new Map();
function icono(id) {
	if (!iconos.has(id)) {
		const lienzoChico = document.createElement('canvas');
		lienzoChico.width = lienzoChico.height = 96;
		dibujo.iconoHerramienta(lienzoChico, id);
		iconos.set(id, lienzoChico);
	}
	return iconos.get(id);
}

function dibujarArrastre(objeto, estado, T) {
	const a = juego.arrastre;
	if (!a?.movido || !juego.puntero || juego.suelta) return;
	if (a.repuesto) {
		ctx.drawImage(icono(a.repuesto), juego.puntero.x - 24, juego.puntero.y - 30, 48, 48);
		return;
	}
	const o = aObjeto(T, juego.puntero);
	// Desde la bandeja se ve la pieza que va a entrar en el lugar libre más cercano
	const id = (a.origen === 'bandeja' && !sobreLaBandeja(juego.puntero) && lugarLibre(estado, objeto, a.pieza, o.x, o.y)) || a.pieza;
	const pieza = objeto.piezas.find((p) => p.id === id);
	const desplazamiento = a.origen === 'objeto' ? { x: o.x - a.inicioObjeto.x, y: o.y - a.inicioObjeto.y } : { x: o.x - centro(pieza.forma).x, y: o.y - centro(pieza.forma).y };
	ctx.save();
	ctx.translate(T.ox + desplazamiento.x * T.s, T.oy + desplazamiento.y * T.s - 6);
	ctx.scale(T.s, T.s);
	ctx.shadowColor = 'rgba(59,42,20,.35)';
	ctx.shadowBlur = 12;
	ctx.shadowOffsetY = 8;
	dibujo.dibujarPieza(ctx, objeto, pieza, estado.piezas[pieza.id]);
	ctx.shadowColor = 'transparent';
	dibujarMugre(ctx, estado, objeto, pieza, true);
	ctx.restore();
}

function dibujarBandeja(objeto, estado) {
	const { bandeja } = zonas();
	ctx.save();
	ctx.fillStyle = '#e6d3b8';
	ctx.strokeStyle = dibujo.CONTORNO;
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(bandeja.x, bandeja.y, bandeja.ancho, bandeja.alto, 14);
	ctx.fill();
	ctx.stroke();
	const casillas = casillasBandeja(objeto);
	if (!casillas.length) {
		ctx.fillStyle = '#9a8468';
		ctx.font = '700 13px Nunito, system-ui, sans-serif';
		ctx.textAlign = 'center';
		const vacia = objeto.pila ? 'Bandeja: tocá la pila sucia para tomar una pieza' : quitables(objeto) ? 'Bandeja: con «Desarmar», tocá una pieza' : 'Este objeto no se desarma';
		ctx.fillText(vacia, bandeja.x + bandeja.ancho / 2, bandeja.y + bandeja.alto / 2 + 5);
	}
	for (const cas of casillas) {
		if (cas.repuesto) {
			dibujarCasillaRepuesto(cas);
			continue;
		}
		const enMano = juego.arrastre?.pieza === cas.pieza.id && juego.arrastre.movido && !juego.suelta;
		if (enMano && cas.cantidad === 1) continue;
		ctx.fillStyle = juego.suelta === cas.pieza.id ? paleta().resaltado : '#fffaf2';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(cas.x, cas.y, cas.ancho, cas.alto, 10);
		ctx.fill();
		ctx.stroke();
		const c = cajaDe(cas.pieza, estado);
		const s = Math.min((cas.ancho - 10) / c.ancho, (cas.alto - 10) / c.alto);
		ctx.save();
		ctx.translate(cas.x + cas.ancho / 2 - (c.x + c.ancho / 2) * s, cas.y + cas.alto / 2 - (c.y + c.alto / 2) * s);
		ctx.scale(s, s);
		dibujo.dibujarPieza(ctx, objeto, cas.pieza, estado.piezas[cas.pieza.id]);
		dibujarMugre(ctx, estado, objeto, cas.pieza, true);
		ctx.restore();
		const rota = arreglos.actual(estado, objeto, cas.pieza.id);
		if (rota && arreglos.falta(partida, rota)) dibujo.candado(ctx, cas.x + cas.ancho - 10, cas.y + 14, 0.8);
		const quedan = cas.cantidad - (enMano ? 1 : 0);
		if (quedan > 1) {
			ctx.fillStyle = dibujo.CONTORNO;
			ctx.font = '800 12px Nunito, system-ui, sans-serif';
			ctx.textAlign = 'right';
			ctx.fillText(`×${quedan}`, cas.x + cas.ancho - 3, cas.y + cas.alto - 4);
		}
	}
	ctx.restore();
}

function dibujarCasillaRepuesto(cas) {
	ctx.fillStyle = '#fffaf2';
	ctx.strokeStyle = dibujo.CONTORNO;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.roundRect(cas.x, cas.y, cas.ancho, cas.alto, 10);
	ctx.fill();
	ctx.stroke();
	const lado = Math.min(cas.ancho, cas.alto) - 12;
	if (!(juego.arrastre?.repuesto && juego.arrastre.movido)) ctx.drawImage(icono(cas.repuesto), cas.x + (cas.ancho - lado) / 2, cas.y + 4, lado, lado);
	if (!cas.cantidad) dibujo.candado(ctx, cas.x + cas.ancho - 10, cas.y + 14, 0.8);
	ctx.fillStyle = dibujo.CONTORNO;
	ctx.font = '800 12px Nunito, system-ui, sans-serif';
	ctx.textAlign = 'right';
	ctx.fillText(`×${cas.cantidad}`, cas.x + cas.ancho - 3, cas.y + cas.alto - 4);
}

// Las marcas de los arreglos que faltan: aro de vueltas o de segundos, la línea para el pegamento y los candados
function dibujarArreglos(objeto, estado, T) {
	for (const a of arreglos.pendientes(estado, objeto)) {
		const pieza = objeto.piezas.find((p) => p.id === a.pieza);
		if (a.paso === 'trazar' && pieza.debajoDe && montada(estado, pieza.debajoDe)) continue;
		if ((a.paso === 'apretar' || a.paso === 'sacar') && !montada(estado, a.pieza)) continue;
		if (a.paso === 'poner' && a.def.tipo !== 'dar_cuerda') continue;
		const z = zonaDeArreglo(objeto, a);
		const c = centro(z);
		const w = desdeObjeto(T, c.x, c.y);
		const r = Math.max(16, (Math.max(caja(z).ancho, caja(z).alto) / 2) * T.s + 5);
		if (arreglos.falta(partida, a)) {
			if (r > 30) dibujo.candado(ctx, w.x, w.y, 1.2);
			else dibujo.candado(ctx, w.x + r * 0.7, w.y - r * 0.7, 0.8);
			continue;
		}
		const late = particulas.pocoMovimiento() ? 0 : Math.sin(juego.t * 5) * 1.5;
		if (a.paso === 'girar') {
			const enCurso = juego.gesto?.tipo === 'girar' && juego.gesto.pieza === a.pieza ? fraccionDeVuelta(juego.gesto.giro) : 0;
			dibujo.aro(ctx, w.x, w.y, r + late, (a.estado.avance + enCurso) / a.def.vueltas);
		} else if (a.paso === 'apretar') {
			const s = juego.gesto?.tipo === 'apretar' && juego.gesto.pieza === a.pieza ? juego.gesto.segundos : 0;
			dibujo.aro(ctx, w.x, w.y, r + late, s / a.def.segundos, '#f49ac1');
		} else if (a.paso === 'trazar' || a.paso === 'poner') {
			ctx.save();
			ctx.translate(T.ox, T.oy);
			ctx.scale(T.s, T.s);
			ctx.setLineDash([4, 3]);
			ctx.strokeStyle = a.paso === 'trazar' ? '#f6c90e' : '#3fae4a';
			ctx.lineWidth = 2 / T.s;
			dibujo.trazarForma(ctx, z);
			ctx.stroke();
			ctx.restore();
		}
	}
	// La línea de pegamento que se va trazando, y la base ya pegada hasta que la pieza queda firme
	const pegada = arreglos.pendientes(estado, objeto).find((a) => a.def.tipo === 'pegar' && a.paso !== 'trazar');
	ctx.save();
	ctx.translate(T.ox, T.oy);
	ctx.scale(T.s, T.s);
	ctx.fillStyle = 'rgba(255,250,220,.9)';
	ctx.strokeStyle = 'rgba(200,170,60,.8)';
	if (pegada && !montada(estado, pegada.pieza)) {
		const f = caja(pegada.def.zona);
		ctx.beginPath();
		ctx.roundRect(f.x + 4, f.y + f.alto / 2 - 2, f.ancho - 8, 4, 2);
		ctx.fill();
		ctx.stroke();
	} else if (juego.gesto?.tipo === 'trazar') {
		for (const [x, y] of juego.gesto.linea.puntos) {
			ctx.beginPath();
			ctx.arc(x, y, 2.4, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	ctx.restore();
}

function dibujarTaller() {
	const objeto = objetoActual();
	const estado = encargo().limpieza;
	const A = vista.alto;
	const z = zonas();
	dibujo.fondoTaller(ctx, vista.ancho, A, juego.t);
	const T = transformacion(objeto);
	const pieza = juego.suelta ? objeto.piezas.find((p) => p.id === juego.suelta) : null;
	const base = pieza ? cajaDe(pieza, estado) : { x: 0, y: 0, ancho: objeto.ancho, alto: objeto.alto };
	const medio = desdeObjeto(T, base.x + base.ancho / 2, base.y + base.alto / 2);
	dibujo.banco(ctx, medio.x, medio.y, Math.max(z.trabajo.ancho * 1.2, base.ancho * T.s * 1.25), base.alto * T.s * 1.45);
	dibujarObjeto(ctx, objeto, estado, T, { suelta: juego.suelta, arrastrando: juego.arrastre?.origen === 'objeto' && juego.arrastre.movido ? juego.arrastre.pieza : null });
	if (!juego.suelta && encargo().fase === 'limpiando') dibujarArreglos(objeto, estado, T);
	if (juego.suelta && encargo().fase === 'limpiando') dibujarPedazos(objeto, estado, T);
	ctx.fillStyle = dibujo.CONTORNO;
	ctx.font = letra('texto', 15, 800);
	ctx.textAlign = 'left';
	ctx.fillText(`${objeto.nombre}${pieza ? ` · ${pieza.nombre.toLowerCase()}` : ''}`, 16, z.hud + 22);
	ctx.font = letra('texto', 13, 700);
	ctx.fillStyle = paleta().suave;
	ctx.fillText(`de ${nombreCliente(encargo().cliente)}`, 16, z.hud + 40);
	dibujo.frasco(ctx, z.frasco.x, z.frasco.y, z.frasco.ancho, z.frasco.alto, arreglos.avanceTotal(estado, objeto), juego.t, burbujasFrasco);
	dibujarBandeja(objeto, estado);
	dibujarArrastre(objeto, estado, T);
	dibujarGarrita(z);
	particulas.dibujar(ctx);
}

// La garrita va donde está el dedo, o el mouse aunque no apriete; si no, espera al costado, arriba de la bandeja.
// Sostiene la herramienta elegida; mientras arrastra una pieza, la pieza.
function dibujarGarrita(z) {
	const limpiando = encargo().fase === 'limpiando';
	const reposo = { x: z.bandeja.x + z.bandeja.ancho - 22, y: z.bandeja.y - 80 };
	const destino = (limpiando && (juego.puntero ?? juego.mouse)) || reposo;
	const dt = Math.min(0.1, juego.t - (juego.tGarrita ?? juego.t));
	juego.tGarrita = juego.t;
	juego.posGarrita ??= { ...reposo };
	const k = particulas.pocoMovimiento() || juego.arrastre ? 1 : 1 - Math.exp(-dt * GARRITA.seguimiento);
	juego.posGarrita.x += (destino.x - juego.posGarrita.x) * k;
	juego.posGarrita.y += (destino.y - juego.posGarrita.y) * k;
	const { x, y } = juego.posGarrita;
	const frota = Boolean((juego.frotando || juego.pinza) && juego.puntero) && !particulas.pocoMovimiento();
	const conHerramienta = limpiando && !juego.arrastre && juego.herramienta !== 'dedo' && juego.herramienta !== 'mano';
	const temblor = particulas.pocoMovimiento() ? 0 : juego.temblor / 0.3;
	if (conHerramienta) dibujo.herramienta(ctx, juego.herramienta, x, y, 1, juego.t, { frota, temblor, sinPatita: true });
	if (!dibujo.garrita(ctx, x, y, juego.t, { frota, sosteniendo: conHerramienta }) && limpiando && !juego.arrastre)
		dibujo.herramienta(ctx, juego.herramienta, x, y, 1, juego.t, { frota, temblor });
}

// Acostado, el frente y el mostrador se dibujan como parados, en una columna a la izquierda (los costados quedan
// lilas, como en la compu; a la derecha, los carteles)
function enColumna(escena) {
	if (!vista.acostado) return escena(vista.alto);
	const k = vista.alto / LIENZO.altoColumna;
	ctx.save();
	ctx.translate(Math.max(0, vista.ancho * LIENZO.centroColumna - (LIENZO.ancho * k) / 2), 0);
	ctx.scale(k, k);
	ctx.beginPath();
	ctx.rect(0, 0, LIENZO.ancho, LIENZO.altoColumna);
	ctx.clip();
	escena(LIENZO.altoColumna);
	ctx.restore();
}

function escenaMostrador(A) {
	const piso = A * 0.5;
	const adentro = dibujo.fondoAdentro(ctx, LIENZO.ancho, A, piso);
	if (!adentro) {
		dibujo.fondoTaller(ctx, LIENZO.ancho, A, juego.t);
		dibujo.keimy(ctx, 96, piso + 36, 150, juego.t, juego.llegada >= 1 ? 'saluda' : 'quieto');
		dibujo.mostrador(ctx, 250, piso);
	}
	// Cobrado, el cliente se va con su objeto
	const salida = juego.escena === 'cobro' ? Math.min(1, Math.max(0, juego.t - juego.cobro.inicio - juego.cobro.piedras.length * 0.22 - 1.6)) : 0;
	const cx = 290 + (1 - juego.llegada) * 120 + salida * 120;
	const quien = dibujo.cliente(ctx, encargo()?.cliente ?? juego.cobro?.cliente, cx, piso + 90, 170, juego.t);
	const objeto = objetoPorId(encargo()?.objeto ?? juego.cobro?.objeto);
	// La vajilla llega en las manos del cliente, en la pila sucia, y se va en la pila limpia
	if (objeto?.pila) {
		const manos = { x: quien.x + quien.ancho * (CLIENTES[quien.id]?.manos?.x ?? -0.04), y: quien.y - quien.alto * (CLIENTES[quien.id]?.manos?.y ?? 0.22) };
		const bandeja = juego.escena === 'cobro' && objeto.entero ? imagen(objeto.entero) : null;
		if (bandeja) ctx.drawImage(bandeja, manos.x - 60, manos.y - (120 * bandeja.height) / bandeja.width, 120, (120 * bandeja.height) / bandeja.width);
		else if (juego.escena === 'cobro') dibujo.pilaDeVajilla(ctx, objeto, objeto.piezas.map((p) => p.id), manos.x, manos.y, 92);
		else {
			const img = objeto.pila.dibujo ? imagen(`${objeto.pila.dibujo}_1`) : null;
			if (img) ctx.drawImage(img, manos.x - 55, manos.y - (110 * img.height) / img.width, 110, (110 * img.height) / img.width);
			else dibujo.pilaDeVajilla(ctx, objeto, objeto.pila.orden, manos.x, manos.y, 92, { sucia: true });
		}
	} else if (objeto?.piezas) {
		const s = Math.min(110 / objeto.ancho, 80 / objeto.alto);
		const T = { s, ox: (adentro ? ADENTRO.objeto : 150) - (objeto.ancho * s) / 2 + salida * 180, oy: piso - objeto.alto * s + 4 };
		if (juego.escena === 'cobro') {
			ctx.save();
			ctx.translate(T.ox, T.oy);
			ctx.scale(s, s);
			const entero = dibujo.dibujarEntero(ctx, objeto);
			for (const p of objeto.piezas) {
				if (!entero) dibujo.dibujarPieza(ctx, objeto, p);
				dibujo.brillo(ctx, p, juego.t, 1);
			}
			ctx.restore();
		} else if (juego.llegada >= 1 && encargo()) dibujarObjeto(ctx, objeto, encargo().limpieza, T);
	}
}

function dibujarInicio(A) {
	const frente = dibujo.frenteTienda(ctx, LIENZO.ancho, A, juego.t);
	const { puerta, piso } = frente;
	ctx.save();
	ctx.beginPath();
	ctx.rect(puerta.x, puerta.y, puerta.ancho, puerta.alto);
	ctx.clip();
	if (!dibujo.adentroPorLaPuerta(ctx, puerta)) {
		ctx.fillStyle = paleta().crema;
		ctx.fillRect(puerta.x, puerta.y, puerta.ancho, puerta.alto);
		ctx.fillStyle = '#c99a6b';
		ctx.fillRect(puerta.x, piso - 40, puerta.ancho, 40);
		dibujo.keimy(ctx, puerta.x + puerta.ancho / 2, piso - 8, Math.min(130, puerta.alto * 0.62), juego.t, juego.persiana >= 1 ? 'saluda' : 'quieto');
	}
	ctx.restore();
	dibujo.persiana(ctx, puerta, juego.persiana, frente.tapa);
	if (frente.cartel) dibujo.cartelDelFrente(ctx, frente.cartel);
}

function dibujar() {
	ctx.setTransform(vista.dpr * vista.escala, 0, 0, vista.dpr * vista.escala, 0, 0);
	ctx.clearRect(0, 0, vista.ancho, vista.alto);
	if (juego.escena === 'inicio') enColumna(dibujarInicio);
	else if (juego.escena === 'cliente' || juego.escena === 'cobro') enColumna(escenaMostrador);
	else if (juego.escena === 'taller') dibujarTaller();
	// En el taller, el cursor es la garrita
	const cursor = juego.escena === 'taller' && encargo()?.fase === 'limpiando' ? 'none' : '';
	if (lienzo.style.cursor !== cursor) lienzo.style.cursor = cursor;
	if (juego.escena !== 'taller') particulas.dibujar(ctx);
}


function avanzarCobro() {
	const c = juego.cobro;
	if (!c) return;
	while (c.entregadas < c.piedras.length && juego.t - c.inicio > 0.5 + c.entregadas * 0.22) {
		const color = PIEDRAS.find((x) => x.id === c.piedras[c.entregadas]);
		const span = document.createElement('span');
		span.style.background = color.css;
		$('cobro-piedras').append(span);
		c.entregadas++;
		juego.piedrasMostradas++;
		actualizarHud();
		$('piedras').classList.remove('festeja');
		void $('piedras').offsetWidth;
		$('piedras').classList.add('festeja');
		sonido.tocar('piedra', { variacion: 0.12 });
		particulas.soltar('destellos', 40, zonas().hud - 20, 2, color.css);
	}
}

let guardadoHace = 0;
function avanzar(dt) {
	juego.t += dt;
	juego.temblor = Math.max(0, juego.temblor - dt);
	juego.festejo = Math.max(0, juego.festejo - dt * 0.4);
	if (juego.abriendo && juego.persiana < 1) {
		juego.persiana = Math.min(1, juego.persiana + dt / 1.4);
		if (juego.persiana >= 1)
			setTimeout(() => {
				juego.abriendo = false;
				continuar();
			}, 600);
	}
	if (juego.escena === 'cliente' && juego.llegada < 1) {
		juego.llegada = Math.min(1, juego.llegada + dt / 0.9);
		if (juego.llegada >= 1) mostrar('p-cliente');
	}
	if (juego.escena === 'cobro') avanzarCobro();
	if (juego.escena === 'taller' && juego.frotando && juego.puntero && encargo()?.fase === 'limpiando') frotar(dt);
	if (juego.escena === 'taller') entrada.seguir();
	particulas.avanzar(dt);
	if (performance.now() > avisoHasta) $('aviso').hidden = true;
	guardadoHace += dt;
	if (juego.guardarPendiente && guardadoHace > 1.5) {
		guardadoHace = 0;
		guardarYa();
	}
}

// Sin pasos fijos (no hay ranking que repita la partida): avanza una vez por cuadro
const bucle = crearBucle({ maxDt: 0.05, actualizar: avanzar, dibujar });

$('b-jugar').addEventListener('click', abrirTaller);
$('b-manos').addEventListener('click', () => {
	juego.disculpas = [];
	irATaller();
});
$('b-otro').addEventListener('click', () => {
	const objeto = disculparse(partida);
	if (!objeto) return;
	juego.disculpas.push(objeto);
	sonido.tocar('clic');
	siguienteCliente();
});
$('b-entregar').addEventListener('click', irACobro);
$('b-perfumar').addEventListener('click', () => {
	if (!perfumar(partida)) return;
	guardarYa();
	$('b-perfumar').hidden = true;
	sonido.tocar('burbuja', { variacion: 0.3 });
	const T = transformacion(objetoActual());
	const o = objetoActual();
	for (let i = 0; i < 8; i++) {
		const p = desdeObjeto(T, Math.random() * o.ancho, Math.random() * o.alto);
		particulas.soltar('burbujas', p.x, p.y, 2);
	}
	avisar('¡Qué rico olor! +1 piedra');
});
$('b-siguiente').addEventListener('click', siguienteCliente);
$('b-apartar').addEventListener('click', () => {
	if (!apartar(partida)) return;
	cortarGesto();
	sonido.tocar('pieza');
	guardarYa();
	siguienteCliente();
	avisar('Lo guardamos para después: vuelve cuando tengas lo que falta.', 3000);
});
$('b-cobro-tienda').addEventListener('click', () => abrirPanel('p-tienda'));
$('b-inicio-tienda').addEventListener('click', () => abrirPanel('p-tienda'));
$('b-estanteria').addEventListener('click', () => ($('p-estanteria').hidden ? abrirPanel('p-estanteria') : cerrarPanel()));
$('b-tienda-volver').addEventListener('click', cerrarPanel);
$('b-estanteria-volver').addEventListener('click', cerrarPanel);
$('b-tienda').addEventListener('click', () => (juego.panel === 'p-tienda' ? cerrarPanel() : abrirPanel('p-tienda')));
$('b-al-objeto').addEventListener('click', () => {
	juego.suelta = null;
	juego.avisoSuelta = false;
	olvidar();
	sonido.tocar('clic');
	actualizarAlObjeto();
});
$('b-efectos').addEventListener('click', () => {
	partida.sonido.efectos = !partida.sonido.efectos;
	sonido.configurar(partida.sonido);
	sonido.activar();
	guardarYa();
	actualizarHud();
});
$('b-musica').addEventListener('click', () => {
	partida.sonido.musica = !partida.sonido.musica;
	sonido.activar();
	sonido.configurar(partida.sonido);
	guardarYa();
	actualizarHud();
});

window.addEventListener('keydown', (e) => {
	if (e.code === 'Space' && juego.escena === 'inicio' && !$('p-inicio').hidden) {
		e.preventDefault();
		abrirTaller();
	}
	if (!DEBUG) return;
	if (e.key === 'l' && encargo()?.fase === 'limpiando') {
		limpiarTodo(encargo().limpieza);
		for (const p of Object.values(encargo().limpieza.piezas)) Object.assign(p, { montada: true, arreglos: [], rota: false }, 'enPila' in p ? { enPila: false } : {});
		marcarTodo();
		despuesDeCambio();
	}
	if (e.key === 'p') {
		sumarPiedras(partida, Array.from({ length: 50 }, (_, i) => PIEDRAS[i % PIEDRAS.length].id));
		juego.piedrasMostradas = partida.piedras.total;
		guardarYa();
		actualizarHud();
	}
});

alOcultar(
	() => {
		entrada.cancelar();
		cortarGesto();
		sonido.pausarTodo();
		guardarYa();
	},
	() => sonido.seguirTodo(),
);
window.addEventListener('pagehide', guardarYa);

alCargar((url) => url.endsWith('_mugre.webp') && marcarTodo());
// Los íconos de los botones se pintan una vez: si llega el dibujo de una herramienta, se vuelven a armar
alCargar((url) => {
	if (!url.includes('/herramientas/')) return;
	if (!$('herramientas').hidden) armarBarra();
	if (juego.panel === 'p-tienda') armarTienda();
});

try {
	await cargarRecursos();
	redimensionar();
	actualizarHud();
	$('hud').hidden = false;
	irAInicio();
	bucle.arrancar();
} catch (err) {
	mostrar('p-error');
	$('error-detalle').textContent = err.message;
}

