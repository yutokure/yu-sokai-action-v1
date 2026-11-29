export default [
  {
    "id": "combat-intro",
    "title": "Hasta dónde llegan la espada y la pistola",
    "source": "## Prueba a acertar un golpe {#learn}\n\nPonte de cara al enemigo y da un tajo con la espada. Si fallas, acércate un poco y vuelve a intentarlo. Con que le des una vez, ya has cumplido el objetivo de esta práctica.\n\nLa espada alcanza a los enemigos cercanos que tienes delante. Si cambias a la pistola, puedes acertarle a uno al otro lado del pasillo. En la siguiente práctica, prueba a disparar desde un paso más atrás de donde blandiste la espada.\n\n## Cambia de arma en la práctica {#try}\n\nEn la [práctica de controles básicos](lesson:basic), los objetivos salen en este orden: caminar, esprintar, acertar con la espada, cambiar de arma y acertar con la pistola. Cuando el enemigo pierda HP por uno de esos ataques, verás el aviso de éxito. Si no recuerdas un botón, consulta las indicaciones de la práctica o los [controles básicos](article:basic-controls#move).\n\nLa EXP que consigas aquí se queda en la práctica. Si quieres volver a probar el mismo objetivo, elige la opción para reiniciar la práctica en el menú de pausa.",
    "search": [
      "ataque",
      "espada",
      "pistola",
      "cambiar de arma",
      "fallar un golpe",
      "controles básicos"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Busca por dónde disparar junto al muro",
    "source": "## Despeja la línea de tiro {#learn}\n\nTienes al enemigo a un paso y disparas, pero sus HP siguen intactos. Imagina una línea recta entre el héroe y el enemigo. Es la línea de tiro. Si pasa por un muro, muévete hacia un lado hasta que quede despejada.\n\nSi te cruzas con varios enemigos en un pasillo estrecho, fíjate en lo que hay al salir. En un espacio abierto puedes reunir a varios delante, a poca distancia, y alcanzarlos de un solo tajo. Con la pistola, puedes apuntar y acertarles de uno en uno.\n\n## Dispara desde el lado del muro {#try}\n\n[Prueba la línea de tiro](lesson:combat-use). Apunta al enemigo con el muro de por medio y dispara. Rodéalo por un lado hasta ver un paso hacia el enemigo, vuelve a encararlo y dispara otra vez. Busca una posición desde la que puedas quitarle HP sin acercarte demasiado.\n\nSi el paso está despejado y el tiro sigue sin acertar, comprueba hacia dónde mira el héroe. Mira al enemigo y detente para observar el resultado del siguiente disparo.",
    "search": [
      "línea de tiro",
      "muro",
      "apuntar",
      "colocarse",
      "pasillo",
      "varios enemigos"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Calcula de antemano el daño de un disparo",
    "source": "## ¿Qué cambia con la distancia? {#try}\n\n[Compara un disparo de cerca y otro de lejos](lesson:combat-analysis). Tanto el héroe como el enemigo están en el nivel 1. En el pasillo despejado, dispara desde 2 casillas de distancia y luego desde 8. Antes de disparar, calcula cuántos HP crees que perderá el enemigo en cada caso. En las dos pruebas, el enemigo empieza con todos sus HP.\n\nEn estas condiciones, el enemigo pierde de 5 a 8 HP de cerca y de 1 a 2 HP de lejos. Si repites desde la misma posición, puede salir otro valor. Un disparo por distancia no basta para conocer el daño máximo.\n\n## Descarta los decimales al final {#learn}\n\nCuando disparas a un enemigo de tu mismo nivel, se resta la mitad de la defensa del rival al valor de ataque. El resultado se multiplica por un factor de distancia y otro que depende del azar. En el nivel 1, el ataque del héroe es 10 y la defensa del enemigo es 5: al restar quedan 7,5. El factor de distancia de la pistola es 0,9 a 2 casillas y 0,3 a 8. El factor aleatorio va de 0,8 a 1,2. Tras multiplicarlos todos, se descarta la parte decimal.\n\nSi el mismo enemigo está a 10 casillas, el factor de distancia es 0,1. Incluso con el factor aleatorio máximo, 7,5 × 0,1 × 1,2 da 0,9. Aunque el enemigo esté al alcance y la línea de tiro esté despejada, sus HP no bajan.\n\nCon otro rival también pueden cambiar la defensa y la diferencia de nivel. Para investigar el efecto de la distancia, usa la misma arma y el mismo enemigo y cambia solo el sitio desde el que disparas.\n\nEn combate, COMBO cuenta los golpes encadenados y TOTAL DAMAGE suma el daño que causan. Un golpe de daño cero del mismo bando aumenta el contador y deja el total igual. Si el golpe de daño cero es del otro bando, el combo sigue como estaba. Cuando el otro bando sí hace daño, su propio contador empieza en uno. Al acabarse el tiempo, se reinicia el recuento y desaparece el indicador.",
    "search": [
      "daño",
      "distancia",
      "atenuación",
      "multiplicador",
      "ataque",
      "defensa",
      "azar",
      "redondeo hacia abajo",
      "COMBO",
      "TOTAL DAMAGE",
      "daño total",
      "daño acumulado",
      "daño cero"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Mil millones de un vistazo",
    "source": "Cuando se acumulen los ceros del poder de combate, prueba a cambiarle el traje al número. En [Cambiar el formato del nivel 71](lesson:power-intro) puedes ver cómo queda el mismo valor con varios formatos.\n\n## Una forma de saltarse la fila de ceros {#learn}\n1,000,000,000 J, 10億 J y 1.00×10⁹ J son tres maneras de mostrar el poder de combate del nivel 71. En la primera, las comas separan grupos de tres cifras a partir de la derecha. En la japonesa, una unidad 億 equivale a cien millones. Diez de esas unidades son mil millones.\n\n1.00×10⁹ se lee «uno por diez elevado a nueve». El 9 que va arriba es el exponente: aquí indica que hay que multiplicar el uno por diez nueve veces. Así, un uno seguido de nueve ceros cabe en un espacio pequeño.\n\n## Mira el poder de combate durante la aventura {#try}\nPon en pausa la aventura y abre «Héroe» para ver el poder de combate calculado a partir del nivel actual. En el nivel 1 verás 100 J. J es la unidad que usa el juego para mostrar el poder de combate. El daño se calcula por separado a partir del ataque, la defensa, el arma y otros factores.\n\nCambiar el formato durante la práctica deja el nivel y el poder de combate como estaban. Selecciona el formato japonés para encontrar «10億» y vuelve a la notación científica para localizar el 9 de arriba.",
    "search": [
      "poder de combate",
      "dígitos",
      "separador de miles",
      "mil millones",
      "decimal",
      "exponente",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "Cuándo aparece la notación científica",
    "source": "Si eliges la notación científica para el poder de combate del nivel 70, verás 794,328,235 J. Pasa al nivel 71 y aparecerá un 9 pequeño en la parte superior.\n\n## El punto en que cambia el formato {#learn}\nEn el juego, al llegar a mil millones en el formato científico, el poder de combate pasa a verse como 1.00×10⁹ J. El 1.00 de la izquierda es el coeficiente y lo multiplicamos por el 10⁹ de la derecha. Por ejemplo, 2,5×10⁹ vale dos veces y media mil millones, es decir, 2 500 millones.\n\nLos formatos K/M/B/T y japonés también abrevian los números grandes. B representa mil millones y T, un billón (10¹²), así que 1 B y 10億 valen lo mismo. Las abreviaturas inglesas cambian cada vez que el valor se multiplica por mil. Las unidades japonesas 万, 億 y 兆 cambian al multiplicarlo por diez mil.\n\nCon el formato «Al estilo de los juegos para móviles», 10¹² se muestra como «1T J» y 10¹⁵, que es mil veces mayor, como «1aa J». Después de T, el sufijo cambia a aa, luego a ab y así sucesivamente, cada vez que la cifra se multiplica por mil. La J final acompaña al poder de combate en la pantalla del juego.\n\n## Elige cómo leer el valor {#try}\nEn [Comparar los niveles 70 y 71](lesson:power-use), deja puesta la notación científica y cambia el nivel. Prueba este formato si cuesta contar las cifras y el japonés si lees con soltura unidades como 億 o 兆. Si vas a compartir el valor, usa un formato que la otra persona conozca.\n\nEn la notación logarítmica del juego, el mismo nivel 71 muestra e9 J. La e inicial identifica ese formato. El 9 es el valor del logaritmo en base 10, así que el poder de combate vale 10⁹ J.",
    "search": [
      "poder de combate",
      "notación científica",
      "coeficiente",
      "exponente",
      "logaritmo",
      "K/M/B/T",
      "formato japonés",
      "umbral",
      "Al estilo de los juegos para móviles",
      "formato de juegos para móviles",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "¿Se puede recuperar el número antes de abreviarlo?",
    "source": "1,231×10¹⁵ y 1,234×10¹⁵ son dos valores que el juego muestra como 1.23×10¹⁵ en notación científica. Sirven para ver qué ocurre al redondear.\n\n## Qué intervalo indica el coeficiente redondeado {#learn}\nEn notación científica, un número positivo se escribe como un coeficiente entre 1 incluido y 10 excluido, multiplicado por una potencia entera de 10. El juego muestra el coeficiente con dos decimales. Si mantenemos fijo el exponente 15 y redondeamos en base diez, todo coeficiente desde 1,225 incluido hasta 1,235 excluido se muestra como 1.23. Lo que podemos recuperar es un intervalo de valores. El juego calcula con coma flotante binaria, así que hay que tener en cuenta el error justo en los límites.\n\nPara contar las cifras de un entero en base diez, compáralo con las potencias de 10. Un entero positivo desde 10ⁿ incluido hasta 10ⁿ⁺¹ excluido tiene n+1 cifras, de la posición de 10ⁿ a la de las unidades. Por ejemplo, 10⁹ es un uno seguido de nueve ceros y tiene diez cifras.\n\n## El límite entre 512 y 513 cifras {#try}\nEn [Comprobar hasta dónde se muestran las cifras](lesson:power-analysis), compara los niveles 5100 y 5101. El poder de combate del nivel 5100 está entre 10⁵¹¹ incluido y 10⁵¹² excluido, así que su parte entera tiene 512 cifras. En el nivel 5101 llega a 10⁵¹² y tiene 513. Usa el exponente para anticipar el número de cifras y luego cambia el formato.\n\nEl formato de cifras separadas por comas se abrevia al pasar de 512 cifras. Para el nivel 5101 verás «1×9[512]». El 512 entre corchetes es la cantidad de cifras en base diez menos uno. El número de caracteres, incluidas las comas, y el espacio disponible en la ficha del héroe se comprueban por separado. Si falta espacio, el juego puede abreviar valores de 512 cifras o menos.\n\nPara mostrar con comas cifras tan largas, el juego construye una aproximación a partir de unas 15 cifras iniciales. El exponente te da una idea de la escala. Para distinguir diferencias pequeñas, comprueba el valor antes del redondeo.",
    "search": [
      "poder de combate",
      "redondeo",
      "error",
      "cifras significativas",
      "coeficiente",
      "coma flotante",
      "512 cifras",
      "513 cifras",
      "abreviatura"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Dos tonos: ¿cuál baja?",
    "source": "## Compara dos sonidos breves {#try}\n\nSi quieres escuchar, baja el volumen del dispositivo antes de reproducir el sonido. Si te molesta, detenlo. También puedes comparar los valores de la pantalla con el sonido apagado.\n\nUn tono más grave y otro más agudo suenan a la vez. Compara el sonido original con el sonido tras bajar el tono más agudo. Los dos tonos siguen ahí. Si cuesta distinguirlos, mira por separado los valores del grave y del agudo.\n\n[Compara los dos tonos](lesson:eq-intro)\n\n## Un control para equilibrar el sonido {#learn}\n\nLa frecuencia es cuántas veces se repite una vibración en un segundo. Se mide en hercios (Hz). Aquí los tonos son de 700 Hz y 1 000 Hz. Cuando atenúas la zona de 1 000 Hz, el tono más grave puede destacar más, aunque partas del mismo sonido.\n\nUn ecualizador (EQ) permite ajustar la intensidad por frecuencias. Está en «Calidad de sonido» del reproductor de música. Si la voz de una canción se oye apagada, prueba a bajar un poco la banda que estorba y escucha otra vez antes de subir el volumen general.\n\n[Calidad de sonido del reproductor](article:music#effects)",
    "search": [
      "ecualizador",
      "frecuencia",
      "hercios",
      "calidad de sonido",
      "grave",
      "agudo",
      "escucha",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "¿Cuánto se atenúa el tono de al lado?",
    "source": "## Elige qué ancho cubre el ecualizador {#learn}\n\nQuieres atenuar el sonido alrededor de 1 000 Hz y conservar cuanto puedas del tono cercano de 700 Hz. Puedes elegir tanto cuánto bajar como qué parte del espectro queda afectada.\n\nUn filtro de pico realza o atenúa una zona alrededor de su frecuencia central. Aquí el centro se fija en 1 000 Hz y, en ese punto, la ganancia en −6 decibelios (dB). Un valor de Q mayor estrecha la banda y reduce el efecto sobre los tonos alejados del centro. Para ajustar una zona más amplia de una vez, usa un valor de Q menor.\n\n## Sigue el cambio a 700 Hz {#try}\n\nSi vas a escuchar el sonido, baja el volumen del dispositivo antes de reproducirlo. También basta con comparar los valores. Prueba el mismo sonido breve con la banda estrecha y la ancha. Comprueba que el componente de 1 000 Hz se ha atenuado en ambos casos. Luego mira cuánto queda del componente de 700 Hz en cada uno.\n\nEn estas condiciones, la banda estrecha conserva más del componente de 700 Hz. Qué sonido te resulta más agradable depende de la canción y de tu gusto. En el ejercicio basta con comparar el dato de 700 Hz.\n\n[Compara el ancho de las bandas](lesson:eq-use)",
    "search": [
      "banda",
      "filtro de pico",
      "frecuencia central",
      "ganancia",
      "ancho de banda",
      "ecualizador",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Mide en la onda cuánto cambia el sonido con el EQ",
    "source": "## Extrae la amplitud a una sola frecuencia {#learn}\n\nCon un ajuste de −6 dB a 1 000 Hz, la amplitud del componente de 1 000 Hz queda en unas 0,50 veces la original. Como también se suma el componente de 700 Hz, el pico de la onda completa puede quedar en otro valor.\n\nSeparamos los componentes de 700 Hz y 1 000 Hz de un sonido sintético de un segundo usando ventanas de medida de igual duración. La ventana debe contener un número entero de ciclos de la frecuencia que buscamos. Para N muestras x[n], definimos el ángulo θₙ = 2πfn/Fₛ, donde f es la frecuencia de interés y Fₛ la frecuencia de muestreo. Llamamos C a la suma de los productos de x[n] por cos θₙ, y S a la suma de los productos de x[n] por sin θₙ. La amplitud A(f) es (2/N) × √(C² + S²).\n\nSi B es la amplitud con EQ y A la amplitud sin EQ, el cambio es 20 × log₁₀(B/A) dB. Cuando A es cero, el cociente no está definido. Si A es positiva y B es cero, no hay un valor finito en dB. Al medir 0,50 segundos del tramo estable a 48 kHz, las 24 000 muestras contienen 350 ciclos de 700 Hz y 500 de 1 000 Hz. Si la frecuencia no completa ciclos enteros en la ventana, se mezcla con componentes cercanos y el método pierde precisión.\n\n## Contrasta la predicción con la medida {#try}\n\nPuedes medir sin reproducir sonido. Si también quieres escuchar, baja el volumen del dispositivo antes de reproducirlo. Mantén el centro en 1 000 Hz y la ganancia en −6 dB y cambia solo Q. Cabe esperar que el cociente de amplitudes de 1 000 Hz siga cerca de 0,50 y que el de 700 Hz se acerque a 1 con la banda estrecha.\n\nContrasta las dos predicciones con las medidas de la pantalla. Los dB de este ejercicio expresan una relación entre amplitudes digitales a la misma frecuencia. La presión acústica a la altura del oído y lo fuerte que se percibe una canción requieren otras medidas y condiciones.\n\n[Mide la amplitud a cada frecuencia](lesson:eq-analysis)",
    "search": [
      "relación de amplitudes",
      "respuesta en frecuencia",
      "ventana",
      "frecuencia de muestreo",
      "decibelios",
      "logaritmo decimal",
      "espectro",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Vuelve a crear aquel laberinto",
    "source": "¿Recuerdas dónde estaba aquel callejón sin salida? Vuelve a crear el mapa para comprobar si el muro sale en el mismo sitio.\n\n## Crea el laberinto otra vez {#try}\nGenera un laberinto de 15 casillas por lado con la semilla 27. Quédate con un giro del pasillo y repite con la misma semilla. Antes de comparar los dos mapas, intenta predecir dónde aparecerá ese giro.\n[Crea el mismo laberinto](lesson:maze-intro)\n\n## De dónde sale el laberinto {#learn}\nEl juego usa una secuencia de números para decidir por dónde abrir el siguiente tramo de pasillo. La semilla es el valor con el que empieza a generar esa secuencia. En esta práctica, al repetir la semilla, el método y las dimensiones, los muros y los pasillos vuelven a quedar en los mismos sitios.\nSi quieres recuperar el terreno de una aventura, apunta la semilla, el tipo de generación, el tamaño y los mods que estaban activos. [Generación avanzada de Juego libre](article:free-play#generation)",
    "search": [
      "semilla",
      "azar",
      "números aleatorios",
      "mismo laberinto",
      "reproducir terreno",
      "crear mapa"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "La misma área, un recorrido distinto",
    "source": "En estos dos laberintos, el inicio y la meta están en los mismos sitios. Si tienes prisa por llegar, ¿te basta con contar las casillas a las que puedes entrar para elegir el camino más corto?\n\n## Cambia una sola condición {#learn}\nLos mapas tienen 15 casillas por lado. Mantén el método de generación y las dimensiones y cambia solo la semilla, de 27 a 28. El número de casillas accesibles incluye la casilla de salida y todas aquellas a las que se puede llegar desde ella. La distancia mínima es el menor número de movimientos hasta la meta. Cada vez que entras en una casilla contigua por arriba, abajo, izquierda o derecha, cuenta un movimiento. El área accesible puede ser igual aunque la posición de los muros cambie el recorrido.\nLa estación se ve al otro lado del río. Parece que está aquí al lado, pero para cruzar hay que ir hasta el puente. En un laberinto, si ves la meta detrás de un muro, también toca rodear hasta encontrar un hueco.\n\n## Compara el área accesible con la distancia {#try}\nGenera los dos mapas, con las semillas 27 y 28. Compara hasta dónde se puede llegar desde la misma casilla de salida y la distancia mínima hasta la misma meta. Cuando hayas elegido el recorrido más corto, busca en los mapas el punto donde empieza el rodeo.\n[Compara los dos laberintos](lesson:maze-use)",
    "search": [
      "comparar laberintos",
      "área alcanzable",
      "casillas accesibles",
      "distancia mínima",
      "semilla 27",
      "semilla 28",
      "rodeo"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Cuenta la distancia del laberinto paso a paso",
    "source": "Pon un 0 en el inicio y un 1 en las casillas a las que puedes llegar con un movimiento. Sigue con 2, 3 y así sucesivamente, siempre en las casillas que sigan sin marcar. El número de la meta indica la distancia mínima.\n\n## Cómo funciona la búsqueda en anchura {#learn}\nCada casilla accesible es un vértice. Unimos con una arista los vértices contiguos por arriba, abajo, izquierda o derecha. Recorrer una arista cuesta 1. En este grafo, la búsqueda en anchura (BFS) consiste en añadir cada casilla recién descubierta al final de una cola y sacar las siguientes del principio, de una en una.\nLas casillas salen de la cola en orden de distancia. Cuando desde una casilla a distancia d descubres una vecina, le asignas d+1. Si hubiera un camino más corto, se habría examinado antes su penúltima casilla y la vecina ya tendría un número. Por eso el primer número que recibe es la distancia mínima.\nCon una lista de adyacencia, si V es el número de vértices y E el de aristas, la búsqueda tarda O(V+E) en el peor caso. En la cuadrícula del juego también se reserva primero un lugar para la distancia de cada casilla. Si las aristas tienen costes distintos, se comparan los caminos sumando esos costes.\n\n## ¿Se puede llegar a la casilla diagonal? {#try}\nEn un tablero de 2×2, el inicio está arriba a la izquierda y la meta, abajo a la derecha. Las otras dos casillas son muros. Predice si se llega a la meta desplazándose solo en las cuatro direcciones cardinales y ejecuta la búsqueda para comprobarlo. La práctica mide movimientos entre casillas. En la aventura, los segundos que tardas dependen de tu velocidad y de cómo te muevas.\n[Comprueba qué ocurre en la diagonal](lesson:maze-analysis)",
    "search": [
      "búsqueda en anchura",
      "BFS",
      "grafo",
      "vértice",
      "arista",
      "camino más corto",
      "cuatro vecinos",
      "diagonal",
      "distancia mínima"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Los dos tipos de orbe que quedan tras el combate",
    "source": "## Los orbes azules vienen hacia ti {#learn}\n\nTras derrotar a un enemigo, párate un momento. Los orbes azules de EXP tardan un poco en acercarse al héroe. EXP significa experiencia. Al acumularla subes de nivel y mejoran tu ataque y tu defensa.\n\nSi ves un orbe verde de salud, ve tú a buscarlo. Al recogerlo recuperas los HP que hayas perdido. Los enemigos pueden seguir moviéndose mientras vas a por él, así que mira a tu alrededor antes de acercarte.\n\n## Compara cómo se mueven los orbes {#try}\n\nEn la [práctica de controles básicos](lesson:basic), después de aprender a atacar, aparecen objetivos para recoger orbes de EXP y de salud. Espera al orbe de EXP y acércate al de salud. Cuando cada uno desaparezca, fíjate en qué cambia en los indicadores de EXP y HP.\n\nDespués de avanzar en la aventura, consulta el nivel y los HP en «Personaje», en el menú de pausa. [Armas y progresión del héroe](article:combat#growth)",
    "search": [
      "progresión",
      "nivel",
      "orbe de EXP",
      "orbe de salud",
      "recuperación",
      "controles básicos"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "¿A qué enemigo te conviene enfrentarte ahora?",
    "source": "## Calcula la diferencia de nivel {#learn}\n\nUn enemigo normal de tu nivel da 150 EXP. Si te supera por un nivel, da 300. Si está un nivel por debajo, da 100. El mismo enemigo puede darte una cantidad distinta al subir de nivel.\n\nUn jefe da el doble de EXP que un enemigo normal de su nivel. Si quieres ganar EXP deprisa, échale un vistazo a tus HP y al camino hasta el enemigo antes de intentar un combate con mucha diferencia de nivel. Puede ser más fácil recuperarte donde puedas recoger orbes de salud que en un pasillo estrecho.\n\n## Compara recompensas en las mismas condiciones {#try}\n\nCompara un enemigo normal y un jefe del mismo nivel. Después, usa solo enemigos normales y cambia la diferencia de nivel con el héroe. [Comparar la EXP de los enemigos](lesson:growth-use)\n\nAunque la recompensa sea igual, pueden cambiar el tiempo de esquivar los ataques que anuncia el jefe y el recorrido para curarte. Usa los valores de EXP como referencia para elegir tus próximos combates.",
    "search": [
      "progresión",
      "diferencia de nivel",
      "EXP",
      "experiencia",
      "jefe",
      "salud",
      "recompensa"
    ],
    "practice": {
      "cases": [
        "Enemigo normal del mismo nivel",
        "Jefe del mismo nivel",
        "Enemigo normal un nivel por encima",
        "Enemigo normal un nivel por debajo"
      ],
      "fields": [
        "Nivel del héroe",
        "Nivel del enemigo",
        "EXP"
      ],
      "question": "¿Cuántas veces más EXP da un jefe que un enemigo normal del mismo nivel?",
      "choices": [
        "La misma",
        "El doble",
        "El triple"
      ],
      "correct": 1,
      "hint": "Compara los dos casos en los que el héroe y el enemigo tienen el mismo nivel.",
      "explanation": "Un enemigo normal da 150 EXP y el jefe da 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "La EXP pendiente ya cuenta",
    "source": "## Predice la EXP del segundo enemigo {#try}\n\nImagina que tienes nivel 1 y 900 EXP y derrotas a dos enemigos normales de nivel 1 seguidos. Si vences al segundo antes de recoger el primer orbe, ¿también te dará 150 EXP? [Comprobar el orden y el cálculo de la EXP](lesson:growth-analysis)\n\nEl primero da 150 EXP. Al contarla para calcular la siguiente recompensa, se alcanza el umbral de 1000 y el nivel previsto pasa a ser 2. El segundo enemigo queda un nivel por debajo y da 100 EXP. Tras recoger los dos orbes, el indicador muestra nivel 2 y 150 EXP.\n\n## Separa el nivel previsto del confirmado {#learn}\n\nPara calcular la recompensa de cada enemigo, el juego suma la EXP pendiente de esa aventura y estima el nivel. El nivel sube cuando la EXP queda confirmada, por ejemplo al recogerla. La EXP que excede de 1000 pasa al siguiente nivel.\n\nJuego libre, Mugen Jigen, BlockDim normal y Desafío comparten la progresión del héroe principal. Los niveles que ganes en una práctica se quedan en ella. Antes de mirar el despertar que cambia el aspecto en el nivel 1001 o la [potencia de combate](article:power-intro#learn) que depende del nivel, comprueba de qué héroe se trata.",
    "search": [
      "EXP pendiente",
      "experiencia",
      "subida de nivel",
      "progresión compartida",
      "despertar",
      "cálculo de EXP"
    ],
    "practice": {
      "cases": [
        "Primer enemigo",
        "Segundo enemigo",
        "Recoger toda la EXP"
      ],
      "fields": [
        "Nivel confirmado",
        "Nivel previsto",
        "EXP de este enemigo",
        "EXP tras recogerla"
      ],
      "question": "¿Cuánta EXP da el segundo enemigo si el primer orbe sigue sin recoger?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Suma la EXP que dejó el primer enemigo para estimar el nivel del héroe.",
      "explanation": "Con los 150 EXP pendientes se estima un nivel 2. El segundo enemigo queda un nivel por debajo y da 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Consulta el mapa antes de doblar la esquina",
    "source": "## Encuentra tu posición en el mapa {#learn}\n\nCon dos esquinas parecidas ya es fácil perder de vista por dónde viniste. Localiza el icono del héroe en el minimapa de arriba a la derecha y mira los muros y pasillos cercanos. Para ampliar la zona, abre «Mapa» desde la pausa y selecciona «Abrir mapa completo».\n\nSi quieres mirar el terreno sin enemigos, activa el «Modo de exploración» antes de salir en Juego libre o BlockDim. Así podrás seguir un ramal y ver qué parte del mapa se descubre.\n\n## Del mapa a las escaleras {#try}\n\nEn la segunda mitad de la [práctica de controles básicos](lesson:basic), abres el mapa completo y después subes a las escaleras. Puedes volver a consultar cómo hacerlo en la [sección del mapa](article:basic-controls#map). En el piso siguiente, fíjate en dónde abres el mapa y qué zona ves, y compara con el piso anterior.",
    "search": [
      "minimapa",
      "mapa completo",
      "posición",
      "escaleras",
      "modo de exploración",
      "controles básicos"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "¿Por dónde llegas a esas escaleras tan cerca?",
    "source": "## Compara lo que ves y el camino disponible {#try}\n\nAunque la escalera esté justo al otro lado de un muro, quizá tengas que rodearlo. En [Contar los pasos de un desvío](lesson:explore-use), elige primero el paso directo y luego el que tiene un muro en el centro. Compara el mínimo de pasos. Antes de mirar el resultado, imagina cuántos pasos necesitas para salir de la fila y volver a ella.\n\nEn la aventura puedes ampliar el mapa completo y abrir «Detalles» para consultar una posición. Si te cuesta orientarte, amplía la zona alrededor de tu posición y localiza hacia dónde abre el pasillo y dónde está el icono de las escaleras.\n\n## Usa las indicaciones del minimapa {#learn}\n\nEn «Configuración» eliges si el minimapa muestra posiciones e itinerarios de enemigos o la ruta a las escaleras. La ruta hacia las escaleras aparece cuando puedes usarlas. Si aún falta la línea, comprueba los enemigos y el objetivo del piso.\n\nLos requisitos cambian según el piso. En uno normal de combate debes vencer a los enemigos. Si hay un objetivo propio, cumple ese objetivo. Cambiar las indicaciones deja intacto el requisito de avance. [Usar las escaleras](article:exploration#stairs)",
    "search": [
      "escaleras",
      "ruta más corta",
      "indicaciones",
      "zoom",
      "detalles",
      "muro",
      "mapa"
    ],
    "practice": {
      "cases": [
        "Pasillo recto",
        "Pasillo con rodeo"
      ],
      "fields": [
        "Pasos mínimos hasta el destino"
      ],
      "question": "¿Cuál es el mínimo de pasos en el mapa donde hay que rodear el muro?",
      "choices": [
        "4 pasos",
        "5 pasos",
        "6 pasos"
      ],
      "correct": 2,
      "hint": "Cuenta los pasos necesarios para rodear el muro por arriba o por abajo.",
      "explanation": "El muro corta el camino recto. Rodearlo añade 2 pasos a los 4 del camino directo, así que son 6 pasos."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Qué suelo cuenta en el porcentaje de exploración",
    "source": "## Lee el suelo descubierto como porcentaje {#learn}\n\nSi has descubierto 12 de las 20 casillas de suelo que cuentan, llevas un 60 % de exploración. El juego divide las casillas descubiertas de la zona que cuenta por el total de casillas de suelo de esa zona y redondea al entero. El numerador cuenta solo el suelo descubierto.\n\nSi un piso tiene una zona de suelo alcanzable definida, el denominador usa esa zona dentro del terreno del objetivo. Si no se define, cuenta el suelo de toda la cuadrícula. El paisaje puede prolongarse mucho más allá de la zona con la que se calcula el porcentaje.\n\n## Examina el acceso y la exploración {#try}\n\n[Examinar el terreno y sus caminos](lesson:explore-analysis). Compara un pasillo cerrado por una pared y otro abierto. Piensa en las casillas a las que llegas desde el comienzo y los pasos hasta el objetivo. Las casillas alcanzables de esta prueba y el suelo descubierto que cuenta en la aventura son medidas diferentes.\n\nEl porcentaje indica cuánto has llegado a ver. El objetivo de cada piso y el estado de las escaleras determinan el avance. Consulta las reglas del piso para saber si hace falta llegar al 100 %. [Cómo se cuentan los pasos](article:maze-analysis#learn)",
    "search": [
      "exploración",
      "descubrimiento",
      "zona alcanzable",
      "denominador",
      "mapa completo",
      "redondeo"
    ],
    "practice": {
      "cases": [
        "Mantener cerrado el muro central",
        "Abrir el muro central"
      ],
      "fields": [
        "Casillas de suelo alcanzables",
        "Pasos mínimos"
      ],
      "question": "Al abrir el centro, ¿puedes llegar a 9 casillas desde el inicio?",
      "choices": [
        "Sí",
        "Solo a 4 casillas",
        "Solo a 8 casillas"
      ],
      "correct": 0,
      "hint": "Al quitar el muro puedes entrar a la derecha y a la casilla que ocupaba.",
      "explanation": "Cerrado, solo llegas a las 4 casillas de la izquierda. Al abrir, se añaden las 4 de la derecha y la del centro."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Entra en el Bosque de principiantes",
    "source": "## Lee los detalles antes de salir {#learn}\n\nEn la pantalla de título, abre «Jugar» y «Desafío». Elige «Bosque de principiantes» en «Mundo de la naturaleza (mundo A)». Al elegir una mazmorra, los detalles muestran el nivel recomendado y el número de pisos. El nivel recomendado te orienta sobre la fuerza de los enemigos.\n\nSales con el héroe que has desarrollado en la aventura principal. Si quieres probar los controles con calma, te conviene un nivel recomendado bajo. Puedes consultar los detalles de cualquier mazmorra antes de entrar.\n\n## Compara el primer piso con el último {#try}\n\n[Comparar los pisos del Bosque de principiantes](lesson:challenge-play-intro). Antes de salir, compara las condiciones cerca de la entrada y al final. El bosque tiene 10 pisos y en el último te espera un jefe. Puedes hacer esta comparación en la práctica antes de entrar en la mazmorra principal. [Elegir un Desafío](article:challenge#select)",
    "search": [
      "Desafío",
      "mundo de la naturaleza",
      "mundo A",
      "Bosque de principiantes",
      "nivel recomendado",
      "salida"
    ],
    "practice": {
      "cases": [
        "Bosque de principiantes, 1F",
        "Bosque de principiantes, 10F"
      ],
      "fields": [
        "Piso actual",
        "Total de pisos",
        "Jefe",
        "Nivel del enemigo"
      ],
      "question": "¿En qué piso espera el jefe del Bosque de principiantes?",
      "choices": [
        "1F",
        "10F",
        "25F"
      ],
      "correct": 1,
      "hint": "Mira el número total de pisos y dónde aparece el jefe.",
      "explanation": "El bosque tiene 10 pisos. En el 10F, el jefe es de nivel 15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Distingue los pisos de mazmorras normales y mixtas",
    "source": "## Usa el número de piso del Desafío {#learn}\n\nEn una mazmorra normal, el terreno se genera con el método propio de esa mazmorra. En una mixta, a cada paso se sortea un destino entre los generadores y mundos activos. Si sale un mundo con varios pisos, se usa uno de ellos como terreno del Desafío. El número del piso de origen puede diferir del número de Desafío.\n\nPara continuar una mazmorra, usa la opción de reanudar Desafío en la selección de mundo y comprueba el nombre de la mazmorra y el piso de Desafío. Aunque el héroe sea compartido, las marcas y el progreso guardado de Desafío tienen sus propios espacios.\n\n## Identifica qué piso estás viendo {#try}\n\n[Comparar los pisos de Desafío](lesson:challenge-play-use). Mira una mazmorra normal y otra mixta del mundo A. ¿Cómo cambia la elección del terreno? La comparación muestra el piso del Desafío. Si una mazmorra mixta del juego también muestra el piso del mundo de origen, fíjate en qué número se usa para continuar.\n\nEl color refleja el atributo del mundo elegido en Desafío. Para entender el recorrido y los enemigos, revisa los detalles y el terreno además del aspecto. [Mazmorras normales y mixtas](article:challenge#layouts)",
    "search": [
      "Desafío",
      "normal",
      "mixto",
      "piso de origen",
      "piso de Desafío",
      "reanudación",
      "guardado"
    ],
    "practice": {
      "cases": [
        "Bosque de principiantes, 1F",
        "Torre del fin, 1F"
      ],
      "fields": [
        "Tipo de mazmorra",
        "Piso actual",
        "Total de pisos"
      ],
      "question": "¿En cuál se sortea un mundo de origen para visitarlo?",
      "choices": [
        "Bosque de principiantes",
        "Torre del fin",
        "En ambas"
      ],
      "correct": 1,
      "hint": "Distingue el tipo normal del mixto en los detalles.",
      "explanation": "La Torre del fin es mixta. Para seguir en el 1F de cualquiera de las dos se usa el número de Desafío."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "Del jefe al final: ¿qué falta por hacer?",
    "source": "## Compara los últimos pisos {#learn}\n\nCada mundo de A a J tiene 10 mazmorras y el último mundo, X, tiene una, con un total de 101. Las de A a J acaban en el 10F y la de X en el 25F. En el Bosque de principiantes del mundo A, el jefe final tiene nivel 15. En el último piso de X, el nivel base es 1025 y el jefe tiene nivel 1054.\n\nPara completar un Desafío, derrota a todos los enemigos y al jefe del último piso, y entra con vida en las escaleras abiertas. El juego liquida también la EXP pendiente antes de confirmar la marca. Si paras justo después del jefe, guarda, reanuda y localiza el camino a las escaleras.\n\n## Cuatro momentos después de vencer al jefe {#try}\n\n[Comprueba cuándo aumenta el contador](lesson:challenge-play-analysis). El jefe del último piso del Bosque de principiantes ya ha caído. Compara qué ocurre lejos de las escaleras, sobre ellas con 0 HP, sobre ellas con vida y EXP pendiente, y después de liquidar la EXP. ¿Cuándo aumenta el contador? Consulta el registro de la práctica.\n\nAl restaurar una visita, el tipo mixto comprueba la configuración de mods activos. Si al cambiarla te pide descartar el progreso, revisa qué guardado está en juego. En el formato antiguo con héroes separados, puedes conservar las marcas y volver a entrar desde el principio. [Reanudar un Desafío](article:challenge#resume)",
    "search": [
      "Desafío",
      "jefe",
      "requisitos",
      "escaleras",
      "derrotar a todos",
      "mundo X",
      "guardado compatible"
    ],
    "practice": {
      "cases": [
        "Lejos de las escaleras",
        "En las escaleras con 0 HP",
        "En las escaleras, EXP pendiente",
        "En las escaleras, EXP liquidada"
      ],
      "fields": [
        "Héroe con vida",
        "Llegó con vida a las escaleras abiertas",
        "EXP pendiente",
        "Desafíos completados"
      ],
      "question": "Tras vencer al jefe, ¿cuándo aumenta el contador de la práctica?",
      "choices": [
        "Al estar lejos de las escaleras",
        "Al llegar con vida a las escaleras con EXP pendiente",
        "Al llegar con vida a las escaleras y liquidar la EXP"
      ],
      "correct": 2,
      "hint": "Comprueba si el héroe sigue vivo, si ha llegado a las escaleras abiertas y si queda EXP pendiente.",
      "explanation": "El contador pasa a 1 cuando el héroe llega con vida a las escaleras abiertas y la EXP pendiente se ha liquidado. Vencer al jefe por sí solo no aumenta el contador."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "¿Qué clase de terreno quieres explorar?",
    "source": "## Elige por la forma del mapa {#try}\n\nSalas pequeñas con pasillos, una cueva sinuosa o un laberinto de caminos estrechos. ¿Qué te apetece recorrer hoy? [Comparar ejemplos de generación](lesson:generation-intro) muestra un mapa pequeño por método. Localiza las bifurcaciones y los tramos donde puedes avanzar en línea recta.\n\n## Elige tu primer destino {#learn}\n\nDesde el título, abre «Jugar» y «Juego libre» para elegir mundo, mazmorra y generación. La generación es el método que crea el terreno. Si quieres observar las diferencias con calma, activa «Modo de exploración» antes de salir. Déjalo desactivado si quieres combatir.\n\nSi tienes una partida pendiente de Juego libre, «Continuar» te muestra el destino y el piso. Si te avisan de que una expedición nueva afecta a un guardado en curso, comprueba qué aventura quieres conservar antes de decidir. [Salir en Juego libre](article:free-play#depart)",
    "search": [
      "Juego libre",
      "generación",
      "terreno",
      "salas",
      "cueva",
      "laberinto",
      "exploración"
    ],
    "practice": {
      "cases": [
        "Salas y pasillos",
        "Cueva",
        "Laberinto"
      ],
      "fields": [
        "Método de generación",
        "Semilla",
        "Mapa",
        "Casillas de suelo alcanzables"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Cambia el peso de los candidatos y anota la semilla",
    "source": "## Elige qué terrenos participan en el sorteo {#learn}\n\nEn «Generación detallada» de Juego libre puedes escoger candidatos, asignarles pesos y gestionar marcadores. Los pesos van de 0 a 10. Un peso de 0 excluye al candidato del sorteo. Una vez revisados los parámetros, guarda tus combinaciones habituales en marcadores.\n\nPara volver a ver un terreno, usa el mismo tamaño, método, semilla y configuración de mods. La semilla es el número que sirve para generar el terreno. Con la misma semilla, cambiar candidatos o pesos puede hacer que salga otro método.\n\n## Conserva la semilla y cambia los pesos {#try}\n\n[Compara los pesos con la misma semilla](lesson:generation-use). El sorteo usa la semilla 27 y tiene dos candidatos, salas conectadas y cueva. Empieza con ambos pesos en 3 y luego sube solo el de cueva a 7. La parte que corresponde a las salas conectadas baja de 3÷6 a 3÷10. ¿Cómo cambia el resultado? Por último, pon a 0 las salas conectadas para excluirlas del sorteo.\n\nPara comparar métodos de WorldGen, abre «Otros» → «Mis mundos» → «Crear a partir de un mundo generado» → «Laboratorio de investigación» desde la pantalla de título. En Fantasy Realms fíjate también en la diferencia entre un mundo fijo preparado y uno generado a partir de la configuración. [Regenerar terreno al crear](article:workshop#regenerate)",
    "search": [
      "generación detallada",
      "candidatos",
      "pesos",
      "marcadores",
      "geografía",
      "WorldGen",
      "Fantasy Realms",
      "Laboratorio de investigación",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Ambos pesos en 3",
        "Solo cueva sube a 7",
        "Salas conectadas en 0"
      ],
      "fields": [
        "Peso de salas conectadas",
        "Peso de cueva",
        "Semilla del sorteo",
        "Método elegido"
      ],
      "question": "Deja el peso de salas conectadas en 3 y sube el de cueva de 3 a 7. ¿Qué método sale con la semilla 27?",
      "choices": [
        "Salas conectadas",
        "Cueva",
        "Ninguno de los dos"
      ],
      "correct": 1,
      "hint": "Aunque mantengas la semilla, la parte de las salas conectadas baja de 3÷6 a 3÷10.",
      "explanation": "En este sorteo salen salas conectadas si los dos pesos son 3 y cueva con los pesos 3 y 7. Si pones salas conectadas en 0, solo queda cueva."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "Qué condiciones hacen falta para repetir un terreno",
    "source": "## Incluye la versión y los candidatos {#learn}\n\nUna misma semilla puede dar otro terreno si cambia el método que la interpreta. Realm 1.1 y 1.2 de Fantasy Realms son un ejemplo. Para abrir un guardado antiguo se comprueba la configuración de paquetes que tenía. Al partir de nuevo se usa la actual.\n\nLa capa de compatibilidad añade a algunos generadores antiguos efectos como agua o lava. Comprueba las reglas del suelo para saber por dónde puedes pasar y qué produce daño. Algunos efectos mantienen el relieve, las colisiones y el combate del método antiguo.\n\n## Cambia una condición cada vez {#try}\n\n[Comparar la repetición y el cambio de método](lesson:generation-analysis). Repite un mapa pequeño con las mismas entradas y comprueba si muros y pasillos coinciden. Después cambia solo el método. En WorldGen, que construye biomas y geografía, anota además el terreno, la receta y la versión con los que pruebas.\n\nEn el laboratorio puedes comparar algoritmos e inspeccionar el proceso de generación y la geografía. Probar un resultado en un proyecto y salir de aventura en un mundo MME certificado son opciones con entradas distintas. [Selección y condiciones del mundo](article:generated-worlds#select)",
    "search": [
      "reproducibilidad",
      "generador",
      "configuración de mods",
      "versión",
      "bioma",
      "Fantasy Realms",
      "generación antigua",
      "colisiones"
    ],
    "practice": {
      "cases": [
        "Repetir el laberinto con las mismas entradas",
        "Crear una cueva con la misma semilla"
      ],
      "fields": [
        "Método de generación",
        "Semilla",
        "Mapa",
        "Casillas de suelo alcanzables"
      ],
      "question": "Con la misma semilla, ¿coinciden los muros y pasillos del laberinto y la cueva?",
      "choices": [
        "Coinciden todos",
        "Al cambiar el método cambia la distribución",
        "Siempre tienen simetría"
      ],
      "correct": 1,
      "hint": "Conserva semilla y dimensiones. ¿Qué has cambiado?",
      "explanation": "En este ejemplo, cambiar el método cambia la distribución. Repetir el mismo método con las mismas entradas permite reproducirla."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Elige un mundo o visita varios seguidos",
    "source": "## Decide antes de salir {#learn}\n\nSi quieres recorrer tu paisaje preferido, abre «Jugar» y «MME» desde el título. Puedes buscar el mundo por categoría o nombre al elegirlo. Si abres el sorteo, el juego te asigna un destino según el tema o la geografía que indiques.\n\nEn Mugen Jigen visitas otros mundos a medida que avanzas. Si el mundo elegido tiene varios pisos, la visita usa uno de sus pisos jugables. En pantalla puedes ver tanto el piso al que has llegado en Mugen Jigen como el piso del mundo de origen que estás visitando.\n\n## Lee los dos números de piso {#try}\n\n[Comparar los datos de la visita](lesson:world-visits-intro). Distingue en el ejemplo el piso de Mugen Jigen del piso interno del mundo. Si abres un mundo MME por separado, su estructura de pisos te orienta antes de salir. [Viajar entre mundos en Mugen Jigen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "mundo",
      "sorteo",
      "elegir un mundo",
      "piso externo",
      "piso interno"
    ],
    "practice": {
      "cases": [
        "Elegir el mundo directamente",
        "Visitarlo en Mugen Jigen"
      ],
      "fields": [
        "Piso externo",
        "Piso del mundo de origen"
      ],
      "question": "En «Mugen Jigen 120F / Mundo de origen 2F/3F», ¿qué significa 120F?",
      "choices": [
        "El piso alcanzado dentro del mundo visitado",
        "El piso alcanzado en Mugen Jigen",
        "El total de pisos del mundo"
      ],
      "correct": 1,
      "hint": "¿Junto a qué nombre aparece 120F?",
      "explanation": "120F es tu piso en Mugen Jigen. Estás visitando el 2F de los 3 pisos del mundo de origen."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Acota los candidatos del sorteo",
    "source": "## Fija una geografía o un tema {#try}\n\n[Comparar condiciones del sorteo](lesson:world-visits-use). Con la misma semilla, compara un sorteo que fija el tema y otro que fija la geografía. La ficha del mundo elegido permite ver qué se decidió antes del sorteo. Esta comparación deja intacto tu destino.\n\nTheme Random busca un mundo entre los del tema elegido. Geography Random busca entre los de la geografía elegida. Mega Discovery deja ambos criterios al juego y Mega Chaos tiene su propio sorteo.\n\n## Comprueba si el mundo se puede abrir {#learn}\n\nLos detalles del mundo muestran geografía, carga y mods necesarios. Puedes incluir mundos que consumen muchos recursos o experimentales. Si te falta un mod o terreno necesario, se explica por qué aún no puedes abrir ese mundo.\n\nPara usar el destino en Juego libre, envíalo a ese modo. Reanuda un MME desde la gestión de guardados. Si el guardado no se abre, revisa los mods que necesita e identifica el guardado antes de descartarlo. [Gestionar los guardados de MME](article:generated-worlds#resume)",
    "search": [
      "MME",
      "tema",
      "geografía",
      "Theme Random",
      "Geography Random",
      "carga",
      "Juego libre"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Modo",
        "Tema",
        "Geografía",
        "Mundo"
      ],
      "question": "¿En qué modo se fija la geografía antes de sortear?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "En ambos"
      ],
      "correct": 1,
      "hint": "Fíjate en qué criterio se elige de antemano en cada modo.",
      "explanation": "Theme Random fija el tema y Geography Random fija la geografía."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "Cómo se elige el destino y qué se conserva al reanudar",
    "source": "## Cómo sortea Mugen Jigen una visita {#learn}\n\nMugen Jigen agrupa los candidatos disponibles por tipo de experiencia. Incluye generadores integrados o de mods, generaciones antiguas, biomas, recetas, Fantasy Realms, WorldGen 4.5 y MME. Sortea por igual entre los grupos disponibles y después elige un candidato y uno de sus pisos internos.\n\nSi el mismo contenido aparece con varios nombres o aspectos, cuenta como un solo candidato. El sorteo de MME independiente aplica el tema y la geografía a los candidatos de su catálogo distribuido y comprueba qué está disponible con la configuración activa.\n\n## Reanuda después de un cambio {#try}\n\n[Comparar el progreso externo y las condiciones de visita](lesson:world-visits-analysis). La práctica calcula el piso de salida para dos estados preparados. En el juego, si cambias los mods durante la visita del 120F, se crea un destino nuevo para ese mismo piso. Si ya has superado el 120F, se empieza en el piso externo siguiente. En ambos casos se conservan el avance y la progresión del héroe.\n\nSi tienes un guardado antiguo de Mugen Jigen, verifica su formato y piso en pantalla. Si hay mazmorras añadidas y se muestra «Otras mazmorras especiales», usa el espacio de guardado de la elegida. Consulta [Mods y guardados](article:mods#saves) para saber qué mods requiere un guardado MME independiente y cómo aislar una partida.",
    "search": [
      "Mugen Jigen",
      "grupos de sorteo",
      "piso interno",
      "reanudar",
      "configuración de mods",
      "victoria",
      "aislamiento",
      "mazmorras especiales"
    ],
    "practice": {
      "cases": [
        "Visita del 120F en curso",
        "120F superado"
      ],
      "fields": [
        "Piso externo guardado",
        "Piso tras el cambio"
      ],
      "question": "Si cambias los mods después de superar el 120F, ¿en qué piso se crea una visita nueva?",
      "choices": [
        "119F",
        "120F",
        "121F"
      ],
      "correct": 2,
      "hint": "El resultado de la visita del 120F que terminaste ya está guardado.",
      "explanation": "Tras completar el piso, la visita nueva empieza en el 121F. Si cambias a mitad del 120F, se reinicia en el mismo 120F."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Elige cuatro ingredientes para la mazmorra",
    "source": "## Cambia un bloque {#try}\n\n[Combinar en BlockDim](lesson:block-dim). Elige una opción en cada uno de los cuatro campos. Cambia solo el bloque 1st y consulta el detalle de la combinación. La misma dimensión puede dar otra mazmorra. ¿En qué te has fijado: nivel, profundidad o tipos de terreno?\n\n## Qué decide cada campo {#learn}\n\nLa dimensión fija el nivel base. Los bloques 1st, 2nd y 3rd llevan valores que cambian el nivel, el tamaño o la profundidad. Sus tipos de generación también intervienen en la forma de los pisos.\n\nNESTED se ajusta aparte. Mantén los cuatro ingredientes y cambia el valor de NESTED para ver cómo se mueve el nivel. Si quieres jugar la mazmorra, consulta [cómo salir en BlockDim](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "dimensión",
      "1st",
      "2nd",
      "3rd",
      "NESTED",
      "detalle de la combinación"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Elige entre dos sorteos antes de salir",
    "source": "## Decide qué quieres cambiar {#learn}\n\nEn el sorteo de combinación con condiciones puedes fijar una suma objetivo para los modificadores de nivel de los tres bloques. Úsalo si te gusta la dimensión y quieres probar otros terrenos. En el sorteo uniforme, todos los candidatos de cada campo tienen la misma probabilidad. En ambos puedes consultar el detalle de la combinación antes de salir.\n\nPara ir a una mazmorra cercana al nivel actual del héroe, usa el sorteo según el nivel actual. El juego fija primero NESTED y la franja de dimensión. Después busca una combinación cercana dentro de esa franja. Esta opción inicia una expedición.\n\n## Mantén el nivel y cambia el terreno {#try}\n\n[Comparar los modificadores de los tres bloques](lesson:block-combine-use). Mantén dimensión y NESTED y compara los modificadores, el nivel final y los tipos de generación. Busca combinaciones con la misma suma que dejen el nivel igual y cambien los terrenos posibles.\n\nEn el historial y los guardados están las expediciones y los marcadores. Guarda una combinación en marcadores antes de salir si quieres recuperarla después. Si un candidato requiere un mod ausente, prepara el paquete indicado o elige otro. [Historial y salida](article:block-dim#launch)",
    "search": [
      "condiciones",
      "sorteo uniforme",
      "modificador de nivel",
      "nivel actual",
      "tipo preferido",
      "historial",
      "restaurar selección"
    ],
    "practice": {
      "cases": [
        "Olvidado (忘却の)",
        "Avenida oxidada (錆色アベニュー)"
      ],
      "fields": [
        "Suma de modificadores",
        "Nivel final",
        "Tipo de generación",
        "Profundidad"
      ],
      "question": "Con dimensión A y NESTED 1, ¿qué cambia si solo sustituyes 1st?",
      "choices": [
        "Solo el nivel final",
        "El terreno posible y la profundidad",
        "Nada"
      ],
      "correct": 1,
      "hint": "El modificador de nivel de 1st es 0 en ambos casos.",
      "explanation": "El nivel final es 1 en ambos. Cambia el terreno posible y la profundidad pasa de 3 a 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Prevé qué se sortea al pasar del nivel 2600 al 2601",
    "source": "## Calcula por separado el nivel y la búsqueda {#learn}\n\nEl nivel visible es el nivel base de la dimensión, más los tres modificadores y 2600 × (NESTED − 1), con un mínimo de 1. La profundidad es 1 más sus tres modificadores, limitada al intervalo de 1 a 15. Si no se indica un piso de jefe dentro de ese intervalo, el jefe aparece en el más profundo. Los tipos de generación repetidos cuentan una sola vez.\n\nEl sorteo por nivel actual usa NESTED 1 y dimensión Z para el nivel 2600, y NESTED 2 y dimensión A para 2601 en las dimensiones estándar. En esa franja, busca la menor diferencia absoluta con el nivel del héroe antes de aplicar el mínimo de 1. Ordena las sumas de 2nd y 3rd. Para cada 1st, mira justo por debajo y por encima del objetivo restante. Un valor adyacente es el más cercano, por lo que da el mismo mínimo que examinar toda la franja. Si varios bloques tienen el mismo modificador, el sorteo tiene en cuenta cuántas combinaciones forman.\n\n## Haz una predicción y cruza la frontera {#try}\n\n[Comprobar el cambio de franja](lesson:block-combine-analysis). Prueba los niveles 2600 y 2601 del héroe con el mismo sorteo que «Sortear para el nivel actual y entrar». Para comparar los resultados, el ejercicio usa el mismo valor aleatorio en ambos sorteos. Tú eliges el nivel del héroe. Los primeros dos resultados son el NESTED y la dimensión que salen del sorteo. El héroe y las partidas guardadas quedan como estaban.\n\nLos otros cuatro resultados corresponden a una combinación manual. Usa el NESTED del sorteo y conserva la dimensión A estándar y los bloques Olvidado (忘却の), Suelo aceitoso (油膜の床) y Bosque denso (樹海). Los tres modificadores de nivel valen 0. Con NESTED 1, la combinación en la dimensión A da nivel 1. ¿Qué ocurre con NESTED 2? La profundidad sigue siendo 3, el jefe sigue en el tercer piso y la semilla predeterminada es la misma porque coinciden los cuatro identificadores.",
    "search": [
      "fórmula",
      "diferencia absoluta",
      "nivel 2600",
      "nivel 2601",
      "dimensión Z",
      "piso del jefe",
      "semilla"
    ],
    "practice": {
      "cases": [
        "Héroe de nivel 2600",
        "Héroe de nivel 2601"
      ],
      "fields": [
        "NESTED del sorteo",
        "Dimensión del sorteo",
        "Nivel combinado en la dimensión A",
        "Profundidad de la combinación manual",
        "Piso del jefe de la combinación manual",
        "Semilla predeterminada de la combinación manual"
      ],
      "question": "Si el héroe tiene nivel 2601, ¿qué franja sale y qué nivel obtienes al combinar a mano en la dimensión A con ese NESTED?",
      "choices": [
        "NESTED 2, dimensión Z / nivel combinado 2601",
        "NESTED 2, dimensión A / nivel combinado 1",
        "NESTED 2, dimensión A / nivel combinado 2601"
      ],
      "correct": 2,
      "hint": "Mira qué dimensión sale con el nivel 2601. En la combinación manual, toma ese NESTED y suma su aporte al nivel base 1 de la dimensión A.",
      "explanation": "Con nivel 2600 salen NESTED 1 y dimensión Z. Con nivel 2601 salen NESTED 2 y dimensión A. La combinación manual conserva la dimensión A, así que al nivel base 1 se le suman 2600 y da 2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Abre Popit y cambia una bandera de sitio",
    "source": "## Saca las herramientas {#learn}\n\nEn el modo Dios de «Mis mundos», abre Popit. Usa la «Caja de herramientas» para suelos y paredes, la «Bolsa de tesoros» para enemigos y objetos, y «Decoración» para adornos. Con colocar una bandera basta para empezar.\n\nEl «Cursor de Popit» con doble círculo permite agarrar una bandera que ya hayas puesto. Si no queda bien, colócala otra vez o usa «Deshacer». Prueba «Rehacer» para recuperar una edición anulada. Consulta cómo agarrar objetos con cada dispositivo en [Editar con Popit](article:workshop#edit).\n\n## Coloca algo y muévelo una casilla {#try}\n\n[Practicar la creación de un mundo](lesson:workshop). Después de crear suelo y pared, intenta agarrar el enemigo colocado con el cursor. Compara la vista previa del cursor con el objeto confirmado en el mundo. Al cambiar de herramienta, fíjate qué elemento colocarás después.",
    "search": [
      "Mis mundos",
      "Popit",
      "caja de herramientas",
      "bolsa de tesoros",
      "cursor",
      "agarrar",
      "deshacer"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Conecta el camino dibujado con el que puedes recorrer",
    "source": "## Dibuja un camino sobre la imagen {#learn}\n\nUn suelo de otro color o una luz pueden hacer que se vea mejor la entrada de una habitación. Cambia solo el fondo o la iluminación y prueba el resultado. Así podrás saber qué ha ayudado. Además del color, prueba a usar una bandera o un dibujo de suelo como referencia.\n\nEn un proyecto con imagen fija, ajustas la imagen y las zonas transitables por separado. Una puerta dibujada puede quedar bloqueada si cierras su paso. También puedes hacer transitable una parte que parezca pared. Camina desde el inicio hasta las escaleras, incluidas las esquinas, y busca posibles caminos sin salida.\n\n## Cambia el paso sin cambiar el dibujo {#try}\n\n[Comparar los ajustes de paso](lesson:create-world-use). Elige «Cerrar el paso» y «Abrir el paso». Compara si al abrir una sola casilla se puede llegar a la escalera. El dibujo de la puerta es el mismo. Si quieres colocar señales o recorrer el camino a pie en tu mundo, consulta el uso de imágenes fijas en [Guardar tus proyectos](article:workshop#projects).\n\nSi solo permanece inmóvil un objeto con contorno verde durante la edición, está detenido su tiempo local. Para detener también lo que lo rodea, cambia el tiempo del mundo.",
    "search": [
      "imagen fija",
      "zonas transitables",
      "fondo",
      "iluminación",
      "color",
      "pintura",
      "tiempo local"
    ],
    "practice": {
      "cases": [
        "Cerrar el paso",
        "Abrir el paso"
      ],
      "fields": [
        "Ajuste de paso",
        "Acceso a las escaleras"
      ],
      "question": "Si una puerta dibujada queda bloqueada, ¿qué cambias para poder pasar?",
      "choices": [
        "Color del fondo",
        "Ajuste de paso",
        "Brillo de la iluminación"
      ],
      "correct": 1,
      "hint": "Examina por separado el dibujo de la puerta y la zona por donde puedes caminar.",
      "explanation": "El ajuste de paso decide dónde se puede caminar sobre una imagen fija. El color y la luz sirven de referencia."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Vuelve a jugar el mismo tramo difícil en las mismas condiciones",
    "source": "## Prepara una prueba {#learn}\n\n«Prueba en vivo» viene bien para ver los cambios en el momento. Al volver al modo Dios, los cambios que ocurrieron durante la prueba siguen en el mundo. «Partida completa» prepara un estado de prueba a partir del proyecto inicial. «Volver a editar» recupera ese estado. Úsala para repetir una escena sin alterar la posición de los enemigos en la edición.\n\nEn el proyecto puedes fijar los niveles iniciales del héroe y de los enemigos, además de la condición de victoria. Si eliges «Escaleras», comprueba que haya camino desde el inicio. Si eliges «Jefe», revisa el enemigo objetivo. En una partida completa, cambiar el nivel inicial modifica la dificultad sin tocar la disposición. Mantener el inicio y la meta te ayuda a entender qué produjo el cambio.\n\n## Muévete, combate y vuelve a editar {#try}\n\n[Comprobar qué restaura la partida completa](lesson:create-world-analysis). Empiezas en el editor con un proyecto de práctica que tiene un solo enemigo. En el menú de pausa, abre «Resumen» y selecciona «Partida completa». Aléjate al menos una casilla del punto de partida y derrota al enemigo, en el orden que prefieras. Luego vuelve a «Resumen» en el menú de pausa y selecciona «Volver a editar». Compara la posición del héroe y cuántos enemigos quedan vivos antes, durante y después de la partida completa.\n\nAl volver se restaura el estado de edición que se conservó al iniciar la partida completa. La práctica usa su propio proyecto. No hace falta guardarlo ni volver a abrirlo. Consulta [los dos tipos de prueba](article:workshop#playtest) para ver cómo funciona la prueba en tiempo real.\n\nSi vas a seguir editando, usa el archivo de proyecto. Para usar el mundo como destino de la aventura principal, expórtalo como mod de aventura. La comprobación de exportación indica si los materiales y las reglas se pueden incluir.",
    "search": [
      "partida completa",
      "prueba en vivo",
      "volver a la edición",
      "punto de partida",
      "condición de victoria",
      "nivel de enemigos",
      "exportar proyecto"
    ],
    "practice": {
      "cases": [
        "Edición antes de la partida completa",
        "Durante la partida completa",
        "Edición al volver"
      ],
      "fields": [
        "Posición del héroe (casillas)",
        "Enemigos vivos"
      ],
      "question": "¿Qué ocurre con la posición del héroe y la cantidad de enemigos vivos al elegir «Volver a editar»?",
      "choices": [
        "El héroe queda en el lugar al que llegó y el enemigo sigue derrotado",
        "El héroe vuelve a la casilla inicial y vuelve a haber un enemigo vivo",
        "Solo el héroe vuelve a su posición inicial"
      ],
      "correct": 1,
      "hint": "Compara los resultados de la edición antes de la partida y al volver.",
      "explanation": "La partida completa se desarrolla en un estado separado. Al volver, se recupera el estado de edición que se conservó al empezar, incluida la posición del héroe y el enemigo. No se vuelve a abrir un proyecto guardado."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Antes de usar terreno nuevo, revisa el nombre y la versión del paquete",
    "source": "## Tres comprobaciones al instalar {#learn}\n\nUn mod es un paquete que añade terreno, elementos visuales o sonidos. A veces un proyecto requiere un mod concreto. Revisa primero la procedencia del archivo, el nombre del paquete y su versión.\n\nEn «Gestión de mods» de la pantalla de título, elige la opción de comprobar e importar y selecciona el .yuactionmod. El paquete se añade a los candidatos cuando queda activo. Si el juego pide otro paquete, consigue la versión necesaria y consulta las instrucciones. Por ejemplo, una mazmorra y el material de su suelo pueden estar en paquetes distintos.\n\n## Lee el estado del archivo de práctica {#try}\n\n[Instalar un mod de práctica](lesson:mod-workflow-intro). Después, mira el nombre, la versión y si ya se puede usar. La práctica trae su propia aventura y su propio archivo. Si una instalación normal se bloquea, consulta [Instalación y dependencias](article:mods#dependencies).",
    "search": [
      "gestión de mods",
      "paquete",
      "versión",
      "instalación",
      "importación",
      ".yuactionmod",
      "activación"
    ],
    "practice": {
      "cases": [
        "Antes de instalar",
        "Instalar el mod de práctica"
      ],
      "fields": [
        "ID del paquete",
        "Versión",
        "Paquetes activos"
      ],
      "question": "Después de instalar el archivo, ¿dónde compruebas que el paquete se puede usar?",
      "choices": [
        "Solo en el nombre de archivo",
        "En la lista de paquetes activos",
        "En el nivel del héroe"
      ],
      "correct": 1,
      "hint": "Al elegir el archivo, revisa el resultado de la comprobación y la activación.",
      "explanation": "Una vez comprobado, verifica el ID y la versión en la lista de paquetes activos."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Desactiva, sustituye o elimina un mod",
    "source": "## Elige la operación según lo que necesites {#learn}\n\nSi quieres jugar un tiempo sin un paquete, usa «Desactivar». El paquete queda guardado para activarlo más adelante. Para poner al día los mods activos distribuidos, usa la opción de actualizarlos a la última versión. «Eliminar» retira el archivo instalado a mano. Puede estar bloqueado si otro paquete lo necesita.\n\nSi prefieres cambiar de mods en el próximo inicio, programa la operación. Si cambias de idea, puedes cancelarla. Si el cambio exige descartar una partida, al iniciar queda incompleto aunque lo hayas programado. Para un cambio inmediato, comprueba los espacios de reanudación afectados antes de confirmar.\n\n## Comprueba qué queda después de cancelar {#try}\n\n[Comparar cambios con un mod de práctica](lesson:mod-workflow-use). Compara programar, cancelar y desactivar. ¿Cuándo cambian los paquetes activos? Volver al juego base desactiva los mods añadidos. Comprueba por separado qué paquetes quedan guardados y si puedes seguir una partida. [Mods y datos de reanudación](article:mods#saves)",
    "search": [
      "actualización",
      "desactivar",
      "eliminar",
      "programar",
      "cancelar",
      "juego base",
      "reanudar"
    ],
    "practice": {
      "cases": [
        "Programar el cambio",
        "Cancelar el cambio programado",
        "Desactivar un paquete activo"
      ],
      "fields": [
        "Operación para el próximo inicio",
        "Paquetes activos",
        "Paquetes guardados"
      ],
      "question": "¿Qué operación aparta un paquete y permite reutilizar después esa versión?",
      "choices": [
        "Eliminar",
        "Desactivar",
        "Cancelar el cambio programado"
      ],
      "correct": 1,
      "hint": "Solo quieres dejar de usarlo por ahora.",
      "explanation": "Al desactivar, el paquete sale de los candidatos y sigue guardado. La programación se refiere al próximo inicio."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Sigue las referencias entre dos versiones parecidas",
    "source": "## Lee las flechas entre paquetes {#learn}\n\nSi el proyecto A necesita un material del paquete de terreno B, dibuja una flecha de A a B. Esas relaciones forman un grafo de dependencias. MOD 3.0 comprueba el ID, el intervalo de versiones, la regla export de quien publica el material y la regla allow de quien lo usa. Solo puede estar activa una versión por ID.\n\nSi falta una versión, revisa el intervalo pedido por A y qué publica B. Un ciclo que vuelva al punto de partida también impide cargar en el orden debido. Si una dependencia opcional tiene un sustituto, este debe cumplir las mismas condiciones.\n\n## Compara dos estados aparentemente iguales {#try}\n\n[Comparar la versión activa del paquete de práctica](lesson:mod-workflow-analysis). Anota el ID, la versión y la combinación activa. Compara antes y después de actualizar. En el juego, si retiras una versión usada por un guardado, lee qué se indica en la confirmación. Un guardado MME independiente impide cambiar un mod al que hace referencia.\n\nDos archivos con el mismo nombre y versión pueden tener contenidos distintos. Un guardado de expedición distingue la configuración con IDs, versiones y valores de comprobación del contenido. Si usas un formato anterior o un proyecto exportado, verifica en el juego las versiones y materiales necesarios. [Comprobar la instalación](article:mods#dependencies)",
    "search": [
      "grafo de dependencias",
      "ID de paquete",
      "export",
      "allow",
      "compatibilidad",
      "ciclo",
      "valor de comprobación"
    ],
    "practice": {
      "cases": [
        "Instalar la primera versión",
        "Instalar la nueva versión"
      ],
      "fields": [
        "ID del paquete",
        "Versión",
        "Paquetes activos"
      ],
      "question": "Al activar una versión nueva del mismo ID, ¿en qué estado queda la antigua?",
      "choices": [
        "Quedan activas las dos",
        "La antigua queda inactiva",
        "El ID de la antigua cambia solo"
      ],
      "correct": 1,
      "hint": "Solo se activa una versión por ID de paquete.",
      "explanation": "La versión nueva aparta a la antigua de la configuración activa. Las versiones conservadas se consultan por separado."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Elige controles cómodos y un texto legible",
    "source": "## Prueba los ajustes con el primer paso {#learn}\n\nCon teclado y ratón, prueba las teclas de movimiento y el puntero. En táctil, usa el stick de abajo a la izquierda. Con mando, usa el stick izquierdo. Después cambia de arma, abre la pausa y vuelve. Consulta en [Controles básicos](article:basic-controls#move) los botones de tu dispositivo.\n\nSi las letras son pequeñas, ajusta el tamaño del texto. Para los botones y sus indicaciones, cambia el tamaño de la interfaz. Empieza con el volumen bajo y ajústalo a tu gusto. Para retomar la aventura, abre «Jugar» en el título y elige «Continuar» o la reanudación del modo.\n\n## Busca la misma acción en otro control {#try}\n\n[Probar los controles básicos](lesson:basic). Muévete, cambia de arma y pausa con el método que conoces. Si tienes otro dispositivo, prueba las mismas acciones con él. Si solo tienes uno, comprueba que sabes moverte y volver a la partida.",
    "search": [
      "teclado",
      "ratón",
      "táctil",
      "mando",
      "tamaño del texto",
      "interfaz",
      "continuar"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "¿Atacar automáticamente o acercarte al enemigo?",
    "source": "## Conserva las decisiones que quieras tomar {#learn}\n\n¿Quieres elegir el camino y dejar que se ataque cuando el enemigo esté a tiro? Prueba «Ataque automático». Apunta a enemigos al alcance del arma y con línea despejada. «Combate automático» también busca enemigos y se acerca. Si indicas una dirección, el desplazamiento automático se interrumpe y puedes esquivar por tu cuenta.\n\nEl modo del puntero cambia qué ocurre al señalar un punto con ratón o táctil. Si con el mando cuesta apuntar, ajusta la ayuda al apuntar con el stick derecho. Prueba cada ajuste con el dispositivo que usas habitualmente.\n\n## Elige la ayuda que encaje con el momento {#try}\n\n[Comparar ayudas de control](lesson:play-setup-use). Piensa en un pasillo estrecho en el que eliges el camino y en un momento en que puedes delegarlo. ¿Qué ayuda usarías en cada caso? Si te cuesta oír la canción o ver las señales, modifica un solo ajuste cada vez en [Configuración](article:settings#options).",
    "search": [
      "ataque automático",
      "combate automático",
      "modo del puntero",
      "ayuda al apuntar",
      "stick derecho",
      "movimiento manual"
    ],
    "practice": {
      "cases": [
        "Moverme y delegar el ataque",
        "Acercarme automáticamente al siguiente enemigo"
      ],
      "fields": [
        "Ayuda al ataque",
        "Ayuda al movimiento"
      ],
      "question": "Si quieres elegir tu destino, ¿qué ayuda ataca a los enemigos al alcance?",
      "choices": [
        "Ataque automático",
        "Combate automático",
        "Tamaño de la interfaz"
      ],
      "correct": 0,
      "hint": "Piensa si necesitas que el juego busque al enemigo y camine hacia él.",
      "explanation": "El ataque automático apunta a enemigos a alcance y sin obstáculos en la línea. El combate automático también ayuda a moverse."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Tres causas por las que no puedes continuar",
    "source": "## Separa la aventura, el proyecto y el dispositivo {#learn}\n\nImportar un guardado de aventura sustituye el héroe, los datos de reanudación de cada modo y la configuración del destino. Exporta primero las aventuras que quieras conservar. Transfiere los proyectos aparte en .yuworld.json y añade de nuevo los archivos originales a la biblioteca de música. Prepara las versiones de los mods necesarios. [Transferir partidas guardadas](article:settings#saves)\n\nCada modo guarda sus aventuras por separado. Si falta la versión de un mod que necesita un guardado MME independiente, descartar otro guardado no restituye esa versión. El tratamiento de guardados antiguos cambia según el modo. Si vas a aislar un guardado, comprueba antes cómo recuperar los datos originales.\n\n## Elige cómo recuperar los datos {#try}\n\n[Probar la importación con datos de práctica](lesson:play-setup-analysis). Compara cancelar y confirmar. Si recuperas la aventura pero la lista de proyectos sigue vacía, consulta [cómo usar el archivo de proyecto](article:workshop#projects) antes de volver a importar la aventura.\n\nPara jugar sin conexión en el navegador, inicia primero en línea y comprueba qué pantallas o mundos están disponibles. Si falla la conexión o falta espacio, una actualización puede dejar la versión anterior. Puede que aún no se hayan descargado algunos mundos o sonidos. Prueba a arrancar con conexión y consulta [Solución de problemas](article:troubleshooting#problems).",
    "search": [
      "JSON de partida",
      "copia de seguridad",
      "sobrescritura",
      "guardado aislado",
      "sin conexión",
      "PWA",
      "espacio libre"
    ],
    "practice": {
      "cases": [
        "Cancelar en la confirmación",
        "Confirmar la importación"
      ],
      "fields": [
        "Nivel del héroe",
        "Datos de reanudación",
        "Proyectos guardados"
      ],
      "question": "Al confirmar el traslado del JSON de aventura, ¿qué pasa con los proyectos de Mis mundos?",
      "choices": [
        "Se añaden junto con la aventura",
        "Hace falta abrir el archivo de proyecto aparte",
        "Se añaden al confirmar dos veces"
      ],
      "correct": 1,
      "hint": "Las aventuras y los proyectos editables se guardan por separado.",
      "explanation": "El JSON restaura el héroe, las aventuras y la configuración. Los proyectos usan .yuworld.json."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "El exponente cuenta las multiplicaciones por 10",
    "source": "10, 100, 1000. Empieza en 1 y cada vez que multipliques por 10 aparecerá un cero a la derecha. Escribe en pequeño cuántas veces has multiplicado y podrás ahorrarte contar los ceros.\n\n## ¿Cuántas veces por 10? {#learn}\nMultiplicar 1 por 10 dos veces da 100, que también se escribe 10². El 2 de arriba es el exponente. Para obtener 1 todavía no has multiplicado por 10 ninguna vez. Así, 10⁰ vale 1.\n\nEn la notación de flechas del juego, 10² se puede escribir «10↑2». En el nivel 1 la potencia de combate vale 100 J y se muestra como «10↑2 J». La J es la unidad del valor que se muestra. El daño de los ataques se calcula aparte.\n\n## Vuelve a leer 100 {#try}\nEn [Leer el número a la derecha de la flecha](lesson:math-log-intro), compara las dos notaciones del nivel 1. Cuenta en los dedos cuántas veces multiplicas 1 por 10 y elige el resultado.\n\nPodrías esperar que la potencia subiera siempre con cada nivel. En este juego, los niveles 5 y 6 muestran 200 J. Fíjate por separado en el nivel y en el exponente.",
    "search": [
      "potencia de combate",
      "exponente",
      "potencia de diez",
      "flecha",
      "100 J"
    ],
    "practice": {
      "cases": [
        "Nivel 1",
        "Nivel 5",
        "Nivel 6"
      ],
      "fields": [
        "Notación científica (J)",
        "Notación de flechas (J)",
        "Logaritmo decimal"
      ],
      "question": "¿Qué valor tiene «10↑2 J» en el nivel 1?",
      "choices": [
        "20 J",
        "100 J",
        "1000 J"
      ],
      "correct": 1,
      "hint": "Empieza en 1 y añade un cero cada vez que multipliques por 10.",
      "explanation": "1×10×10=100. El 2 pide multiplicar por 10 dos veces."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Resta logaritmos para calcular una proporción",
    "source": "Al dividir dos potencias de diez, puedes cancelar factores comunes de 10. No hace falta escribir todos los ceros para dividir diez mil entre mil.\n\n## Compara diez mil y mil {#learn}\n¿A qué exponente elevas 10 para obtener un número positivo? Ese exponente es el logaritmo en base 10, o logaritmo decimal. El de mil vale 3 y el de diez mil vale 4. Como 10⁴ ÷ 10³ = 10¹, diez mil es diez veces mil.\n\nPara dos números positivos A y B, el logaritmo del cociente A/B es el de A menos el de B. Una diferencia de 0 indica que valen lo mismo. Una diferencia de 1 da un factor 10. Una de 0,1 da 10 elevado a 0,1, aproximadamente 1,26.\n\n## Del nivel 11 al 21 {#try}\nEn [Calcular la proporción de potencias de combate](lesson:math-log-use), compara 1000 J y 10 000 J. Resta los logaritmos y decide cuántas veces mayor es el segundo valor.\n\nMultiplicar por 10 da el 1000 % del valor original. Para expresar solo el aumento, resta el 100 % de partida: el aumento es del 900 %. También se usa el logaritmo decimal para [leer una razón de amplitudes en dB](article:eq-analysis#learn).",
    "search": [
      "logaritmo decimal",
      "propiedades de los exponentes",
      "factor",
      "aumento",
      "porcentaje",
      "dB"
    ],
    "practice": {
      "cases": [
        "Nivel 11",
        "Nivel 21"
      ],
      "fields": [
        "Notación científica (J)",
        "Notación de flechas (J)",
        "Logaritmo decimal"
      ],
      "question": "¿Cuántas veces contiene la potencia del nivel 21 a la del nivel 11?",
      "choices": [
        "Una vez",
        "Diez veces",
        "Cien veces"
      ],
      "correct": 1,
      "hint": "Resta los dos logaritmos para obtener el exponente de la proporción.",
      "explanation": "4−3=1. La proporción es 10¹, es decir, diez."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Compara valores que desbordan el límite numérico",
    "source": "La potencia de combate del nivel 3063 aparece como 1.58×10³⁰⁸ J, aproximadamente. En el 3064 aparece como 2.00×10³⁰⁸ J. Ambos caben en pantalla, pero el límite de lo que el cálculo admite como número queda entre los dos.\n\n## Saca factor común al término mayor {#learn}\nEl juego puede conservar el total de daños enormes como logaritmo decimal. Sean m y s los logaritmos de dos valores positivos, con m ≥ s. La suma es 10^m × (1 + 10^(s−m)). Su logaritmo es m + log₁₀(1 + 10^(s−m)). Sacar el término mayor como factor hace que la potencia del paréntesis sea como máximo 1.\n\nEn un ejemplo de prueba, dos golpes de 10¹⁵ dan un logaritmo de 15 + log₁₀(2) ≈ 15,30103 y un total en pantalla de 2.00×10¹⁵. Al añadir un golpe de 1, el total matemático es 2 000 000 000 000 001. La precisión del logaritmo guardado no distingue esa unidad y el total en pantalla queda igual. El daño total y la potencia de combate calculada a partir del nivel son valores distintos.\n\n## Encuentra el límite de conversión {#try}\nEn [Buscar el límite para recuperar el número](lesson:math-log-analysis), compara los logaritmos 308,2 y 308,3. En coma flotante binaria de doble precisión, el máximo finito ronda 1,79769×10³⁰⁸. Su logaritmo ronda 308,25472. Decide cuál de las dos potencias de diez supera ese límite.\n\nLa notación científica del juego obtiene el coeficiente y el exponente directamente del logaritmo. Por eso puede mostrar valores más allá del límite de conversión. Si buscas diferencias pequeñas, ten en cuenta [el redondeo de la pantalla](article:power-analysis#learn) y la precisión del logaritmo guardado.",
    "search": [
      "espacio logarítmico",
      "desbordamiento",
      "doble precisión",
      "coma flotante",
      "daño total",
      "suma"
    ],
    "practice": {
      "cases": [
        "Nivel 3063",
        "Nivel 3064"
      ],
      "fields": [
        "Logaritmo decimal",
        "Notación científica (J)",
        "Se puede obtener un valor finito"
      ],
      "question": "¿Qué valor supera el límite de doble precisión al reconstruir el número?",
      "choices": [
        "Solo el del nivel 3063",
        "Solo el del nivel 3064",
        "Los dos"
      ],
      "correct": 1,
      "hint": "Compara ambos logaritmos con el límite, aproximadamente 308,25472.",
      "explanation": "308,2 queda dentro del rango. 308,3 se pasa del límite."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "Cien ceros en una palabra",
    "source": "Un 1 y cien ceros. Un cero de más o de menos cambia todo el número. Por suerte, hasta una cifra tan larga tiene un nombre corto.\n\n## Qué es un gúgol {#learn}\nMultiplicar 1 por 10 cien veces da 10¹⁰⁰, un gúgol. Contando el primer 1, tiene 101 cifras. El número de cifras te dice cuánto ocupa, y el exponente permite escribirlo de forma compacta.\n\n## Entre los niveles 980 y 981 {#try}\n[Ver cuándo la potencia alcanza un gúgol](lesson:math-towers-intro). En el nivel 980 todavía es inferior a 10¹⁰⁰. En el 981, la notación científica muestra 1.00×10¹⁰⁰ J. En el formato japonés, aparece «1グーゴル J».\n\nDistingue los ceros del total de cifras. En 10³, o 1000, hay tres ceros y cuatro cifras. Para ensayar con un número más corto, vuelve a [las formas de escribir mil millones](article:power-intro#learn).",
    "search": [
      "gúgol",
      "10 elevado a 100",
      "números grandes",
      "formato japonés",
      "101 cifras"
    ],
    "practice": {
      "cases": [
        "Nivel 980",
        "Nivel 981"
      ],
      "fields": [
        "Notación científica (J)",
        "Números grandes japoneses (J)",
        "Cifras de la parte entera"
      ],
      "question": "¿Cuántas cifras tiene la parte entera de la potencia del nivel 981?",
      "choices": [
        "100 cifras",
        "101 cifras",
        "102 cifras"
      ],
      "correct": 1,
      "hint": "El exponente cuenta los ceros. Añade el 1 de la izquierda.",
      "explanation": "El 1 y los cien ceros dan 101 cifras. Es un gúgol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Lee la torre de potencias desde arriba",
    "source": "Cuatro doses están apilados en una expresión. ¿Por dónde empiezas? Los mismos dígitos dan números muy distintos según dónde coloques los paréntesis.\n\n## Prueba ambas formas de agrupar {#try}\n[Comparar las dos formas de agrupar](lesson:math-towers-use). Calcula con ambos órdenes y comprueba el resultado. Cuando sepas cuál se agrupa por la derecha, localiza «2↑↑4», que representa una torre de cuatro doses.\n\nLa notación de flechas para la potencia de combate puede mostrar un exponente decimal, como «10↑2.3». El juego muestra ahí un exponente real redondeado. Las torres de exponentes enteros siguen la convención de abajo.\n\n## Qué cambia al agrupar por la derecha {#learn}\nEn 2^(2^(2^2)), calcula primero 2^2 = 4, después 2^4 = 16. Por último, 2^16 da 65 536. Si agrupas por la izquierda, ((2^2)^2)^2 da 256. Por convención, una torre sin paréntesis se agrupa por la derecha.\n\nUna flecha indica una potencia: 10↑100 es 10¹⁰⁰. Un gúgolplex es 10^(10^100). El exponente de la potencia de base 10 es el propio gúgol.",
    "search": [
      "torre de potencias",
      "asociación por la derecha",
      "paréntesis",
      "flecha",
      "gúgolplex"
    ],
    "practice": {
      "cases": [
        "Agrupar por la izquierda",
        "Agrupar por la derecha"
      ],
      "fields": [
        "Valor calculado",
        "Notación de tetración"
      ],
      "question": "¿Cuánto valen los cuatro doses agrupados por la derecha?",
      "choices": [
        "16",
        "256",
        "65 536"
      ],
      "correct": 2,
      "hint": "Empieza por la derecha: 2² da 4. El 4 es el exponente del siguiente 2.",
      "explanation": "2^(2^(2²))=2¹⁶=65 536. Al agrupar por la izquierda da 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "¿Cuántas cifras añade un piso a la torre?",
    "source": "2↑↑4 vale 65 536. Al añadir otro piso, 65 536 pasa a ser el exponente. Antes de escribir el número entero, calcula cuántas cifras necesitarías.\n\n## Añade una base nueva al pie de la torre {#learn}\nDefine la tetración de altura entera para una base entera b de al menos 2. La altura 0 tiene T(0)=1. Cada piso añadido da T(n+1)=b^(T(n)). Con base 2, la altura 3 vale 16, la 4 vale 65 536 y la 5 vale 2^65536. Al añadir otra flecha, 2↑↑↑3=2↑↑(2↑↑2)=65 536. En cambio, 2↑↑↑4 da 2↑↑65536, que se puede dejar como expresión simbólica.\n\nEl logaritmo decimal de 2^65536 es 65 536×log₁₀(2), aproximadamente 19 728,3018. Para saber las cifras de un entero positivo, toma la parte entera de su logaritmo decimal y suma 1. Salen 19 729 cifras.\n\n## Distingue alturas enteras y fraccionarias {#try}\nEn [Comprobar las cifras a altura 5](lesson:math-towers-analysis), se obtiene la altura a partir del logaritmo. Después mira 100, que aparece como «2↑↑3.45». Está entre las alturas 3 y 4. El valor decimal sale de la interpolación del juego.\n\nEl juego une las alturas 0 y 1 mediante T(r)=1+r y prolonga con T(h+1)=2^(T(h)). Al recorrer la relación al revés, se obtiene la altura a partir del número. A altura 0,5 da 1,5. Si el primer tramo fuera 1+r², coincidirían las alturas enteras y a 0,5 daría 1,25. La definición entera y la interpolación entre enteros son decisiones distintas.",
    "search": [
      "tetración",
      "flechas de Knuth",
      "hiperoperación",
      "torre de potencias",
      "recurrencia",
      "cifras",
      "interpolación"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Notación de tetración",
        "Logaritmo decimal",
        "Número de cifras"
      ],
      "question": "¿Cuántas cifras tiene 2↑↑5 en base diez?",
      "choices": [
        "19 728 cifras",
        "19 729 cifras",
        "65 536 cifras"
      ],
      "correct": 1,
      "hint": "2↑↑5 es 2 elevado a 65 536. Suma 1 a la parte entera del logaritmo decimal.",
      "explanation": "65 536×log₁₀(2) ≈ 19 728,30. Es un número de 19 729 cifras."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "¿Sale siempre lo mismo con las mismas reglas?",
    "source": "Haz 16 sorteos con los mismos candidatos y reglas. ¿Volverán a salir las mismas cantidades si cambias la semilla? Con solo 16 intentos puedes comparar enseguida.\n\n## Compara dos series cortas {#try}\nEn [Sortear 16 veces con dos semillas](lesson:math-chance-intro), conserva los pesos y compara 27 y 28. La receta sale 9 veces con una y 14 con la otra. Los candidatos y las reglas coinciden. La semilla cambia la secuencia de números del sorteo.\n\nSi quieres repetir un resultado, vuelve a seleccionar la misma semilla. Para [recrear un laberinto con una semilla](article:maze-intro#learn), fijas también el valor inicial y las condiciones de generación.\n\n## Qué tiene más posibilidades de salir {#learn}\nLa práctica divide los terrenos en un grupo de generadores y otro de recetas, con pesos 2 y 6. De 8 en total, las recetas reciben 6. En cada sorteo, la probabilidad de receta es 6÷8, o sea 75 %.\n\nLa proporción indica la probabilidad de un solo sorteo. Para saber cuántas recetas salieron en 16 sorteos, cuenta los resultados. Un peso de 0 saca al grupo del sorteo.",
    "search": [
      "probabilidad",
      "proporción",
      "sorteo",
      "azar",
      "peso",
      "semilla",
      "receta"
    ],
    "practice": {
      "cases": [
        "Semilla 27",
        "Semilla 28"
      ],
      "fields": [
        "Número de sorteos",
        "Generador 1",
        "Generador 2",
        "Receta",
        "Probabilidad teórica de receta (%)"
      ],
      "question": "En 16 sorteos, ¿con cuál salieron más recetas esta vez?",
      "choices": [
        "Semilla 27",
        "Semilla 28",
        "Salieron igual"
      ],
      "correct": 1,
      "hint": "Los pesos coinciden. Compara solo la cantidad de recetas.",
      "explanation": "La semilla 27 dio 9 recetas y la 28 dio 14. Una probabilidad igual puede dar cantidades distintas."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "Calcula qué parte le toca a cada candidato",
    "source": "Hay dos generadores y una receta. Si solo cuentas candidatos, quizá esperes una receta de cada tres. Este sorteo empieza por elegir el grupo.\n\n## Distingue el grupo de sus candidatos {#learn}\nSi los generadores tienen peso 2 y la receta peso 6, al grupo de generadores le corresponde 2÷8, o sea 25 %, y a la receta 6÷8, o sea 75 %. Los dos generadores se reparten ese 25 % por igual: 12,5 % cada uno. Con pesos 4 y 4, cada generador tiene 25 % y la receta 50 %.\n\nImagina que asignamos puntos: 0 y 1 a los generadores y 6 a la receta. Con pesos 2 y 6, el valor esperado es 0×0,125 + 1×0,125 + 6×0,75 = 4,625 puntos. Es un promedio a largo plazo. Un solo sorteo da 0, 1 o 6.\n\n## Cambia solo los pesos {#try}\nEn [Sortear con dos pares de pesos](lesson:math-chance-use), conserva candidatos y semilla y prueba 2 y 6, luego 4 y 4. Calcula primero la probabilidad de receta y compárala con la frecuencia observada. Los [pesos de Juego libre](article:free-play#generation) permiten ajustar cada candidato por separado.\n\nPara saber cómo suele ser un resultado, compara media y mediana. En los datos 0, 1, 1, 2 y 12, la media vale 3,2 y la mediana, el valor central, vale 1. La media incorpora el resultado grande y ayuda a entender el total. La mediana te da el valor del centro.",
    "search": [
      "sorteo ponderado",
      "probabilidad condicional",
      "valor esperado",
      "media",
      "mediana",
      "generador",
      "receta"
    ],
    "practice": {
      "cases": [
        "Pesos 2 y 6",
        "Pesos 4 y 4"
      ],
      "fields": [
        "Número de sorteos",
        "Generador 1",
        "Generador 2",
        "Receta",
        "Probabilidad teórica de receta (%)"
      ],
      "question": "Si el peso de los generadores es 2 y el de la receta 6, ¿qué probabilidad teórica tiene la receta?",
      "choices": [
        "25 %",
        "50 %",
        "75 %"
      ],
      "correct": 2,
      "hint": "Divide el peso de la receta entre la suma de los pesos.",
      "explanation": "6÷(2+6)=0,75. La probabilidad teórica es del 75 %."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "¿Cuántas recetas esperamos en 128 sorteos?",
    "source": "Con los mismos pesos y 128 sorteos, una semilla da 90 recetas y la otra 101. Para comparar las cifras con las 96 del cálculo, conviene conocer también su dispersión.\n\n## Estima la cantidad con una binomial {#learn}\nSupón que cada intento tiene la misma probabilidad de éxito p y que son independientes. La variable I vale 1 si hay éxito y 0 en otro caso. Su media vale p y su varianza p(1−p). I² toma los mismos valores que I, así que la varianza también puede escribirse p−p². El número K de éxitos en n intentos es la suma de esas variables. Con independencia, se suman también las varianzas. Así resulta una distribución binomial con media np y varianza np(1−p).\n\nSi receta cuenta como éxito, con p=0,75 y n=128, la media es 96 y la varianza 24. La desviación típica, raíz de la varianza, ronda 4,90 sorteos. «Éxito» solo indica qué resultado se cuenta y no expresa una preferencia de terreno.\n\n## Compara series de distinta longitud {#try}\nEn [Comparar 16 y 128 sorteos](lesson:math-chance-analysis), prueba las semillas 27 y 28. Con la misma semilla, los 16 primeros coinciden con el comienzo de los 128. Calcula la media teórica de los pesos 2 y 6 y observa en cuánto se apartan los recuentos.\n\nEl juego usa números pseudoaleatorios determinados por la semilla. La independencia del modelo ideal y la dispersión observada con dos semillas son pruebas de distinto tipo. Anotar por qué se eligieron esas semillas y cuántas veces sorteaste ayuda a estudiar las diferencias.",
    "search": [
      "distribución binomial",
      "valor esperado",
      "desviación típica",
      "varianza",
      "pseudoaleatorio",
      "intentos",
      "muestra"
    ],
    "practice": {
      "cases": [
        "Semilla 27, 16 sorteos",
        "Semilla 27, 128 sorteos",
        "Semilla 28, 128 sorteos"
      ],
      "fields": [
        "Número de sorteos",
        "Generador 1",
        "Generador 2",
        "Receta",
        "Probabilidad teórica de receta (%)"
      ],
      "question": "Con una probabilidad de receta del 75 %, ¿cuál es el número esperado en 128 sorteos?",
      "choices": [
        "90 recetas",
        "96 recetas",
        "101 recetas"
      ],
      "correct": 1,
      "hint": "Multiplica 128 por la probabilidad de un sorteo, expresada como decimal.",
      "explanation": "128×0,75=96. Las 90 y 101 recetas son los recuentos observados con las dos semillas."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Calcula el nivel de la mazmorra con tres modificadores",
    "source": "En BlockDim, eliges una dimensión y la combinas con tres bloques. Cambiar un solo bloque puede mover el nivel de la mazmorra. Intenta preverlo antes de salir.\n\n## Suma los modificadores al nivel base {#learn}\nLa dimensión A de la práctica tiene nivel base 1. Con ajustes 20, 10 y 18 y NESTED 1, el nivel es 1+20+10+18, o sea 49. Si sustituyes el 10 central por 12, sumas 2 y llegas a 51.\n\nNESTED empieza en 1. Cada paso por encima añade 2600. Con la misma combinación y NESTED 2, llegas al nivel 2651. Si la combinación cae por debajo de 1, el nivel mínimo es 1.\n\n## Cambia solo el bloque central {#try}\n[Probar un solo cambio de bloque](lesson:math-combinations-intro). Mantén la dimensión y los dos extremos y compara los ajustes 10 y 12. Comprueba el nivel con 12 mientras NESTED sigue en 1.\n\nEn la [combinación de BlockDim](article:block-dim#dimensions) también cambian opciones como profundidad y terreno. Mira primero solo el nivel para seguir el efecto de cada ajuste.",
    "search": [
      "BlockDim",
      "combinación",
      "modificador",
      "dimensión",
      "nivel base",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Modificador central 10",
        "Modificador central 12"
      ],
      "fields": [
        "Nivel con NESTED 1",
        "Nivel con NESTED 2"
      ],
      "question": "Con NESTED 1, ¿qué nivel resulta al poner 12 en el centro?",
      "choices": [
        "Nivel 49",
        "Nivel 51",
        "Nivel 2651"
      ],
      "correct": 1,
      "hint": "Suma 20, 12 y 18 al nivel base 1 de la dimensión A.",
      "explanation": "1+20+12+18=51. Con NESTED 2 se suman otros 2600."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Cuenta todas las combinaciones posibles",
    "source": "Tres candidatos en el primer espacio, dos en el segundo y tres en el tercero. Antes de apuntarlos todos, fija una opción del primer espacio y cuenta cuántas quedan.\n\n## Cada elección abre varias ramas {#learn}\nFijada una opción del primer espacio, cada una de las 2 del segundo se puede unir con cada una de las 3 del tercero: 2×3, o sea 6. Con las tres primeras opciones, salen 3×6=18. Si con cada elección queda el mismo número de opciones siguientes, multiplica las cantidades de candidatos de los espacios.\n\nEn el primer espacio de la práctica hay dos bloques con modificador 20. Son dos elecciones distintas, aunque a veces produzcan el mismo nivel.\n\n## Separa las elecciones de los resultados {#try}\nEn [Contar las combinaciones de los tres espacios](lesson:math-combinations-use), revisa los candidatos de cada espacio. ¿De cuántas formas eliges un bloque por espacio? Si cuentas niveles finales distintos, agrupa los resultados iguales.\n\nLa medida también importa en un laberinto. Si dos lugares están separados por 3 casillas en horizontal y 4 en vertical, la distancia en línea recta es 5 por Pitágoras. Sin muros y con movimientos en cuatro direcciones, necesitas 3+4, o sea 7 pasos. Para [la distancia mínima en el laberinto](article:maze-use#learn) cuentan los muros. Al usar la espada, además de distancia, el juego comprueba 60° a cada lado del frente y si hay pared.",
    "search": [
      "principio multiplicativo",
      "producto cartesiano",
      "combinaciones",
      "candidatos",
      "Pitágoras",
      "distancia",
      "ángulo",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Contar los candidatos"
      ],
      "fields": [
        "Candidatos del primer espacio",
        "Candidatos del segundo espacio",
        "Candidatos del tercer espacio",
        "Número de combinaciones"
      ],
      "question": "¿De cuántas formas puedes elegir un bloque de cada espacio?",
      "choices": [
        "8 formas",
        "12 formas",
        "18 formas"
      ],
      "correct": 2,
      "hint": "Cuenta por separado los dos bloques con modificador 20.",
      "explanation": "Para cada candidato del primer espacio hay 2×3 posibilidades. En total, 3×2×3=18."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "Busca la combinación más cercana al nivel 50",
    "source": "Apuntas al nivel 50. En la dimensión A de la práctica, los candidatos más cercanos son 49 y 51. Si cuentas los niveles que los separan del objetivo, empatan.\n\n## Ordena las sumas de los últimos dos espacios {#learn}\nEl sorteo por nivel fija primero NESTED y la franja de dimensión según el nivel actual. Resta el nivel base de la dimensión y lo que aporta NESTED para obtener el objetivo para los tres modificadores.\n\nDespués ordena las sumas del segundo y el tercer espacio. Al restar el primer modificador, el objetivo restante queda en algún punto de esa lista. Basta mirar los valores a ambos lados, o uno si está en un extremo. Repetirlo para cada primer modificador conserva la diferencia mínima sin enumerar todas las ternas.\n\nEn la práctica, las sumas distintas son 18, 20, 28, 30 y 32. Resta al objetivo 50 el nivel base 1 y el modificador 20. Queda 29, entre 28 y 30. La búsqueda binaria reduce a la mitad el tramo de la lista en cada paso y encuentra el punto de inserción y los valores vecinos.\n\n## Empates y resultados fuera de la franja {#try}\nEn [Buscar la mínima diferencia en una dimensión](lesson:math-combinations-analysis), apunta al nivel 50. De las 18 combinaciones, ninguna da 50. Dos dan 49 y cuatro dan 51. Al cambiar el valor del sorteo puede cambiar el nivel elegido. La diferencia absoluta vale 1 en ambos. El juego da peso a las combinaciones según cuántas tienen esos mismos modificadores.\n\nPrueba mentalmente otro catálogo con dimensiones de nivel base 1 y 101 y solo los modificadores −1, 0 y 0. Para objetivo 100, el sorteo fija A y el resultado es 1 al aplicar el mínimo. Al elegir B a mano, sale 100. El sorteo busca dentro de la franja elegida y aplica sus restricciones.",
    "search": [
      "optimización con restricciones",
      "búsqueda binaria",
      "sumas por pares",
      "diferencia absoluta",
      "nivel actual",
      "empate",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Valor de sorteo 0",
        "Valor de sorteo 0,75"
      ],
      "fields": [
        "Nivel elegido",
        "Diferencia con el objetivo",
        "Diferencia absoluta"
      ],
      "question": "Dentro de la dimensión fijada, ¿cuál es la menor diferencia absoluta respecto al nivel 50?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Cuenta cuánto se aleja del 50, tanto por arriba como por abajo.",
      "explanation": "49 y 51 quedan a un nivel del objetivo. Ninguna combinación de esa dimensión da 50."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Cuenta las ondas para conocer la altura del sonido",
    "source": "## Dos sonidos de la misma duración {#try}\n\nSi vas a escuchar, baja primero el volumen del dispositivo. Detén la reproducción si el sonido te molesta. También puedes comparar las ondas sin reproducirlas.\n\nEl sonido grave y el agudo duran lo mismo. ¿En cuál hay menos distancia entre dos crestas? Mira primero el mismo tramo de cada onda.\n\n[Comparar dos ondas](lesson:audio-wave-intro)\n\n## Cuántas oscilaciones hay en un segundo {#learn}\n\nAl pulsar una goma elástica, oscila a ambos lados de su posición de reposo. Las vibraciones de un instrumento o altavoz también viajan por el aire hasta el oído. El número de oscilaciones por segundo es la frecuencia y se mide en hercios (Hz).\n\nAquí el grave está a 500 Hz y el agudo, a 1000 Hz. El agudo oscila el doble en el mismo tiempo. Un intervalo con el doble de frecuencia es una octava. La altura de la onda se llama amplitud y puede cambiar sin afectar a la frecuencia.",
    "search": [
      "altura",
      "frecuencia",
      "hercios",
      "vibración",
      "octava",
      "sinusoide"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1000 Hz"
      ],
      "fields": [
        "Frecuencia (Hz)",
        "Periodo (ms)",
        "Forma de onda (amplitud de −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Por qué dos instrumentos suenan distinto a la misma altura",
    "source": "## Ondas que se combinan en un sonido {#learn}\n\nPuedes distinguir una flauta de un instrumento de cuerda aunque toquen la misma nota. Una pista del timbre está en qué componentes de frecuencia se mezclan y cuánto aporta cada una.\n\nSuma ondas de 1000 Hz y 1500 Hz a una de 500 Hz. La frecuencia fundamental es 500 Hz. Las otras son armónicos con el doble y el triple de frecuencia. La onda combinada repite su forma con el periodo de 500 Hz. El timbre también depende de cómo empieza el sonido.\n\nEl audio digital es una secuencia de valores medidos a intervalos regulares. Elegir los instantes de medición se llama muestreo. Redondear la altura medida a valores que se pueden guardar se llama cuantización.\n\n## Modifica el sonido sin quitar los 500 Hz {#try}\n\nSi vas a escuchar, baja primero el volumen. Si comparas el gráfico, mira los 500 Hz y las otras dos frecuencias. Al añadir armónicos, ¿cómo cambian las pistas de altura y la forma de onda? La intensidad global de la señal también puede variar. Puedes anotar qué sonido prefieres.\n\n[Comparar la onda con y sin armónicos](lesson:audio-wave-use)\n[Medir componentes de frecuencia](article:eq-analysis#learn)",
    "search": [
      "armónicos",
      "frecuencia fundamental",
      "timbre",
      "espectro",
      "muestreo",
      "cuantización"
    ],
    "practice": {
      "cases": [
        "Onda fundamental",
        "Onda con armónicos"
      ],
      "fields": [
        "Fundamental (Hz)",
        "Amplitud a 500 Hz",
        "Amplitud a 1000 Hz",
        "Amplitud a 1500 Hz",
        "Forma de onda (amplitud de −0,12 a +0,12)"
      ],
      "question": "¿Qué es igual antes y después de sumar los armónicos?",
      "choices": [
        "La frecuencia fundamental",
        "Todas las frecuencias",
        "La forma de la onda"
      ],
      "correct": 0,
      "hint": "Mira la amplitud a 500 Hz y luego compara 1000 y 1500 Hz.",
      "explanation": "La fundamental sigue en 500 Hz. Los armónicos cambian la forma de la onda."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "¿Basta con las muestras para recuperar la frecuencia?",
    "source": "## Invierte el signo y las muestras coinciden {#try}\n\nSi muestreas una sinusoide de 30 kHz a 48 kHz, las muestras parecen corresponder a otra frecuencia. Compara las gráficas de 30 kHz y 18 kHz en el mismo intervalo. Las líneas muestran las ondas continuas y los puntos son las muestras. Para cada instante de muestreo, un punto es el reflejo del otro respecto al eje horizontal. La prueba no reproduce sonido.\n\n[Examinar la frecuencia reflejada](lesson:audio-wave-analysis)\n\n## Lo que se pierde al medir 48 000 veces por segundo {#learn}\n\nCon 48 000 medidas por segundo, la muestra n se toma a n/48000 segundos. Como 30 000 = 48 000−18 000, sin(2π×30000n/48000) se escribe sin(2πn−2π×18000n/48000). Para un n entero, equivale a −sin(2π×18000n/48000). Al mirar la magnitud, las dos aparecen como una componente de 18 kHz.\n\nQue una frecuencia parezca otra después del muestreo se llama aliasing o plegamiento. La frecuencia de Nyquist es la mitad de la frecuencia de muestreo, aquí 24 kHz. Al grabar, se usa un filtro para atenuar componentes por encima del límite antes de tomar las muestras. Es un límite de medición, distinto de qué frecuencias oye la persona.",
    "search": [
      "plegamiento",
      "aliasing",
      "Nyquist",
      "muestreo",
      "Fourier",
      "30 kHz",
      "18 kHz"
    ],
    "practice": {
      "cases": [
        "Muestrear 30 kHz",
        "Comparar con la onda de 18 kHz"
      ],
      "fields": [
        "Frecuencia que muestran las muestras (Hz)",
        "Diferencia máxima al invertir el signo",
        "Sinusoide y puntos de muestreo"
      ],
      "question": "Al muestrear 30 kHz a 48 kHz, ¿a qué frecuencia se pliega?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Escribe 30 000 como 48 000−18 000. ¿Qué queda en los instantes de muestreo?",
      "explanation": "Las muestras de 30 kHz coinciden con las de una sinusoide de 18 kHz con el signo invertido."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "Qué cambia cuando la onda crece",
    "source": "## Compara el tamaño de las ondas {#try}\n\nBaja el volumen antes de escuchar. Detén la reproducción si el sonido te molesta. Puedes comparar las ondas o las cifras sin audio.\n\nLos dos sonidos cortos tienen la misma altura, 1000 Hz. Compara las ondas con la misma escala. Sus crestas coinciden en el tiempo, pero una llega más alto.\n\n[Ver el nivel del sonido en la onda](lesson:audio-level-intro)\n\n## Altura de la onda y volumen {#learn}\n\nLa amplitud indica cuánto se separa la onda de su posición de referencia. Aquí las amplitudes son 0,05 y 0,10. La segunda señal es mayor y la diferencia se puede notar al escuchar si la frecuencia es la misma.\n\nPara bajar solo la música, usa el volumen del reproductor. Para bajar también los efectos de aventura, usa el volumen general de la configuración. [Controles del reproductor](article:music#player) · [Configuración de volumen](article:settings#options)",
    "search": [
      "amplitud",
      "volumen",
      "forma de onda",
      "sonido bajo",
      "pico",
      "escucha"
    ],
    "practice": {
      "cases": [
        "Amplitud 0,05",
        "Amplitud 0,10"
      ],
      "fields": [
        "Frecuencia (Hz)",
        "Amplitud máxima de la onda",
        "Forma de onda (amplitud de −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "Cuántos decibelios gana una amplitud que se duplica",
    "source": "## Compara la misma onda con cifras {#try}\n\nCon un sonido de 1000 Hz, compara 0,10 con la amplitud de referencia 0,05. Lee la cresta más alta y calcula el cociente. Si también vas a escuchar, baja primero el volumen del dispositivo.\n\n[Medir la proporción de dos amplitudes](lesson:audio-level-use)\n\n## De dónde salen 6 dB y 3 dB {#learn}\n\nAl expresar un cociente en decibelios (dB), identifica qué comparas y cuál es la referencia. El cociente de amplitudes es 0,10 ÷ 0,05 = 2. Entonces 20 × log₁₀(2) ≒ 6,02 dB. El valor positivo indica que la amplitud supera la referencia.\n\nPara ondas sonoras de la misma forma en el mismo medio, la intensidad es proporcional al cuadrado de la amplitud de presión. Si duplicas la amplitud, multiplicas la intensidad por 4: 10 × log₁₀(4) ≒ 6,02 dB. Si solo duplicas la intensidad, sale 10 × log₁₀(2) ≒ 3,01 dB.\n\nEn la pausa puedes bajar el volumen o parar la música estándar o del usuario. Observa por separado lo que oyes y si avanza la posición en la pista. [Volumen y pausa](article:settings#options)",
    "search": [
      "decibelios",
      "dB",
      "cociente de amplitudes",
      "cociente de intensidades",
      "pico",
      "atenuación"
    ],
    "practice": {
      "cases": [
        "Amplitud 0,05",
        "Amplitud 0,10"
      ],
      "fields": [
        "Amplitud original",
        "Cambio respecto a la referencia (dB)",
        "Forma de onda (amplitud de −0,12 a +0,12)"
      ],
      "question": "Con 0,05 como referencia, ¿cuántos dB mayor es la amplitud de 0,10?",
      "choices": [
        "+3,01 dB",
        "+6,02 dB",
        "−6,02 dB"
      ],
      "correct": 1,
      "hint": "Calcula el cociente de amplitudes y multiplica su logaritmo decimal por 20.",
      "explanation": "El cociente vale 2. 20 × log₁₀(2) ≒ 6,02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "¿El nivel digital revela la presión que llega al oído?",
    "source": "## Los decibelios pueden medir cosas distintas {#learn}\n\nEl pico de muestra es la mayor amplitud absoluta entre las muestras. Con 1 como referencia, un pico de 0,10 vale 20 × log₁₀(0,10) = −20 dBFS. Los dBFS se refieren a la amplitud máxima del audio digital, o escala completa. Para la presión sonora en el oído, los dB SPL usan en el aire una referencia de 20 µPa. Los LUFS expresan la sonoridad de un audio digital, con una ponderación de frecuencias y un intervalo de medición.\n\nCon un mismo archivo, la presión que llega al oído cambia con el equipo o el volumen. Para estimarla desde el audio digital, hacen falta condiciones como el equipo y el lugar de medición.\n\n## Examina una onda de cresta plana {#try}\n\nEl esquema corta una onda de amplitud 0,12 a ±0,10. Compara la forma original con la recortada y localiza qué valores cambian. Ese recorte es el clipping. Al cambiar la forma pueden aparecer frecuencias que la onda original no tenía. Observa esta onda sin reproducirla.\n\n[Examinar el límite de la onda y las unidades](lesson:audio-level-analysis)\n[Un pico entre muestras](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "clipping",
      "presión sonora",
      "sonoridad",
      "pico"
    ],
    "practice": {
      "cases": [
        "Onda original",
        "Esquema recortado a ±0,10"
      ],
      "fields": [
        "Amplitud máxima de la onda",
        "Pico de muestra (dBFS)",
        "Forma de onda (amplitud de −0,12 a +0,12)"
      ],
      "question": "¿Basta con −20 dBFS para saber los dB SPL junto al oído?",
      "choices": [
        "Hace falta el equipo y el lugar de medición",
        "Siempre son −20 dB SPL",
        "Siempre son 20 dB SPL"
      ],
      "correct": 0,
      "hint": "Con el mismo audio, ¿qué pasa al cambiar el volumen del dispositivo?",
      "explanation": "Los dBFS toman como referencia la escala completa. La presión depende del equipo, el volumen y el lugar de medición."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Encuentra el agudo que destaca un instante",
    "source": "## El momento en que destaca un agudo {#try}\n\nBaja el volumen del dispositivo antes de reproducir. Detén el sonido si te molesta. También puedes ver los cambios del agudo solo en los números.\n\nUn grave continuo se mezcla brevemente con un agudo. Activa o desactiva el tratamiento y busca dónde aparece la diferencia. Si miras las componentes por separado, verás que el grave sigue ahí.\n\n[Comparar el agudo antes y después](lesson:audio-deesser-intro)\n\n## Suavizar las eses de una voz {#learn}\n\nAl cantar destacan a veces sonidos como la «s» o la «ch». Son sibilantes. Un de-esser atenúa la banda aguda elegida cuando sobresale. La muestra sintética reproduce un agudo breve sobre un grave.\n\nEl de-esser está en «Calidad de sonido» del reproductor. Si solo molesta un instante, identifica primero la banda y el momento antes de bajar toda la pista. [Calidad de sonido del reproductor](article:music#effects)",
    "search": [
      "de-esser",
      "sibilantes",
      "agudo",
      "escucha",
      "banda"
    ],
    "practice": {
      "cases": [
        "Sin procesar",
        "Con de-esser"
      ],
      "fields": [
        "Cambio a 650 Hz (dB)",
        "Cambio a 6500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Atenúa el agudo solo cuando aparece",
    "source": "## Elige cuándo debe actuar {#learn}\n\nSi una banda está fuerte durante toda la pista, puedes bajarla con el ecualizador. Cuando solo molesta en unos instantes, el de-esser puede actuar al detectar la componente de esa banda.\n\nElige la frecuencia que se detecta, el umbral a partir del que empieza el tratamiento y la atenuación máxima. Un umbral bajo responde también a señales más débiles. Al bajar la mezcla se conserva más de la señal original. A veces el agudo es necesario, así que la atenuación cómoda depende de la pista.\n\n## Comprueba que queda el grave {#try}\n\nSi vas a escuchar, baja primero el volumen del dispositivo. La muestra superpone dos agudos de 6500 Hz de distinta duración a un tono de 650 Hz. Deja activo el de-esser y cambia solo el umbral de −27 dB a −20 dB. Las cifras indican la variación respecto a la señal sin procesar durante el agudo más largo. Mira cuánto cambian el agudo y el grave. Si quieres saber qué ajuste te gusta más, escúchalos.\n\n[Medir la atenuación en la banda elegida](lesson:audio-deesser-use)\n[Comparar el ancho del ecualizador](article:eq-use#learn)",
    "search": [
      "de-esser",
      "EQ",
      "banda",
      "umbral",
      "atenuación máxima",
      "mezcla"
    ],
    "practice": {
      "cases": [
        "Umbral de −27 dB",
        "Umbral de −20 dB"
      ],
      "fields": [
        "Cambio a 650 Hz (dB)",
        "Cambio a 6500 Hz (dB)"
      ],
      "question": "¿Qué umbral atenúa más la componente de 6500 Hz?",
      "choices": [
        "Umbral de −27 dB",
        "Umbral de −20 dB",
        "Dan el mismo resultado"
      ],
      "correct": 0,
      "hint": "Busca el cambio más negativo a 6500 Hz.",
      "explanation": "Con el umbral de −27 dB, la componente de 6500 Hz baja unos 6 dB. Con −20 dB, baja unos 2,55 dB. En ambos casos, la variación a 650 Hz es de aproximadamente 0,01 dB o menos."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "La duración del agudo cambia la atenuación",
    "source": "## De la detección a la atenuación {#learn}\n\nEl de-esser del juego aísla primero la banda elegida y sigue cómo cambia su nivel. Ese nivel suavizado es la envolvente. Si el nivel detectado supera el umbral, la reducción solicitada es «exceso × (1−1/relación)», limitada a un máximo. Con un nivel de −16 dB, umbral de −27 dB, relación 4:1 y máximo de 6 dB, sale 11 × (1−1/4) = 8,25 dB. La solicitud se limita a 6 dB.\n\nLa reducción crece durante el ataque y vuelve progresivamente al bajar el nivel, en el tiempo de relajación. El proceso dinámico del juego ajusta un filtro de pico cerca de la banda elegida. Otros diseños bajan todo el sonido al detectar la banda o separan las bandas para bajar una parte. En un dispositivo sin proceso dinámico, el juego usa un ajuste estático de banda.\n\n## Compara un agudo largo con uno breve {#try}\n\nLas dos muestras combinan un tono grave de 650 Hz con un agudo de 6500 Hz de la misma amplitud máxima. El agudo de 300 ms empieza a los 450 ms de su muestra y tarda 10 ms en subir y otros 10 ms en bajar. El de 10 ms empieza a los 960 ms y tarda 2 ms en subir y otros 2 ms en bajar. Selecciona una duración para medir en silencio la amplitud antes y después del procesamiento y ver el cambio.\n\nPara escuchar, baja primero el volumen del dispositivo y compara «Reproducir antes del procesamiento» y «Reproducir después del procesamiento». Puedes interrumpir el sonido con «Detener». El agudo largo se reduce unos 6 dB y el breve aislado, unos 0,41 dB. Cuesta oír la diferencia en un sonido tan breve. Fíjate también en la medición a 6500 Hz. Si un agudo breve sigue inmediatamente a uno largo, la reducción que aún queda puede atenuarlo más.\n\n[Medir y escuchar dos duraciones](lesson:audio-deesser-analysis)",
    "search": [
      "envolvente",
      "ataque",
      "relajación",
      "relación",
      "rango",
      "reducción de ganancia",
      "bandas separadas"
    ],
    "practice": {
      "cases": [
        "Agudo de 300 ms",
        "Agudo de 10 ms"
      ],
      "fields": [
        "Amplitud antes",
        "Amplitud después",
        "Cambio a 6500 Hz (dB)"
      ],
      "question": "Sin reducción de un sonido anterior, ¿qué agudo se atenúa más?",
      "choices": [
        "Agudo de 300 ms",
        "Agudo de 10 ms",
        "Los dos igual"
      ],
      "correct": 0,
      "hint": "El ataque es el tiempo que tarda en aumentar la reducción. Compara el cambio a 6500 Hz en los dos resultados.",
      "explanation": "El agudo largo se acerca a la reducción máxima. El breve termina antes."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "¿El volumen cambia entre canciones o dentro de una?",
    "source": "## Distingue tres situaciones {#learn}\n\nUna pista suena baja y la siguiente entra de golpe mucho más alta. Para diferencias entre pistas, se puede medir cada pista entera y aplicar una corrección de volumen fija.\n\nSi una misma pista tiene trozos suaves y fuertes, el nivelador ajusta el volumen durante la reproducción. El limitador mantiene los picos breves bajo el límite elegido. Para escoger el tratamiento, fíjate en cuándo se hace fuerte el sonido.\n\nUn compresor hace que el nivel suba menos una vez superado el umbral. En un ejemplo sencillo con una relación de 4 a 1, si la entrada supera el umbral en 4 dB, la salida solo lo supera en 1 dB. Si activas el limitador del juego, se usa un compresor de Web Audio junto a la protección contra picos del juego. El nivelador ajusta el volumen durante la reproducción por separado. Puedes activar ambos ajustes cuando los necesites.\n\n## Observa las diferencias de nivel {#try}\n\nEl ejercicio mide los picos en silencio. Selecciona cada caso y compara los dos valores en pantalla. Fíjate en la diferencia entre dos fragmentos, entre las dos mitades de una señal y antes y después de procesar un pico breve.\n\n[Distinguir tres cambios de volumen](lesson:audio-dynamics-intro)\n[Abrir la calidad de sonido](article:music#effects)",
    "search": [
      "corrección de volumen",
      "nivelador",
      "limitador",
      "cambio de pista",
      "pico",
      "dinámica",
      "compresor",
      "compresión",
      "umbral",
      "relación de compresión",
      "compressor"
    ],
    "practice": {
      "cases": [
        "Diferencia entre pistas",
        "Primera y segunda mitad",
        "Pico instantáneo"
      ],
      "fields": [
        "Pico de referencia",
        "Pico comparado"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "Corrección por pista o durante la reproducción",
    "source": "## Compara las dos mitades de la pista {#try}\n\nLas dos mediciones usan la misma onda sinusoidal de 1 kHz y tres segundos. A mitad del fragmento, su amplitud sube de 0,025 a 0,10. Selecciona Corrección fija por pista y Nivelador en tiempo real por turnos y compara las ganancias que aparecen para las dos mitades.\n\n[Comparar cómo cambian las dos correcciones](lesson:audio-dynamics-use)\n\n## Cuándo se decide la corrección {#learn}\n\nLa corrección por pista calcula la ganancia a partir de la sonoridad de toda la pista. Con el mismo análisis y los mismos ajustes, la corrección permanece fija. No se aplica ganancia basada en el análisis al silencio ni a una pista que no se pueda analizar.\n\nEl nivelador en tiempo real modifica la ganancia según lo que mide al reproducir. Si la señal cae por debajo del umbral de la puerta, la corrección objetivo vuelve hacia 0 dB. Sigue la ganancia en cada mitad. Si quieres conservar suave el comienzo, puedes elegir el tratamiento que menos lo cambie.",
    "search": [
      "ganancia fija",
      "LUFS integrado",
      "normalización",
      "nivelador",
      "puerta",
      "silencio"
    ],
    "practice": {
      "cases": [
        "Corrección fija por pista",
        "Nivelador en tiempo real"
      ],
      "fields": [
        "Ganancia de la primera mitad (dB)",
        "Ganancia de la segunda mitad (dB)"
      ],
      "question": "¿Qué tratamiento aplica la misma corrección a las dos mitades de una pista?",
      "choices": [
        "Corrección por pista",
        "Nivelador en tiempo real",
        "Siempre los dos"
      ],
      "correct": 0,
      "hint": "Uno usa el análisis de la pista y el otro sigue la señal durante la reproducción.",
      "explanation": "La ganancia fija se mantiene con el mismo análisis y los mismos ajustes. El nivelador cambia según la señal."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "Entre dos muestras puede esconderse un pico",
    "source": "## Muestrea una sinusoide de 12 kHz {#learn}\n\nAl medir 12 kHz a 48 kHz, salen cuatro puntos por periodo. Si la fase inicial es π/4, el valor absoluto de cada punto es 1/√2 de la amplitud. Con amplitud 0,08, el pico continuo ideal vale unos −21,94 dB respecto a 1. La muestra mayor vale unos −24,95 dBFS porque la cresta queda entre las muestras.\n\nEl pico real es una estimación obtenida al aproximar la onda continua. El análisis del juego da en este ejemplo −21,94 dBTP, aproximadamente. El limitador final del juego verifica el límite en las muestras de salida. Cada cifra corresponde a una medición distinta.\n\n## Compara dos picos en silencio {#try}\n\nPara la misma onda sinusoidal de 12 kHz, compara el pico de muestra (dBFS) con el pico verdadero estimado por interpolación (dBTP).\n\n[Comparar el pico de muestra y el pico verdadero estimado](lesson:audio-dynamics-analysis)\n\nVeamos con números cómo se calcula la corrección por pista. Para pasar de −24 LUFS al objetivo de −18 LUFS, harían falta +6 dB. Si el pico estimado es −4 dBTP y el techo −1 dBTP, la ganancia solo puede llegar a +3 dB. Compara también el máximo de +12 dB. Se elige el menor de los tres, +3 dB.\n\nEn la reproducción, la corrección por pista va antes del ecualizador, el de-esser, el nivelador y el limitador. Para conocer el efecto de cada proceso y del volumen del dispositivo, mide cada etapa. Las normas de difusión también definen unidades y mediciones. El análisis del juego sirve para mono y estéreo, con objetivo de corrección predeterminado de −18 LUFS.",
    "search": [
      "pico real",
      "dBTP",
      "dBFS",
      "limitador",
      "ataque",
      "sonoridad",
      "interpolación"
    ],
    "practice": {
      "cases": [
        "Pico de muestra (dBFS)",
        "Pico estimado por interpolación (dBTP)"
      ],
      "fields": [
        "Pico (dB)"
      ],
      "question": "En el ejemplo de 12 kHz, ¿qué pico queda más cerca de la referencia 1?",
      "choices": [
        "Pico de muestra",
        "Pico estimado por interpolación",
        "Son iguales"
      ],
      "correct": 1,
      "hint": "Fíjate en si la fase coloca las muestras en el punto más alto de la onda.",
      "explanation": "La cresta queda entre las muestras. El pico estimado es de unos −21,94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Elige una pista, escúchala y detén la reproducción",
    "source": "## Prueba las dos pistas de ejemplo {#try}\n\nElige la pista A o la B. Con una pista sintética, el ejercicio comprueba automáticamente si se inicia, se pausa, se reanuda y se detiene la reproducción. Mira el nombre de la pista y el resultado de cada comprobación.\n\nTambién puedes reproducir y detener una muestra breve de la pista seleccionada. Baja antes el volumen del dispositivo y detén la muestra si te molesta.\n\n[Controlar una pista de práctica](lesson:audio-playback-intro)\n\n## Abre el reproductor durante la aventura {#learn}\n\nEn pausa, abre «Música» y el reproductor. Añade archivos a la biblioteca o vincula una carpeta si el dispositivo lo permite y elige una pista. Para volver a la música estándar, usa «Música» en el menú de pausa. El ejercicio ya incluye sus propias pistas.\n\n[Biblioteca y controles de reproducción](article:music#player)",
    "search": [
      "reproductor",
      "elegir pista",
      "reproducir",
      "pausar",
      "reanudar",
      "detener",
      "música estándar"
    ],
    "practice": {
      "cases": [
        "Pista A",
        "Pista B"
      ],
      "fields": [
        "Pista en reproducción",
        "Inicio confirmado",
        "Pausa confirmada",
        "Reanudación confirmada",
        "Parada confirmada"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "Escucha la misma pista en este piso",
    "source": "## Al terminar la pista y al cambiar de piso {#learn}\n\nPuedes cambiar de pista justo al entrar en otro piso. El ajuste de avance determina qué activa el cambio.\n\n- «Fin de la pista» avanza al terminar. Cambiar de piso mantiene la música.\n- «Fin de la pista y cambio de piso» avanza en ambos casos.\n- «Solo cambio de piso» repite la misma pista mientras sigas en el piso.\n\nEl orden fijo o aleatorio decide qué pista viene después. Puedes elegir por separado cuándo avanzar y en qué orden.\n\n## Compara los dos momentos {#try}\n\nSelecciona cada ajuste y lee qué pista aparece al terminar la reproducción y al confirmarse el cambio de piso. La comparación se realiza en silencio. Busca el ajuste que mantiene la pista A en el piso actual y cambia a la B en el siguiente.\n\n[Comparar los ajustes de avance](lesson:audio-playback-use)",
    "search": [
      "avance de pista",
      "cambio de piso",
      "fin de pista",
      "aleatorio",
      "orden",
      "repetición"
    ],
    "practice": {
      "cases": [
        "Fin de la pista",
        "Fin de la pista y cambio de piso",
        "Solo cambio de piso"
      ],
      "fields": [
        "Justo al acabar la pista",
        "Tras confirmar el cambio de piso"
      ],
      "question": "¿Qué ajuste repite la pista en el mismo piso y cambia al pasar al siguiente?",
      "choices": [
        "Fin de la pista",
        "Fin de la pista y cambio de piso",
        "Solo cambio de piso"
      ],
      "correct": 2,
      "hint": "Observa por separado el fin de la pista y el cambio de piso.",
      "explanation": "Solo cambio de piso repite la pista en el piso actual y avanza al siguiente."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "¿Qué pasa con la pista siguiente si no tomas las escaleras?",
    "source": "## La pista prevista y la que está sonando {#learn}\n\nAl cambiar de música por piso, el reproductor puede preparar la pista siguiente. Si cancelas el cambio, la reserva no avanza el orden de pistas. Mientras se mantiene la reserva, terminar una pista no provoca otra elección. Al confirmar el cambio de piso, se reproduce la reservada.\n\nSi falta una pista, comprueba los permisos de la carpeta vinculada y que el archivo siga en su sitio. El JSON de aventura no lleva la biblioteca de música a otro dispositivo. Guarda los originales y elige cómo añadirlos en el destino. [Guardar y transferir la aventura](article:settings#saves)\n\n## Prueba a cancelar y confirmar {#try}\n\nLa práctica usa «Solo cambio de piso». Selecciona «Cancelar cambio de piso» y «Confirmar cambio de piso» por turnos, y compara en silencio qué ocurre cuando se propone pasar al siguiente piso mientras suena la pista A. Revisa la pista prevista, la pista en reproducción y cuántas pistas se añaden al historial. Se conservan los permisos de los archivos.\n\n[Examinar cuándo se elige la pista siguiente](lesson:audio-playback-analysis)",
    "search": [
      "avance de pista",
      "reserva",
      "cancelar",
      "cambio confirmado",
      "archivo de audio",
      "sin conexión",
      "traslado",
      "permisos"
    ],
    "practice": {
      "cases": [
        "Cancelar cambio de piso",
        "Confirmar cambio de piso"
      ],
      "fields": [
        "Pista reservada",
        "Pista en reproducción",
        "Pistas añadidas al historial"
      ],
      "question": "Con avance solo al cambiar de piso, ¿qué pista sigue sonando si cancelas mientras suena A?",
      "choices": [
        "Pista A",
        "Pista B reservada",
        "Ninguna"
      ],
      "correct": 0,
      "hint": "La reserva prepara la siguiente pista. Comprueba si se confirmó el piso.",
      "explanation": "Cancelar no gasta la reserva de B. La pista A sigue en ese piso."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Prueba a cruzar el puente dibujado",
    "source": "## Cambia el paso sin tocar el dibujo {#try}\n\nLos dos casos usan la misma imagen del puente. Elige el paso abierto y el bloqueado para ver si las escaleras quedan al alcance desde el inicio. El mapa muestra qué casillas son transitables y a cuáles puedes llegar.\n\n[Comparar los mapas del puente](lesson:image-collision-intro)\n\n## La imagen y el paso se guardan por separado {#learn}\nCon una imagen fija puedes cubrir el terreno con tu dibujo. Para dejar que la barandilla o las hojas se vean por delante de los objetos, usa el primer plano. El ajuste de paso decide en qué casillas puede entrar el héroe. Esa comprobación es la colisión.\nPara cambiar el paso en tu proyecto, usa la herramienta de paso de la «Caja de herramientas» de Popit. Después prueba a cruzar el puente. [Crear con imágenes](article:workshop#projects)",
    "search": [
      "imagen fija",
      "primer plano",
      "paso",
      "puente",
      "colisión"
    ],
    "practice": {
      "cases": [
        "Puente transitable",
        "Puente bloqueado"
      ],
      "fields": [
        "Casillas alcanzables",
        "Desplazamientos mínimos hasta las escaleras",
        "Mapa de paso (■ muro, · suelo accesible, × suelo inaccesible, S inicio, G escaleras)"
      ],
      "question": "Con el mismo puente dibujado, ¿qué cambió la posibilidad de cruzarlo?",
      "choices": [
        "El color del dibujo",
        "El ajuste de paso",
        "La posición del primer plano"
      ],
      "correct": 1,
      "hint": "La imagen es la misma. Compara el ajuste del suelo.",
      "explanation": "Aunque el dibujo sea igual, permitir o impedir el paso por una casilla cambia si llegas a las escaleras."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Divide la imagen en trozos de 8 píxeles",
    "source": "## Superpón la cuadrícula a la imagen {#learn}\nUna imagen de 64 por 56 píxeles, con casillas de 8 píxeles, tiene 8 columnas por 7 filas. Con casillas de 7 píxeles, quedan 10 columnas y 8 filas. En la última columna solo queda un píxel de la imagen. Si importas el paso de otro archivo, haz que sus dimensiones coincidan con las de la cuadrícula calculada a partir de la imagen.\n\n## Abre una casilla para pasar al otro lado {#try}\n\nLa imagen de prueba mide 8 columnas por 7 filas. Se parte de (0,0) arriba a la izquierda. Las columnas aumentan hacia la derecha y las filas hacia abajo. El inicio está en (2,3) y las escaleras en (6,3). Compara la columna x=4 cerrada y la misma columna con un hueco en y=2. Puedes llegar en 6 pasos por el hueco moviéndote en las cuatro direcciones.\n\n[Conectar el paso en la cuadrícula](lesson:image-collision-use)",
    "search": [
      "imagen fija",
      "píxel",
      "cuadrícula de paso",
      "8 píxeles",
      "escaleras",
      "coordenadas"
    ],
    "practice": {
      "cases": [
        "Cuadrícula sin muro",
        "Cerrar la columna central",
        "Abrir una casilla en la fila 2"
      ],
      "fields": [
        "Casillas alcanzables",
        "Desplazamientos mínimos hasta las escaleras",
        "Mapa de paso (■ muro, · suelo accesible, × suelo inaccesible, S inicio, G escaleras)"
      ],
      "question": "Tras abrir una casilla en la fila 2, ¿cuántos desplazamientos hacen falta como mínimo?",
      "choices": [
        "4 desplazamientos",
        "6 desplazamientos",
        "No se puede llegar"
      ],
      "correct": 1,
      "hint": "Para cruzar la columna cerrada, sube de la fila de las escaleras a la fila 2.",
      "explanation": "Avanza, cruza la abertura de la fila 2 y vuelve a la fila de las escaleras. El mínimo es 6 desplazamientos."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Qué colores se convierten en suelo transitable",
    "source": "## Convierte el PNG de paso en ceros y unos {#learn}\nAl importar un PNG de paso, el juego calcula (299R＋587G＋114B)÷1000. De forma predeterminada, si ese valor y la opacidad α son al menos 128, la casilla recibe 0, transitable. En los demás casos recibe 1, bloqueada. Para indicar regiones con otro PNG, el valor en gris de cada casilla con α=255 se usa como ID de región.\n\n## Busca un blanco bloqueado {#try}\nExamina una máscara de 3×3. La casilla central de arriba es blanca con α127 y la de abajo, blanca con α128. Predice qué pasará y compara la importación: 1 arriba, 0 abajo.\nRLE registra cuántas casillas seguidas tienen el mismo valor. Si al volver a leer tienes los mismos nueve valores, solo ha cambiado la escritura. Después de editar el paso, comprueba el borde y las entradas y salidas.\n[Examinar la máscara de paso](lesson:image-collision-analysis)",
    "search": [
      "PNG de colisión",
      "RGBA",
      "luminancia",
      "umbral",
      "RLE",
      "ID de región",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Blanco con α127",
        "Blanco con α128"
      ],
      "fields": [
        "Valor de la máscara"
      ],
      "question": "¿Qué blanco se vuelve transitable al importarlo?",
      "choices": [
        "Blanco con α127",
        "Blanco con α128",
        "Los dos"
      ],
      "correct": 1,
      "hint": "El RGB es igual. El mínimo de opacidad es 128, incluido.",
      "explanation": "Si opacidad y valor calculado de RGB son al menos 128, sale 0, transitable. El blanco con α127 da 1, bloqueado."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Deja que se vea a través del mismo naranja",
    "source": "## Pon un dibujo debajo del naranja {#try}\n\nEscoge las dos muestras naranjas y fíjate en cuánto se ve del dibujo de debajo. Los primeros seis dígitos del código coinciden. ¿Qué cambia al final del código y en el valor de opacidad?\n\n[Probar el color y la opacidad](lesson:visual-materials-intro)\n\n## Tres valores forman el color {#learn}\nEn #FF8000, el rojo es FF, el verde 80 y el azul 00: 255, 128 y 0 en decimal. RGB reúne las tres componentes. HEX es el código que las escribe en hexadecimal. El 80 final de #FF800080 indica la opacidad. Con 255 es opaco y con 0, totalmente transparente.\nCon Popit puedes pintar el suelo o parte de un objeto. Para cambiar cómo se ve toda la escena, toca el fondo o la iluminación. [Herramientas de Popit](article:workshop#edit)",
    "search": [
      "color",
      "RGB",
      "HEX",
      "transparencia",
      "pintar",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Naranja, α255",
        "Naranja, α128"
      ],
      "fields": [
        "HEX",
        "Opacidad α"
      ],
      "question": "Al transparentar la muestra, ¿qué componente cambió?",
      "choices": [
        "Rojo",
        "Azul",
        "Opacidad"
      ],
      "correct": 2,
      "hint": "Compara por separado las seis primeras cifras y las dos que se añaden al final.",
      "explanation": "RGB sigue siendo 255, 128 y 0. La opacidad pasa de 255 a 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Cambia el tono manteniendo el valor",
    "source": "## Qué control puedes mover {#learn}\n¿Qué componente RGB cambiarías para acercarte al azul? Si dudas, prueba H, el tono de HSV. H indica el tono, S la saturación y V la mayor de las componentes RGB una vez expresadas de 0 a 1.\n\n## Pasa de naranja a azul {#try}\n\nElige las muestras naranja y azul para ver qué ocurre al pasar H de unos 30° a 210° con S y V fijos en 1. El código cambia de #FF8000 a #0080FF. Aunque V sea igual, el brillo que percibimos puede cambiar. Si coloreas una flecha para orientar al jugador, comprueba si su forma y dirección siguen indicando el camino.\n\n[Cambiar solo el tono](lesson:visual-materials-use)\n[Ajustar la legibilidad de la pantalla](article:settings#options)",
    "search": [
      "HSV",
      "tono",
      "saturación",
      "valor",
      "pantalla",
      "material",
      "visibilidad"
    ],
    "practice": {
      "cases": [
        "Naranja, H cerca de 30°",
        "Azul, H a 210°"
      ],
      "fields": [
        "HEX",
        "Tono H",
        "Saturación S",
        "Valor V"
      ],
      "question": "¿Qué componente cambia entre los dos ejemplos si la saturación y el valor se mantienen?",
      "choices": [
        "H (tono)",
        "S (saturación)",
        "V (valor)"
      ],
      "correct": 0,
      "hint": "En ambas muestras, S y V siguen en 1.",
      "explanation": "Con S y V en 1 y H a 210 grados, RGB pasa a (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "Cuándo se unen los motivos de las esquinas",
    "source": "## Representa las direcciones con bits {#learn}\nSe unen los motivos de las baldosas vecinas del mismo grupo. Norte vale 1, nordeste 2 y este 4. Suma las direcciones donde haya una baldosa del grupo. Para conservar la esquina nordeste, deben estar norte y este. Al aplicar la regla a todas las esquinas, las 256 configuraciones de ocho direcciones se reducen a 47.\nEl color también se prepara para mostrarlo. El gris #808080 tiene RGB 128 en los tres canales, S igual a 0 y V igual a 128÷255. Al editar se puede mantener el H anterior. Al devolverlo a RGB de 8 bits, se redondea al entero más cercano.\n\n## Examina una baldosa al nordeste {#try}\nSi solo está nordeste, quitar la esquina deja 0. Si también hay norte y este, se conserva 1＋2＋4=7. Compara esta regla de ocho direcciones con [los cuatro movimientos del laberinto](article:maze-analysis#learn).\n[Conectar una esquina de baldosa](lesson:visual-materials-analysis)",
    "search": [
      "baldosas conectadas",
      "ocho vecinos",
      "Blob47",
      "bit",
      "tono",
      "gris",
      "paso"
    ],
    "practice": {
      "cases": [
        "Solo nordeste",
        "Norte y nordeste",
        "Norte, nordeste y este"
      ],
      "fields": [
        "Valor de la disposición",
        "Valor tras ajustar las esquinas"
      ],
      "question": "¿Qué disposición conserva la esquina nordeste?",
      "choices": [
        "Solo nordeste",
        "Norte y nordeste",
        "Norte, nordeste y este"
      ],
      "correct": 2,
      "hint": "Para conservar nordeste hacen falta norte y este.",
      "explanation": "Nordeste solo pasa de 2 a 0. Norte y nordeste pasan de 3 a 1. Con las tres direcciones se conserva 7."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Crea otro terreno con la misma semilla",
    "source": "## Prueba otro método de generación {#try}\nCon la misma semilla 27 que el laberinto, ahora crea salas y pasillos. Mantén 15×15 casillas. Al comparar los mapas, busca un pasillo sin bifurcaciones y una sala algo más amplia.\n[Comparar terrenos con la misma semilla](lesson:generation-compute-intro)\n\n## Anota el método y la semilla {#learn}\nLa semilla es el punto de partida de los números que generan el terreno. Un método coloca salas y las une con pasillos. Otro excava caminos en una cuadrícula rodeada de muros. Si quieres volver a un terreno que te guste, anota método y tamaño junto a la semilla.\n[Condiciones para obtener el mismo laberinto](article:maze-intro#learn) · [Generación detallada de Juego libre](article:free-play#generation)",
    "search": [
      "generación de terreno",
      "semilla",
      "sala",
      "cueva",
      "llanura",
      "laberinto"
    ],
    "practice": {
      "cases": [
        "Laberinto, semilla 27",
        "Salas, semilla 27"
      ],
      "fields": [
        "Casillas de suelo totales",
        "Casillas alcanzables",
        "Mapa de terreno (■ muro, · suelo accesible, × suelo inaccesible, S inicio)"
      ],
      "question": "Con la misma semilla 27 y dos métodos, ¿qué pasó con los dos terrenos?",
      "choices": [
        "Tienen la misma forma",
        "Tienen formas distintas",
        "No se pueden crear salas"
      ],
      "correct": 1,
      "hint": "Mantener el tamaño no hace que excavar caminos y colocar salas produzcan el mismo suelo.",
      "explanation": "En 15×15, el laberinto tiene 97 casillas de suelo y las salas 70. La disposición del suelo también cambia."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Elige el terreno por cuánto puedes recorrer",
    "source": "## Compara terrenos con semilla 27 {#learn}\nEn 15×15, desde el centro o sus alrededores se alcanzan 70 casillas de suelo en salas, 38 en cueva y 158 en llanura. Como el centro de salas era un muro, se midió desde el paso más cercano. Con semilla 28, salen 30, 88 y 162, respectivamente. La superficie cambia con la semilla aun si se conserva el método.\n\n## Elige el terreno que te apetece {#try}\n\nEmpieza con las salas, la cueva y la llanura de la semilla 27. Busca zonas amplias y recodos estrechos en los mapas. Luego conserva el tipo de terreno y elige la semilla 28 para comparar cuántas casillas de suelo quedan a tu alcance. La cueva, por ejemplo, pasa de 38 a 88 casillas.\n\n[Comparar terrenos con dos semillas](lesson:generation-compute-use)\n[Escoger mundo y ver la carga](article:generated-worlds#select)",
    "search": [
      "tipo de generación",
      "zona alcanzable",
      "visibilidad",
      "cueva",
      "llanura",
      "comparación"
    ],
    "practice": {
      "cases": [
        "Salas, semilla 27",
        "Cueva, semilla 27",
        "Llanura, semilla 27",
        "Salas, semilla 28",
        "Cueva, semilla 28",
        "Llanura, semilla 28"
      ],
      "fields": [
        "Casillas de suelo totales",
        "Casillas alcanzables",
        "Mapa de terreno (■ muro, · suelo accesible, × suelo inaccesible, S inicio)"
      ],
      "question": "Con la semilla 27, ¿en qué terreno se llega a más casillas de suelo desde el inicio?",
      "choices": [
        "En salas",
        "En cueva",
        "En llanura"
      ],
      "correct": 2,
      "hint": "Compara las casillas alcanzables, no todo el suelo.",
      "explanation": "Salas tiene 70, cueva 38 y llanura 158. Son los resultados de semilla 27 y formato 15×15."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "Hay 158 casillas de suelo, pero falta una",
    "source": "## Cuenta el suelo y el acceso por separado {#try}\n\nLa llanura de 15 × 15 generada con la semilla 4 tiene 158 casillas de suelo. Desde el centro puedes llegar a 157 moviéndote en las cuatro direcciones. Compara los mapas de las semillas 27 y 4 y busca en el segundo la única casilla de suelo marcada con ×.\n\n[Contar dos cosas en la misma cuadrícula](lesson:generation-compute-analysis)\n\n## Compara métodos con las mismas entradas {#learn}\nPara generar un laberinto, excava mientras quede una dirección posible y, al agotarlas, vuelve a la bifurcación anterior. Así funciona la búsqueda en profundidad. En la cueva se actualiza toda la cuadrícula de una vez según el número de paredes en el entorno de 3×3, incluida la casilla central. Tras cinco actualizaciones se comprueba la conexión del suelo. El trabajo de cada ronda es proporcional al área de la cuadrícula.\nUna secuencia determinada por una semilla es pseudoaleatoria. Para reproducir el resultado, anota método, versión, tamaño, entradas y mods. En un terreno fijo o un método distinto, comprueba cómo se usa la semilla en ese mundo. [Indicar una semilla en MME](article:generated-worlds#seed)",
    "search": [
      "accesibilidad",
      "búsqueda en profundidad",
      "pseudoaleatorio",
      "versión de generación",
      "regla local",
      "complejidad"
    ],
    "practice": {
      "cases": [
        "Llanura, semilla 27",
        "Llanura, semilla 4"
      ],
      "fields": [
        "Casillas de suelo totales",
        "Casillas alcanzables",
        "Mapa de terreno (■ muro, · suelo accesible, × suelo inaccesible, S inicio)"
      ],
      "question": "Con la semilla 4, ¿a cuántas casillas de suelo no se llega desde el inicio?",
      "choices": [
        "0 casillas",
        "1 casilla",
        "4 casillas"
      ],
      "correct": 1,
      "hint": "Resta las casillas alcanzables del total de suelo.",
      "explanation": "De las 158 casillas de suelo, 157 son alcanzables. No hay paso hasta la que queda."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "Qué toma prestado un paquete adicional",
    "source": "## Prepara primero los paquetes necesarios {#learn}\nUn paquete de terreno puede usar muros o suelos de otro. Si el primero no sirve sin el segundo, es una dependencia obligatoria. Consulta los mods necesarios en la ficha del paquete y comprueba que los que tengas estén activos. Desactivar conserva el archivo y eliminar lo retira.\n\n## Combina dos paquetes de prueba {#try}\nAddon 1.0.0 necesita Base. Compara elegir Addon solo y añadir Base 1.0.0. Cuando los veas en orden de carga, mira cuál va primero.\n[Reunir los paquetes necesarios](lesson:dependency-graph-intro)\n[Gestionar mods en el juego](article:mods#dependencies)",
    "search": [
      "mod",
      "dependencia",
      "paquete de materiales",
      "activar",
      "desactivar",
      "ejemplo"
    ],
    "practice": {
      "cases": [
        "Solo Addon 1.0.0",
        "Addon y Base 1.0.0"
      ],
      "fields": [
        "Resultado de la comprobación",
        "Orden de carga"
      ],
      "question": "Con los dos paquetes, ¿cuál se carga antes?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Mira el nombre del paquete que necesita Addon.",
      "explanation": "Addon depende de Base. La comprobación pasa cuando Base se puede cargar primero."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "Una versión nueva no siempre es compatible",
    "source": "## Examina Base 1.0.0 y 2.0.0 {#try}\nEn la práctica hay Base 1.0.0 y 2.0.0. Addon 1.0.0 requiere una versión estable de Base desde 1.0.0 hasta antes de 2.0.0. Cambia entre las dos y mira cuál supera la comprobación. Anota la combinación que funcionó para recuperarla más adelante.\n[Probar las dos versiones](lesson:dependency-graph-use)\n\n## Comprueba antes de cambiar la configuración {#learn}\nPara reanudar una aventura, mira primero qué mods necesita el guardado. Volver al juego base desactiva los mods añadidos. Una operación programada para el próximo inicio se intenta una vez al arrancar.\nPara editar en otro dispositivo, usa el archivo de proyecto. Para usar el terreno como destino, el mod para la aventura. [Mods y guardados](article:mods#saves) · [Exportar un proyecto](article:workshop#projects)",
    "search": [
      "compatibilidad",
      "versión",
      "mod necesario",
      "actualización",
      "juego base",
      "archivo de proyecto"
    ],
    "practice": {
      "cases": [
        "Addon y Base 1.0.0",
        "Addon y Base 2.0.0"
      ],
      "fields": [
        "Resultado de la comprobación",
        "Orden de carga"
      ],
      "question": "¿Qué Base puedes combinar con Addon 1.0.0?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "Sirven las dos"
      ],
      "correct": 0,
      "hint": "Base debe llegar al menos a 1.0.0 y ser anterior a 2.0.0.",
      "explanation": "Base 2.0.0 queda fuera del intervalo. Base 1.0.0 es compatible con Addon."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "Cuando no hay un paquete que pueda cargarse primero",
    "source": "## Pon los paquetes en un grafo {#learn}\nEscribe los nombres de los paquetes y dibuja una flecha de quien usa un material a quien lo proporciona. Es un grafo de dependencias. Para cargar primero cada dependencia, sigue las flechas y empieza por los paquetes que ya no tienen ninguna. Si A necesita B y B necesita A, ninguno puede ir primero. El juego rechaza el ciclo.\nEn las versiones estables, «^1.0.0» va desde 1.0.0 incluida hasta 2.0.0 excluida. Si falta una dependencia opcional, la definición del paquete puede indicar otro generador u omitir algunos materiales.\n\n## Distingue un ciclo de una dependencia opcional ausente {#try}\nComprueba la dependencia mutua de A y B y luego el ejemplo al que le falta un paquete opcional. En el segundo se sustituye el bosque por la cueva integrada y se omite el sonido de lluvia. Elige qué hacer según el motivo que aparece.\n[Comprobar el orden y las sustituciones](lesson:dependency-graph-analysis)",
    "search": [
      "grafo de dependencias",
      "ciclo",
      "sustituto",
      "alternativa",
      "orden de carga",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A y B se necesitan mutuamente",
        "Falta un paquete opcional"
      ],
      "fields": [
        "Resultado de la comprobación",
        "Generación alternativa",
        "Material omitido"
      ],
      "question": "¿En qué ejemplo no se puede ordenar la carga aunque estén los dos paquetes?",
      "choices": [
        "A y B se necesitan mutuamente",
        "Falta un paquete opcional"
      ],
      "correct": 0,
      "hint": "Sigue las flechas y mira cuál tendría que ir primero.",
      "explanation": "Tanto A como B necesitan que se cargue el otro antes. Si falta el paquete opcional, puedes generar la cueva y omitir el sonido de lluvia."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Coloca un camino y sal a probarlo",
    "source": "## Coloca un paso hasta el destino {#try}\n\nCompara un proyecto con camino abierto y otro cerrado por un muro en el centro. Busca en el mapa un camino desde el inicio hasta las escaleras. Si el camino gira justo antes de las escaleras, ¿desde dónde esperas verlas?\n\n[Examinar el camino de un proyecto pequeño](lesson:game-design-intro)\n\n## Construye y recorre {#learn}\nEn el modo Dios de Mis mundos, usa los pinceles de muros y suelo de la caja de herramientas de Popit. Coloca un enemigo con la bolsa de tesoros. Pasa a la prueba en vivo y camina. En una esquina que te confunda, puedes usar una decoración o una marca para enseñar el camino.\n[Controles básicos de Popit](article:workshop#edit) · [Practicar la creación de un mundo](lesson:workshop)",
    "search": [
      "Mis mundos",
      "Popit",
      "creación",
      "diseño",
      "pincel de suelo",
      "prueba en vivo"
    ],
    "practice": {
      "cases": [
        "Camino abierto",
        "Cerrar el camino con un muro"
      ],
      "fields": [
        "Acceso a las escaleras",
        "Desplazamientos mínimos",
        "Mapa del proyecto (■ muro, · suelo accesible, × suelo inaccesible, S inicio, G escaleras, E enemigo)"
      ],
      "question": "¿En qué estado probarías este proyecto para llegar a las escaleras?",
      "choices": [
        "Camino abierto",
        "Camino cerrado por el muro"
      ],
      "correct": 0,
      "hint": "Mira el muro entre el inicio y las escaleras.",
      "explanation": "Con el camino abierto bastan 6 desplazamientos. Si un muro cierra toda la columna, las escaleras quedan aisladas."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "También puedes abrir una salida con un rodeo",
    "source": "## Cambia el camino a las mismas escaleras {#learn}\nEl ejemplo tiene 9×7 casillas. El inicio está en (1,3), las escaleras en (7,3) y un enemigo de nivel 1 en (5,3). En línea recta bastan 6 desplazamientos. Si cierras la parte interior de la columna x=4, las escaleras quedan separadas del inicio. Abre una casilla en la fila y=1 y tendrás un camino de al menos 10 desplazamientos. También cambian qué ves en los giros y cuándo detectas al enemigo.\n\n## Elige una esquina {#try}\n\nElige la ruta directa, el muro cerrado y el muro con un hueco en la parte superior. Sigue en cada mapa el camino desde el inicio hasta las escaleras. El enemigo se queda en el mismo sitio. Si las escaleras son la meta, deja un camino que permita llegar, aunque haya que dar un rodeo.\n\n[Abrir un camino con rodeo](lesson:game-design-use)\n[Usar las escaleras](article:exploration#stairs)",
    "search": [
      "ruta",
      "escaleras",
      "condición de victoria",
      "paso",
      "visibilidad",
      "diseño de niveles"
    ],
    "practice": {
      "cases": [
        "Avanzar en línea recta",
        "Cerrar el muro central",
        "Abrir la fila de arriba"
      ],
      "fields": [
        "Acceso a las escaleras",
        "Desplazamientos mínimos",
        "Mapa del proyecto (■ muro, · suelo accesible, × suelo inaccesible, S inicio, G escaleras, E enemigo)"
      ],
      "question": "Si abres una casilla en la fila superior, ¿cuántos desplazamientos necesitas como mínimo?",
      "choices": [
        "6 desplazamientos",
        "10 desplazamientos",
        "No se puede llegar"
      ],
      "correct": 1,
      "hint": "¿Cuántos desplazamientos hacia arriba y abajo añade el rodeo a la abertura?",
      "explanation": "A los 6 desplazamientos horizontales añade 4 para subir a la abertura y bajar. Da 10."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "Cuando algo falla, prueba una regla cada vez",
    "source": "## Decide qué vas a comprobar {#learn}\nSi el objetivo son las escaleras, comprueba que exista un camino. Si es el jefe, comprueba su posición. Otras reglas piden derrotar a todos los enemigos o sobrevivir un tiempo dado. Si cambias a la vez la longitud de la ruta y la fuerza de los enemigos, cuesta distinguir el efecto de cada cambio. Decide antes qué quieres cambiar, por ejemplo el camino.\n\n## Mira qué queda al desaparecer el enemigo {#try}\n\nLa comparación parte de un proyecto con un enemigo y usa un estado preparado en que el enemigo ya ha desaparecido tras el combate. Compara cuántos enemigos quedan al volver de la Prueba en vivo al modo Dios y al deshacer el cambio desde el historial. Abre la práctica de creación para probar los controles. En un proyecto normal, si eliges «Partida completa» y luego «Volver a la edición», recuperas el proyecto previo a la prueba.\n\n[Comparar el estado de edición cuando desaparece el enemigo](lesson:game-design-analysis)\n[Modos de prueba del juego](article:workshop#playtest)\n[Probar los controles en la práctica de creación](lesson:workshop)",
    "search": [
      "partida completa",
      "prueba en vivo",
      "restauración",
      "diseño de niveles",
      "victoria",
      "deshacer"
    ],
    "practice": {
      "cases": [
        "Antes de la prueba",
        "Volver al modo Dios con el estado preparado tras el combate",
        "Deshacer desde el historial"
      ],
      "fields": [
        "Número de enemigos en el proyecto"
      ],
      "question": "Si desaparece el enemigo en la prueba en vivo, ¿cuántos hay al volver al modo Dios?",
      "choices": [
        "0 enemigos",
        "1 enemigo",
        "2 enemigos"
      ],
      "correct": 0,
      "hint": "Para recuperar la disposición original, usa el historial o prueba con una partida completa.",
      "explanation": "Los cambios de la prueba en vivo se mantienen. Quedan 0 enemigos. Deshacer en el historial recupera uno."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
