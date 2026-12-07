/*
 * Oficina Digital · guion con ramas (asesoría de Lía, campaña de ventas)
 *
 * Cuando el cliente pide asesoría en una sugerencia de «Ajustar guion», Lía arma un guion de ventas
 * con caminos y objeciones, en tono formal (usted) o cercano (tú). Se ve como un árbol en pantalla
 * y se descarga como propuesta en Word (js/docx.js).
 *
 * En la demo el contenido viene escrito aquí (revisado en docs/guion-ventas-borrador.md).
 * En producción, Claude lo arma con el objetivo y las conversaciones reales de la campaña.
 *
 * Marcadores en las frases: {bot} y {empresa} se reemplazan; {nombre}, {dia} y {hora}
 * quedan como [nombre], [día] y [hora] para que el equipo los complete.
 */
(function () {
  var OD = (window.OD = window.OD || {});

  // ------------------------------------------------------------------ tipos de paso (color en pantalla y en el Word)
  var TYPES = {
    venta: { name: 'Camino a la venta', color: '#2BE07A', word: '13A957' },
    objecion: { name: 'Objeción', color: '#F2C230', word: 'B98A00' },
    despues: { name: 'Volver a llamar o enviar información', color: '#6CB4FF', word: '2F7FD0' },
    fin: { name: 'Despedida', color: '#A3AAA6', word: '6B726E' }
  };

  // ------------------------------------------------------------------ pasos (f = formal, c = cercano)
  var NODES = {
    N1: {
      type: 'venta',
      title: 'Saludo',
      f: 'Buenos días, ¿hablo con {nombre}? Le habla {bot}, la asistente digital de {empresa}.',
      c: '¡Hola! ¿Hablo con {nombre}? Soy {bot}, la asistente digital de {empresa}.'
    },
    N1b: {
      type: 'despues',
      title: 'No es el titular',
      f: 'Disculpe la molestia. ¿En qué momento podría encontrar a {nombre}?',
      c: '¡Uy, disculpa! ¿Sabes a qué hora puedo encontrar a {nombre}?'
    },
    N2: {
      type: 'venta',
      title: 'Beneficio',
      note: 'El beneficio va antes del precio.',
      f: 'Lo llamo porque, por ser cliente de {empresa}, puede tener el doble de gigas: pasar de 10 a 20 GB para navegar y usar sus redes sin preocuparse. ¿Le ha pasado quedarse sin datos antes de fin de mes?',
      c: 'Te llamo porque, por ser cliente de {empresa}, puedes tener el doble de gigas: pasar de 10 a 20 GB para navegar y usar tus redes tranquilo. ¿Te ha pasado quedarte sin datos antes de fin de mes?'
    },
    N3: {
      type: 'venta',
      title: 'Oferta y precio',
      f: 'El cambio es de $9.900 más al mes, unos $330 al día, y queda listo hoy mismo, sin cambiar su número ni su equipo. ¿Se lo activo?',
      c: 'El cambio es de $9.900 más al mes, unos $330 al día, y queda listo hoy mismo, sin cambiar tu número ni tu celular. ¿Te lo activo?'
    },
    O1: {
      type: 'objecion',
      title: 'Precio por día',
      heard: '«Es caro»',
      note: 'Es la única vez que se reformula la oferta.',
      f: 'Lo entiendo. Son unos $330 al día y ya no tendría que comprar datos extra cuando se le acaban. ¿Lo activamos?',
      c: 'Te entiendo. Son unos $330 al día y ya no tendrías que comprar datos extra cuando se te acaban. ¿Lo activamos?'
    },
    O2: {
      type: 'objecion',
      title: 'Para cuando sale',
      heard: '«Uso wifi, no lo necesito»',
      f: 'Tiene razón, con wifi se ahorra datos. Los 20 GB le sirven para cuando está fuera: mapas, videollamadas o música en el camino. ¿Le gustaría tenerlos por si acaso?',
      c: 'Tienes razón, con wifi ahorras datos. Los 20 GB te sirven para cuando estás afuera: mapas, videollamadas o música en el camino. ¿Te gustaría tenerlos por si acaso?'
    },
    O3: {
      type: 'objecion',
      title: 'Comparar planes',
      heard: '«Ya tengo otro plan»',
      f: 'Gracias por contarme. Si en algún momento quiere comparar, con {empresa} tendría 20 GB por $9.900 más sobre lo que paga hoy. ¿Le envío la información por mensaje?',
      c: '¡Gracias por contarme! Si en algún momento quieres comparar, con {empresa} tendrías 20 GB por $9.900 más sobre lo que pagas hoy. ¿Te mando la información por mensaje?'
    },
    O4: {
      type: 'objecion',
      title: 'Info para consultar',
      heard: '«Mi plan lo paga mi empresa»',
      f: 'Entiendo. ¿Le parece si le envío la información por mensaje para que la consulte en su empresa?',
      c: 'Entiendo. ¿Te mando la información por mensaje para que la consultes en tu trabajo?'
    },
    O5: {
      type: 'fin',
      title: 'No volver a llamar',
      heard: '«No me llame más»',
      end: 'Fin. Se anota «no volver a llamar».',
      f: 'Disculpe la molestia. No lo volveremos a llamar por esta oferta. Que tenga un buen día.',
      c: 'Disculpa la molestia. No te volveremos a llamar por esta oferta. ¡Que tengas un buen día!'
    },
    R1: {
      type: 'despues',
      title: 'Agendar otro momento',
      end: 'Fin. Queda agendado para recontactar.',
      f: 'Con gusto. ¿Le queda mejor en la mañana o en la tarde? … Perfecto, lo llamo el {dia} a las {hora}. Gracias, {nombre}.',
      c: '¡Claro! ¿Te queda mejor en la mañana o en la tarde? … Listo, te llamo el {dia} a las {hora}. ¡Gracias, {nombre}!'
    },
    C1: {
      type: 'venta',
      title: 'Confirmación',
      note: 'El cliente confirma con sus palabras antes de activar.',
      f: 'Excelente. Para confirmar: pasa al plan de 20 GB por $9.900 más al mes, desde hoy. ¿Me lo confirma diciendo «sí, acepto»?',
      c: '¡Genial! Para confirmar: pasas al plan de 20 GB por $9.900 más al mes, desde hoy. ¿Me confirmas diciendo «sí, acepto»?'
    },
    C2: {
      type: 'despues',
      title: 'Enviar información',
      end: 'Fin. Si responde «SÍ» al mensaje, se activa el plan.',
      f: 'Listo, le llegará un mensaje con los detalles. Si decide cambiarse, responda «SÍ» y lo activamos.',
      c: '¡Listo! Te llega un mensaje con los detalles. Si te animas, responde «SÍ» y lo activamos.'
    },
    C3: {
      type: 'venta',
      title: 'Venta cerrada ✓',
      end: 'Fin. Venta registrada.',
      f: 'Listo, {nombre}. Su plan de 20 GB ya está activo y le llegará un mensaje de confirmación. Gracias por seguir con {empresa}.',
      c: '¡Listo, {nombre}! Tu plan de 20 GB ya está activo y te llega un mensaje de confirmación. ¡Gracias por seguir con {empresa}!'
    },
    D1: {
      type: 'fin',
      title: 'Despedida amable',
      end: 'Fin, sin insistir.',
      f: 'Entiendo, gracias por su tiempo. Si cambia de opinión, puede escribirnos cuando quiera. Que tenga un buen día.',
      c: 'Entiendo, ¡gracias por tu tiempo! Si cambias de opinión, escríbenos cuando quieras. ¡Que tengas un buen día!'
    },
    D2: {
      type: 'fin',
      title: 'Número equivocado',
      end: 'Fin. Se actualiza la base.',
      f: 'Disculpe la molestia. Actualizaremos nuestros datos. Que tenga un buen día.',
      c: '¡Uy, disculpa! Vamos a actualizar nuestros datos. ¡Que tengas un buen día!'
    }
  };

  // orden en que se explican los pasos en la propuesta
  var ORDER = ['N1', 'N1b', 'N2', 'N3', 'O1', 'O2', 'O3', 'O4', 'O5', 'R1', 'C1', 'C2', 'C3', 'D1', 'D2'];

  /*
   * El árbol. Cada paso aparece completo una sola vez (id). Cuando otra rama lleva al mismo paso,
   * se dibuja como un atajo pequeño (ref), así el árbol queda limpio y no se repite.
   */
  var TREE = {
    id: 'N1',
    kids: [
      {
        say: '«Sí, soy yo»',
        id: 'N2',
        kids: [
          {
            say: '«Me pasa» / «Cuénteme»',
            id: 'N3',
            kids: [
              { say: '«Sí»', id: 'C1', kids: [{ say: '«Sí, acepto»', id: 'C3' }] },
              { say: '«Es caro»', id: 'O1', kids: [{ say: '«Sí»', ref: 'C1' }, { say: '«No»', ref: 'D1' }] },
              { say: '«Ya tengo otro plan»', id: 'O3', kids: [{ say: '«Envíemela»', id: 'C2' }, { say: '«No»', ref: 'D1' }] },
              { say: '«Lo pienso»', ref: 'R1' },
              { say: '«No» (firme)', id: 'D1' }
            ]
          },
          { say: '«Uso wifi, no lo necesito»', id: 'O2', kids: [{ say: '«Bueno»', ref: 'N3' }, { say: '«No»', ref: 'D1' }] },
          { say: '«Lo paga mi empresa»', id: 'O4', kids: [{ say: '«Sí»', ref: 'C2' }, { say: '«No»', ref: 'D1' }] },
          { say: '«No me llame más»', id: 'O5' }
        ]
      },
      { say: '«No es él / ella»', id: 'N1b', kids: [{ say: 'Da una hora', ref: 'R1' }, { say: '«No sé»', ref: 'D1' }] },
      { say: '«Número equivocado»', id: 'D2' },
      { say: '«Ahora no puedo»', id: 'R1' }
    ]
  };

  // ------------------------------------------------------------------ principios (salen de lo que Lía vio en la campaña)
  // sug: sugerencia que lo respalda; si apareció en el panel, el principio lleva el dato de la campaña
  var PRINCIPLES = [
    { t: 'Primero el beneficio y después el precio.', d: 'Si el precio llega antes que el beneficio, el cliente cuelga sin escuchar lo que gana.', seen: 'En esta campaña, el precio explica al menos el 30 % de los «no».', sug: 'precio' },
    { t: 'Ofrecer una vez y ya.', d: 'Si el cliente dice «no» con firmeza, Lía se despide sin insistir.', seen: 'En esta campaña hubo clientes que se molestaron porque el bot insistió.', sug: 'insistencia' },
    { t: 'Abrir la puerta a «llámame después».', d: 'Quien pide otro momento tiene interés: se agenda a la hora que prefiera.', seen: 'En esta campaña muchos pidieron que los llamaran después.', sug: 'recontacto' },
    { t: 'Frases cortas, de una idea cada una.', d: 'Es una llamada de voz: el cliente no puede releer.' },
    { t: 'Lía siempre dice que es una asistente digital.', d: 'Es transparente y genera confianza desde el saludo.' },
    { t: 'Confirmación explícita antes de activar.', d: 'El cliente dice «sí, acepto» con sus palabras.' }
  ];

  /*
   * Dónde fallaba la campaña, según la oportunidad de mejora desde la que se pidió la asesoría.
   * El árbol ilumina ese camino (path), marca el paso donde se perdían clientes (fail) y lo explica (why).
   * tagPos: dónde va la etiqueta ámbar, para no pisar lo que dice el cliente ni las ramas vecinas.
   */
  var FOCUS = {
    precio: {
      path: ['N1', 'N2', 'N3', 'O1'],
      fail: 'N3',
      tag: '⚠ Aquí colgaban',
      tagPos: 'below',
      why: 'Aquí colgaban: el precio llegaba antes que el beneficio. Ahora primero va el beneficio (paso 3) y, si dice «es caro», Lía lo pasa a costo por día (paso 5).'
    },
    insistencia: {
      path: ['N1', 'N2', 'N3', 'D1'],
      fail: 'D1',
      tag: '⚠ Aquí insistía',
      tagPos: 'above',
      why: 'Aquí insistía: después de un «no» firme, el bot volvía a ofrecer. Ahora Lía se despide con amabilidad y solo reformula la oferta una vez (paso 5, «es caro»).'
    }
  };

  var OBJECTIONS = [
    ['«Es caro»', 'Lo pasa a costo por día ($330) y le recuerda que no tendría que comprar datos extra.', 'Ofrece una vez más; si dice «no», se despide.'],
    ['«No lo necesito, uso wifi»', 'Le da la razón y le muestra para qué sirve fuera de casa.', 'Si muestra interés, vuelve a la oferta.'],
    ['«Ya tengo otro plan»', 'Agradece y deja la comparación abierta.', 'Envía la información por mensaje.'],
    ['«Lo paga mi empresa»', 'Ofrece información para que la consulte.', 'Envía la información por mensaje.'],
    ['«Lo pienso» / «Llámeme después»', 'Agenda en la mañana o en la tarde.', 'Queda para recontactar.'],
    ['«No me llame más»', 'Se disculpa y no insiste.', 'Se anota «no volver a llamar».']
  ];

  var VOCAB = {
    use: {
      f: ['por ser cliente', 'el doble de gigas', 'queda listo hoy', 'sin cambiar su número', 'unos $330 al día', 'con gusto', '¿se lo activo?'],
      c: ['por ser cliente', 'el doble de gigas', 'queda listo hoy', 'sin cambiar tu número', 'unos $330 al día', '¡claro!', '¿te lo activo?']
    },
    avoid: [
      ['«Solo $9.900»', 'minimiza el precio y lo pone en primer plano. Las llamadas de la campaña que lo usaron terminaron en «no».'],
      ['«Piénselo» después de un «no»', 'se siente como insistencia.'],
      ['«Oferta por tiempo limitado» y «última oportunidad»', 'presionan.'],
      ['Tecnicismos', 'como «megas», «tasa de transferencia» o «portabilidad».'],
      ['«¿Está seguro?»', 'suena a que duda del cliente.']
    ]
  };

  var TONES = {
    formal: { key: 'f', name: 'Formal', hint: 'trata de usted' },
    cercano: { key: 'c', name: 'Cercano', hint: 'trata de tú' }
  };

  // ------------------------------------------------------------------ generador
  function fill(text, o) {
    return text
      .replace(/\{bot\}/g, o.bot)
      .replace(/\{empresa\}/g, o.empresa)
      .replace(/\{nombre\}/g, '[nombre]')
      .replace(/\{dia\}/g, '[día]')
      .replace(/\{hora\}/g, '[hora]');
  }

  // a dónde lleva cada respuesta de un paso (para la tabla «si el cliente dice…»)
  function routesOf() {
    var map = {};
    (function walk(n) {
      if (n.id) map[n.id] = (n.kids || []).map(function (k) {
        return { say: k.say, to: k.id || k.ref };
      });
      (n.kids || []).forEach(walk);
    })(TREE);
    return map;
  }

  /*
   * opts: { bot, empresa, tono: 'formal' | 'cercano', seen: [ids de sugerencias que salieron en el panel],
   *         campaign, date }
   */
  function build(opts) {
    var tone = TONES[opts.tono] || TONES.formal;
    var o = { bot: opts.bot, empresa: opts.empresa };
    var routes = routesOf();
    var seen = opts.seen || [];
    var steps = ORDER.map(function (id, i) {
      var n = NODES[id];
      return {
        id: id,
        n: i + 1,
        type: n.type,
        title: n.title,
        heard: n.heard || '',
        note: n.note || '',
        end: n.end || '',
        text: fill(n[tone.key], o),
        alt: fill(n[tone.key === 'f' ? 'c' : 'f'], o),
        routes: routes[id].map(function (r) {
          return { say: r.say, to: r.to, title: NODES[r.to].title, type: NODES[r.to].type };
        })
      };
    });
    var byId = {};
    steps.forEach(function (s) {
      byId[s.id] = s;
    });
    return {
      bot: opts.bot,
      empresa: opts.empresa,
      campaign: opts.campaign || 'Mejora tu plan',
      date: opts.date || new Date(),
      tone: opts.tono === 'cercano' ? 'cercano' : 'formal',
      toneName: tone.name,
      toneHint: tone.hint,
      goal: 'Que los clientes actuales pasen al plan de 20 GB (el doble de gigas) por $9.900 más al mes.',
      principles: PRINCIPLES.map(function (p) {
        var hit = p.sug && seen.indexOf(p.sug) >= 0;
        return { t: p.t, d: p.d, seen: hit ? p.seen : '' };
      }),
      steps: steps,
      byId: byId,
      objections: OBJECTIONS,
      use: VOCAB.use[tone.key],
      avoid: VOCAB.avoid,
      types: TYPES,
      focusKey: FOCUS[opts.focus] ? opts.focus : null,
      focus: FOCUS[opts.focus] || null
    };
  }

  // ------------------------------------------------------------------ dibujo del árbol (canvas 2D)
  var W = 1280,
    PAD_X = 28,
    PAD_TOP = 34,
    ROW = 52,
    NODE_W = 188,
    NODE_H = 34,
    REF_W = 156,
    REF_H = 26,
    FONT = 'Poppins, "Segoe UI", Arial, sans-serif';

  // posiciones: las hojas van una por fila, cada paso queda a la altura media de sus ramas
  function layout() {
    var items = [];
    var depthMax = 0,
      leaf = 0;
    function walk(n, depth, parent) {
      var it = { id: n.id || n.ref, ref: !!n.ref, say: n.say || '', depth: depth, parent: parent, kids: [] };
      it.type = NODES[it.id].type;
      it.title = NODES[it.id].title;
      items.push(it);
      if (parent) parent.kids.push(it);
      depthMax = Math.max(depthMax, depth);
      if (n.kids && n.kids.length) {
        n.kids.forEach(function (k) {
          walk(k, depth + 1, it);
        });
        it.cy = (it.kids[0].cy + it.kids[it.kids.length - 1].cy) / 2;
      } else {
        it.cy = PAD_TOP + 14 + leaf * ROW + NODE_H / 2;
        it.leaf = leaf++;
      }
      return it;
    }
    walk(TREE, 0, null);
    var step = (W - PAD_X * 2 - NODE_W) / Math.max(1, depthMax);
    items.forEach(function (it) {
      it.w = it.ref ? REF_W : NODE_W;
      it.h = it.ref ? REF_H : NODE_H;
      it.x = PAD_X + it.depth * step;
      it.y = it.cy - it.h / 2;
    });
    var H = PAD_TOP + 14 + leaf * ROW + 8;
    return { items: items, W: W, H: H, depths: depthMax, leaves: leaf };
  }

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fit(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text + '…';
  }
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function ease(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function bez(a, b, c, d, t) {
    var u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  }

  // cuándo crece cada rama: por profundidad, con un pequeño desfase de arriba a abajo
  function timing(it, lay) {
    var lag = (it.cy / lay.H) * 0.45;
    return { edge: it.depth - 0.75 + lag, node: it.depth - 0.2 + lag };
  }
  // tiempo total de la animación, en las mismas unidades
  function totalT(lay) {
    return lay.depths + 0.8;
  }

  /*
   * opt: { T: tiempo de la animación (Infinity = completo), sel: id del paso elegido, hover: item,
   *        legend: true para dibujar la leyenda abajo (imagen del Word), bg: true para pintar el fondo,
   *        focus: FOCUS[...] para iluminar el camino donde fallaba la campaña,
   *        dim: 0..1 cuánto se atenúa el resto del árbol, pulse: 0..1 latido del brillo }
   */
  function draw(ctx, lay, opt) {
    opt = opt || {};
    var T = opt.T === undefined ? Infinity : opt.T;
    var focus = opt.focus || null,
      dim = focus ? (opt.dim === undefined ? 1 : opt.dim) : 0,
      pulse = opt.pulse === undefined ? 0.5 : opt.pulse;
    function onPath(id) {
      return !!focus && focus.path.indexOf(id) >= 0;
    }
    var H = lay.H + (opt.legend ? 54 : 0);
    ctx.clearRect(0, 0, lay.W, H);
    if (opt.bg) {
      ctx.fillStyle = '#0B0C0C';
      rr(ctx, 0, 0, lay.W, H, 22);
      ctx.fill();
      // puntitos de fondo, muy suaves
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      for (var gx = 20; gx < lay.W; gx += 32) for (var gy = 20; gy < H; gy += 32) ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.textBaseline = 'middle';

    // ramas
    lay.items.forEach(function (it) {
      if (!it.parent) return;
      var tm = timing(it, lay);
      var k = ease(clamp01((T - tm.edge) / 0.6));
      if (k <= 0) return;
      var p = it.parent,
        x0 = p.x + p.w,
        y0 = p.cy,
        x3 = it.x,
        y3 = it.cy,
        mx = (x0 + x3) / 2;
      var col = TYPES[it.type].color;
      // rama del camino donde fallaba: más gruesa y con brillo; el resto se atenúa
      var lit = !it.ref && onPath(it.id) && onPath(p.id);
      ctx.save();
      if (focus && !lit) ctx.globalAlpha = 1 - 0.65 * dim;
      ctx.strokeStyle = hexA(col, lit ? 1 : it.ref ? 0.45 : 0.75);
      ctx.lineWidth = it.ref ? 1.6 : lit ? 2.6 + 1.8 * dim : 2.6;
      if (lit && dim > 0) {
        ctx.shadowColor = hexA(col, 0.9);
        ctx.shadowBlur = (8 + 14 * pulse) * dim;
      }
      ctx.setLineDash(it.ref ? [5, 5] : []);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      var N = 28;
      for (var i = 1; i <= N; i++) {
        var t = (i / N) * k;
        ctx.lineTo(bez(x0, mx, mx, x3, t), bez(y0, y0, y3, y3, t));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // punto de salida en el paso de origen
      ctx.fillStyle = hexA(col, 0.9);
      ctx.beginPath();
      ctx.arc(x0, y0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // pasos
    lay.items.forEach(function (it) {
      var tm = timing(it, lay);
      var a = it.parent ? ease(clamp01((T - tm.node) / 0.35)) : ease(clamp01(T / 0.35));
      if (a <= 0) return;
      var col = TYPES[it.type].color;
      var s = 0.86 + 0.14 * a;
      var selected = opt.sel && it.id === opt.sel;
      var hovered = opt.hover === it;
      var lit = !it.ref && onPath(it.id);
      // fuera del camino iluminado, el paso se atenúa (salvo el elegido o el que está bajo el mouse)
      if (focus && !lit && !selected && !hovered) a *= 1 - 0.62 * dim;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(it.x, it.cy);
      ctx.scale(s, s);
      var x = 0,
        y = -it.h / 2;
      // etiqueta ámbar del paso donde fallaba
      var tagW = 0;
      if (focus && it.id === focus.fail && !it.ref && dim > 0) {
        ctx.font = '600 11px ' + FONT;
        tagW = ctx.measureText(focus.tag).width + 18;
        var ty = focus.tagPos === 'below' ? y + it.h + 6 : y - 25;
        ctx.save();
        ctx.globalAlpha = a * dim;
        rr(ctx, it.w - tagW, ty, tagW, 19, 9.5);
        ctx.fillStyle = 'rgba(242,194,48,' + (0.16 + 0.14 * pulse).toFixed(3) + ')';
        ctx.fill();
        ctx.strokeStyle = '#F2C230';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#F2C230';
        ctx.textAlign = 'left';
        ctx.fillText(focus.tag, it.w - tagW + 9, ty + 10);
        ctx.restore();
        if (focus.tagPos === 'below') tagW = 0; // abajo no le quita espacio a lo que dice el cliente
      }
      // lo que dice el cliente, encima del paso
      if (it.say) {
        ctx.font = '500 11.5px ' + FONT;
        ctx.fillStyle = lit && dim > 0 ? '#E9ECEA' : '#A3AAA6';
        ctx.textAlign = 'left';
        ctx.fillText(fit(ctx, it.say, tagW ? it.w - tagW - 10 : it.w + 40), x + 4, y - 8);
      }
      if (it.ref) {
        rr(ctx, x, y, it.w, it.h, it.h / 2);
        ctx.fillStyle = hexA(col, hovered || selected ? 0.16 : 0.06);
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = hexA(col, 0.8);
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '500 12px ' + FONT;
        ctx.fillStyle = col;
        ctx.fillText(fit(ctx, '↪ ' + it.title, it.w - 22), x + 11, 0);
      } else {
        if (selected) {
          ctx.shadowColor = hexA(col, 0.85);
          ctx.shadowBlur = 18;
        } else if (lit && dim > 0) {
          // los pasos del camino donde fallaba laten con un brillo suave
          ctx.shadowColor = hexA(col, 0.9);
          ctx.shadowBlur = (10 + 16 * pulse) * dim;
        }
        rr(ctx, x, y, it.w, it.h, 12);
        ctx.fillStyle = '#151717';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = hexA(col, selected ? 0.3 : hovered ? 0.22 : lit ? 0.14 + 0.12 * dim : 0.14);
        ctx.fill();
        ctx.strokeStyle = selected ? '#F2F4F3' : hexA(col, 0.95);
        ctx.lineWidth = selected ? 2.2 : lit ? 1.5 + 0.8 * dim : 1.5;
        ctx.stroke();
        // puntito del color del tipo
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x + 16, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '600 14px ' + FONT;
        ctx.fillStyle = '#F2F4F3';
        ctx.fillText(fit(ctx, it.title, it.w - 40), x + 29, 0.5);
      }
      ctx.restore();
    });

    if (opt.legend) {
      var lx = PAD_X,
        ly = lay.H + 26;
      ctx.font = '500 13px ' + FONT;
      ctx.textAlign = 'left';
      Object.keys(TYPES).forEach(function (k) {
        var tp = TYPES[k];
        ctx.fillStyle = tp.color;
        rr(ctx, lx, ly - 7, 14, 14, 4);
        ctx.fill();
        ctx.fillStyle = '#B9BDBB';
        ctx.fillText(tp.name, lx + 22, ly);
        lx += 22 + ctx.measureText(tp.name).width + 30;
      });
      ctx.fillStyle = '#7D8380';
      ctx.textAlign = 'right';
      ctx.fillText('↪ atajo a un paso que ya está en el guion', lay.W - PAD_X, ly);
      ctx.textAlign = 'left';
    }
  }

  // qué paso hay en (x, y) en coordenadas del árbol
  function hit(lay, x, y) {
    for (var i = lay.items.length - 1; i >= 0; i--) {
      var it = lay.items[i];
      if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) return it;
    }
    return null;
  }

  // el árbol completo como PNG (para el Word): devuelve { bytes, w, h }
  function png(scale) {
    var lay = layout();
    scale = scale || 2;
    var cv = document.createElement('canvas');
    var H = lay.H + 54;
    cv.width = lay.W * scale;
    cv.height = H * scale;
    var ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    draw(ctx, lay, { legend: true, bg: true });
    var b64 = cv.toDataURL('image/png').split(',')[1];
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes: bytes, w: cv.width, h: cv.height };
  }

  OD.Guion = {
    TYPES: TYPES,
    NODES: NODES,
    build: build,
    layout: layout,
    draw: draw,
    hit: hit,
    png: png,
    totalT: totalT
  };
})();
