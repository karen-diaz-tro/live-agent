/*
 * Oficina Digital · configuración
 * Todas las cifras, textos y colores de la demo viven aquí.
 * Si algo cambia (una cifra, una frase del botcito), se corrige en este archivo.
 * Todos los datos son inventados: la operadora, los clientes y las llamadas.
 */
(function () {
  var OD = (window.OD = window.OD || {});

  OD.CONFIG = {
    company: 'Telenova',
    botName: 'Lía',
    campaignName: 'Mejora tu plan',
    totalCalls: 400,
    // Meta: 24 aceptaciones (6% de la base). Hoy no llega; hacen falta al menos tres decisiones para lograrla.
    goal: 24,
    duration: 120, // segundos que dura cada campaña a velocidad 1x
    seeds: { today: 20261204, tomorrow: 20261205 },

    /*
     * Resultados de la campaña de hoy. Suman exactamente 400 llamadas.
     * Cifras inventadas pero en rangos habituales de una campaña saliente con voicebot a clientes actuales:
     *   contacto 45% (180 contestadas), buzón 25%, sin respuesta 30%,
     *   conversión 4% sobre marcadas y 9% sobre contestadas.
     */
    today: {
      noAnswer: 120,
      voicemail: 100,
      notHolder: 24,
      cut: 8,
      callback: 25,
      notInterested: 107,
      success: 16
    },

    // Por qué dicen que no los 107 «no interesados» de hoy (cifras inventadas). Suman lo mismo que notInterested.
    motives: {
      precio: { name: 'Precio', short: 'Precio', n: 40 },
      sinNecesidad: { name: 'No necesita más datos', short: 'Sin necesidad', n: 28 },
      otroPlan: { name: 'Ya tiene otro plan', short: 'Otro plan', n: 15 },
      molesto: { name: 'Se molestó con la insistencia', short: 'Insistencia', n: 12 },
      otros: { name: 'Otros motivos', short: 'Otros', n: 12 }
    },

    /*
     * Cuánto cambia cada resultado, respecto a hoy, cuando el cliente aplica una sugerencia.
     * Cada sugerencia suma cero (las llamadas solo cambian de resultado).
     * Los efectos son moderados: ninguna sugerencia por sí sola llega a la meta.
     * Con las seis aplicadas se obtiene la campaña de mañana:
     *   buzón 76, no es titular 12, cortadas 3, volver a llamar 32,
     *   no interesado 129, éxito 28, contestadas 204 (51% de contacto, 7% de conversión sobre marcadas).
     * «mx» reparte el cambio de los «no interesado» entre los motivos de rechazo (suma lo mismo que fx.notInterested).
     */
    // Tiempos de la demo (inventados): sirven para estimar las horas que habría tomado a una persona.
    // callMinutes: minutos que dura una llamada según su resultado (incluye el timbre).
    // humanWrap: minutos que una persona gasta por llamada en marcar y anotar el resultado.
    // humanOccupancy: parte de la jornada que una persona pasa realmente al teléfono.
    callMinutes: { success: 4, notInterested: 1.5, callback: 1.2, notHolder: 0.8, cut: 0.6, voicemail: 0.5, noAnswer: 0.6 },
    humanWrap: 1.5,
    humanOccupancy: 0.8,

    // Hora simulada de la campaña: empieza a las 9:00 y dura 4 horas
    clockStart: 9,
    clockStartAfternoon: 14, // si el cliente aplica «Lanzar en la tarde»
    clockHours: 4,

    /*
     * Muro de resultados: cada llamada que termina cae como bolita en el tubo de su resultado.
     * group: none (no hubo contacto) | contact (contestó y no aceptó). Las aceptaciones van al tablero de meta.
     */
    tubes: [
      { key: 'noAnswer', name: 'Timbró sin respuesta', group: 'none' },
      { key: 'voicemail', name: 'Buzón de voz', group: 'none' },
      { key: 'notHolder', name: 'No es titular', group: 'contact' },
      { key: 'cut', name: 'Llamadas cortadas', group: 'contact' },
      { key: 'callback', name: 'Volver a llamar', group: 'contact' },
      { key: 'notInterested', name: 'No interesado', group: 'contact' }
    ],

    // Separación mínima entre dos sugerencias (fracción de la campaña), para no llenar el panel de golpe
    suggestionGap: 0.07,

    /*
     * Sugerencias del botcito. No tienen hora fija: entran al panel cuando sus datos lo indican.
     *  detect(s): mira las cifras en vivo de la campaña (s = stats del simulador). Devuelve null si
     *             todavía no hay patrón, o las cifras que lo prueban ({n}, {d}, {pct}) para el texto.
     *             Solo cuenta llamadas ya resueltas, y pide un mínimo de llamadas antes de opinar.
     *  rule: la regla en palabras, para que el cliente sepa por qué apareció.
     *  analysis: conversación de ejemplo (inventada) que Claude leyó. En la demo viene pregenerada.
     */
    suggestions: [
      {
        id: 'horario',
        tube: 'voicemail', // tubo donde está la evidencia (y motive, si son solo algunas bolitas)
        detect: function (s) {
          return s.decided >= 60 && s.voicemail / s.decided >= 0.27 ? ev(s.voicemail, s.decided) : null;
        },
        rule: 'Más del 27 % de las llamadas cae en buzón (mínimo 60 llamadas).',
        label: 'Lanzar en la tarde',
        title: 'Muchos buzones en la mañana',
        happened: '{n} de las primeras {d} llamadas cayeron en el buzón de voz ({pct}). En la mañana muchos tienen el teléfono apagado o no pueden contestar.',
        advice: 'Lanza la próxima campaña en la tarde, cuando tus clientes suelen contestar.',
        button: 'Programar en la tarde',
        effect: 'Menos buzones y más personas contestando',
        // 24 personas más contestan y se comportan como las de hoy
        fx: { voicemail: -24, success: +2, callback: +2, notInterested: +20 },
        mx: { precio: +7, sinNecesidad: +6, otroPlan: +3, otros: +4 }
      },
      {
        id: 'precio',
        tube: 'notInterested',
        motive: 'precio',
        detect: function (s) {
          var n = s.motives.precio || 0;
          return n >= 8 && n / Math.max(1, s.notInterested) >= 0.3 ? ev(n, s.notInterested) : null;
        },
        rule: 'Claude ve que el precio explica al menos el 30 % de los «no» (mínimo 8 casos).',
        label: 'Ajustar el guion del precio',
        title: 'Cuelgan justo después del precio',
        happened: 'Claude leyó las conversaciones: en {n} de los {d} «no» el cliente colgó justo después de escuchar el precio ({pct}).',
        advice: 'Refuerza el beneficio (más gigas) antes de decir el precio.',
        button: 'Ajustar guion',
        effect: 'Más personas aceptando el plan',
        analysis: [
          ['Empleado digital', 'Pasarte al plan de 20 GB cuesta solo $9.900 más al mes.'],
          ['Cliente', 'Ah, no, gracias.  (cuelga)']
        ],
        fx: { success: +4, notInterested: -4 },
        mx: { precio: -4 }
      },
      {
        id: 'base',
        tube: 'notHolder',
        detect: function (s) {
          return s.ended >= 50 && s.notHolder >= 6 && s.notHolder / s.ended >= 0.1 ? ev(s.notHolder, s.ended) : null;
        },
        rule: 'En más del 10 % de las llamadas contestadas responde otra persona (mínimo 50 contestadas).',
        label: 'Actualizar la base',
        title: 'Muchas personas no eran el titular',
        happened: 'En {n} de {d} llamadas contestadas respondió otra persona, no el dueño de la línea ({pct}).',
        advice: 'Actualiza tu base de clientes antes de la próxima campaña.',
        button: 'Subir base nueva',
        effect: 'Menos llamadas a la persona equivocada',
        fx: { notHolder: -12, success: +1, callback: +1, notInterested: +10 },
        mx: { sinNecesidad: +4, otroPlan: +2, precio: +2, otros: +2 }
      },
      {
        id: 'insistencia',
        tube: 'notInterested',
        motive: 'molesto',
        detect: function (s) {
          var n = s.motives.molesto || 0;
          return n >= 5 ? ev(n, s.notInterested) : null;
        },
        rule: 'Claude encuentra 5 o más conversaciones donde el cliente se molesta porque el bot insiste.',
        label: 'Suavizar la insistencia',
        title: 'Algunos clientes se molestan cuando el bot insiste',
        happened: 'Claude encontró {n} conversaciones donde el cliente dijo «no», el bot volvió a ofrecer y el cliente se molestó.',
        advice: 'Suaviza la frase de insistencia: ofrece una vez más y deja la puerta abierta.',
        button: 'Ajustar guion',
        effect: 'Menos clientes molestos',
        analysis: [
          ['Cliente', 'Ya le dije que no me interesa.'],
          ['Empleado digital', 'Entiendo, pero es una oferta muy buena, ¿seguro que no la quiere?'],
          ['Cliente', '¡Ya le dije que no insista!']
        ],
        // dejar de insistir casi no vende más: sobre todo cambia molestias por «llámame después»
        fx: { notInterested: -4, callback: +3, success: +1 },
        mx: { molesto: -6, otros: +2 }
      },
      {
        id: 'linea',
        tube: 'cut',
        detect: function (s) {
          return s.ended >= 50 && s.cut >= 4 && s.cut / s.ended >= 0.03 ? ev(s.cut, s.ended) : null;
        },
        rule: 'Se corta más del 3 % de las llamadas contestadas (mínimo 4 cortes).',
        label: 'Revisar la línea',
        title: 'Muchas llamadas se cortan',
        happened: '{n} de {d} llamadas contestadas se cortaron en plena conversación ({pct}), sin que el cliente colgara.',
        advice: 'Pide una revisión de la calidad de tu línea.',
        button: 'Pedir revisión técnica',
        effect: 'Menos llamadas que se cortan',
        fx: { cut: -5, notInterested: +3, callback: +1, success: +1 },
        mx: { otros: +3 }
      },
      {
        id: 'recontacto',
        tube: 'callback',
        detect: function (s) {
          return s.ended >= 50 && s.callback >= 10 && s.callback / s.ended >= 0.1 ? ev(s.callback, s.ended) : null;
        },
        rule: 'Más del 10 % de quienes contestan pide que lo llamen después (mínimo 10 personas).',
        label: 'Recontactar',
        title: 'Muchos piden que los llamen después',
        happened: '{n} de {d} personas que contestaron pidieron que las llamaran en otro momento ({pct}).',
        advice: 'Inclúyelas en la próxima campaña, a la hora que pidieron: ya mostraron interés.',
        button: 'Programar recontacto',
        effect: 'Más aceptaciones entre quienes ya mostraron interés',
        // 25 llamadas en frío se cambian por llamadas a quienes pidieron que los llamaran (convierten más)
        fx: { notInterested: -3, success: +3 },
        mx: { sinNecesidad: -1, otros: -2 }
      }
    ],

    /*
     * Detalle de una llamada (al hacer clic en una lucecita). Conversaciones de ejemplo, inventadas.
     * Se elige por el resultado de la llamada o, en los «no interesado», por su motivo.
     * Cada resultado trae varios ejemplos: cada llamada muestra siempre el mismo, y llamadas
     * distintas muestran ejemplos distintos.
     *  examples: [{ talk, concl }]. talk: [quién, texto, tono]. quién = 'bot' es el empleado digital.
     *            {bot} y {company} se cambian por el nombre y la empresa que elija el cliente.
     *  sug: sugerencia relacionada (id), o null.
     */
    callScripts: {
      success: {
        badge: 'Aceptó el plan',
        sug: null,
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Cuénteme, ¿qué incluye?'],
              ['bot', 'Más gigas para navegar y redes sociales sin límite, y pasarse cuesta solo $9.900 más al mes.'],
              ['Cliente', 'Está bien, listo, lo tomo.', 'good']
            ],
            concl: 'El cliente aceptó cuando escuchó primero el beneficio y después el precio.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Vimos que este mes se quedó sin datos antes de tiempo.'],
              ['Cliente', 'Sí, me pasa seguido.'],
              ['bot', 'Con el plan de 20 GB no le volvería a pasar, y cuesta $9.900 más al mes.'],
              ['Cliente', 'Listo, cámbiemelo.', 'good']
            ],
            concl: 'Partir de un problema real del cliente (se quedaba sin datos) hizo fácil el «sí».'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Le cuento de un plan con el doble de gigas.'],
              ['Cliente', '¿Y si no me gusta, quedo amarrado?'],
              ['bot', 'No, lo puede cancelar cuando quiera, sin multa.'],
              ['Cliente', 'Entonces sí, actívelo.', 'good']
            ],
            concl: 'La duda era quedar amarrado. Al saber que puede cancelar sin multa, aceptó.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Por ser cliente, puede pasarse al plan de 20 GB.'],
              ['Cliente', '¿Cuánto me sube?'],
              ['bot', 'Son $9.900 más al mes, y el cambio queda listo hoy.'],
              ['Cliente', 'Me sirve, uso muchos datos en el trabajo. Hágale.', 'good']
            ],
            concl: 'El cliente ya usaba muchos datos: la oferta le llegó en el momento justo.'
          }
        ]
      },
      precio: {
        badge: 'No interesado · precio',
        sug: 'precio',
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Cuénteme, ¿cuánto cuesta?'],
              ['bot', 'Pasarse al plan de 20 GB cuesta solo $9.900 más al mes.'],
              ['Cliente', 'Ah, no, gracias.  (cuelga)', 'bad']
            ],
            concl: 'El cliente mostró interés hasta escuchar el precio. Este patrón se repite en otras llamadas que terminaron en «no interesado».'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Le cuento: el plan de 20 GB cuesta $9.900 más al mes…'],
              ['Cliente', 'No, gracias, ahorita no puedo pagar más.  (cuelga)', 'bad']
            ],
            concl: 'El precio salió en la primera frase, antes del beneficio. El cliente no alcanzó a escuchar qué ganaba.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', '¿Cuánto vale?'],
              ['bot', 'Son $9.900 más de lo que paga hoy.'],
              ['Cliente', 'Uy, no, me queda muy caro.  (cuelga)', 'bad']
            ],
            concl: 'Preguntó el precio antes de conocer el beneficio y colgó al oírlo. Es el mismo patrón de otras llamadas.'
          }
        ]
      },
      molesto: {
        badge: 'No interesado · se molestó',
        sug: 'insistencia',
        examples: [
          {
            talk: [
              ['Cliente', 'Ya le dije que no me interesa.'],
              ['bot', 'Entiendo, pero es una oferta muy buena, ¿seguro que no la quiere?'],
              ['Cliente', '¡Ya le dije que no insista!  (cuelga)', 'bad']
            ],
            concl: 'El cliente dijo «no» y el bot volvió a ofrecer. Ahí aparece el rechazo molesto.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'No, gracias.'],
              ['bot', 'Piénselo: son solo $9.900 más y tendría el doble de gigas.'],
              ['Cliente', 'Le dije que no. No me vuelvan a llamar.  (cuelga)', 'bad']
            ],
            concl: 'Después del primer «no», el bot insistió con el precio. El cliente pidió que no lo llamen más.'
          },
          {
            talk: [
              ['Cliente', 'No me interesa, gracias.'],
              ['bot', 'Entiendo. ¿Y si le doy el primer mes gratis?'],
              ['Cliente', 'Que no, qué insistencia.  (cuelga)', 'bad']
            ],
            concl: 'Ofrecer otra cosa después del «no» se sintió como presión.'
          }
        ]
      },
      sinNecesidad: {
        badge: 'No interesado · no necesita más datos',
        sug: null,
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Gracias, pero con los datos que tengo me alcanza.', 'bad']
            ],
            concl: 'Al cliente no le hace falta más capacidad. Es un «no» que ningún guion arregla.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Casi siempre estoy con wifi, no necesito más gigas.', 'bad']
            ],
            concl: 'Usa poco los datos móviles. No es un buen candidato para este plan.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. ¿Le interesaría tener el doble de gigas?'],
              ['Cliente', 'Uso el celular para llamadas y WhatsApp, con lo que tengo me sobra.', 'bad']
            ],
            concl: 'Su consumo es bajo: ningún cambio de guion convertiría este «no».'
          }
        ]
      },
      otroPlan: {
        badge: 'No interesado · ya tiene otro plan',
        sug: null,
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Ya contraté un plan con otra empresa, gracias.', 'bad']
            ],
            concl: 'El cliente ya tiene un plan con otra empresa.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Me voy a cambiar de operador el mes que viene.', 'bad']
            ],
            concl: 'Está por irse a otra empresa. Es un caso para retención, no para esta oferta.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Mi plan lo paga la empresa donde trabajo, yo no lo puedo cambiar.', 'bad']
            ],
            concl: 'La línea la paga su empleador: no es quien decide el plan.'
          }
        ]
      },
      otros: {
        badge: 'No interesado · otro motivo',
        sug: null,
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'No, gracias, no estoy interesado.', 'bad']
            ],
            concl: 'El cliente rechazó sin dar una razón clara.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Prefiero hacer esos cambios en la tienda, gracias.', 'bad']
            ],
            concl: 'Prefiere hacer el trámite en persona, no por teléfono.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. ¿Tiene un minuto?'],
              ['Cliente', 'No, gracias, que tenga buen día.', 'bad']
            ],
            concl: 'Rechazó con cortesía antes de escuchar la oferta.'
          }
        ]
      },
      callback: {
        badge: 'Pidió que lo llamen después',
        sug: 'recontacto',
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Ahora estoy ocupado, ¿me puede llamar mañana?', 'warn'],
              ['bot', 'Claro, lo llamamos mañana. ¡Gracias!']
            ],
            concl: 'El cliente sí quería escuchar la oferta, pero no era buen momento.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Estoy manejando, ¿me llama en la tarde?', 'warn'],
              ['bot', 'Claro, lo llamamos en la tarde. ¡Maneje con cuidado!']
            ],
            concl: 'No podía hablar en ese momento y pidió otra hora.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Le cuento de un plan con el doble de gigas.'],
              ['Cliente', 'Suena bien, pero estoy en una reunión. ¿Mañana a las 10?', 'warn'],
              ['bot', 'Perfecto, mañana a las 10.']
            ],
            concl: 'Mostró interés y dio una hora: es de los recontactos con más probabilidad de aceptar.'
          }
        ]
      },
      notHolder: {
        badge: 'No era el titular',
        sug: 'base',
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. ¿Hablo con el titular de la línea?'],
              ['Cliente', 'No, aquí no vive esa persona. Se equivocaron de número.', 'warn']
            ],
            concl: 'Contestó otra persona. La base de clientes tiene un número desactualizado.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. ¿Hablo con el titular de la línea?'],
              ['Cliente', 'Este número lo tengo hace un año, no conozco a esa persona.', 'warn']
            ],
            concl: 'El número cambió de dueño y la base no se actualizó.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. ¿Hablo con el titular de la línea?'],
              ['Cliente', 'No, soy familiar. Ella no está en este momento.', 'warn']
            ],
            concl: 'Contestó un familiar: el titular no estaba disponible.'
          }
        ]
      },
      cut: {
        badge: 'Llamada cortada',
        sug: 'linea',
        examples: [
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', 'Cuénteme, ¿cuánto cu…  (se corta la llamada)', 'warn']
            ],
            concl: 'La llamada se cortó en plena conversación; no fue decisión del cliente.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Tenemos un plan de 20 GB para usted.'],
              ['Cliente', '¿Aló? ¿Aló? No le escucho…  (se corta la llamada)', 'warn']
            ],
            concl: 'El audio llegaba mal y la llamada se cortó.'
          },
          {
            talk: [
              ['bot', 'Hola, le habla {bot} de {company}. Le cuento: el plan de 20 GB inclu…  (se corta la llamada)', 'warn']
            ],
            concl: 'Se cortó mientras el bot hablaba; el cliente no colgó.'
          }
        ]
      },
      voicemail: {
        badge: 'Buzón de voz',
        sug: 'horario',
        examples: [
          { talk: [], concl: 'La llamada cayó en el buzón de voz y no se dejó mensaje. Así pasa con muchas llamadas hechas en la mañana.' },
          { talk: [], concl: 'El teléfono estaba apagado o sin cobertura: entró directo al buzón.' }
        ]
      },
      noAnswer: {
        badge: 'Timbró sin respuesta',
        sug: null,
        examples: [
          { talk: [], concl: 'Timbró y nadie contestó.' },
          { talk: [], concl: 'Timbró hasta el final sin respuesta.' }
        ]
      }
    },

    // nombres cortos para el resumen «Antes vs. Ahora»
    outcomeNames: {
      success: ['aceptación', 'aceptaciones'],
      voicemail: ['buzón', 'buzones'],
      notHolder: ['«no es titular»', '«no es titular»'],
      cut: ['llamada cortada', 'llamadas cortadas'],
      callback: ['«volver a llamar»', '«volver a llamar»'],
      notInterested: ['no interesado', 'no interesados'],
      noAnswer: ['sin contestar', 'sin contestar']
    },

    // Colores de las lucecitas y del dashboard
    // Cada resultado tiene su color: el mismo en los tubos, la tablet y el tablero ampliado.
    colors: {
      success: '#2FD98C', // verde
      noAnswer: '#8B8FA8', // gris
      voicemail: '#FF8A3D', // naranja
      notHolder: '#B57BFF', // violeta
      cut: '#FF4D6D', // rojo
      callback: '#3D9BFF', // azul
      notInterested: '#FF6FB5', // rosado
      answered: '#9B8CFF', // contestó, pero no aceptó (resumen)
      ringing: '#BFE3FF',
      talking: '#FFFFFF'
    },

    // Colores del botcito: [nombre, hex]
    botColors: [
      ['Blanco', '#EEF1EF'],
      ['Verde', '#2BE07A'],
      ['Amarillo', '#F8D55B']
    ],

    // Estado visible sobre el botcito
    status: {
      sleeping: ['Durmiendo', '#9A99B3'],
      walking: ['Caminando', '#4C8DF6'],
      working: ['Trabajando', '#2FBF6F'],
      coffee: ['Tomando café', '#E8A020'],
      thinking: ['Revisando', '#E8A020'],
      party: ['Meta cumplida', '#27D3A3'],
      cat: ['Cuidando al gato', '#F0A25C'],
      gym: ['Pausa activa', '#F29EB8'],
      plant: ['Regando la planta', '#4CBF8A'],
      done: ['Campaña terminada', '#2BE07A'],
      resting: ['Tiempo libre', '#C9CECB']
    },

    // Frases del botcito
    say: {
      hello: '¡Hola!',
      goodStart: '¡La gente está respondiendo muy bien!',
      lowAnswer: 'Hoy cuesta que contesten… ¡seguimos!',
      halfGoal: '¡Vamos a mitad de camino!',
      coffee: '¡Café listo!',
      cat: 'Hora de comer, Mishi.',
      catDone: '¡Buen provecho, Mishi!',
      gym: '¡Pausa activa!',
      gymDone: 'Uf, ¡buen entrenamiento!',
      plant: 'A regar la plantita.',
      plantDone: '¡Qué bonita se ve!',
      pattern: '¡Detecté un patrón!',
      // mientras recorre los tubos analizándolos (van variando)
      analyze: ['Déjame revisar los tubos…', 'Mmm, aquí hay algo…', 'Revisemos las bolitas…', 'Veamos de cerca…', 'Comparo los resultados…'],
      endToday: 'Terminé. Las oportunidades de mejora están a la derecha. Toca la tablet para ver cada llamada.',
      endTomorrow: '¡Tus cambios funcionaron!',
      endPartial: 'Mejoramos: pasamos de {before} a {after} aceptaciones.',
      endNoGain: 'Las aceptaciones no subieron: antes {before}, ahora {after}.',
      progress: 'Llevo {dialed} de {total} llamadas y {success} éxitos.',
      asleep: 'Zzz…',
      // sentado en la cama, con la luz prendida, cuando terminó la campaña (van rotando)
      rest: [
        '¡Ya terminé mi trabajo por hoy!',
        'Mientras la luz esté prendida, puedes revisar los tubos: cada bolita es una llamada.',
        'Es mi tiempo libre 😌',
        'Mañana es un día duro… ¿me apagas la luz?',
        'El interruptor está en la pared, junto a la puerta 💡',
        'Toca un tubo para ver esas llamadas en la tablet.'
      ],
      lightsOff: '¡Buenas noches! 💤',
      lightsOnDone: '¡Ay, la luz! Ya estaba soñando con llamadas…',
      lightsOnIdle: '¡Hola! Cuando quieras, toca «Simular campaña» y empiezo.',
      lightsBusy: 'Estoy trabajando: la luz se queda prendida.',
      // muro de logros
      trophy: 'Campaña {n}: {success} de {goal} aceptaciones, {changes}.',
      trophyGoal: 'Campaña {n}: ¡{success} de {goal}! Meta cumplida, {changes}.',
      trophyEmpty: 'Aquí colgaré un cuadro por cada campaña que terminemos.',
      portrait: '¡Mi familia! Mishi y mi pareja son lo que más quiero.'
    },

    notices: {
      welcome: 'Imagina que ya creaste tu empleado digital en Horizonts. Esta es su oficina.',
      today:
        'En la vida real, esto empieza cuando lanzas tu campaña desde Horizonts. Tu campaña «Mejora tu plan» sale con 400 llamadas.'
    }
  };

  // Cifras que prueban un patrón: «n de d (pct)»
  function ev(n, d) {
    return { n: n, d: d, pct: d ? Math.round((100 * n) / d) + ' %' : '' };
  }

  var SUM_KEYS =['noAnswer', 'voicemail', 'notHolder', 'cut', 'callback', 'notInterested', 'success'];
  OD.OUTCOME_KEYS = SUM_KEYS;

  // Resultados de una campaña a partir de las sugerencias aplicadas (lista de ids).
  OD.totalsFor = function (appliedIds) {
    var t = {};
    SUM_KEYS.forEach(function (k) {
      t[k] = OD.CONFIG.today[k];
    });
    OD.CONFIG.suggestions.forEach(function (s) {
      if (appliedIds.indexOf(s.id) === -1) return;
      Object.keys(s.fx).forEach(function (k) {
        t[k] += s.fx[k];
      });
    });
    var sum = 0;
    SUM_KEYS.forEach(function (k) {
      sum += t[k];
    });
    if (sum !== OD.CONFIG.totalCalls) console.error('Los resultados no suman ' + OD.CONFIG.totalCalls + ': ' + sum);
    return t;
  };

  // Métricas de impacto a partir de los resultados de una campaña (null si aún no se pueden calcular).
  // En vivo solo cuentan las llamadas ya resueltas: las que siguen timbrando no bajan la tasa de contacto,
  // y las conversaciones en curso no bajan la conversión. Al terminar, decided = dialed y ended = answered.
  OD.kpis = function (s) {
    var decided = s.decided !== undefined ? s.decided : s.dialed;
    var ended = s.ended !== undefined ? s.ended : s.answered;
    return {
      contact: decided ? s.answered / decided : null,
      conversion: ended ? s.success / ended : null,
      pending: s.callback || 0 // personas que pidieron que las llamen después
    };
  };
  // Motivos de rechazo de una campaña a partir de las sugerencias aplicadas
  OD.motivesFor = function (appliedIds) {
    var m = {};
    Object.keys(OD.CONFIG.motives).forEach(function (k) {
      m[k] = OD.CONFIG.motives[k].n;
    });
    OD.CONFIG.suggestions.forEach(function (s) {
      if (appliedIds.indexOf(s.id) === -1 || !s.mx) return;
      Object.keys(s.mx).forEach(function (k) {
        m[k] += s.mx[k];
      });
    });
    return m;
  };
  // Horas que habría tardado un agente humano en hacer las mismas llamadas, una tras otra
  OD.humanHours = function (s) {
    var C = OD.CONFIG;
    var min = 0;
    OD.OUTCOME_KEYS.forEach(function (k) {
      var n = s[k] || 0;
      min += n * (C.callMinutes[k] + C.humanWrap);
    });
    return min / C.humanOccupancy / 60;
  };
  OD.answeredOf = function (t) {
    return t.notHolder + t.cut + t.callback + t.notInterested + t.success;
  };
})();
