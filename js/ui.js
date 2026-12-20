import * as audio from './audio.js'
import { encuadrar } from './sala.js'
import { icono } from './arte.js'

export const $ = id => document.getElementById(id)
let completar, temporizador, aviso
export function terminarTexto() {
  if (!completar) return false
  completar()
  return true
}
export function limpiar() {
  clearInterval(temporizador)
  clearTimeout(aviso)
  completar = null
  $('aviso').hidden = true
}
export function avisar(mensaje) {
  clearTimeout(aviso)
  $('aviso').textContent = mensaje
  $('aviso').hidden = false
  aviso = setTimeout(() => $('aviso').hidden = true, 4900)
}
export function boton(texto, accion) {
  const b = document.createElement('button')
  b.textContent = texto
  b.onclick = accion
  return b
}
export function pintar(motor, actores, elegir, reiniciar, menu, instantaneo) {
  limpiar()
  const e = motor.escena
  const actor = actores.get(e.personaje)
  const frase = motor.frase
  const ronda = e.tipo === 'testimonio'
  const cambio = frase.cambio ?? e.cambio
  const letras = Array.from(frase.texto.replaceAll('«','“').replaceAll('»','”'))
  let posicion = 0, expresion
  $('vida').textContent = motor.estado.vida + '/' + motor.max
  $('barra').max = motor.max
  $('barra').value = motor.estado.vida
  $('ronda').textContent = ronda ? (e.titulo || 'Testimonio') + ' · ' + (motor.estado.indice+1) + '/' + e.declaraciones.length : ''
  $('pruebas').hidden = motor.fin
  $('atras').hidden = !ronda
  $('pista').hidden = !ronda || !(frase.contradiccion?.pista || frase.pista || e.pista)
  $('seguir').hidden = false
  $('seguir').textContent = 'Completar →'
  $('opciones').replaceChildren()
  $('texto').textContent = ''
  function dibujar() {
    const estado = cambio && posicion >= cambio.en ? cambio.emocion : frase.emocion ?? e.emocion ?? 'neutro'
    if (expresion !== estado) {
      expresion = estado
      encuadrar(actor,estado,e,actores)
      $('nombre').textContent = actor.nombre + (motor.fin ? ' · ' + e.tipo.toUpperCase() : '')
    }
    $('texto').textContent = '«' + letras.slice(0,posicion).join('') + (posicion === letras.length ? '»' : '')
  }
  completar = () => {
    clearInterval(temporizador)
    completar = null
    posicion = letras.length
    dibujar()
    $('seguir').hidden = motor.fin || e.tipo === 'decision'
    $('seguir').textContent = ronda ? '→' : 'Siguiente →'
    if (motor.fin) $('opciones').append(boton('Menú de casos',menu),boton('Reiniciar caso',reiniciar))
    for (const o of motor.opciones) $('opciones').append(boton(o.texto, () => elegir(o)))
  }
  dibujar()
  if (instantaneo || matchMedia('(prefers-reduced-motion: reduce)').matches) return completar()
  temporizador = setInterval(() => {
    if ($('modal').open) return
    posicion++
    if (posicion % 3 === 1 && letras[posicion-1]?.trim()) audio.pitidoVoz(actor.voz)
    if (posicion >= letras.length) completar()
    else dibujar()
  },26)
}

export function modal(titulo,detalle) {
  $('titulo').textContent = titulo
  $('detalle').textContent = detalle
  $('lista').replaceChildren()
  $('descripcion').textContent = ''
  $('presentar').hidden = true
  $('modal').showModal()
}
export function expediente(motor,presentar) {
  const posible = motor.escena.tipo === 'testimonio'
  modal('Pruebas',posible ? '«' + motor.frase.texto + '»' : 'Podrás presentar pruebas durante los testimonios.')
  const lista = $('lista')
  const enviar = $('presentar')
  enviar.hidden = !posible
  enviar.disabled = true
  for (const p of motor.pruebas) {
    const item = boton(p.nombre, () => {
      for (const b of lista.children) b.setAttribute('aria-pressed',String(b === item))
      $('descripcion').textContent = p.descripcion
      enviar.disabled = false
      enviar.onclick = () => {
        $('modal').close()
        presentar(p.id)
      }
    })
    item.prepend(icono(p))
    lista.append(item)
  }
  if (!lista.children.length) $('descripcion').textContent = 'Aún no tienes pruebas.'
}

const carteles = {objecion:'¡OBJECIÓN!',protesto:'¡PROTESTO!',tomaya:'¡TOMA YA!',momento:'¡UN MOMENTO!'}
async function animar(nodo,clase) {
  nodo.classList.add(clase)
  const animaciones = nodo.getAnimations({subtree:true}).filter(a => a.effect.target === nodo || nodo.id === 'cartel')
  await Promise.allSettled(animaciones.map(a => a.finished))
  nodo.classList.remove(clase)
}
export async function efecto(nombre) {
  if (!nombre) return
  const cartel = $('cartel')
  const texto = carteles[nombre]
  const tareas = []
  if (texto) {
    cartel.className = 'cartel cartel-' + nombre
    cartel.firstElementChild.textContent = cartel.firstElementChild.dataset.texto = texto
    tareas.push(animar(cartel,'activo'))
    audio.objecion()
  }
  if (nombre === 'golpe') audio.golpe()
  if (texto || nombre === 'flash') tareas.push(animar($('flash'),'activo'))
  if (texto || ['golpe','temblor'].includes(nombre)) tareas.push(animar($('sala'),'screen-shake'))
  if (nombre === 'zoom') tareas.push(animar($('escenario'),'zoom-dramatico'))
  await Promise.all(tareas)
}
