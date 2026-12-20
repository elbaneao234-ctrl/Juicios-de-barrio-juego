const texto = x => typeof x === 'string' && x.trim().length > 0
const efectos = ['golpe','flash','temblor','zoom','objecion','protesto','tomaya','momento']

export function validar(caso, reparto) {
  const errores = []
  function exigir(ok, mensaje) {
    if (!ok) errores.push(mensaje)
  }
  function lista(datos, ruta, min = 0) {
    exigir(Array.isArray(datos) && datos.length >= min, ruta + ': se esperaba una lista con al menos ' + min + ' elementos')
    return Array.isArray(datos) ? datos : []
  }
  function indice(datos, ruta, min) {
    const ids = new Set()
    lista(datos, ruta, min).forEach((item, i) => {
      const id = item?.id
      exigir(texto(id), ruta + '[' + i + ']: falta id')
      exigir(!ids.has(id), ruta + ': id repetido ' + id)
      if (texto(id)) ids.add(id)
    })
    return ids
  }
  exigir(texto(caso?.id) && texto(caso?.titulo), 'Falta id o título del caso')
  const personajes = indice(reparto, 'personajes', 1)
  const pruebas = indice(caso?.pruebas, 'pruebas')
  const escenas = indice(caso?.escenas, 'escenas', 1)
  if (errores.length && !caso?.escenas?.length) return errores
  for (const p of lista(reparto,'personajes')) {
    exigir(texto(p?.nombre), p?.id + ': falta nombre')
    if (p?.posicion != null) exigir(Number.isFinite(p.posicion) && Math.abs(p.posicion) <= 1, p.id + ': posición fuera de -1 a 1')
    for (const [emocion, celda] of Object.entries(p?.planos ?? {})) {
      exigir(texto(p.atlas) && Number.isInteger(celda) && celda >= 0 && celda < 6, p.id + ': revisa atlas o celda de ' + emocion)
    }
    exigir(p?.voz == null || texto(p.voz) || (p.voz > 0 && p.voz <= 4000), p?.id + ': voz inválida')
  }
  for (const p of lista(caso.pruebas,'pruebas')) {
    exigir(texto(p?.nombre) && texto(p?.descripcion), p?.id + ': falta nombre o descripción de prueba')
  }
  const salto = (id, ruta) => exigir(escenas.has(id), ruta + ': escena inexistente «' + id + '»')
  const prueba = (id, ruta) => exigir(pruebas.has(id), ruta + ': prueba inexistente «' + id + '»')
  const config = caso.config ?? {}
  for (const k of ['credibilidad_max','penalizacion']) {
    if (k in Object(config)) exigir(Number.isSafeInteger(config[k]) && config[k] > 0, k + ' debe ser entero positivo')
  }
  const lineas = lista(caso.escenas,'escenas')
  if (config.escena_inicial != null) salto(config.escena_inicial,'escena_inicial')
  if (config.escena_derrota != null) salto(config.escena_derrota,'escena_derrota')
  exigir(lineas.some(e => e?.tipo === 'derrota' && (!config.escena_derrota || config.escena_derrota === e.id)), 'Falta una derrota válida')
  exigir(lineas.some(e => e?.tipo === 'victoria'), 'Falta victoria')
  for (const [i,e] of lineas.entries()) {
    if (!e) continue
    const ruta = 'Escena ' + e.id
    exigir(['dialogo','decision','testimonio','victoria','derrota'].includes(e.tipo), ruta + ': tipo inválido')
    exigir(personajes.has(e.personaje), ruta + ': personaje desconocido ' + e.personaje)
    if (e.reaccion) exigir(personajes.has(e.reaccion.personaje) && e.personaje !== e.reaccion.personaje, ruta + ': personaje de reacción inválido')
    if (e.efecto != null) exigir(efectos.includes(e.efecto), ruta + ': efecto desconocido')
    if (e.ir_a_escena != null) salto(e.ir_a_escena,ruta)
    if (e.tipo === 'dialogo' || e.si != null) exigir(e.ir_a_escena || lineas[i+1],ruta + ': falta continuación')
    if (e.revelar != null) lista(e.revelar,ruta + '.revelar').forEach(id => prueba(id,ruta))
    for (const [id,desc] of Object.entries(e.actualizar ?? {})) {
      prueba(id,ruta)
      exigir(texto(desc),ruta + ': descripción inválida')
    }
    if (e.tipo === 'testimonio') {
      const frases = lista(e.declaraciones,ruta + '.declaraciones',1)
      indice(frases,ruta + '.declaraciones')
      exigir(frases.some(d => d?.contradiccion), ruta + ': falta contradicción')
      for (const d of frases) {
        const ref = ruta + ' / ' + d?.id
        exigir(texto(d?.texto),ref + ': falta texto')
        const c = d?.contradiccion
        if (c) {
          prueba(c.prueba_id,ref)
          salto(c.ir_a_escena,ref)
        }
      }
    } else exigir(texto(e.texto),ruta + ': falta texto')
    if (e.tipo === 'decision') {
      const opciones = lista(e.opciones,ruta + '.opciones',1)
      exigir(opciones.some(o => o && !o.si),ruta + ': deja una opción sin condición')
      for (const o of opciones) {
        exigir(texto(o?.texto),ruta + ': opción sin texto')
        salto(o?.ir_a_escena,ruta + ' / ' + o?.texto)
      }
    }
  }
  return errores
}
