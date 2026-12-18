import { LIENZO, HERRAMIENTAS, MUGRES, PIEDRAS, ETAPAS, IMAN, GARRAS, ADENTRO, ESTANTERIA, EN_VENTA, PRODUCTOS } from './config.js';
import { CLIENTES, OBJETOS, objetoPorId } from './catalogo.js';
import { pasada, nuevoTrazo, levantar, progreso, progresoDePieza, capasQueSaca, limpiarTodo, aLaVista } from './limpieza.js';
import { piezaEn, puedeSacar, sueltas, quitables, visible, lugarLibre, montada, enLaPila, tomarDeLaPila } from './piezas.js';
import * as arreglos from './arreglos.js';
import { fraccionDeVuelta } from './gestos.js';
import { nuevoEncargo, empezarLimpieza, revisar, perfumar, entregar, productoQueFalta, apartar, puedeApartar } from './partida.js';
import { vidriera, comprar, sumarPiedras, nombreDeProducto } from './tienda.js';
import { cargar, guardar } from './guardado.js';
import * as sonido from './sonido.js';
import * as particulas from './particulas.js';
import { dibujarMugre, marcarSucia, marcarTodo, olvidar } from './mugre.js';
import * as dibujo from './dibujo.js';
import { crearEntrada } from './entrada.js';
import { caja, centro, contiene } from './formas.js';
import { cargarRecursos } from './recursos.js';
import { alCargar, imagen } from './imagenes.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id) => document.getElementById(id);
const PANTALLAS = ['p-cargando', 'p-inicio', 'p-cliente', 'p-reluciente', 'p-cobro', 'p-tienda', 'p-estanteria', 'p-error'];
const ORDEN_HERRAMIENTAS = Object.keys(HERRAMIENTAS);

const lienzo = $('lienzo');
const ctx = lienzo.getContext('2d');
const vista = { escala: 1, dpr: 1, alto: 640 };

function redimensionar() {
	const r = lienzo.getBoundingClientRect();
	vista.dpr = Math.min(window.devicePixelRatio || 1, 2);
	vista.escala = r.width / LIENZO.ancho || 1;
	vista.alto = r.height / vista.escala;
	lienzo.width = Math.round(r.width * vista.dpr);
	lienzo.height = Math.round(r.height * vista.dpr);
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
	for (const p of PANTALLAS) $(p).hidden = p !== id;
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
	const barra = ($('herramientas').offsetHeight + 18) / vista.escala;
	const bandeja = { x: 12, y: A - barra - 80, ancho: 336, alto: 70 };
	const frasco = { x: LIENZO.ancho - 54, y: hud + 4, ancho: 40, alto: 64 };
	const trabajo = { x: 20, y: hud + 74, ancho: 320, alto: bandeja.y - hud - 86 };
	return { hud, bandeja, frasco, trabajo };
}

function transformacion(objeto) {
	const { trabajo } = zonas();
	if (juego.suelta) {
		const c = caja(objeto.piezas.find((p) => p.id === juego.suelta).forma);
		const s = Math.min((trabajo.ancho * 0.85) / c.ancho, (trabajo.alto * 0.8) / c.alto, 3.2);
		return { s, ox: trabajo.x + trabajo.ancho / 2 - (c.x + c.ancho / 2) * s, oy: trabajo.y + trabajo.alto / 2 - (c.y + c.alto / 2) * s };
	}
	const s = Math.min((trabajo.ancho * 0.92) / objeto.ancho, (trabajo.alto * 0.82) / objeto.alto, 2);
	return { s, ox: LIENZO.ancho / 2 - (objeto.ancho * s) / 2, oy: trabajo.y + trabajo.alto * 0.46 - (objeto.alto * s) / 2 };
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
	const pedidas = new Set(objeto ? objeto.piezas.flatMap((p) => (p.arreglos ?? []).map((a) => a.herramienta)) : []);
	const lista = ORDEN_HERRAMIENTAS.filter((h) => partida.herramientas.includes(h) && (!HERRAMIENTAS[h].arreglo || pedidas.has(h)));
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
	if (id === 'mano') avisar(juego.suelta ? 'Volvé al objeto para desarmarlo.' : 'Arrastrá una pieza a la bandeja.');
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
	if (!boton.hidden) boton.style.top = `${(zonas().bandeja.y - 52) * vista.escala}px`;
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
		particulas.soltar('destellos', p.x, p.y, 2, i % 2 ? '#fff6c4' : '#ffffff');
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

// Si vuelve un encargo guardado, ya empezado, va directo al taller
function siguienteCliente() {
	const e = nuevoEncargo(partida);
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
	for (const p of objeto.piezas) dibujo.dibujarPieza(c, objeto, p);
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
	if (!juego.suelta && objeto.pila && contiene(objeto.pila.zona, o.x, o.y)) return tomarPieza(objeto, estado);
	if (!juego.suelta && empezarArreglo(objeto, estado, T, o)) return;
	if (juego.herramienta === 'mano') {
		if (juego.suelta) return avisar('Volvé al objeto para desarmarlo.');
		const pieza = piezaEn(estado, objeto, o.x, o.y);
		if (!pieza) return;
		if (!puedeSacar(estado, objeto, pieza.id).ok) return avisar(`${pieza.nombre}: esa parte no se saca.`);
		const rota = arreglos.actual(estado, objeto, pieza.id);
		const falta = rota?.paso === 'sacar' && arreglos.falta(partida, rota);
		if (falta) return avisarFalta(falta);
		juego.arrastre = { pieza: pieza.id, origen: 'objeto', inicio: p, inicioObjeto: o, movido: false };
		sonido.tocar('pieza', { volumen: 0.6 });
		return;
	}
	if (HERRAMIENTAS[juego.herramienta]?.arreglo) {
		const pendientes = arreglos.pendientes(estado, objeto).filter((a) => a.def.herramienta === juego.herramienta);
		return avisar(pendientes.length ? (juego.herramienta === 'pegamento' ? 'El pegamento va en la base, donde se apoya lo despegado.' : 'Apoyalo en un tornillo flojo.') : 'Acá no hay nada para arreglar con eso.');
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
	avisarUnaVez('pila', 'Lavala, secala con el repasador y ponela en la pila limpia.', 3200);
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
		if (!a.movido || juego.suelta) {
			juego.suelta = juego.suelta === a.pieza ? null : a.pieza;
			juego.avisoSuelta = false;
			olvidar();
			sonido.tocar('clic');
			actualizarAlObjeto();
			return;
		}
		const o = aObjeto(T, p);
		const lugar = lugarLibre(estado, objeto, a.pieza, o.x, o.y);
		if (!lugar) return;
		const c = centro(objeto.piezas.find((x) => x.id === lugar).forma);
		const r = arreglos.encastrar(partida, estado, objeto, lugar);
		if (!r.ok) return avisoDeEncastre(r, nombre);
		juego.rebote = { pieza: lugar, t0: juego.t };
		sonido.tocar(objeto.piezas.find((x) => x.id === lugar).sonido ?? 'clic', { volumen: 1.4 });
		sonido.vibrar(12);
		const w = desdeObjeto(T, c.x, c.y);
		particulas.soltar('destellos', w.x, w.y, 6);
		marcarTodo();
		if (r.repuesto) avisar(`¡${nombre(lugar)} nueva!`);
		if (arreglos.actual(estado, objeto, lugar)?.paso === 'apretar') avisar('¡Ahora mantenela apretada un segundo!', 2600);
		despuesDeCambio();
		return;
	}
	if (a.origen === 'objeto' && a.movido) {
		const o = aObjeto(T, p);
		// Una pieza chica (una tecla) sale con un tirón corto
		const c = caja(objeto.piezas.find((x) => x.id === a.pieza).forma);
		if (Math.hypot(o.x - a.inicioObjeto.x, o.y - a.inicioObjeto.y) < Math.min(IMAN * 0.6, Math.max(c.ancho, c.alto))) return;
		const sacada = arreglos.sacar(partida, estado, objeto, a.pieza);
		if (!sacada.ok) return sacada.motivo === 'candado' ? avisarFalta(sacada.falta) : undefined;
		sonido.tocar('pop');
		marcarTodo();
		despuesDeCambio();
		if (sacada.guardada) return avisar(`Guardamos la ${nombre(a.pieza).toLowerCase()} rota. ¡Ahora poné la nueva!`, 3000);
		const debajo = objeto.piezas.some((x) => x.manchas.some((m) => m.debajoDe === a.pieza) || x.debajoDe === a.pieza);
		const grupo = objeto.piezas.find((x) => x.id === a.pieza).grupo;
		if (grupo && juego.avisoGrupo) return;
		if (grupo) juego.avisoGrupo = true;
		if (debajo || grupo) avisar('¡Mirá lo que había abajo!');
		else avisar('Tocala en la bandeja para limpiarla de cerca.');
	}
}

function avisoDeEncastre(r, nombre) {
	if (r.motivo === 'antes') avisar(`Primero va: ${nombre(r.antes).toLowerCase()}.`);
	else if (r.motivo === 'sucia') avisar('Primero lavala y secala con el repasador.');
	else if (r.motivo === 'pegamento') avisar('Primero, una línea de pegamento sobre la base.');
	else if (r.motivo === 'candado') avisarFalta(r.falta);
}

function cortarGesto() {
	if (juego.gesto) terminarGesto();
	juego.arrastre = null;
	juego.puntero = null;
	juego.frotando = false;
	levantar(juego.trazo);
	sonido.pararFrotar();
}

const entrada = crearEntrada(lienzo, aMundo, { alApoyar, alMover, alSoltar });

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
		avisarUnaVez(`secar-${pieza.id}`, '¡Limpia! Ahora secala con el repasador.', 2600);
	} else if (pieza && progresoDePieza(estado, objeto, juego.suelta) >= 1 && !juego.avisoSuelta) {
		juego.avisoSuelta = true;
		avisar(objeto.pila ? '¡Limpia y seca! Volvé y ponela en la pila limpia.' : '¡Limpia! Volvé al objeto y ponela en su lugar.', 2600);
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
			sonido.tocar(pieza.manchas.find((m) => m.id === fin.mancha).mugre === 'mojado' ? 'chirrido_limpio' : 'destello');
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
	const img = quedan.length > 1 ? imagen(`${objeto.pila.dibujo}_${objeto.pila.orden.length - quedan.length + 1}`) : null;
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
	const id = (a.origen === 'bandeja' && lugarLibre(estado, objeto, a.pieza, o.x, o.y)) || a.pieza;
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
		const vacia = objeto.pila ? 'Bandeja: tocá la pila sucia para tomar una pieza' : quitables(objeto) ? 'Bandeja: con «Desarmar», arrastrá piezas acá' : 'Este objeto no se desarma';
		ctx.fillText(vacia, bandeja.x + bandeja.ancho / 2, bandeja.y + bandeja.alto / 2 + 5);
	}
	for (const cas of casillas) {
		if (cas.repuesto) {
			dibujarCasillaRepuesto(cas);
			continue;
		}
		const enMano = juego.arrastre?.pieza === cas.pieza.id && juego.arrastre.movido && !juego.suelta;
		if (enMano && cas.cantidad === 1) continue;
		ctx.fillStyle = juego.suelta === cas.pieza.id ? '#fff3c4' : '#fffaf2';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(cas.x, cas.y, cas.ancho, cas.alto, 10);
		ctx.fill();
		ctx.stroke();
		const c = caja(cas.pieza.forma);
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
	dibujo.fondoTaller(ctx, LIENZO.ancho, A, juego.t);
	const T = transformacion(objeto);
	const pieza = juego.suelta ? objeto.piezas.find((p) => p.id === juego.suelta) : null;
	const base = pieza ? caja(pieza.forma) : { x: 0, y: 0, ancho: objeto.ancho, alto: objeto.alto };
	const garra = desdeObjeto(T, base.x + base.ancho * 0.12, base.y + base.alto);
	const medio = desdeObjeto(T, base.x + base.ancho / 2, base.y + base.alto / 2);
	dibujo.banco(ctx, medio.x, medio.y, Math.max(LIENZO.ancho * 1.06, base.ancho * T.s * 1.25), base.alto * T.s * 1.45);
	dibujarObjeto(ctx, objeto, estado, T, { suelta: juego.suelta, arrastrando: juego.arrastre?.origen === 'objeto' && juego.arrastre.movido ? juego.arrastre.pieza : null });
	if (!juego.suelta && encargo().fase === 'limpiando') dibujarArreglos(objeto, estado, T);
	const frotaAhora = Boolean(juego.frotando && juego.puntero);
	const anchoGarras = LIENZO.ancho * GARRAS.ancho;
	const reposo = dibujo.garrasEnReposo(anchoGarras, z.bandeja.y + 24);
	reposo.x += (LIENZO.ancho - anchoGarras) / 2;
	const destino = frotaAhora ? juego.puntero : reposo;
	const dt = Math.min(0.1, juego.t - (juego.tGarras ?? juego.t));
	juego.tGarras = juego.t;
	juego.posGarras ??= { ...reposo };
	const k = particulas.pocoMovimiento() ? 1 : 1 - Math.exp(-dt * GARRAS.seguimiento);
	juego.posGarras.x += (destino.x - juego.posGarras.x) * k;
	juego.posGarras.y += (destino.y - juego.posGarras.y) * k;
	const conGarras = dibujo.garras(ctx, anchoGarras, juego.posGarras.x, juego.posGarras.y, z.bandeja.y + 24, juego.t, frotaAhora && !particulas.pocoMovimiento());
	if (!conGarras) dibujo.garraIzquierda(ctx, garra.x, garra.y, 0.8);
	ctx.fillStyle = dibujo.CONTORNO;
	ctx.font = '800 15px Nunito, system-ui, sans-serif';
	ctx.textAlign = 'left';
	ctx.fillText(`${objeto.nombre}${pieza ? ` · ${pieza.nombre.toLowerCase()}` : ''}`, 16, z.hud + 22);
	ctx.font = '700 13px Nunito, system-ui, sans-serif';
	ctx.fillStyle = '#6b5a44';
	ctx.fillText(`de ${nombreCliente(encargo().cliente)}`, 16, z.hud + 40);
	dibujo.frasco(ctx, z.frasco.x, z.frasco.y, z.frasco.ancho, z.frasco.alto, arreglos.avanceTotal(estado, objeto), juego.t, burbujasFrasco);
	dibujarBandeja(objeto, estado);
	dibujarArrastre(objeto, estado, T);
	if (encargo().fase === 'limpiando' && !juego.arrastre) {
		const frota = juego.frotando && juego.puntero;
		const punto = frota ? juego.puntero : { x: LIENZO.ancho - 52, y: z.bandeja.y - 62 };
		dibujo.herramienta(ctx, juego.herramienta, punto.x, punto.y, 1, juego.t, { frota: Boolean(frota), temblor: particulas.pocoMovimiento() ? 0 : juego.temblor / 0.3, sinPatita: conGarras });
	}
	particulas.dibujar(ctx);
}

function escenaMostrador() {
	const A = vista.alto;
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
		if (juego.escena === 'cobro') dibujo.pilaDeVajilla(ctx, objeto, objeto.piezas.map((p) => p.id), manos.x, manos.y, 92);
		else {
			const img = imagen(`${objeto.pila.dibujo}_1`);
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
			for (const p of objeto.piezas) {
				dibujo.dibujarPieza(ctx, objeto, p);
				dibujo.brillo(ctx, p, juego.t, 1);
			}
			ctx.restore();
		} else if (juego.llegada >= 1 && encargo()) dibujarObjeto(ctx, objeto, encargo().limpieza, T);
	}
}

function dibujarInicio() {
	const A = vista.alto;
	const frente = dibujo.frenteTienda(ctx, LIENZO.ancho, A, juego.t);
	const { puerta, piso } = frente;
	ctx.save();
	ctx.beginPath();
	ctx.rect(puerta.x, puerta.y, puerta.ancho, puerta.alto);
	ctx.clip();
	if (!dibujo.adentroPorLaPuerta(ctx, puerta)) {
		ctx.fillStyle = '#f6eee2';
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
	ctx.clearRect(0, 0, LIENZO.ancho, vista.alto);
	if (juego.escena === 'inicio') dibujarInicio();
	else if (juego.escena === 'cliente' || juego.escena === 'cobro') escenaMostrador();
	else if (juego.escena === 'taller') dibujarTaller();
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

let antes = performance.now();
let guardadoHace = 0;
function cuadro(ahora) {
	const dt = Math.min(0.05, (ahora - antes) / 1000);
	antes = ahora;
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
	dibujar();
	requestAnimationFrame(cuadro);
}


$('b-jugar').addEventListener('click', abrirTaller);
$('b-manos').addEventListener('click', irATaller);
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

document.addEventListener('visibilitychange', () => {
	if (document.hidden) {
		entrada.cancelar();
		cortarGesto();
		sonido.pausarTodo();
		guardarYa();
	} else sonido.seguirTodo();
});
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
	requestAnimationFrame(cuadro);
} catch (err) {
	mostrar('p-error');
	$('error-detalle').textContent = err.message;
}

