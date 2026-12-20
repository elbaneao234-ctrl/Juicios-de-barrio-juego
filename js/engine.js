// El estado guarda solo datos serializables. Las definiciones se mantienen intactas.
export class Motor {
  constructor(caso, guardado, destino) {
    this.caso = caso
    this.max = caso.config?.credibilidad_max ?? 100
    this.penalizacion = caso.config?.penalizacion ?? 25
    this.mapa = new Map(caso.escenas.map(e => [e.id,e]))
    this.estado = { version: caso.version ?? 1, vida: this.max, banderas: [], indice: 0,
      pruebas: caso.pruebas.filter(p => !p.oculta).map(p => p.id), cambios: {} }
    if (destino) {
      // En pruebas directas preparamos los objetos de las escenas anteriores.
      for (const e of caso.escenas) {
        if (e.id === destino) break
        this.inventario(e)
      }
      this.entrar(destino,true)
    } else if (guardado && guardado.version === this.estado.version && this.mapa.has(guardado.id)
      && Array.isArray(guardado.banderas) && Array.isArray(guardado.pruebas)
      && guardado.cambios && guardado.vida > 0 && guardado.vida <= this.max) {
      this.estado = structuredClone(guardado)
      if (!this.escena.declaraciones?.[this.estado.indice]) this.estado.indice = 0
    } else this.entrar(caso.config?.escena_inicial ?? caso.escenas[0].id)
  }
  get escena() { return this.mapa.get(this.estado.id) }
  get frase() { return this.escena.declaraciones?.[this.estado.indice] ?? this.escena }
  get fin() { return ['victoria','derrota'].includes(this.escena.tipo) }
  get opciones() { return this.escena.opciones?.filter(o => this.cumple(o)) ?? [] }
  get pruebas() {
    return this.caso.pruebas.filter(p => this.estado.pruebas.includes(p.id))
      .map(p => ({...p, descripcion: Object.hasOwn(this.estado.cambios,p.id) ? this.estado.cambios[p.id] : p.descripcion}))
  }
  cumple(item) { return !item.si || this.estado.banderas.includes(item.si) }
  activar(item) {
    if (item.activar && !this.estado.banderas.includes(item.activar)) this.estado.banderas.push(item.activar)
  }
  inventario(e) {
    for (const id of e.revelar ?? []) {
      if (!this.estado.pruebas.includes(id)) this.estado.pruebas.push(id)
    }
    this.estado.cambios = {...this.estado.cambios,...e.actualizar}
  }
  siguiente(e) { return e.ir_a_escena ?? this.caso.escenas[this.caso.escenas.indexOf(e)+1]?.id }
  entrar(id, forzar = false) {
    const visitadas = new Set()
    while (true) {
      const e = this.mapa.get(id)
      if (!e || visitadas.has(id)) throw Error('Salto inválido o ciclo de condiciones en ' + id)
      if (forzar || this.cumple(e)) {
        this.estado.id = id
        this.estado.indice = 0
        this.activar(e)
        this.inventario(e)
        return
      }
      visitadas.add(id)
      id = this.siguiente(e)
    }
  }
  avanzar(paso = 1) {
    if (this.escena.tipo === 'dialogo') this.entrar(this.siguiente(this.escena))
    else if (this.escena.tipo === 'testimonio') {
      const n = this.escena.declaraciones.length
      this.estado.indice = (this.estado.indice + paso + n) % n
    }
  }
  elegir(opcion) {
    if (!this.opciones.includes(opcion)) return
    this.activar(opcion)
    this.entrar(opcion.ir_a_escena)
  }
  presentar(id) {
    if (this.escena.tipo !== 'testimonio' || !this.pruebas.some(p => p.id === id)) return
    const c = this.frase.contradiccion
    if (c?.prueba_id === id) {
      this.activar(c)
      this.entrar(c.ir_a_escena)
      return { acierto: true }
    }
    const mensaje = c?.fallo ?? this.frase.fallo ?? this.escena.fallo ?? 'Esa prueba no contradice esta frase.'
    this.estado.vida = Math.max(0,this.estado.vida - this.penalizacion)
    if (!this.estado.vida) this.entrar(this.caso.config?.escena_derrota ?? this.caso.escenas.find(e => e.tipo === 'derrota').id,true)
    return { acierto: false, mensaje }
  }
}
