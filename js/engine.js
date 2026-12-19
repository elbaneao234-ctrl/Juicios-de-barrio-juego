/* ==========================================================================
   engine.js — Motor lógico                       (responsable: LÓGICA)
   No toca el DOM ni el audio: avisa a ui.js a través de "hooks" (callbacks)
   que se pasan en el constructor (ver main.js):

     onCaso(caso)                 caso cargado y validado
     onInicio(caso)               empieza o se reinicia la partida
     onEscena(escena)  [async]    hay que mostrar una escena
     onCredibilidad(valor, max)   cambió la barra de credibilidad
     onEfecto(nombre)  [async]    'objecion' | 'protesto' (efectos de lógica)
     onFallo({prueba, penalizacion})  prueba equivocada (sigues vivo)
     onFin(tipo)                  'final' (victoria) o 'derrota'

   El guion vive en data/caso1.json (esquema documentado dentro del JSON).
   ========================================================================== */

const TIPOS_ESCENA = ['dialogo', 'testimonio', 'final', 'derrota'];
const CONFIG_POR_DEFECTO = { credibilidad_max: 100, penalizacion: 25 };

export class Engine {
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.caso = null;
    this.escenas = new Map();   // id -> escena
    this.config = { ...CONFIG_POR_DEFECTO };
    this.escena = null;         // escena actual
    this.credibilidad = 0;
    this.estado = 'sin_caso';   // sin_caso | listo | jugando | victoria | derrota
    this.bloqueado = false;     // true mientras corre una transición/efecto
  }

  /* ---------- Carga y validación ---------- */

  async cargarCaso(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`No se pudo cargar ${url} (HTTP ${resp.status})`);
    const caso = await resp.json();
    this.validar(caso);
    this.caso = caso;
    this.escenas = new Map(caso.escenas.map(e => [e.id, e]));
    this.config = { ...CONFIG_POR_DEFECTO, escena_inicial: caso.escenas[0].id, ...(caso.config || {}) };
    this.estado = 'listo';
    this.hooks.onCaso?.(caso);
    return caso;
  }

  // Revisa el JSON y avisa de TODOS los errores a la vez (ayuda a quien escribe el guion).
  validar(caso) {
    if (!caso || typeof caso !== 'object') throw new Error('El caso no es un objeto JSON válido.');
    const errores = [];
    if (!caso.titulo) errores.push('Falta "titulo".');
    if (!Array.isArray(caso.pruebas)) errores.push('"pruebas" debe ser un array.');
    if (!Array.isArray(caso.escenas) || !caso.escenas.length) errores.push('"escenas" debe ser un array con al menos una escena.');
    if (errores.length) throw new Error(errores.join('\n'));

    const idsPrueba = new Set(caso.pruebas.map(p => p.id));
    const idsEscena = new Set();
    for (const e of caso.escenas) {
      if (!e.id) errores.push('Hay una escena sin "id".');
      else if (idsEscena.has(e.id)) errores.push(`Escena duplicada: "${e.id}".`);
      idsEscena.add(e.id);
    }
    for (const e of caso.escenas) {
      if (!TIPOS_ESCENA.includes(e.tipo)) errores.push(`Escena "${e.id}": tipo "${e.tipo}" no válido (${TIPOS_ESCENA.join(', ')}).`);
      if (e.ir_a_escena && !idsEscena.has(e.ir_a_escena)) errores.push(`Escena "${e.id}": ir_a_escena "${e.ir_a_escena}" no existe.`);
      if (e.contradiccion) {
        const c = e.contradiccion;
        if (e.tipo !== 'testimonio') errores.push(`Escena "${e.id}": solo los testimonios pueden tener "contradiccion".`);
        if (!idsPrueba.has(c.prueba_id)) errores.push(`Escena "${e.id}": prueba_id "${c.prueba_id}" no existe en "pruebas".`);
        if (!idsEscena.has(c.ir_a_escena)) errores.push(`Escena "${e.id}": contradiccion.ir_a_escena "${c.ir_a_escena}" no existe.`);
      }
    }
    if (!caso.escenas.some(e => e.tipo === 'final')) errores.push('Falta una escena de tipo "final".');
    if (!caso.escenas.some(e => e.tipo === 'derrota')) errores.push('Falta una escena de tipo "derrota".');
    if (errores.length) throw new Error('Errores en el caso:\n- ' + errores.join('\n- '));
  }

  /* ---------- Flujo de la partida ---------- */

  /** Empieza (o reinicia) el caso. idEscena es opcional: útil para probar escenas sueltas. */
  async iniciar(idEscena = null) {
    if (!this.caso) return;
    this.credibilidad = this.config.credibilidad_max;
    this.estado = 'jugando';
    this.hooks.onInicio?.(this.caso);
    this.hooks.onCredibilidad?.(this.credibilidad, this.config.credibilidad_max);
    const inicio = idEscena && this.escenas.has(idEscena) ? idEscena : this.config.escena_inicial;
    await this.irAEscena(inicio);
  }

  async irAEscena(id) {
    const escena = this.escenas.get(id);
    if (!escena) { console.error(`[engine] La escena "${id}" no existe.`); return; }
    this.bloqueado = true;
    this.escena = escena;
    try {
      await this.hooks.onEscena?.(escena);
      if (escena.tipo === 'final' || escena.tipo === 'derrota') {
        this.estado = escena.tipo === 'final' ? 'victoria' : 'derrota';
        this.hooks.onFin?.(escena.tipo);
      }
    } finally {
      this.bloqueado = false;
    }
  }

  /** Siguiente escena: usa ir_a_escena si existe, si no la siguiente del array. */
  async avanzar() {
    if (this.bloqueado || this.estado !== 'jugando') return;
    const actual = this.escena;
    let siguiente = actual.ir_a_escena;
    if (!siguiente) {
      const i = this.caso.escenas.indexOf(actual);
      siguiente = this.caso.escenas[i + 1]?.id;
    }
    if (!siguiente) { console.warn(`[engine] La escena "${actual.id}" no tiene siguiente.`); return; }
    await this.irAEscena(siguiente);
  }

  /**
   * El jugador presenta una prueba durante un testimonio.
   * Acierto  -> efecto "objecion" y salta a contradiccion.ir_a_escena.
   * Fallo    -> efecto "protesto" y pierde credibilidad; a 0 se va a la escena de derrota.
   */
  async presentarPrueba(idPrueba) {
    if (this.bloqueado || this.estado !== 'jugando') return { acierto: false, valido: false };
    const escena = this.escena;
    if (escena.tipo !== 'testimonio') return { acierto: false, valido: false };

    this.bloqueado = true;
    try {
      const c = escena.contradiccion;
      if (c && idPrueba === c.prueba_id) {
        await this.hooks.onEfecto?.('objecion');
        this.bloqueado = false;
        await this.irAEscena(c.ir_a_escena);
        return { acierto: true, valido: true };
      }

      // Prueba equivocada (o testimonio sin contradicción)
      const penalizacion = this.config.penalizacion;
      this.credibilidad = Math.max(0, this.credibilidad - penalizacion);
      this.hooks.onCredibilidad?.(this.credibilidad, this.config.credibilidad_max);
      await this.hooks.onEfecto?.('protesto');
      if (this.credibilidad <= 0) {
        this.bloqueado = false;
        await this.irAEscena(this.idEscenaDerrota());
      } else {
        const prueba = this.caso.pruebas.find(p => p.id === idPrueba);
        this.hooks.onFallo?.({ prueba, penalizacion });
      }
      return { acierto: false, valido: true };
    } finally {
      this.bloqueado = false;
    }
  }

  idEscenaDerrota() {
    return this.config.escena_derrota || this.caso.escenas.find(e => e.tipo === 'derrota').id;
  }

  reiniciar() { return this.iniciar(); }
}
