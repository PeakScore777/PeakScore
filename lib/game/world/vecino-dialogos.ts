export type VecinoTema = { id: string; pregunta: string; lineas: string[] };\nexport type VecinoDialogo = { nombre: string; titulo: string; color: string; saludos: string[]; temas: VecinoTema[] };\nexport const VECINO_DIALOGOS: Record<string, VecinoDialogo> = {
  "aurelio": {
    "nombre": "Don Aurelio",
    "titulo": "Agricultor de la huerta",
    "color": "#8ebd61",
    "saludos": [
      "¡Ah, llegaste justo cuando el sol empieza a calentar la tierra!",
      "¡Bienvenido! Cuida por dónde caminas; los brotes están tiernos.",
      "Pasa, muchacho. Siempre hay tiempo para hablar entre surco y surco."
    ],
    "temas": [
      {
        "id": "huerta",
        "pregunta": "Cuéntame de la huerta",
        "lineas": [
          "Esta tierra es generosa, pero no hace milagros. Hay que preparar los surcos, quitar la maleza y regar sin desperdiciar el agua.",
          "Las zanahorias van en la parte más fresca y el maíz necesita espacio para crecer. Cada cultivo tiene su tiempo."
        ]
      },
      {
        "id": "cosecha",
        "pregunta": "¿Cómo viene la cosecha?",
        "lineas": [
          "La cosecha pinta bien. Si las lluvias no se adelantan, tendremos maíz y verduras suficientes para abastecer el mercado.",
          "Guardo semillas de las plantas más fuertes. Así la próxima temporada empieza con buen pie."
        ]
      },
      {
        "id": "aldea",
        "pregunta": "¿Hace cuánto vives aquí?",
        "lineas": [
          "Toda mi vida. Mi madre cuidaba esta huerta y antes lo hacía mi abuelo. Conozco cada piedra del camino.",
          "La aldea cambia, pero la tierra sigue pidiendo lo mismo: paciencia y cuidado."
        ]
      }
    ]
  },
  "clara": {
    "nombre": "Doña Clara",
    "titulo": "Comerciante del mercado",
    "color": "#e6b85c",
    "saludos": [
      "¡Pase, pase! Hoy tengo mercancía recién llegada.",
      "¡Qué gusto verlo! Mire con calma, que aquí nadie compra con afán.",
      "Si viene del río, seguro trae historias. Yo tengo algunas para cambiar por las suyas."
    ],
    "temas": [
      {
        "id": "mercado",
        "pregunta": "¿Qué tienes hoy?",
        "lineas": [
          "Llegaron guayabas, maíz, telas y herramientas del puerto. Lo más fresco está al frente; lo delicado lo guardo a la sombra.",
          "Un buen mercado no solo vende: conecta a quienes producen con quienes necesitan."
        ]
      },
      {
        "id": "viajeros",
        "pregunta": "¿Vienen muchos viajeros?",
        "lineas": [
          "Cada semana llegan viajeros desde el puente y desde los caminos del bosque. Algunos buscan provisiones; otros solo necesitan descansar.",
          "Por sus relatos me entero de cómo está el mundo más allá de Guatavita. A veces una noticia vale más que una bolsa de monedas."
        ]
      },
      {
        "id": "consejo",
        "pregunta": "Dame un consejo para comerciar",
        "lineas": [
          "No te quedes con la primera oferta. Mira la calidad, pregunta por el origen y compara antes de entregar tus monedas.",
          "Y nunca prometas algo que no tienes. En un pueblo pequeño, la confianza es la mercancía más difícil de recuperar."
        ]
      }
    ]
  },
  "bruno": {
    "nombre": "Bruno el herrero",
    "titulo": "Maestro de la forja",
    "color": "#df9360",
    "saludos": [
      "¡Cuidado con las chispas! La forja está trabajando.",
      "Llegas a tiempo; justo iba a dejar enfriar el metal.",
      "Pasa, pero no toques las herramientas calientes."
    ],
    "temas": [
      {
        "id": "forja",
        "pregunta": "¿Cómo trabajas el metal?",
        "lineas": [
          "Primero caliento el hierro hasta que cede. Después lo golpeo poco a poco; un golpe fuera de lugar puede echar a perder toda la pieza.",
          "El temple es igual de importante. Enfriar demasiado rápido o demasiado lento cambia la resistencia del metal."
        ]
      },
      {
        "id": "encargos",
        "pregunta": "¿Qué estás fabricando?",
        "lineas": [
          "Ahora reparo una hebilla para un guardia y preparo una hoja nueva para un viajero. Cada encargo tiene su forma y su propósito.",
          "Cuando termines de explorar, vuelve. Si tienes materiales, podemos hablar de equipo."
        ]
      },
      {
        "id": "mineral",
        "pregunta": "¿De dónde viene el hierro?",
        "lineas": [
          "Parte del mineral llega desde las lomas del norte. Los arrieros lo bajan en mulas y lo dejan junto al almacén.",
          "No todo mineral sirve igual. Hay que reconocerlo por el color, el peso y cómo responde al fuego."
        ]
      }
    ]
  },
  "marta": {
    "nombre": "Marta la posadera",
    "titulo": "Encargada de la posada",
    "color": "#d69b68",
    "saludos": [
      "¡Adelante! Hay sopa caliente y un sitio donde dejar el morral.",
      "¡Qué bueno verte! ¿Vienes del camino largo?",
      "Ponte cómodo. En esta casa siempre cabe un viajero más."
    ],
    "temas": [
      {
        "id": "posada",
        "pregunta": "¿Quién se hospeda aquí?",
        "lineas": [
          "Pescadores que llegan tarde, comerciantes que esperan el mercado y exploradores que prefieren no cruzar el bosque de noche.",
          "Cada viajero deja algo: una historia, una canción o una noticia que después recorre toda la aldea."
        ]
      },
      {
        "id": "cocina",
        "pregunta": "¿Qué hay para comer?",
        "lineas": [
          "Hoy preparé un caldo con yuca, mazorca y hierbas del huerto. La olla lleva horas al fuego, como debe ser.",
          "Cuando la posada se llena, Ismael toca un bambuco y hasta los más cansados terminan sonriendo."
        ]
      },
      {
        "id": "noche",
        "pregunta": "¿La posada cierra por la noche?",
        "lineas": [
          "La puerta principal se cierra para que todos descansen, pero siempre dejo una lámpara encendida para quien llegue tarde.",
          "Si escuchas pasos afuera, no te asustes de inmediato. A veces es solo el guardia regresando de su ronda."
        ]
      }
    ]
  },
  "lino": {
    "nombre": "Lino el pescador",
    "titulo": "Pescador del río Funza",
    "color": "#79b9cf",
    "saludos": [
      "El río está sereno hoy. Buen momento para echar la red.",
      "¡Buenas! No hagas mucho ruido, que los peces también se asustan.",
      "Siéntate un momento. Aquí el agua cuenta las noticias más despacio."
    ],
    "temas": [
      {
        "id": "rio",
        "pregunta": "Háblame del río Funza",
        "lineas": [
          "El Funza cambia de humor con la lluvia. Hay días en que corre manso y otros en que baja turbio y rápido.",
          "Aprendí a leer las corrientes mirando las hojas. Si giran cerca de una piedra, allí puede esconderse un buen pez."
        ]
      },
      {
        "id": "pesca",
        "pregunta": "¿Qué peces encuentras?",
        "lineas": [
          "A veces salen bocachicos y pequeños bagres. No siempre pican; hay que conocer la hora y el sitio.",
          "Nunca saco más de lo necesario. Si vaciamos el río hoy, mañana no habrá nada para nadie."
        ]
      },
      {
        "id": "puerto",
        "pregunta": "¿Qué pasa en el puerto?",
        "lineas": [
          "Al amanecer llegan barcas con canastos y madera. El capitán Ramiro conoce cada remanso y cada banco de arena.",
          "Cuando la corriente sube, no te acerques al borde del muelle. El río parece tranquilo hasta que deja de estarlo."
        ]
      }
    ]
  },
  "pescadora": {
    "nombre": "Amparo",
    "titulo": "Pescadora de la laguna",
    "color": "#70c9bb",
    "saludos": [
      "La laguna está clara esta mañana. Mira cómo refleja las montañas.",
      "¡Hola! Aquí hablamos bajito para no espantar a los peces.",
      "Quédate un rato. El agua siempre tiene algo que mostrar."
    ],
    "temas": [
      {
        "id": "laguna",
        "pregunta": "¿Qué significa la laguna para ustedes?",
        "lineas": [
          "La laguna alimenta a la aldea y guarda historias de nuestros mayores. Por eso no la tratamos como si fuera un simple estanque.",
          "Cuando el nivel baja, dejamos descansar algunas orillas para que las plantas y los peces se recuperen."
        ]
      },
      {
        "id": "cuidado",
        "pregunta": "¿Cómo la cuidan?",
        "lineas": [
          "No arrojamos basura, evitamos pescar durante ciertas temporadas y respetamos los lugares donde anidan las aves.",
          "El agua une a todos los que viven alrededor. Si alguien la contamina, el problema termina siendo de toda la aldea."
        ]
      },
      {
        "id": "corrientes",
        "pregunta": "¿Dónde es mejor pescar?",
        "lineas": [
          "Cerca de las raíces hay refugio para peces pequeños. En la parte abierta, en cambio, la corriente mueve el alimento.",
          "Hoy probaría junto a las piedras del este. Pero observa primero; el agua nunca repite exactamente el mismo día."
        ]
      }
    ]
  },
  "guardia": {
    "nombre": "Guardia Ramón",
    "titulo": "Vigilante de Guatavita",
    "color": "#8c9bb5",
    "saludos": [
      "Buenas. Mantén despejado el camino y podremos vigilar mejor.",
      "¡Alto ahí! ...Es broma. Ya te conozco, aventurero.",
      "La plaza está tranquila por ahora. Ojalá siga así."
    ],
    "temas": [
      {
        "id": "ronda",
        "pregunta": "¿Cómo es tu ronda?",
        "lineas": [
          "Reviso el puente, doy una vuelta por el mercado y después miro los senderos que salen hacia el bosque.",
          "No basta con caminar armado. Hay que fijarse en huellas, ramas partidas y señales de que alguien pasó por allí."
        ]
      },
      {
        "id": "amenazas",
        "pregunta": "¿Qué peligros hay cerca?",
        "lineas": [
          "Cuando cae la noche se oyen lobos más allá del río. No suelen acercarse a la plaza, pero no conviene perseguirlos sin compañía.",
          "Si ves que una criatura ronda las casas, avísame. Primero protejo a los habitantes; después salgo a investigar."
        ]
      },
      {
        "id": "puente",
        "pregunta": "¿Por qué vigilas el puente?",
        "lineas": [
          "Es la entrada más usada por los viajeros y también el paso más fácil cuando el río crece.",
          "Ramiro me avisa si ve algo extraño desde el puerto. Nos turnamos para que nunca quede sin vigilancia."
        ]
      }
    ]
  },
  "nina": {
    "nombre": "Luna",
    "titulo": "Pequeña exploradora",
    "color": "#89c9ed",
    "saludos": [
      "¡Te vi pasar por el puente! ¡Pensé que ibas al bosque!",
      "¿Vienes a jugar? Hoy inventé un camino secreto.",
      "¡Hola! No le digas a mi abuelo que fui cerca de las ruinas."
    ],
    "temas": [
      {
        "id": "juegos",
        "pregunta": "¿A qué juegas?",
        "lineas": [
          "A veces jugamos a la lleva alrededor de la fuente. Otras veces escondemos piedritas y hacemos mapas para encontrarlas.",
          "Mi regla es que nadie se queda atrás. Si alguien se pierde, paramos el juego y lo buscamos juntos."
        ]
      },
      {
        "id": "ruinas",
        "pregunta": "¿Qué sabes de las ruinas?",
        "lineas": [
          "Mi abuelo dice que antes había allí una torre para mirar las estrellas. Una noche vio una luz entre las piedras.",
          "Yo creo que hay un pasadizo, pero todavía no lo encuentro. Si vas, mira bien por dónde pisas."
        ]
      },
      {
        "id": "abuelo",
        "pregunta": "¿Qué te cuenta tu abuelo?",
        "lineas": [
          "Me cuenta cómo era la aldea cuando el mercado tenía solo dos puestos y el puente era de madera.",
          "Dice que las historias cambian un poquito cada vez que alguien las cuenta, pero que no debemos olvidar de dónde venimos."
        ]
      }
    ]
  },
  "abuelo": {
    "nombre": "Abuelo Eusebio",
    "titulo": "Memoria viva de la aldea",
    "color": "#c5a47d",
    "saludos": [
      "Ven, siéntate un momento. El camino se disfruta sin afán.",
      "He visto cambiar esta aldea muchas veces, pero el río sigue cantando igual.",
      "¡Ah, un rostro conocido! ¿Qué te trae por aquí?"
    ],
    "temas": [
      {
        "id": "aldea",
        "pregunta": "¿Cómo era la aldea antes?",
        "lineas": [
          "Antes las casas estaban más separadas y los caminos eran angostos. El mercado creció cuando comenzó a llegar gente desde el puerto.",
          "La fuente que ves en la plaza la construyeron entre varios vecinos después de una temporada de sequía."
        ]
      },
      {
        "id": "puente",
        "pregunta": "¿Qué recuerdas del puente?",
        "lineas": [
          "El primer puente era de troncos y se lo llevó una creciente. El actual lo levantaron piedra por piedra, con ayuda de pescadores y artesanos.",
          "Por eso me gusta verlo desde aquí. Cada vez que alguien lo cruza, continúa una historia que comenzó mucho antes de nosotros."
        ]
      },
      {
        "id": "consejo",
        "pregunta": "¿Qué consejo le darías a un viajero?",
        "lineas": [
          "No confundas andar rápido con llegar lejos. Observa el terreno, pregunta a quienes viven aquí y aprende a reconocer cuándo es mejor descansar.",
          "Y cuando tengas oportunidad, ayuda a alguien sin esperar recompensa. La aldea recuerda esas cosas."
        ]
      }
    ]
  },
  "juglar": {
    "nombre": "Ismael el juglar",
    "titulo": "Músico de la plaza",
    "color": "#c69ae4",
    "saludos": [
      "¿Le regalo una copla? La compuse anoche junto al río.",
      "¡Ah, público nuevo! Una canción siempre mejora el camino.",
      "Si conoce un buen verso, ¡compártalo conmigo!"
    ],
    "temas": [
      {
        "id": "coplas",
        "pregunta": "¿Cómo compones tus canciones?",
        "lineas": [
          "Primero escucho lo que cuenta la gente. Después busco un ritmo que acompañe la historia sin quitarle su verdad.",
          "Las mejores coplas nacen de cosas pequeñas: una lluvia repentina, una despedida en el muelle o una fiesta en la plaza."
        ]
      },
      {
        "id": "fiesta",
        "pregunta": "¿Cuándo habrá música en la aldea?",
        "lineas": [
          "Cuando termine la cosecha hacemos una fiesta junto a la fogata. Marta prepara comida y los niños decoran la plaza.",
          "Estoy ensayando una canción nueva para ese día. Si sale bien, hasta el guardia Ramón se anima a bailar."
        ]
      },
      {
        "id": "leyenda",
        "pregunta": "¿Conoces la historia de El Dorado?",
        "lineas": [
          "La historia habla de una ceremonia en la laguna y de ofrendas que viajaban sobre el agua. Con el tiempo, los viajeros la transformaron en la leyenda de una ciudad de oro.",
          "A mí me gusta recordar que el tesoro más importante de esta tierra son las personas y lo que han aprendido juntas."
        ]
      }
    ]
  },
  "sacerdotisa": {
    "nombre": "Hermana Inés",
    "titulo": "Cuidadora del jardín",
    "color": "#72cbb4",
    "saludos": [
      "Que encuentres calma en tu camino.",
      "Las flores necesitan agua temprano. Llegaste justo a tiempo.",
      "Bienvenido. Aquí siempre hay un lugar tranquilo para descansar."
    ],
    "temas": [
      {
        "id": "jardin",
        "pregunta": "Cuéntame del jardín",
        "lineas": [
          "Cada planta tiene su ritmo. Algunas necesitan sol directo y otras crecen mejor bajo la sombra de los árboles.",
          "Retiro las hojas secas y guardo semillas para volver a sembrar. Un jardín no se cuida de una sola vez; se cuida todos los días."
        ]
      },
      {
        "id": "capilla",
        "pregunta": "¿Qué haces en la capilla?",
        "lineas": [
          "Mantengo el lugar limpio, arreglo las flores y recibo a quienes necesitan un momento de silencio.",
          "No todos vienen a rezar. Algunos solo quieren sentarse, ordenar sus pensamientos y después continuar el camino."
        ]
      },
      {
        "id": "aldea",
        "pregunta": "¿Cómo ayudas a la aldea?",
        "lineas": [
          "Ayudo a cuidar el jardín y acompaño a los mayores cuando necesitan algo. También guardo remedios sencillos preparados con plantas conocidas.",
          "La tranquilidad no aparece sola. Se construye con paciencia, respeto y pequeñas acciones compartidas."
        ]
      }
    ]
  },
  "vecina": {
    "nombre": "Rosalba",
    "titulo": "Vecina del Caserío del Oriente",
    "color": "#d8a574",
    "saludos": [
      "Bienvenido al caserío. Si necesita algo, pregunte por aquí.",
      "La fogata reúne a todos cuando baja el sol.",
      "No hay vecino extraño después de compartir una comida."
    ],
    "temas": [
      {
        "id": "fogata",
        "pregunta": "¿Qué pasa junto a la fogata?",
        "lineas": [
          "Cuando termina la jornada, cada familia trae algo para compartir. Unos llevan leña, otros verduras y alguien siempre aparece con una historia.",
          "La fogata nos sirve para calentarnos, pero sobre todo para no perder la costumbre de reunirnos."
        ]
      },
      {
        "id": "comida",
        "pregunta": "¿Qué estás cocinando?",
        "lineas": [
          "Hoy hay sancocho. La olla lleva yuca, mazorca, hierbas y lo que trajeron los pescadores.",
          "Hay que dejarlo hervir despacio. La comida apurada llena el estómago, pero no reúne a la gente."
        ]
      },
      {
        "id": "caserio",
        "pregunta": "¿Cómo es vivir aquí?",
        "lineas": [
          "Es más silencioso que la plaza, pero nunca falta alguien dispuesto a ayudar. Nos conocemos por el nombre y también por el sonido de nuestros pasos.",
          "Cuando llega un viajero, primero le ofrecemos asiento. Después vienen las preguntas y las historias."
        ]
      }
    ]
  }
};\nconst ROLE_BY_ID: Record<string,string> = {"aurelio":"farmer","clara":"merchant","bruno":"blacksmith","marta":"innkeeper","lino":"fisherman","pescadora":"fisherman","guardia":"guard","nina":"child","abuelo":"elder","juglar":"bard","sacerdotisa":"priestess","vecina":"villager"};\nexport function vecinoPortrait(speakerId: string): string | null { const id = speakerId.startsWith('vecino:') ? speakerId.slice(7) : speakerId; const role = ROLE_BY_ID[id]; return role ? '/game/el-dorado/vecinos/' + role + '_idle_down.png' : null; }\n