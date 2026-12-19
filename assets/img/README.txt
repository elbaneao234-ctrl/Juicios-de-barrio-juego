CARPETA DE IMÁGENES (responsable: ARTE)
=======================================

Ahora mismo está vacía y el juego funciona igual: cuando no encuentra una
imagen, dibuja un personaje placeholder en SVG (con el nombre del archivo
escrito en el pecho para que sepas cómo llamarlo).

En cuanto pongas aquí un PNG con el nombre correcto, el juego lo usa solo.
Es normal ver errores 404 en la consola del navegador por las imágenes que
aún no existen; no afectan al juego.


SPRITES DE PERSONAJES
---------------------
Formato: <personaje>_<expresion>.png
  - PNG con fondo transparente.
  - Proporción 1:2 (ancho:alto), por ejemplo 600x1200 px.
  - Cuerpo entero, con los pies pegados al borde inferior de la imagen.

El nombre lo escribes en el campo "sprite" de cada escena de data/caso1.json.
Los placeholders cambian la cara según palabras del nombre de la expresión:
  enfad / furios        -> enfadado
  asust / sorpr / miedo -> asustado
  sud / nervios         -> sudando
  feliz / sonri / triunf / content -> contento
  trist / derrot / llor -> triste
  (cualquier otra)      -> cara neutra

Sprites que usa data/caso1.json (El Caso del Táper de las 3 de la Mañana):
  Juez Anselmo:  juez_neutro.png  juez_sorprendido.png  juez_enfadado.png  juez_contento.png
  Fiscal Rebollo: fiscal_sonriente.png  fiscal_asustado.png
  Defensa:       defensa_enfadado.png  defensa_triunfante.png
  Manolo:        testigo_seguro.png  testigo_nervioso.png  testigo_asustado.png  testigo_sudando.png
  Paco:          paco_asustado.png  paco_feliz.png

Todos los prefijos (juez_, fiscal_, defensa_, testigo_, paco_) ya tienen paleta
propia en js/ui.js. Las expresiones nuevas (sorprendido, contento, asustado)
usan las caras del placeholder definidas en sus palabras clave.

Si creas un personaje nuevo, usa su nombre como prefijo (p. ej. doña
Remedios -> remedios_enfadada.png) y añade su color en PALETAS de js/ui.js
si quieres un placeholder con colores propios.


MÁS ADELANTE
------------
Fondos del juzgado, iconos de pruebas en imagen, etc. Cuando se añadan,
documenta aquí los nombres para que el equipo de lógica los conecte.
