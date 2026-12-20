# Juicio de Barrio · Guía de guion en cinco minutos

Abre la raíz del proyecto en VS Code y pulsa **Open with Live Server** sobre `index.html`. Guarda los JSON en UTF-8 y usa comillas dobles. Si dos personas trabajan a la vez, repartid los casos por archivo y acordad los identificadores compartidos antes de editar el reparto.

## 1. Cambiar una frase

Busca `e06` en `data/casos/caso1.json` y modifica `texto`. Para insertar una intervención, añade un objeto como este a la lista `escenas`, separado por comas de sus vecinos.

```json
{"id":"receso","tipo":"dialogo","personaje":"juez","emocion":"neutro","texto":"Se suspende la sesión… ¡Han traído churros!","cambio":{"en":22,"emocion":"contento"},"efecto":"golpe"}
```

El diálogo continúa por orden de lista. Para saltar a un destino concreto, añade `"ir_a_escena":"e10"`. La expresión cambia al alcanzar el carácter indicado en `en`. Los efectos disponibles son `golpe`, `flash`, `temblor`, `zoom`, `objecion`, `protesto`, `tomaya` y `momento`. Con `"esGiro":true` se aplica un zoom salvo que elijas otro efecto.

## 2. Añadir un personaje

Añade este objeto al array de `data/personajes.json`. Usa `"personaje":"luci"` en cualquier escena.

```json
{"id":"luci","nombre":"Luci · Portera","voz":315,"paleta":{"ropa":"#087d82","pelo":"#492a30","extra":"gafas"},"sprites":{"feliz":"luci_feliz.png"}}
```

La voz admite hercios positivos o los nombres `grave`, `medio`, `agudo`, `nervioso` y `susurro`. Los accesorios son `gafas`, `bigote`, `peluca`, `gorra`, `corbata` o `ninguno`. Las claves de `sprites` corresponden a emociones. Tanto los sprites como el campo opcional `imagen` de una prueba usan rutas relativas a `assets/img/`. Sin imagen se usa el retrato SVG o el campo `icono`.

## 3. Crear un caso jugable

Guarda este bloque en `data/casos/caso3.json`. Luego cambia `data/casos.json` a `["caso1","caso2","caso3"]`. El orden del catálogo determina el número del menú. El id del caso debe coincidir con su nombre de archivo sin extensión.

```json
{
  "id":"caso3", "titulo":"La tostadora del quinto", "version":1,
  "config":{"credibilidad_max":100,"penalizacion":25,"escena_inicial":"inicio","escena_derrota":"mal"},
  "pruebas":[
    {"id":"pan","nombre":"Tostada","descripcion":"Carbonizada.","icono":"🍞"},
    {"id":"foto","nombre":"Foto","descripcion":"Borrosa.","icono":"📷","oculta":true}
  ],
  "escenas":[
    {"id":"inicio","tipo":"decision","personaje":"defensa","texto":"¿Pedimos una ampliación?",
      "opciones":[
        {"texto":"Sí, y una lupa","activar":"lupa","ir_a_escena":"ampliar"},
        {"texto":"Con el zoom me vale","ir_a_escena":"ampliar"}
      ]},
    {"id":"ampliar","tipo":"dialogo","personaje":"juez","texto":"¡Se ve hasta la miga!","esGiro":true,
      "revelar":["foto"],"actualizar":{"foto":"A las 08:00 Manolo enchufa la tostadora en el ascensor."}},
    {"id":"ronda","tipo":"testimonio","personaje":"testigo","titulo":"El desayuno",
      "fallo":"Así solo demuestra que tengo hambre.","pista":"Busca dónde enchufó la tostadora.",
      "declaraciones":[
        {"id":"a","texto":"Desayuno de pie."},
        {"id":"b","texto":"Nunca he enchufado nada en el ascensor.",
          "contradiccion":{"prueba_id":"foto","ir_a_escena":"lente","fallo":"El pan no identifica el lugar."}}
      ]},
    {"id":"lente","tipo":"dialogo","si":"lupa","personaje":"juez","texto":"Devuelvan la lupa. Es de mi madre."},
    {"id":"bien","tipo":"victoria","personaje":"juez","texto":"Absuelto. Que suba el desayuno."},
    {"id":"mal","tipo":"derrota","personaje":"juez","texto":"Condenado a rascar tostadas."}
  ]
}
```

Cada declaración tiene un id único dentro de la ronda. Reordénalas moviendo los objetos completos. Solo se acierta al presentar la prueba de la contradicción en esa frase. Puedes añadir `pista` y `fallo` a la ronda, a la declaración o a la contradicción. El nivel más concreto tiene prioridad.

Una escena, opción o contradicción acertada puede usar `activar` para guardar una bandera. Una escena con `si` se salta si falta la bandera y una opción con `si` se oculta. Deja una opción sin condición. Asegúrate de revelar cada prueba necesaria en todas las rutas.

**Prueba rápida.** Añade `?caso=caso3&escena=ronda` a la URL de Live Server. El salto prepara los objetos de escenas anteriores en orden de archivo, sin reconstruir elecciones ni sobrescribir la partida. Prueba las ramas desde el principio. Usa `?debug=1` para ver errores en pantalla y en consola. Sube `version` si cambias la estructura de un caso y quieres invalidar guardados antiguos. Opcionalmente, desde la raíz con Node 22.12 o posterior, ejecuta `node tests/motor.mjs`.

## Dirección de cámara y retratos

En cada personaje, `posicion` va de −1 (extremo izquierdo) a 1 (extremo derecho). El juez ocupa el centro con 0. En una escena puedes incluir `"apertura":true` para empezar desde un plano general. Para que un segundo actor reaccione añade `"reaccion":{"personaje":"fiscal","emocion":"asustado"}`. Elige a alguien del lado opuesto. En vertical la cámara centra al hablante. En la escena de victoria, `"veredicto":"¡Absuelto!"` personaliza el sello.

Los retratos del reparto original se guardan en dos PNG transparentes. Cada `atlas` contiene seis retratos en dos filas de tres. En `planos`, asigna a cada emoción su número de 0 a 5, de izquierda a derecha empezando arriba. El primer retrato de la segunda fila es el 3. Una ruta en `sprites` tiene prioridad para esa emoción, así que puedes sustituir un único retrato sin editar el atlas.

Para cambiar de escenario en cualquier intervención, usa por ejemplo `"fondo":"aula.png"`. Pon la imagen en `assets/img/` y repite el campo en las escenas que transcurren allí. Si lo omites vuelves al juzgado. La opción `"apertura":true` permite un plano general al entrar en un lugar nuevo.
