import { sprite } from './arte.js'
import * as audio from './audio.js'

const sala = document.querySelector('#sala')
const fondo = document.querySelector('#fondo')
const reparto = document.querySelector('#reparto')
const fallo = document.querySelector('#veredicto')
const reducido = matchMedia('(prefers-reduced-motion: reduce)')
const puestos = new Map()
let protagonista, tiempo, fotograma

export function desmontar() {
  cancelAnimationFrame(fotograma)
  clearTimeout(tiempo)
  puestos.clear()
  reparto.replaceChildren()
  protagonista = null
  sala.classList.remove('ganado','general')
  fallo.hidden = true
  const lienzo = document.querySelector('#fiesta')
  lienzo.width = 1
  fondo.style.removeProperty('--paneo')
}

function situar(actor, estado, principal) {
  let puesto = puestos.get(actor.id)
  if (!puesto) {
    puesto = document.createElement('div')
    puesto.className = 'puesto'
    puesto.style.setProperty('--lado', Math.sign(actor.posicion || 0))
    puesto.innerHTML = '<div class="figura"></div>'
    puestos.set(actor.id, puesto)
    reparto.append(puesto)
    puesto.getBoundingClientRect()
  }
  const figura = puesto.firstElementChild
  const plano = actor.sprites?.[estado] ?? actor.planos?.[estado] ?? estado
  if (figura.dataset.plano !== String(plano)) {
    const anterior = figura.firstElementChild
    const imagen = sprite(actor,estado)
    figura.replaceChildren(imagen)
    figura.dataset.plano = plano
    if (anterior && principal && !reducido.matches) {
      figura.animate([
        {transform:'translateY(2%) scale(.98)'},
        {transform:'translateY(-1%) scale(1.025)',offset:.32},
        {transform:'none'}
      ],{duration:280,easing:'ease-out'})
    }
  }
  puesto.classList.toggle('principal',principal)
  puesto.classList.toggle('reaccion',!principal)
}

export function encuadrar(actor,estado,escena,actores) {
  const lugar = escena.fondo || 'sala.png'
  const traslado = fondo.dataset.lugar !== lugar
  if (traslado) {
    fondo.dataset.lugar = lugar
    fondo.style.backgroundImage = 'linear-gradient(0deg,#130e22a8,transparent 58%), url("assets/img/' + lugar + '"), url("assets/img/sala.png")'
  }
  const cambia = protagonista !== actor.id || traslado
  const otro = actores.get(escena.reaccion?.personaje)
  for (const [id,nodo] of puestos) {
    if (id !== actor.id && id !== otro?.id) nodo.classList.remove('principal','reaccion')
  }
  if (cambia) {
    if (protagonista && !reducido.matches) audio.barrido()
    if ((!protagonista || traslado) && escena.apertura && !reducido.matches) {
      sala.classList.add('general')
      tiempo = setTimeout(() => sala.classList.remove('general'),850)
    } else sala.classList.remove('general')
    protagonista = actor.id
  }
  sala.classList.toggle('duelo',!!otro)
  fondo.style.setProperty('--paneo', -(actor.posicion ?? 0)*13 + '%')
  if (otro) situar(otro,escena.reaccion.emocion ?? 'neutro',false)
  situar(actor,estado,true)
}

// Dos cañones laterales y un segundo lanzamiento al caer el sello.
function confeti() {
  const canvas = document.querySelector('#fiesta')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const escala = Math.min(2,devicePixelRatio)
  const w = canvas.clientWidth, h = canvas.clientHeight
  canvas.width = w*escala
  canvas.height = h*escala
  ctx.scale(escala,escala)
  const colores = ['#ffc632','#fff2ab','#ff5854','#45e5de','#fff','#ed9438']
  const piezas = Array.from({length:220},(_,i) => ({
    lado:i%2, inicio: .33 + (i%3===0 ? .8 : 0) + Math.random()*.32,
    vx: .11 + Math.random()*.53, vy: 1.1 + Math.random()*.82,
    giro: 3 + Math.random()*10, radio: 3 + Math.random()*5,
    color:colores[i%colores.length]
  }))
  const inicio = performance.now()
  function pintar(ahora) {
    const t = (ahora-inicio)/1000
    ctx.clearRect(0,0,w,h)
    for (const p of piezas) {
      const dt = t-p.inicio
      if (dt < 0) continue
      const x = w*(p.lado + (p.lado ? -1 : 1)*p.vx*(1-Math.exp(-dt))*1.6)
      const y = h*(.94-p.vy*dt+.72*dt*dt)
      if (y>h+15) continue
      ctx.save()
      ctx.translate(x + 14*Math.sin(dt*p.giro),y)
      ctx.rotate(dt*p.giro)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.radio,-2,p.radio*2,5*Math.cos(dt*p.giro*.72))
      ctx.restore()
    }
    if (t<4.4) fotograma=requestAnimationFrame(pintar)
  }
  fotograma=requestAnimationFrame(pintar)
}

export function celebrar(motor) {
  sala.classList.add('ganado')
  fallo.querySelector('strong').textContent = motor.escena.veredicto || '¡Victoria!'
  fallo.querySelector('span').textContent = 'Credibilidad · ' + Math.round(100*motor.estado.vida/motor.max) + '%'
  fallo.hidden = false
  audio.victoria()
  if (!reducido.matches) confeti()
}
