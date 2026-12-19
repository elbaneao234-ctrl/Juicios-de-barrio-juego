/* ==========================================================================
   ui.js — Manipulación del DOM                   (responsable: LÓGICA)
   Máquina de escribir, personajes, modal de pruebas, pantallas y efectos.
   No conoce las reglas del juego: main.js le pasa "handlers" y el motor
   le llama para mostrar cosas.
   ========================================================================== */

import * as Audio from './audio.js';

/* ---------- Ajustes (tocables por el equipo de arte) ---------- */
const USAR_IMAGENES = true;       // true: busca assets/img/<sprite>.png y, si no existe, usa el placeholder
const RUTA_IMG = 'assets/img/';
const MS_POR_LETRA = 28;          // velocidad de la máquina de escribir
// Duración de cada efecto en ms. Mantener sincronizado con css/efectos.css
const DURACION = { objecion: 1300, protesto: 1300, tomaya: 1500, flash: 500, temblor: 500, zoom: 1200 };

// Colores de los placeholders por personaje (la parte antes de "_" del sprite)
const PALETAS = {
  juez:    { ropa: '#1d1d2b', pelo: '#e8e8e8', extra: 'peluca' },
  fiscal:  { ropa: '#6b2d8e', pelo: '#2b2b2b', extra: 'corbata' },
  testigo: { ropa: '#e0763a', pelo: '#6b4423', extra: 'ninguno' },
  defensa: { ropa: '#2b7bff', pelo: '#3b2a1d', extra: 'corbata' },
  paco:    { ropa: '#f0f0f0', pelo: '#1c1c1c', extra: 'gorra' },
};

/* ---------- Estado interno ---------- */
let el = {};
let handlers = {};
let escenaActual = null;
let spriteActual = null;
let pruebas = [];
let pruebaSel = null;
let idEscritura = 0;              // identifica la escritura en curso (para cancelarla)
let escribiendo = false;
let saltar = false;               // true: completar el texto de golpe
let promesaEscritura = Promise.resolve();

const $ = id => document.getElementById(id);
const esperar = ms => new Promise(r => setTimeout(r, ms));

/* ==========================================================================
   Inicialización
   ========================================================================== */
export function init(h) {
  handlers = h;
  for (const id of ['juzgado', 'escenario', 'personaje', 'nombre', 'texto', 'indicador', 'dialogo', 'aviso',
    'barra-relleno', 'cred-texto', 'titulo-caso', 'insignia-testimonio', 'flash', 'cartel',
    'pantalla-inicio', 'inicio-titulo', 'inicio-msg', 'btn-empezar',
    'pantalla-fin', 'fin-titulo', 'fin-texto', 'btn-reiniciar-fin', 'btn-reiniciar-hud', 'btn-sonido',
    'btn-siguiente', 'btn-pruebas', 'btn-objecion',
    'modal-pruebas', 'modal-ayuda', 'lista-pruebas', 'btn-cerrar-pruebas', 'btn-presentar']) {
    el[id] = $(id);
  }

  el['btn-empezar'].addEventListener('click', () => {
    Audio.desbloquear();                       // el audio exige un gesto del usuario
    el['pantalla-inicio'].hidden = true;
    handlers.empezar();
  });
  el['btn-reiniciar-fin'].addEventListener('click', () => handlers.reiniciar());
  el['btn-reiniciar-hud'].addEventListener('click', () => handlers.reiniciar());
  el['btn-sonido'].addEventListener('click', () => {
    Audio.desbloquear();
    el['btn-sonido'].textContent = Audio.alternarSilencio() ? '🔇' : '🔊';
  });

  el['btn-siguiente'].addEventListener('click', pulsarSiguiente);
  el['dialogo'].addEventListener('click', pulsarSiguiente);
  el['btn-pruebas'].addEventListener('click', abrirPruebas);
  el['btn-objecion'].addEventListener('click', abrirPruebas);
  el['btn-cerrar-pruebas'].addEventListener('click', cerrarPruebas);
  el['modal-pruebas'].addEventListener('click', e => { if (e.target === el['modal-pruebas']) cerrarPruebas(); });
  el['btn-presentar'].addEventListener('click', () => {
    if (!pruebaSel) return;
    const id = pruebaSel;
    cerrarPruebas();
    handlers.presentar(id);
  });

  // Teclado: Enter / Espacio / → avanzan el diálogo; Esc cierra el modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !el['modal-pruebas'].hidden) return cerrarPruebas();
    if (!['Enter', ' ', 'ArrowRight'].includes(e.key)) return;
    if (e.target.closest('button')) return;    // los botones ya reaccionan solos
    if (!el['modal-pruebas'].hidden || !el['pantalla-inicio'].hidden || !el['pantalla-fin'].hidden) return;
    e.preventDefault();
    pulsarSiguiente();
  });
}

export function prepararCaso(caso) {
  pruebas = caso.pruebas || [];
  el['titulo-caso'].textContent = caso.titulo;
  el['inicio-titulo'].textContent = caso.titulo;
  document.title = `${caso.titulo} · Juicios de Barrio`;
  renderPruebas();
}

export function habilitarInicio() {
  el['btn-empezar'].disabled = false;
  el['btn-empezar'].textContent = 'Empezar caso';
  el['btn-empezar'].focus();
}

export function mostrarErrorCarga(err) {
  console.error(err);
  el['btn-empezar'].textContent = 'Error al cargar';
  el['inicio-msg'].textContent = `${err.message}\nSi abriste index.html con doble clic, usa Live Server (clic derecho > Open with Live Server).`;
  el['inicio-msg'].style.whiteSpace = 'pre-line';
}

/** Deja la vista limpia al empezar o reiniciar. */
export function resetear() {
  idEscritura++;
  escribiendo = false;
  escenaActual = null;
  spriteActual = null;
  el['personaje'].replaceChildren();
  el['personaje'].classList.remove('hablando');
  el['texto'].textContent = '';
  el['nombre'].textContent = '';
  el['indicador'].hidden = true;
  el['juzgado'].dataset.tipo = '';
  el['pantalla-fin'].hidden = true;
  cerrarPruebas();
}

/* ==========================================================================
   Escenas y diálogo
   ========================================================================== */
export async function mostrarEscena(escena) {
  idEscritura++;                       // cancela cualquier escritura anterior
  escribiendo = false;
  escenaActual = escena;

  const esTestimonio = escena.tipo === 'testimonio';
  const esFin = escena.tipo === 'final' || escena.tipo === 'derrota';
  el['juzgado'].dataset.tipo = escena.tipo;
  el['insignia-testimonio'].hidden = !esTestimonio;
  el['btn-objecion'].hidden = !esTestimonio;
  el['btn-siguiente'].hidden = esFin;
  el['btn-pruebas'].hidden = esFin;
  el['btn-siguiente'].textContent = esTestimonio ? 'Siguiente declaración ▶' : 'Siguiente ▶';
  el['nombre'].textContent = escena.personaje || '';
  el['texto'].textContent = '';
  el['indicador'].hidden = true;

  await ponerSprite(escena.sprite, escena.personaje);
  if (escena.efecto) await efecto(escena.efecto);   // efecto opcional de la escena

  // La escritura NO se espera: así el jugador puede saltarla con un clic.
  promesaEscritura = escribir(escena.texto || '', escena.tonoVoz);
}

function pulsarSiguiente() {
  if (!escenaActual) return;
  if (escribiendo) { saltar = true; return; }      // 1.er clic: completa el texto
  if (escenaActual.tipo === 'final' || escenaActual.tipo === 'derrota') return;
  Audio.clic();
  handlers.siguiente();                            // 2.º clic: avanza
}

// Efecto máquina de escribir con pitidos de voz
async function escribir(texto, tonoVoz) {
  const id = ++idEscritura;
  escribiendo = true;
  saltar = false;
  el['personaje'].classList.add('hablando');
  for (let i = 1; i <= texto.length; i++) {
    if (id !== idEscritura) return;                // otra escena tomó el relevo
    if (saltar) { el['texto'].textContent = texto; break; }
    el['texto'].textContent = texto.slice(0, i);
    const c = texto[i - 1];
    if (c !== ' ' && i % 2 === 1) Audio.pitidoVoz(tonoVoz);
    await esperar(/[.,;:!?]/.test(c) ? MS_POR_LETRA * 6 : MS_POR_LETRA);
  }
  if (id !== idEscritura) return;
  escribiendo = false;
  el['personaje'].classList.remove('hablando');
  el['indicador'].hidden = false;
}

/* ==========================================================================
   Personajes: imagen real si existe, si no placeholder SVG
   ========================================================================== */
const cacheImagenes = new Map();   // ruta -> true/false (existe o no)

function existeImagen(ruta) {
  if (cacheImagenes.has(ruta)) return Promise.resolve(cacheImagenes.get(ruta));
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => { cacheImagenes.set(ruta, true); resolve(true); };
    img.onerror = () => { cacheImagenes.set(ruta, false); resolve(false); };
    img.src = ruta;
  });
}

async function ponerSprite(sprite, personaje) {
  if (!sprite) { el['personaje'].replaceChildren(); spriteActual = null; return; }
  if (sprite === spriteActual) return;
  spriteActual = sprite;
  let nodo = null;
  if (USAR_IMAGENES && await existeImagen(`${RUTA_IMG}${sprite}.png`)) {
    nodo = document.createElement('img');
    nodo.src = `${RUTA_IMG}${sprite}.png`;
    nodo.alt = personaje || sprite;
  }
  el['personaje'].replaceChildren(nodo || crearPlaceholder(sprite));
}

const escapar = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function paletaDesdeNombre(nombre) {
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const t = h % 360;
  return { ropa: `hsl(${t} 55% 45%)`, pelo: `hsl(${t} 30% 20%)`, extra: 'ninguno' };
}

// Convención de nombres: "<personaje>_<expresion>", p. ej. testigo_sudando
function crearPlaceholder(sprite) {
  const [quien, ...resto] = sprite.split('_');
  const expr = resto.join('_').toLowerCase();
  const p = PALETAS[quien] || paletaDesdeNombre(quien);
  const k = (...claves) => claves.some(c => expr.includes(c));
  const enfadado = k('enfad', 'furios'), asustado = k('asust', 'sorpr', 'miedo'),
        sudando = k('sud', 'nervios'), feliz = k('feliz', 'sonri', 'triunf', 'content'),
        triste = k('trist', 'derrot', 'llor');

  const cejas = enfadado ? 'M66 98 L94 108 M134 98 L106 108'
    : asustado ? 'M68 96 Q80 88 92 98 M132 96 Q120 88 108 98'
    : triste ? 'M68 106 L92 98 M132 106 L108 98'
    : 'M68 102 L92 102 M108 102 L132 102';
  const boca = enfadado ? '<path d="M82 154 Q100 140 118 154"/>'
    : asustado ? '<ellipse cx="100" cy="152" rx="9" ry="12" fill="#5a1a1a"/>'
    : sudando ? '<path d="M82 150 Q91 144 100 150 T118 150"/>'
    : feliz ? '<path d="M80 144 Q100 168 120 144 Z" fill="#fff"/>'
    : triste ? '<path d="M82 156 Q100 142 118 156"/>'
    : '<path d="M84 150 L116 150"/>';
  const peluca = p.extra === 'peluca'
    ? '<g fill="#f4f4f4" stroke="#bbb" stroke-width="2"><circle cx="48" cy="118" r="20"/><circle cx="152" cy="118" r="20"/><circle cx="60" cy="82" r="20"/><circle cx="140" cy="82" r="20"/><circle cx="100" cy="68" r="22"/></g>' : '';
  const pelo = (p.extra === 'peluca' || p.extra === 'gorra') ? ''
    : `<path d="M50 112 Q52 56 100 58 Q148 56 150 112 Q128 84 100 88 Q72 84 50 112Z" fill="${p.pelo}"/>`;
  const gorra = p.extra === 'gorra'
    ? `<path d="M50 96 Q100 36 150 96 Z" fill="${p.ropa === '#f0f0f0' ? '#c0392b' : p.pelo}"/><rect x="40" y="92" width="70" height="10" rx="5" fill="#c0392b"/>` : '';
  const corbata = p.extra === 'corbata' ? '<path d="M92 200 L108 200 L112 272 L100 288 L88 272Z" fill="#c0392b"/>' : '';
  const sudor = sudando ? '<path d="M152 92 Q160 108 152 114 Q144 108 152 92Z" fill="#7fd3ff" stroke="#2a8bbf" stroke-width="2"/>' : '';
  const lagrima = triste ? '<path d="M78 134 Q84 146 78 150 Q72 146 78 134Z" fill="#7fd3ff"/>' : '';
  const pupila = asustado ? 2.5 : 4;

  const svg = `
<svg viewBox="0 0 200 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapar(sprite)}">
  <path d="M26 420 L40 200 Q100 172 160 200 L174 420 Z" fill="${p.ropa}" stroke="#1a1330" stroke-width="4"/>
  <path d="M78 192 L100 232 L122 192 Z" fill="#fff"/>
  <rect x="88" y="168" width="24" height="30" fill="#e0b088"/>
  ${peluca}
  <circle cx="100" cy="120" r="52" fill="#f2c9a0" stroke="#1a1330" stroke-width="4"/>
  ${pelo}${gorra}
  <circle cx="80" cy="122" r="8" fill="#fff" stroke="#2a1a14" stroke-width="2"/><circle cx="120" cy="122" r="8" fill="#fff" stroke="#2a1a14" stroke-width="2"/>
  <circle cx="80" cy="123" r="${pupila}" fill="#2a1a14"/><circle cx="120" cy="123" r="${pupila}" fill="#2a1a14"/>
  <g stroke="#2a1a14" stroke-width="4" fill="none" stroke-linecap="round"><path d="${cejas}"/>${boca}</g>
  ${sudor}${lagrima}${corbata}
  <text x="100" y="340" text-anchor="middle" font-size="15" font-family="monospace" fill="#fff" stroke="#1a1330" stroke-width=".6">${escapar(sprite)}</text>
</svg>`;
  const caja = document.createElement('div');
  caja.innerHTML = svg.trim();
  return caja.firstElementChild;
}

/* ==========================================================================
   Credibilidad y avisos
   ========================================================================== */
export function actualizarCredibilidad(valor, max) {
  const pct = Math.max(0, Math.min(100, (valor / max) * 100));
  el['barra-relleno'].style.width = `${pct}%`;
  el['barra-relleno'].dataset.nivel = pct > 60 ? 'alta' : pct > 30 ? 'media' : 'baja';
  el['cred-texto'].textContent = `${Math.round(pct)}%`;
  el['barra-relleno'].parentElement.setAttribute('aria-valuenow', Math.round(pct));
}

export async function mostrarAviso(texto, ms = 2300) {
  el['aviso'].textContent = texto;
  el['aviso'].classList.add('activo');
  await esperar(ms);
  el['aviso'].classList.remove('activo');
}

/* ==========================================================================
   Modal de pruebas
   ========================================================================== */
function renderPruebas() {
  el['lista-pruebas'].replaceChildren(...pruebas.map(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'prueba';
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<span class="prueba-icono"></span><span class="prueba-nombre"></span><span class="prueba-desc"></span>';
    b.querySelector('.prueba-icono').textContent = p.icono || '📄';
    b.querySelector('.prueba-nombre').textContent = p.nombre;
    b.querySelector('.prueba-desc').textContent = p.desc || '';
    b.addEventListener('click', () => seleccionarPrueba(p.id));
    return b;
  }));
}

function seleccionarPrueba(id) {
  pruebaSel = id;
  Audio.clic();
  for (const b of el['lista-pruebas'].children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
  el['btn-presentar'].disabled = !escenaActual || escenaActual.tipo !== 'testimonio';
}

function abrirPruebas() {
  const presentando = escenaActual?.tipo === 'testimonio';
  pruebaSel = null;
  for (const b of el['lista-pruebas'].children) b.setAttribute('aria-pressed', 'false');
  el['modal-ayuda'].textContent = presentando
    ? 'Elige la prueba que contradice lo que acaba de decir el testigo y presenta.'
    : 'Estas son tus pruebas. Solo se pueden presentar durante un testimonio.';
  el['btn-presentar'].hidden = !presentando;
  el['btn-presentar'].disabled = true;
  el['modal-pruebas'].hidden = false;
  Audio.clic();
  el['lista-pruebas'].firstElementChild?.focus();
}

function cerrarPruebas() { el['modal-pruebas'].hidden = true; }

/* ==========================================================================
   Efectos (clases de css/efectos.css)
   Nombres: objecion | protesto | tomaya | golpe | flash | temblor | zoom
   ========================================================================== */
export function efecto(nombre) {
  switch (nombre) {
    case 'objecion': Audio.objecion(); return Promise.all([destello(), temblor(), cartel('objecion', '¡OBJECIÓN!')]);
    case 'protesto': Audio.error();    return Promise.all([temblor(), cartel('protesto', '¡PROTESTO!')]);
    case 'tomaya':   Audio.golpe();    return Promise.all([destello(), temblor(), zoom(), cartel('tomaya', '¡TOMA YA!')]);
    case 'golpe':    Audio.golpe();    return temblor();
    case 'flash':    return destello();
    case 'temblor':  return temblor();
    case 'zoom':     return zoom();
    default:
      console.warn(`[ui] Efecto desconocido: "${nombre}"`);
      return Promise.resolve();
  }
}

// Añade una clase CSS, espera y la quita (reinicia la animación si ya estaba).
async function animar(nodo, clase, ms) {
  nodo.classList.remove(clase);
  void nodo.offsetWidth;                 // fuerza reflow para reiniciar
  nodo.classList.add(clase);
  await esperar(ms);
  nodo.classList.remove(clase);
}
const destello = () => animar(el['flash'], 'activo', DURACION.flash);
const temblor = () => animar(el['juzgado'], 'screen-shake', DURACION.temblor);
const zoom = () => animar(el['escenario'], 'zoom-dramatico', DURACION.zoom);

async function cartel(tipo, texto) {
  const c = el['cartel'];
  c.className = 'cartel';
  void c.offsetWidth;
  c.firstElementChild.textContent = texto;
  c.className = `cartel activo cartel-${tipo}`;
  await esperar(DURACION[tipo]);
  c.className = 'cartel';
}

/* ==========================================================================
   Fin de partida
   ========================================================================== */
export async function mostrarFin(tipo) {
  await promesaEscritura;                // deja terminar el último diálogo
  await esperar(900);
  const gana = tipo === 'final';
  gana ? Audio.victoria() : Audio.derrota();
  el['pantalla-fin'].dataset.tipo = tipo;
  el['fin-titulo'].textContent = gana ? '¡Caso resuelto!' : 'Caso perdido';
  el['fin-texto'].textContent = gana ? 'Has ganado el juicio. El barrio te debe una ronda.' : 'Te has quedado sin credibilidad.';
  el['pantalla-fin'].hidden = false;
  el['btn-reiniciar-fin'].focus();
}
