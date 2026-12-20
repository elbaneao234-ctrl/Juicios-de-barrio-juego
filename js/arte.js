const escapar = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function paletaDesdeNombre(nombre) {
  let h = 0;
  for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const t = h % 360;
  return { ropa: `hsl(${t} 55% 45%)`, pelo: `hsl(${t} 30% 20%)`, extra: 'ninguno' };
}

function retrato(actor, estado) {
  const sprite = actor.nombre + ' · ' + estado
  const expr = String(estado).toLowerCase()
  const p = {...paletaDesdeNombre(actor.nombre), ...actor.paleta}
  p.ropa = escapar(String(p.ropa))
  p.pelo = escapar(String(p.pelo))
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
    ? `<path d="M50 96 Q100 36 150 96 Z" fill="${p.pelo}"/><rect x="40" y="92" width="70" height="10" rx="5" fill="#c0392b"/>` : '';
  const corbata = p.extra === 'corbata' ? '<path d="M92 200 L108 200 L112 272 L100 288 L88 272Z" fill="#c0392b"/>' : '';
  const sudor = sudando ? '<path d="M152 92 Q160 108 152 114 Q144 108 152 92Z" fill="#7fd3ff" stroke="#2a8bbf" stroke-width="2"/>' : '';
  const lagrima = triste ? '<path d="M78 134 Q84 146 78 150 Q72 146 78 134Z" fill="#7fd3ff"/>' : '';
  const pupila = asustado ? 2.5 : 4;

  const svg = `
<svg viewBox="0 37 200 232" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapar(sprite)}">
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
  ${p.extra === 'bigote' ? '<path fill="#44232a" d="M100 136Q82 127 73 145Q92 146 100 141Q110 147 127 145Q116 127 100 136"/>' : ''}
  ${p.extra === 'gafas' ? '<path fill="none" stroke="#1b1730" stroke-width="4" d="M61 111H95V133H61ZM105 111H139V133H105ZM95 118H105"/>' : ''}
</svg>`;
  const caja = document.createElement('div');
  caja.innerHTML = svg.trim();
  return caja.firstElementChild;
}


function imagen(ruta, nombre, alternativa) {
  if (!ruta) return alternativa
  const img = new Image()
  img.alt = nombre
  img.onerror = () => img.replaceWith(alternativa)
  img.src = 'assets/img/' + ruta
  return img
}

export function sprite(actor, estado = 'neutro') {
  const etiqueta = actor.nombre + ' · ' + estado
  const archivo = actor.sprites?.[estado]
  const celda = actor.planos?.[estado] ?? actor.planos?.neutro
  if (archivo || !actor.atlas || !Number.isInteger(celda)) {
    return imagen(archivo, etiqueta, retrato(actor,estado))
  }
  // Atlas de tres columnas y dos filas, numeradas de izquierda a derecha.
  const recorte = document.createElement('div')
  recorte.className = 'recorte'
  const img = imagen(actor.atlas, etiqueta, retrato(actor, estado))
  img.style.left = -100 * (celda % 3) + '%'
  img.style.top = -100 * Math.floor(celda / 3) + '%'
  recorte.append(img)
  return recorte
}

export function icono(prueba) {
  const ficha = document.createElement('span')
  ficha.textContent = prueba.icono || '📎'
  return imagen(prueba.imagen, prueba.nombre, ficha)
}
