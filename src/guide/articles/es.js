export const spanishGuideArticles = Object.freeze({
  "basic-controls": Object.freeze({
    title: "Controles básicos",
    source: `Aprende a moverte, atacar y abrir el mapa. [Practicar los controles básicos](lesson:basic)

## Movimiento y ataque {#move}
| Dispositivo | Moverse | Esprintar | Apuntar | Atacar | Cambiar de arma |
| --- | --- | --- | --- | --- | --- |
| Teclado y ratón | \`WASD\` o las flechas | Mantén \`Shift\` | Ratón | Mantén \`Space\`, \`J\` o el botón izquierdo del ratón | \`F\`, \`1\`/\`2\` o \`Q\`/\`E\` |
| Mando | Stick izquierdo | Pulsa el stick izquierdo | Stick derecho | Botón de ataque indicado en pantalla | Botón de cambio de arma indicado en pantalla |
| Pantalla táctil | Stick en la esquina inferior izquierda | Mantén «DASH» | Automático | Mantén «Atacar» | Botón de arma que muestra «Espada» o «Pistola» |

En «Controles», dentro de Configuración, cambia el modo del puntero a «Mover a un punto» para indicar un destino al seleccionar el suelo o perseguir a un enemigo al seleccionarlo. Consulta [Armas y progresión del héroe](article:combat#combat) para configurar los ataques y las acciones automáticas.

![](image:adventure-overview)

## Pausa y mapa {#map}
Para pausar, pulsa \`P\` o \`Esc\` en PC, toca «Ⅱ» en la pantalla táctil o pulsa el botón de menú del mando. Para abrir directamente el mapa completo, usa \`M\` en PC, «MAP» en la pantalla táctil o el botón de vista del mando. También puedes hacer clic o tocar el minimapa.
[Exploración y mapa](article:exploration#map)

## Cómo usar esta guía {#guide-navigation}
Con el mando, elige un artículo con arriba y abajo en la cruceta y desplaza el texto con el stick derecho. Si el artículo tiene botones, pulsa derecha o el botón de confirmación para entrar en el texto. Usa arriba y abajo para elegir un botón y confirma para activarlo. Pulsa izquierda o Atrás para volver al índice. Pulsa Atrás en el índice para cerrar la guía.
En PC puedes hacer clic en el índice o en los botones del artículo y usar la rueda del ratón para leer. En una pantalla estrecha, alterna entre «Índice» y «Leer el artículo» y desplaza el texto con el dedo.`
  }),
  "introduction": Object.freeze({
    title: "Tu primera partida",
    source: `Yuソーカイアクション es un juego con vista desde arriba en el que recorres mazmorras, derrotas enemigos con espada o pistola y mejoras a tu héroe. También puedes crear tu propio mundo colocando terreno y enemigos.

## Tu primera aventura {#first-adventure}
- Para probar los controles, abre «Cómo jugar» en la pantalla de título, elige «Tutorial práctico» y selecciona «Práctica de controles básicos».
- Para entrar directamente en una aventura, abre «Desafío» en «Jugar» y selecciona «Bosque de principiantes», en «Mundo de la naturaleza (mundo A)».
- Para recorrer el terreno sin combatir, abre «Juego libre» en «Jugar» y activa «Modo de exploración» antes de salir.

Lee [Controles básicos](article:basic-controls#move) y [Armas y progresión del héroe](article:combat#combat) para empezar a moverte y combatir. Abre los demás artículos cuando necesites consultar una función.

## Elige cómo jugar {#modes}
| Si quieres… | Abre… |
| --- | --- |
| Afrontar mazmorras de dificultad fija | [Desafío](article:challenge#select) |
| Elegir el mundo, la mazmorra y el tipo de generación | [Juego libre](article:free-play#depart) |
| Visitar mundos distintos a medida que avanzas de piso | [Mugen Jigen](article:mugen-jigen#visits) |
| Elegir un mundo por su terreno y su paisaje | [MME](article:generated-worlds#select) |
| Combinar una dimensión y varios bloques | [BlockDim](article:block-dim#dimensions) |
| Colocar terreno y enemigos y jugar en tu creación | [Mis mundos](article:workshop#edit) |

Si «Otras mazmorras especiales» aparece en «Jugar», puedes entrar desde ahí. Cada mazmorra especial guarda su propio progreso.`
  }),
  "exploration": Object.freeze({
    title: "Exploración y mapa",
    source: `Si pierdes de vista el camino o quieres localizar a los enemigos o las escaleras, abre el minimapa o el mapa completo.

## Consulta el mapa {#map}
El minimapa, en la esquina superior derecha, muestra tu posición y el terreno. Para ver una zona más amplia, selecciona «Abrir mapa completo» en «Mapa» desde la pausa. En «Detalles» del mapa completo puedes consultar información sobre el punto seleccionado.
En Configuración puedes activar o desactivar las rutas hacia enemigos y escaleras. Este ajuste solo cambia las indicaciones del mapa.

## Usa las escaleras {#stairs}
Para continuar, derrota a los enemigos o cumple el objetivo propio del piso. Entra en las escaleras para ir al siguiente piso. Completar el objetivo en el último piso termina la mazmorra. Consulta el objetivo y comprueba si las escaleras están abiertas.
En Juego libre y BlockDim, el modo de exploración te permite salir sin enemigos. Desactívalo antes de salir si quieres derrotar enemigos y ganar EXP.
[Volver a los controles básicos](article:basic-controls#map)`
  }),
  "combat": Object.freeze({
    title: "Armas y progresión del héroe",
    source: `Elige el arma según la distancia a los enemigos para acertar con más facilidad.

## Cuándo usar la espada o la pistola {#combat}
| Arma | Cómo funciona | Cuándo usarla |
| --- | --- | --- |
| Espada | Golpea de cerca, delante del héroe. Puede alcanzar a varios enemigos a la vez. | Cuando los enemigos están cerca o agrupados. |
| Pistola | Acierta a un enemigo a distancia en la dirección de apuntado. Inflige menos daño cuanto más lejos esté. | Para atacar primero a un enemigo al otro lado de un pasillo. |

Los muros bloquean los ataques. Cuando veas el aviso de un ataque de jefe, sal de su alcance antes de volver a atacar.
«Ataque automático» ataca a los enemigos que estén al alcance del arma actual. «Combate automático» se acerca a los enemigos y, al acabar el combate, va hacia las escaleras. Puedes cambiar ambos ajustes en «Juego», dentro de Configuración.

## Orbes de EXP y de curación {#growth}
Los enemigos derrotados dejan orbes azules de EXP que se acercan al héroe al cabo de un momento. Al acumular EXP, el héroe sube de nivel y mejora en combate. Acércate a los orbes verdes para recogerlos y recuperar HP. Si te queda poca vida, comprueba dónde están los enemigos antes de recogerlos.

En «Héroe» del menú de pausa puedes ver el nivel, los HP, la EXP, el equipo y el total de enemigos derrotados. La información de combate detallada calcula la fuerza a partir de tu nivel actual. Al llegar al Niv. 1001, el héroe despierta y cambia de aspecto. La aventura principal conserva el nivel y la EXP del héroe mientras practicas o pruebas tus creaciones.

## Al terminar el combate {#battle-end}
Al derrotar al último enemigo de un combate, suena el aviso de fin. Con la música estándar, después vuelve la pista del escenario. Si usas el reproductor de música, se aplican tus ajustes de reproducción.`
  }),
  "challenge": Object.freeze({
    title: "Mazmorras del modo Desafío",
    source: `En la pantalla de título, abre «Desafío» desde «Jugar» y elige el mundo y la mazmorra. Hay 101 mazmorras repartidas en 11 mundos.

## Elige una mazmorra {#select}
Puedes entrar en cualquier mazmorra desde el principio. Si es tu primera vez, puedes elegir «Bosque de principiantes», en «Mundo de la naturaleza (mundo A)». Indicaciones como «mundo A» conservan la identificación que tenía cada mundo en Yu Roguelike.
Antes de entrar, revisa el nivel recomendado y el número de pisos en Detalles de la mazmorra. La fuerza de los enemigos depende de la mazmorra. Usas el nivel y el equipo del héroe de la aventura principal. La EXP y el progreso que consigues aquí se aplican también en ella.

## Mazmorras normales y mixtas {#layouts}
En una mazmorra normal, el terreno se genera según el tipo de mazmorra. En una mixta, el juego sortea el modo de generación o el mundo para cada piso. Si sale un mundo de varios pisos, usa uno de sus pisos internos. El aspecto también varía según el atributo del mundo seleccionado en Desafío.

## Continúa una partida {#resume}
Desde la selección de mundo, elige la opción de continuar Desafío para volver al piso guardado. Las partidas en curso y las marcas de Desafío se guardan aparte de Juego libre y los demás modos. Si tienes un guardado antiguo en el que el héroe progresaba por separado, puedes conservar las marcas. Para volver a jugar en la mazmorra en curso tendrás que volver a entrar desde el principio.
Consulta [Al terminar el combate](article:combat#battle-end) para saber cuándo suena el aviso final y cambia la música estándar.`
  }),
  "free-play": Object.freeze({
    title: "Sal de aventura en Juego libre",
    source: `Abre «Juego libre» desde «Jugar» en la pantalla de título para elegir el tipo de generación y la mazmorra.

## Empieza una aventura {#depart}
Elige «Mundo», «Mazmorra» y «Generación», comprueba la selección y elige la opción para empezar en el piso 1. Los mundos A a J tienen diez mazmorras cada uno. El mundo X tiene una. Activa «Modo de exploración» antes de salir si quieres recorrer el terreno sin enemigos.

## Ajustes de generación {#generation}
En «Generación avanzada» puedes ajustar las opciones del sorteo y el peso de cada opción. También puedes ver el tamaño del terreno y la semilla. Guarda un marcador para recuperar combinaciones que uses a menudo.
Para reproducir un terreno, anota el método de generación, la semilla, el tamaño y los mods habilitados.

## Continúa una aventura {#resume}
Si aparece «Continuar», comprueba el destino y el piso antes de elegirlo. Si una nueva salida afecta a la partida guardada, el juego te muestra los cambios antes de confirmarlos. Si quieres seguir con esa partida, cancela y elige «Continuar».`
  }),
  "mugen-jigen": Object.freeze({
    title: "Viaja entre mundos en Mugen Jigen",
    source: `Elige «Mugen Jigen» desde «Jugar» en la pantalla de título. Al pasar de piso, se elige al azar un mundo para la próxima visita.

## Visita distintos mundos {#visits}
Al elegir «Empezar aventura», el juego sortea un destino entre las opciones de generación. El terreno y los requisitos para usar las escaleras dependen del lugar. Hay pisos con enemigos y pisos de exploración. Consulta el aviso de salida antes de avanzar.
Si sale un mundo de varios pisos, uno de sus pisos internos se convierte en un piso de Mugen Jigen.

## Reanuda la aventura {#resume}
Puedes abrir una partida guardada desde la pantalla de Mugen Jigen. Si los mods activos coinciden, continúas la misma visita. Si cambia la configuración, conservas el piso alcanzado y el progreso del héroe, y se genera un nuevo destino para ese piso.
Por ejemplo, si cambias los mods durante el piso 120, empezarás en una nueva versión de ese mismo piso. Consulta [Mods y partidas guardadas](article:mods#saves) para ver cómo afecta el cambio a cada tipo de guardado.`
  }),
  "generated-worlds": Object.freeze({
    title: "Elige un mundo de MME",
    source: `Abre «MME» desde «Jugar» en la pantalla de título para elegir el terreno y el paisaje de tu aventura. Cada mundo tiene su propio terreno, combates y objetivos.

## Elige el mundo {#select}
- Para un sorteo, elige el método, la temática y la geografía y pulsa la opción de sortear un mundo y salir.
- Para elegir un mundo concreto, acota las opciones por categoría o con el buscador y entra en el mundo seleccionado. Consulta también los detalles de rendimiento y los mods necesarios.
- Si eliges aplicar el mundo a Juego libre, podrás seleccionarlo como destino en ese modo.

Si quieres evitar mundos exigentes, excluye del sorteo los mundos experimentales y de alto consumo de recursos.

## Reproduce el mismo terreno {#seed}
La semilla es un número que interviene en la generación del terreno. Para reproducir el mismo mundo, usa la misma semilla, las mismas condiciones de generación y la misma configuración de mods. Elige el mundo y edita el campo de la semilla para entrar con el número que has indicado.

## Continúa en MME {#resume}
En la gestión de guardados, elige la opción de reanudar una partida de MME. Comprueba el mundo guardado y los mods que requiere antes de continuar. Si no puedes abrir la partida, consulta [Mods y partidas guardadas](article:mods#saves).`
  }),
  "block-dim": Object.freeze({
    title: "Aventuras de BlockDim",
    source: `En la pantalla de título, abre «BlockDim» desde «Jugar». Combina una dimensión y tres bloques para determinar la mazmorra. [Practicar con BlockDim](lesson:block-dim)

## Elige una combinación {#dimensions}
| Campo | Qué eliges |
| --- | --- |
| Dimensión | Una de las 26 dimensiones. Determina, entre otras cosas, el nivel base de la combinación. |
| 1st, 2nd, 3rd | Un bloque en cada campo. Se combinan los tipos de generación, el tamaño, la profundidad y los modificadores de nivel. |
| NESTED | Un valor independiente de la dimensión y los bloques. Revisa el efecto de los cambios en los detalles de la combinación. |

Elige los cuatro componentes y revisa el nivel recomendado, la profundidad, la semilla y las posibles generaciones mixtas en los detalles de la combinación. También puedes sortear una combinación.

## Sal de aventura y guarda combinaciones {#launch}
Elige la opción para salir con la combinación mostrada. Si quieres buscar una combinación cercana al nivel actual del héroe, usa el sorteo por nivel actual.
Puedes ver el historial de salidas y tus marcadores en «Historial y guardados». Guarda una combinación para volver a cargarla en los campos de selección. Si falta un mod necesario para una combinación, instálalo o elige otra.`
  }),
  "workshop": Object.freeze({
    title: "Crea un mundo en Mis mundos",
    source: `En la pantalla de título, abre «Mis mundos» desde «Otros». En el modo Dios puedes colocar terreno y enemigos y probar al instante el mundo que has creado. [Practicar la creación de mundos](lesson:workshop)

## Edita con Popit {#edit}
Pulsa \`Tab\` con el teclado, toca el botón Popit en pantalla o pulsa el botón de detalles indicado en el mando. Elige la herramienta que necesitas.

| Si quieres… | Abre en Popit… |
| --- | --- |
| Crear muros o suelos | «Pincel de muros» o «Pincel de suelos» en «Caja de herramientas» |
| Colocar enemigos u objetos | «Bolsa de materiales» |
| Añadir adornos como flechas, pegatinas o color | «Decoración» |
| Mover o editar algo que ya has colocado | «Cursor de Popit» |

Dos círculos marcan la punta del cursor de Popit. En PC y en pantalla táctil, arrastra el objeto. Con un mando, pon el cursor sobre él, confirma para agarrarlo y confirma otra vez en el destino para colocarlo. La vista previa muestra la herramienta o el material actual. Puedes seguir colocando el mismo material mientras esté seleccionado.
En el modo Dios, los enemigos no te atacan. Cambia el tiempo del mundo con el control en pantalla, con \`T\` en PC o con arriba en la cruceta. El borde verde indica que solo ese objeto está detenido para editarlo. Para volver a ponerlo en movimiento, elige «Terminar edición» en PC o en pantalla táctil, o cierra Popit por completo con el mando.

## Genera el mundo otra vez {#regenerate}
Elige «Generar un mundo» en la «Caja de herramientas» de Popit y revisa la confirmación. Se sustituye el terreno y se retiran los objetos colocados. Si quieres conservar el trabajo actual, usa antes «Guardar proyecto» en el menú de pausa.
Popit se cierra al confirmar. Cuando termina la generación, vuelves al modo Dios y puedes moverte con normalidad. Si cancelas la generación, puedes seguir editando los objetos actuales.

## Prueba al instante o juega desde el principio {#playtest}
| Modo | Cómo abrirlo | Qué ocurre al volver |
| --- | --- | --- |
| Prueba en vivo | Selecciona «Prueba en vivo», pulsa \`G\` en PC o abajo en la cruceta. | Vuelves al elegir «Volver al modo Dios» o si tus HP llegan a 0. Se mantienen los cambios del mundo ocurridos durante la prueba. |
| Partida completa | Selecciona «Partida completa» en «Resumen» del menú de pausa. | Si eliges «Volver a editar» en «Resumen» del menú de pausa, regresas al proyecto tal como estaba antes de empezar. |

Puedes ajustar el nivel del héroe y de los enemigos en el proyecto. Con nivel de enemigo automático, se toma como referencia el nivel del héroe al iniciar la prueba. La música estándar cambia al empezar un combate durante la prueba. Colocar enemigos en el modo Dios mantiene la música de exploración.

## Guarda tus proyectos {#projects}
Usa «Guardar proyecto» en el menú de pausa para guardar los cambios. Elige «Guardar como» para conservar otra versión. Encontrarás los proyectos guardados en la selección de proyectos. Si usas una imagen fija, impórtala, marca las zonas transitables y bloqueadas con las herramientas de paso y prueba los recorridos.
Para llevar un proyecto a otro dispositivo o navegador, ábrelo en el entorno de origen. Pon el juego en pausa, entra en «Personaje» y en «Información y exportación del proyecto». Elige «Exportar proyecto» para guardar un archivo .yuworld.json. En el destino, abre «Otros» y luego «Mis mundos» desde la pantalla de título. Elige «Abrir un archivo de proyecto» y selecciona el archivo. Cuando se abra, usa «Guardar proyecto» en el menú de pausa para conservarlo en la lista. Si el juego indica que hacen falta mods, instala las versiones que te pida.

Para usar el mundo como destino de la aventura principal, elige «Exportar como mod para la aventura». Después, importa el archivo .yuactionmod en «Gestión de mods», desde la pantalla de título.`
  }),
  "mods": Object.freeze({
    title: "Gestión de mods",
    source: `Los mods son paquetes que añaden métodos de generación, estilos visuales o sonido. Termina tu salida y abre «Gestión de mods» desde la pantalla de título para cambiar la configuración.

## Instala mods y sus dependencias {#dependencies}
Para añadir un paquete local, elige la opción de inspeccionar e importar y selecciona el archivo .yuactionmod. Instala y activa primero los paquetes de los que dependa. Desde la lista puedes activar o desactivar cada paquete por separado.

| Operación en grupo | Qué cambia |
| --- | --- |
| Instalar o actualizar todos los mods disponibles | Instala y activa las versiones actuales disponibles en la distribución. |
| Actualizar los mods activos | Actualiza los mods de la distribución que están activos. |
| Desactivar todos los mods adicionales (vanilla) | Desactiva los paquetes adicionales y conserva sus archivos. |

Al iniciar el juego se carga la última configuración que aplicaste. Para volver a vanilla, elige «Desactivar todos los mods adicionales (vanilla)» y revisa la confirmación. Una operación programada desde las opciones para el próximo inicio se intenta una sola vez, al iniciar de nuevo. Si el cambio exige descartar una partida guardada, el juego se inicia con la configuración actual.

## Cambios que afectan a partidas guardadas {#saves}
Si un guardado de la aventura normal o de BlockDim usa un mod que quieres cambiar, se te pide que confirmes si quieres descartar ese guardado. Cancela la operación y conserva la configuración de mods actual para seguir con esa partida.
Si un guardado de MME independiente requiere el mod, la configuración queda bloqueada. Descarta ese guardado desde «Gestión de guardados» en MME solo si ya no quieres continuarlo. Mugen Jigen puede crear una nueva visita sin perder el piso alcanzado ni el progreso del héroe. [Reanudar Mugen Jigen](article:mugen-jigen#resume)`
  }),
  "music": Object.freeze({
    title: "Usa el reproductor de música",
    source: `Durante la aventura, selecciona «Música» en la pausa y abre el reproductor de música.

## Reproduce tu música {#player}
Añade archivos de audio en «Biblioteca» o vincula una carpeta si el dispositivo lo permite. En «Reproductor», activa «Música del usuario» y elige una pista.
Puedes escuchar las pistas en orden o al azar. Si eliges avanzar al terminar cada pista, cambiar de piso no interrumpe la reproducción. Si eliges avanzar al terminar la pista o cambiar de piso, ambos eventos pasan a la siguiente pista. Si eliges avanzar solo al cambiar de piso, la pista seleccionada se repite en el piso actual. Para volver a la música estándar, abre «Música» en el menú de pausa y desactiva la música del usuario.

En «Biblioteca», selecciona una pista de la lista y usa «Subir la pista» o «Bajar la pista» para cambiar su posición. Para quitar solo una, elige «Quitar la pista seleccionada». Para quitar las pistas de una carpeta, usa «Abrir la lista de carpetas», elige la carpeta y pulsa «Desvincular la carpeta seleccionada». «Quitar todos los vínculos» desvincula todas las carpetas y vacía la lista, incluidas las pistas añadidas por separado. Lee el aviso y confirma de nuevo o vuelve atrás para cancelar. Los archivos de audio originales se conservan en el dispositivo.

## Ajusta el sonido {#effects}
En «Calidad de sonido» encontrarás el ecualizador para equilibrar las frecuencias, el de-esser para suavizar los agudos molestos y el ajuste de volumen con limitador para reducir las diferencias entre pistas y los picos bruscos. Aplica los cambios al volver desde la pantalla de configuración.
En Android, puede que tengas que volver a seleccionar los archivos. Si el juego no los encuentra, consulta [Solución de problemas](article:troubleshooting#problems).

## Analizar la sonoridad de las pistas {#analyze}
En el reproductor de música, abre «Sonido» → «Corrección de sonoridad y limitador» → «Abrir los ajustes avanzados» para medir las pistas y corregir su sonoridad. «Analizar la pista seleccionada» mide la pista que has seleccionado. «Detener la reproducción y analizar las pistas pendientes» mide las pistas sin resultado y «Detener la reproducción y analizar todas las pistas» también vuelve a medir las ya analizadas. Las dos opciones por lotes detienen la reproducción. Para interrumpir el análisis, elige «Cancelar el análisis».

Para borrar los resultados guardados, selecciona «Borrar la caché de análisis». Cuando aparezca «Vuelve a seleccionar para confirmar», elige el mismo elemento otra vez. Se conservan la lista de pistas, los archivos de audio originales y los ajustes de sonido.

«Restablecer la normalización y el nivelador» devuelve la normalización y el nivelador a sus valores predeterminados. Elige esta opción y, cuando aparezca «Vuelve a seleccionar para confirmar», selecciónala una vez más. Para guardar estos ajustes, elige «Aplicar y volver».`
  }),
  "settings": Object.freeze({
    title: "Configuración y partidas guardadas",
    source: `Abre «Configuración» desde la pantalla de título o el menú de pausa.

## Cambia la configuración {#options}
| Sección | Ajustes principales |
| --- | --- |
| Juego | Ataque y combate automáticos, y comportamiento tras completar una exploración normal. |
| Controles | Modo del puntero, ayuda al apuntar, vibración e inversión vertical del stick derecho. |
| Pantalla | Tamaño del texto y de la interfaz, sacudidas de la pantalla y rutas hacia enemigos y escaleras. |
| Sonido | Volumen general, música, efectos, sonido ambiental y audio durante la pausa. |
| Mods y visibilidad | Calidad de los efectos, partículas y reducción de oscuridad, destellos y brillos. |
| Datos | Exportación e importación del progreso. |

## Transfiere tus datos guardados {#saves}
En el dispositivo o navegador de origen, abre «Configuración» desde la pantalla de título, entra en «Datos» y elige «Exportar partidas guardadas». El archivo JSON reúne el progreso del héroe, las partidas de aventura de cada modo y los ajustes. En el destino, elige «Importar partidas guardadas» en esa misma pantalla y selecciona el archivo. Al confirmar, se sustituyen el héroe, las partidas de aventura y los ajustes que ya haya en el destino. Exporta primero cualquier partida que quieras conservar y revisa en la confirmación qué se va a sustituir.

Los proyectos de Mis mundos, la biblioteca de música y los paquetes de mods quedan fuera de este archivo JSON. Lleva los proyectos en archivos .yuworld.json e instala en el destino las versiones de los mods que necesites. Desde «Biblioteca», vuelve a añadir los archivos de audio originales o a vincular la carpeta si el nuevo entorno lo permite.

## Pausa y reanudación {#continue}
Para interrumpir una aventura, vuelve a la pantalla de título desde «Sistema» en el menú de pausa. Usa «Continuar» para la aventura principal o el menú de reanudación de cada modo, como Desafío o MME. Para recuperar un guardado normal del dispositivo, abre la misma dirección en el navegador donde lo guardaste.`
  }),
  "troubleshooting": Object.freeze({
    title: "Solución de problemas",
    source: `Antes de cambiar los ajustes o los guardados, revisa el mensaje en pantalla y el destino de la aventura.

## Busca el problema {#problems}
| Problema | Qué comprobar |
| --- | --- |
| No encuentro mi partida guardada | Comprueba si estás en la misma aplicación, el mismo navegador y la misma dirección. Revisa también las pantallas de reanudación de MME y Desafío. |
| Un mundo no está disponible | Comprueba los mods que requiere en el selector de mundos. Habilita los paquetes necesarios en «Gestión de mods» desde la pantalla de título. |
| No puedo desactivar un mod | Comprueba qué partida guardada usa el mod. Si quieres continuarla, conserva la configuración actual. |
| No puedo reproducir música | Vuelve a seleccionar el archivo o la carpeta en la biblioteca y comprueba si «Música del usuario» está activada. Puede que puedas empezar el piso actual con la música estándar. |
| La pantalla está demasiado oscura o los destellos son intensos | En «Mods y visibilidad», dentro de Configuración, puedes reducir la oscuridad, los destellos y los brillos. |
| El mando no mueve al personaje | Comprueba la conexión y pulsa un botón en la pantalla de juego. Si estás en el menú de pausa, elige «Reanudar». |

Si falla la carga o la reanudación, apunta el motivo que aparece en el mensaje, el destino y los mods activos. Para conservar los guardados a los que puedes volver, comprueba qué datos se verán afectados antes de importar una configuración o descartar una partida.
[Configuración y partidas guardadas](article:settings#saves)`
  }),
  "glossary": Object.freeze({
    title: "Glosario",
    source: `Consulta los términos que aparecen en pantalla y en la guía.

## Términos de la aventura {#play-terms}
| Término | Significado |
| --- | --- |
| HP | Puntos de vida del héroe o del enemigo. Si el héroe llega a 0 HP, ya no puede combatir en esa partida. |
| EXP | Experiencia. Al acumularla, el héroe sube de nivel. |
| Niv. (Lv) | Nivel. Indica el progreso del héroe o la fuerza de los enemigos. |
| Semilla | Número que se usa para generar un mundo. |
| Continuar | Abrir una aventura guardada. |
| Modo de exploración | Ajuste de salida que permite explorar el terreno sin enemigos. |
| Mod | Paquete que añade terreno, materiales u otros recursos. |
| Vanilla | Configuración con los mods adicionales desactivados. |

## Términos de la creación de mundos {#create-terms}
| Término | Significado |
| --- | --- |
| Modo Dios | Modo de edición de Mis mundos. Los enemigos no atacan al héroe. |
| Popit | Menú para elegir herramientas y materiales. |
| Cursor de Popit | Cursor para seleccionar, agarrar y colocar objetos. |
| Prueba en vivo | Partida en el mundo que estás editando. |
| Partida completa | Prueba que conserva el estado previo del proyecto y lo recupera cuando vuelves a editar. |

[Juega en el mundo que has creado](article:workshop#playtest)`
  })
});
