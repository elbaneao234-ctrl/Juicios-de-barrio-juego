/* ==========================================================================
   main.js — Punto de entrada                     (responsable: LÓGICA)
   Aquí se conectan el motor (engine.js) y la interfaz (ui.js).
   Ruta del caso: cambia RUTA_CASO para probar otros guiones.
   Truco de pruebas: index.html?escena=e06 empieza directamente en esa escena.
   ========================================================================== */

import { Engine } from './engine.js';
import * as UI from './ui.js';

const RUTA_CASO = 'data/caso1.json';

// El motor avisa a la interfaz mediante estos hooks
const engine = new Engine({
  onCaso:         caso => UI.prepararCaso(caso),
  onInicio:       () => UI.resetear(),
  onEscena:       escena => UI.mostrarEscena(escena),
  onCredibilidad: (valor, max) => UI.actualizarCredibilidad(valor, max),
  onEfecto:       nombre => UI.efecto(nombre),
  onFallo:        ({ penalizacion }) =>
    UI.mostrarAviso(`Esa prueba no contradice el testimonio. −${penalizacion} de credibilidad`),
  onFin:          tipo => UI.mostrarFin(tipo),
});

// La interfaz avisa al motor mediante estos handlers
UI.init({
  empezar:   () => engine.iniciar(new URLSearchParams(location.search).get('escena')),
  siguiente: () => engine.avanzar(),
  presentar: idPrueba => engine.presentarPrueba(idPrueba),
  reiniciar: () => engine.reiniciar(),
});

engine.cargarCaso(RUTA_CASO)
  .then(() => UI.habilitarInicio())
  .catch(err => UI.mostrarErrorCarga(err));

window.juego = { engine };   // para depurar desde la consola del navegador
