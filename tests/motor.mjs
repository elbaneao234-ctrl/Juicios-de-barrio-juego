import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Motor } from '../js/engine.js'
import { validar } from '../js/validar.js'

const datos = nombre => JSON.parse(readFileSync(new URL('../data/' + nombre + '.json',import.meta.url),'utf8'))
const actores = datos('personajes')
for (const id of datos('casos')) {
  const caso = datos('casos/' + id)
  assert.equal(id,caso.id)
  assert.deepEqual(validar(caso,actores),[])
}
const caso = datos('casos/caso1')
const roto = structuredClone(caso)
delete roto.escenas[0].id
roto.escenas[1].ir_a_escena = 'ausente'
roto.escenas.find(e => e.id === 'ronda1').declaraciones[1].contradiccion.prueba_id = 'fantasma'
const errores = validar(roto,actores).join(' ')
for (const texto of ['falta id','ausente','fantasma']) assert.ok(errores.includes(texto))
for (const opcion of [0,1]) {
  let m = new Motor(caso)
  const recorrido = []
  const soluciones = ['karaoke','video','taper']
  assert.equal(m.pruebas.length,4)
  while (!m.fin && recorrido.length < 60) {
    recorrido.push(m.escena.id)
    if (m.opciones.length) m.elegir(m.opciones[opcion])
    else if (m.escena.tipo === 'testimonio') {
      m.avanzar(-1)
      assert.equal(m.estado.indice,2)
      m.avanzar()
      assert.equal(m.estado.indice,0)
      const id = soluciones.shift()
      if (id === 'taper') assert.match(m.pruebas.find(p => p.id === id).descripcion,/184/)
      for (let n = 0; n < 3 && !m.frase.contradiccion; n++) m.avanzar()
      m = new Motor(caso, JSON.parse(JSON.stringify(m.estado)))
      assert.equal(m.presentar(id).acierto,true)
    } else m.avanzar()
  }
  assert.equal(m.escena.tipo,'victoria')
  assert.equal(soluciones.length,0)
  assert.equal(recorrido.includes('honores'),opcion === 0)
}
const m = new Motor(caso,null,'ronda1')
assert.equal(m.presentar('video'),undefined)
for (let i=1;i<=4;i++) {
  assert.equal(m.presentar('galleta').acierto,false)
  assert.equal(m.estado.vida,100-25*i)
}
assert.equal(m.escena.tipo,'derrota')
assert.equal(new Motor(caso,null,'ronda3').pruebas.length,5)
console.log('OK · catálogo, validación, ramas, navegación, inventario, guardado y finales')

const instituto = datos('casos/caso2')
for (const ruta of [0,1]) {
  let partida = new Motor(instituto)
  const pasos = []
  const respuestas = ['clase','radio','correo']
  while (!partida.fin && pasos.length < 65) {
    pasos.push(partida.escena.id)
    if (partida.opciones.length) partida.elegir(partida.opciones[ruta])
    else if (partida.escena.tipo === 'testimonio') {
      const prueba = respuestas.shift()
      if (prueba === 'clase') assert.equal(partida.presentar('radio'),undefined)
      if (prueba === 'correo') assert.match(partida.pruebas.find(p=>p.id === prueba).descripcion,/22:41/)
      for (let i=0;i<3 && !partida.frase.contradiccion;i++) partida.avanzar()
      partida = new Motor(instituto,partida.estado)
      assert.ok(partida.presentar(prueba).acierto)
    } else partida.avanzar()
  }
  assert.equal(partida.escena.tipo,'victoria')
  assert.equal(respuestas.length,0)
  assert.equal(pasos.includes('relojfinal'),ruta === 0)
  assert.ok(pasos.includes('epilogo'))
}
const fallo = new Motor(instituto,null,'ronda2')
for (let i=0;i<4;i++) fallo.presentar('horario')
assert.equal(fallo.escena.tipo,'derrota')
console.log('OK · caso 2, coartadas, correo, epílogo y derrota')
