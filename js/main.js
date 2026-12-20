import { desmontar, celebrar } from './sala.js'
import { Motor } from './engine.js'
import { validar } from './validar.js'
import * as ui from './ui.js'
import { $ } from './ui.js'
import * as audio from './audio.js'

const params = new URLSearchParams(location.search)
const debug = params.has('debug') || params.has('escena')
const casos = new Map()
const reparto = new Map()
let motor, ocupado = false, ensayo = false

function informar(error) {
  console.warn('[Juicio]',error)
  $('error').textContent = error.message
  if (debug) alert('Revisa el guion.\n' + error.message)
}
async function datos(ruta) {
  const resp = await fetch('data/' + ruta + '.json',{cache:'no-store'})
  if (!resp.ok) throw Error(ruta + '.json · HTTP ' + resp.status)
  try { return await resp.json() }
  catch (err) { throw Error(ruta + '.json · ' + err.message) }
}
function progreso(id, estado) {
  const clave = 'juicio:v1:' + id
  try {
    if (estado === undefined) return JSON.parse(localStorage.getItem(clave))
    if (estado === null) localStorage.removeItem(clave)
    else localStorage.setItem(clave,JSON.stringify(estado))
  } catch (err) { console.warn('Guardado local no disponible',err) }
}
let seleccionado
function seleccionar(id = seleccionado) {
  seleccionado = id
  for (const boton of $('casos').children) {
    boton.setAttribute('aria-pressed',String(boton.value === id))
  }
  const partida = progreso(id)
  const continuar = partida && partida.version === (casos.get(id)?.version ?? 1)

  $('nuevo').hidden = !continuar
  $('jugar').textContent = continuar ? 'Continuar' : 'Empezar caso'
  $('jugar').disabled = !casos.has(id)
}
function menu() {
  if (ocupado) return
  ui.limpiar()
  desmontar()
  motor = null
  $('inicio').hidden = $('juzgado').hidden = true
  $('portada').hidden = false
  seleccionar()
}
function inicio(nuevo = false, destino) {
  if (ocupado) return
  const caso = casos.get(seleccionado)
  if (!caso) return
  ensayo = !!destino
  try {
    desmontar()
    motor = new Motor(caso,nuevo ? null : progreso(caso.id),destino)
    $('portada').hidden = true
    $('inicio').hidden = $('juzgado').hidden = false
    document.activeElement?.blur()
    mostrar()
  } catch (err) { menu(); informar(err) }
}
function guardar() {
  if (!ensayo) progreso(motor.caso.id,motor.fin ? null : motor.estado)
}
async function mostrar(accion, navegando = false) {
  if (ocupado || !motor) return
  ocupado = true
  try {
    ui.limpiar()
    const resultado = accion?.()
    guardar()
    const e = motor.escena
    if (resultado) {
      if (resultado.acierto) audio.acierto()
      else audio.error()
      await ui.efecto(resultado.acierto ? 'objecion' : 'protesto')
    }
    ui.pintar(motor,reparto,o => mostrar(() => motor.elegir(o)),
      () => inicio(true),menu,resultado?.acierto === false && !motor.fin)
    if (resultado && !resultado.acierto && !motor.fin) {
      ui.avisar('−' + motor.penalizacion + ' · ' + resultado.mensaje)
    } else if (!navegando) {
      if (e.revelar || e.actualizar) {
        const ids = [...e.revelar ?? [],...Object.keys(e.actualizar ?? {})]
        ui.avisar('Expediente actualizado · ' + motor.pruebas.filter(p => ids.includes(p.id)).map(p => p.nombre).join(', '))
      }
      await ui.efecto(e.efecto ?? (e.esGiro ? 'zoom' : null))
      if (e.tipo === 'victoria') celebrar(motor)
      else if (motor.fin) audio.derrota()
    }
  } catch (err) {
    ocupado = false
    menu()
    informar(err)
  } finally { ocupado = false }
}
function avanzar(paso = 1, flecha = false) {
  if (!motor || $('modal').open) return
  if (!flecha && ui.terminarTexto()) {
    for (const a of $('juzgado').getAnimations({subtree:true})) {
      if (a instanceof CSSAnimation && !motor.fin) a.finish()
    }
    return
  }
  if (ocupado || motor.fin || motor.escena.tipo === 'decision') return
  mostrar(() => motor.avanzar(paso),motor.escena.tipo === 'testimonio')
}
function pruebas() {
  if ($('modal').open) return $('modal').close()
  if (!motor || ocupado || motor.fin) return
  ui.terminarTexto()
  ui.expediente(motor,id => mostrar(() => motor.presentar(id)))
}
$('jugar').onclick = () => inicio()
$('nuevo').onclick = () => inicio(true)
$('inicio').onclick = menu
$('pruebas').onclick = pruebas
$('atras').onclick = () => avanzar(-1,true)
$('seguir').onclick = () => avanzar()
$('sala').onclick = () => avanzar()
$('panel').onclick = e => { if (!e.target.closest('button')) avanzar() }
$('pista').onclick = () => ui.avisar(motor.frase.contradiccion?.pista ?? motor.frase.pista ?? motor.escena.pista)
$('sonido').onclick = () => {
  const mute = audio.alternarSilencio()
  $('ondas').setAttribute('d',mute ? 'M16 9L22 15M22 9L16 15' : 'M16 8Q20 12 16 16M19 5Q26 12 19 19')
  $('sonido').setAttribute('aria-label',mute ? 'Activar sonido' : 'Silenciar sonido')
}
$('ayuda').onclick = () => ui.modal('Cómo jugar',
  'Haz clic en la sala o usa Espacio o Enter para completar una frase. Pulsa otra vez para avanzar.\n\nEn cada testimonio recorre las declaraciones con ← y →. Busca una frase que puedas desmentir, abre Pruebas y presenta el objeto que lo demuestra. Cada error resta credibilidad.\n\nP o Tab abre y cierra las pruebas. Usa las flechas y Enter para elegir una opción o una prueba. Esc cierra la ventana. Usa Pista si te atascas. El progreso se guarda en este navegador.')
document.addEventListener('pointerdown',audio.desbloquear,true)
document.addEventListener('keydown',e => {
  audio.desbloquear()
  if (!motor || e.ctrlKey || e.metaKey || e.altKey) return
  const alternar = e.key.toLowerCase() === 'p' || e.key === 'Tab'
  if (!motor.fin && alternar && (!$('modal').open || $('titulo').textContent === 'Pruebas')) {
    e.preventDefault()
    if (!e.repeat) pruebas()
    return
  }
  if ($('modal').open) {
    // Tab alterna el expediente. Las flechas permiten recorrerlo sin ratón.
    if (['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) {
      const botones = [...$('modal').querySelectorAll('button:not([hidden]):enabled')]
      const paso = ['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1
      e.preventDefault()
      botones[(botones.indexOf(document.activeElement)+paso+botones.length)%botones.length].focus()
    }
    return
  }
  if (motor.escena.tipo === 'decision' && ['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault()
    ui.terminarTexto()
    const opciones = [...$('opciones').children]
    const i = opciones.indexOf(document.activeElement)
    const paso = ['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1
    opciones[i < 0 ? 0 : (i+paso+opciones.length)%opciones.length]?.focus()
    return
  }
  if (['Enter',' '].includes(e.key)) {
    if (motor.fin || motor.escena.tipo === 'decision') {
      if (e.target.closest('button')) return
      e.preventDefault()
      if (!ui.terminarTexto()) $('opciones').firstElementChild?.focus()
    } else {
      e.preventDefault()
      if (!e.repeat) avanzar()
    }
  }
  if (motor.escena.tipo === 'testimonio' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault()
    avanzar(e.key === 'ArrowLeft' ? -1 : 1,true)
  }
})
async function cargar() {
  const [ids, actores] = await Promise.all([datos('casos'),datos('personajes')])
  if (!Array.isArray(ids) || !ids.length) throw Error('Añade un id en data/casos.json')
  for (const id of ids) {
    try {
      if (!/^[\w-]+$/.test(id) || casos.has(id)) throw Error('Id inválido o duplicado')
      const caso = await datos('casos/' + id)
      const errores = validar(caso,actores)
      if (caso?.id !== id) errores.push('El id debe coincidir con el archivo')
      if (errores.length) throw Error(errores.join('\n'))
      casos.set(id,caso)
      const fila = ui.boton(caso.titulo, () => {
        seleccionar(id)
        audio.clic()
      })
      fila.value = id
      fila.dataset.numero = String(casos.size).padStart(2,'0')
      $('casos').append(fila)
    } catch (err) { informar(Error(id + ' · ' + err.message)) }
  }
  if (!casos.size) return
  for (const actor of actores) reparto.set(actor.id,actor)
  for (const atlas of new Set(actores.map(a => a.atlas).filter(Boolean))) {
    const imagen = new Image()
    imagen.src = 'assets/img/' + atlas
  }
  const pedido = params.get('caso')
  seleccionar(casos.has(pedido) ? pedido : casos.keys().next().value)
  if (pedido && !casos.has(pedido)) informar(Error('Caso no disponible: ' + pedido))
  else if (pedido || params.has('escena')) inicio(false,params.get('escena') || undefined)
}
cargar().catch(informar)
