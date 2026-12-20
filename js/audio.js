/* ==========================================================================
   audio.js — Sonidos generados con Web Audio API   (responsable: LÓGICA)
   Sin archivos mp3. Los navegadores bloquean el audio hasta que el jugador
   interactúa, por eso hay que llamar a desbloquear() desde un clic
   (lo hace el botón "Empezar caso" de ui.js).
   ========================================================================== */

let ctx = null;        // AudioContext
let maestro = null;    // Volumen general (también sirve para silenciar)
let silenciado = false;

export function desbloquear() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      maestro = ctx.createGain();
      maestro.gain.value = silenciado ? 0 : 0.7;
      maestro.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(err => console.warn("[audio]", err));
  } catch (err) {
    console.warn('[audio] No se pudo iniciar el audio:', err);
  }
}

/** Activa/desactiva el sonido. Devuelve true si queda silenciado. */
export function alternarSilencio() {
  silenciado = !silenciado;
  if (maestro) maestro.gain.value = silenciado ? 0 : 0.7;
  return silenciado;
}

/* ---------- Bloques básicos ---------- */

// Un tono con envolvente rápida. f2 = frecuencia final (deslizamiento).
function tono({ f = 440, f2 = null, dur = 0.1, tipo = 'square', vol = 0.12, t0 = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + t0;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(f, t);
  if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(maestro);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Ráfaga de ruido blanco que se apaga sola (para golpes).
function ruido({ dur = 0.2, vol = 0.3, filtro = 1200, t0 = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + t0;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const datos = buf.getChannelData(0);
  for (let i = 0; i < n; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = filtro;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(lp).connect(g).connect(maestro);
  src.start(t);
}

/* ---------- Voces de personaje ----------
   El campo "voz" del JSON elige una de estas voces.
   Puedes inventar nombres nuevos: si no existen aquí, se genera una voz
   estable a partir del nombre. También vale un número (frecuencia en Hz). */
const VOCES = {
  grave:    { f: 95,  tipo: 'square',   vol: 0.07, var: 0.08 },
  medio:    { f: 200, tipo: 'square',   vol: 0.06, var: 0.15 },
  agudo:    { f: 420, tipo: 'sawtooth', vol: 0.04, var: 0.15 },
  nervioso: { f: 520, tipo: 'triangle', vol: 0.09, var: 0.35 },
  susurro:  { f: 700, tipo: 'sine',     vol: 0.04, var: 0.10 },
};

function resolverVoz(tonoVoz) {
  if (typeof tonoVoz === 'number') return { f: tonoVoz, tipo: 'square', vol: 0.06, var: 0.12 };
  if (Object.hasOwn(VOCES,tonoVoz)) return VOCES[tonoVoz];
  let h = 0;
  for (const c of String(tonoVoz)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { f: 120 + (h % 480), tipo: ['square', 'triangle', 'sawtooth'][h % 3], vol: 0.06, var: 0.2 };
}

/** Un "pip" de voz; ui.js lo llama cada par de letras del diálogo. */
export function pitidoVoz(tonoVoz = 'medio') {
  const v = resolverVoz(tonoVoz);
  const f = v.f * (1 + (Math.random() * 2 - 1) * v.var);
  tono({ f, dur: 0.055, tipo: v.tipo, vol: v.vol });
}

/* ---------- Efectos ---------- */

export function clic() { tono({ f: 800, dur: 0.04, vol: 0.06 }); }

/** Golpe de mazo en la mesa. */
export function golpe() {
  ruido({ dur: 0.18, vol: 0.5, filtro: 900 });
  tono({ f: 140, f2: 40, dur: 0.25, tipo: 'sine', vol: 0.5 });
}

/** ¡Objeción! */
export function objecion() {
  tono({ f: 330, f2: 660, dur: 0.12, tipo: 'sawtooth', vol: 0.15 });
  tono({ f: 660, dur: 0.28, tipo: 'square', vol: 0.12, t0: 0.1 });
  golpe();
}

/** Fallo al presentar una prueba. */
export function error() {
  tono({ f: 220, f2: 110, dur: 0.25, tipo: 'sawtooth', vol: 0.15 });
  tono({ f: 160, f2: 70, dur: 0.35, tipo: 'sawtooth', vol: 0.15, t0: 0.22 });
}

export function barrido() {
  ruido({dur:.18,vol:.07,filtro:1150})
}

export function victoria() {
  // El acorde entra cuando el veredicto cae en pantalla.
  ;[392,523,659,784,1047,988,1175,1319].forEach((f,i) => {
    const t0 = [0,.11,.22,.33,.46,.88,1.02,1.18][i]
    tono({f,t0,dur:i===7 ? 1.3 : .41,tipo:'triangle',vol:.23})
    tono({f:f/2,t0,dur:.32,tipo:'square',vol:.045})
  })
  for (const t0 of [.46,1.18]) {
    ruido({dur:.48,filtro:4100,vol:.14,t0})
    tono({f:155,f2:43,dur:.4,tipo:'sine',vol:.36,t0})
    for (const f of [262,330,392,523]) tono({f,dur:1.55,t0,vol:.09,tipo:'triangle'})
  }
  for (let i=0;i<12;i++) tono({f:[1047,1319,1568,2093][i%4],t0:1.25+i*.075,dur:.4,vol:.046,tipo:'sine'})
}

export function derrota() {
  [392, 370, 349, 262].forEach((f, i) =>
    tono({ f, dur: i === 3 ? 0.7 : 0.2, tipo: 'triangle', vol: 0.18, t0: i * 0.22 }));
}

export function acierto() {
  ;[494,740,988].forEach((f,i) => tono({f, tipo:'triangle', vol:0.22, dur:0.28, t0:0.32 + i*0.09}))
}
