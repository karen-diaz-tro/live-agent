/*
 * Oficina Digital · dashboard
 * Se dibuja en un canvas 2D, en coordenadas lógicas de 1280 x 720, escaladas al tamaño real.
 * Hay dos versiones del mismo tablero:
 *  - view.mode = 'wall': la pantalla de la pared del 3D. Pocos datos y letra grande, para que se lea de lejos.
 *  - view.mode = 'zoom' (o nada): la vista ampliada, con todo el detalle.
 * view = { mode, stats, goal, title, live, statusText, prevSuccess, kpis, topMotive, hours,
 *          feed: [{ n, time, o, motive, fresh }], active, bot: { name, color, status, statusColor, sugs, applied } }
 */
(function () {
  var OD = window.OD;
  var FONT = 'Poppins, system-ui, sans-serif';
  var W = 1280,
    H = 720;

  // paleta Horizonts: negro y grafito, con el verde de la marca solo en lo importante
  var BG = '#0B0C0C',
    CARD = '#151717',
    CARD2 = '#202322',
    LINE = '#2A2E2C',
    INK = '#FFFFFF',
    INK2 = '#B9BDBB',
    INK3 = '#7D8380',
    MINT = '#2BE07A',
    LILAC = '#E9ECEA';
  // en la vista ampliada el tablero es translúcido: detrás se ve la oficina (y Lía trabajando)
  var GLASS = false;
  function bgFill() {
    return GLASS ? hexA(BG, 0.55) : BG;
  }

  // orden de los resultados: de lo mejor (aceptó) a lo que nunca llegó a una conversación
  var ORDER = ['success', 'callback', 'notInterested', 'notHolder', 'cut', 'voicemail', 'noAnswer'];
  var LABEL = {
    success: 'Aceptó',
    callback: 'Volver a llamar',
    notInterested: 'No interesado',
    notHolder: 'No es titular',
    cut: 'Cortada',
    voicemail: 'Buzón de voz',
    noAnswer: 'Sin respuesta'
  };
  var DETAIL = {
    success: 'Aceptó el plan',
    callback: 'Pidió que lo llamen después',
    notInterested: 'No le interesó',
    notHolder: 'Contestó otra persona',
    cut: 'La llamada se cortó',
    voicemail: 'Cayó en el buzón',
    noAnswer: 'Timbró sin respuesta'
  };

  // ------------------------------------------------------------------ ayudas de dibujo
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function font(c, weight, size) {
    c.font = weight + ' ' + size + 'px ' + FONT;
  }
  // achica la letra hasta que el texto quepa en maxW
  function fit(c, text, maxW, size, weight, min) {
    var s = size;
    font(c, weight, s);
    while (c.measureText(text).width > maxW && s > (min || 11)) {
      s -= 1;
      font(c, weight, s);
    }
    return s;
  }
  // recorta el texto con «…» si no cabe
  function clip(c, text, maxW) {
    if (c.measureText(text).width <= maxW) return text;
    while (text.length > 1 && c.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function text(c, t, x, y, color, weight, size, align) {
    c.fillStyle = color;
    font(c, weight, size);
    c.textAlign = align || 'left';
    c.fillText(t, x, y);
    c.textAlign = 'left';
  }
  function dot(c, x, y, r, color, glow) {
    c.save();
    if (glow) {
      c.shadowColor = color;
      c.shadowBlur = glow;
    }
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // píldora de color con texto; devuelve su ancho
  function pill(c, t, x, y, color, size, solid) {
    font(c, 600, size);
    var w = c.measureText(t).width + size * 1.6 + (solid ? 0 : size * 0.9);
    var h = size * 1.75;
    rr(c, x, y - h / 2, w, h, h / 2);
    c.fillStyle = solid ? color : hexA(color, 0.16);
    c.fill();
    if (!solid) dot(c, x + size * 0.85, y, size * 0.3, color);
    c.fillStyle = solid ? BG : color;
    c.fillText(t, x + size * (solid ? 0.8 : 1.4), y + 1);
    return w;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  // tarjeta; con notch, la esquina de arriba a la derecha queda «mordida» por un botón redondo
  function card(c, x, y, w, h, notch) {
    rr(c, x, y, w, h, 26);
    c.fillStyle = GLASS ? hexA(CARD, 0.86) : CARD;
    c.fill();
    c.strokeStyle = LINE;
    c.lineWidth = 1.5;
    c.stroke();
    if (notch) {
      // la mordida: se recorta la tarjeta y se rellena con el mismo fondo de afuera
      c.save();
      c.globalCompositeOperation = 'destination-out';
      dot(c, x + w - notch, y + notch, notch + 9, '#000');
      c.restore();
      dot(c, x + w - notch, y + notch, notch + 9, bgFill());
    }
  }
  function pct(a, b) {
    return b > 0 ? Math.round((a / b) * 100) : 0;
  }

  // ------------------------------------------------------------------ piezas del tablero
  function header(c, v, big) {
    c.textBaseline = 'middle';
    var size = big ? 38 : 32;
    var pillText = v.statusText || (v.live ? 'En vivo' : 'Terminada');
    font(c, 500, big ? 24 : 20);
    var pw = c.measureText(pillText).width + (big ? 60 : 52);
    var ph = big ? 48 : 42;
    var px = W - 32 - pw;
    fit(c, v.title, px - 60, size, 600, 20);
    c.fillStyle = INK;
    c.fillText(v.title, 34, 54);

    rr(c, px, 54 - ph / 2, pw, ph, ph / 2);
    c.fillStyle = v.live ? hexA(MINT, 0.14) : CARD2;
    c.fill();
    dot(c, px + (big ? 26 : 22), 54, big ? 8 : 7, v.live ? MINT : '#8B8FA8', v.live ? 12 : 0);
    text(c, pillText, px + (big ? 44 : 38), 55, v.live ? '#E3FBEC' : '#E9ECEA', 500, big ? 24 : 20);
  }

  // aceptaciones contra la meta: el número grande del tablero
  function hero(c, x, y, w, h, v, big) {
    var s = v.stats,
      goal = v.goal,
      reached = s.success >= goal,
      nr = big ? 40 : 34;
    card(c, x, y, w, h, nr);

    // botón de la esquina: el porcentaje de la meta
    dot(c, x + w - nr, y + nr, nr, MINT, 16);
    var p = Math.min(999, pct(s.success, goal));
    text(c, p + '%', x + w - nr, y + nr + 1, BG, 600, big ? 24 : 20, 'center');

    text(c, 'Aceptaciones', x + 30, y + (big ? 48 : 42), INK2, 500, big ? 28 : 22);
    if (reached) pill(c, '★ Meta cumplida', x + (big ? 222 : 182), y + (big ? 48 : 42), MINT, big ? 20 : 16, true);

    // número grande y la meta al lado
    var ny = y + (big ? 150 : 122);
    font(c, 600, big ? 132 : 104);
    var nw = c.measureText(String(s.success)).width;
    c.save();
    c.shadowColor = hexA(MINT, 0.55);
    c.shadowBlur = 24;
    c.fillStyle = INK;
    c.fillText(String(s.success), x + 28, ny);
    c.restore();
    text(c, '/ ' + goal, x + 40 + nw, ny + (big ? 24 : 18), INK3, 500, big ? 48 : 38);

    // barra de la meta, con la marca de la campaña anterior
    var bx = x + 30,
      bw = w - 60,
      bh = big ? 26 : 20,
      by = y + h - (big ? 82 : 66);
    rr(c, bx, by, bw, bh, bh / 2);
    c.fillStyle = CARD2;
    c.fill();
    var k = Math.min(1, s.success / goal);
    if (k > 0.005) {
      c.save();
      c.shadowColor = MINT;
      c.shadowBlur = 14;
      rr(c, bx, by, Math.max(bh, bw * k), bh, bh / 2);
      var gr = c.createLinearGradient(bx, 0, bx + bw, 0);
      gr.addColorStop(0, '#1FC468');
      gr.addColorStop(1, MINT);
      c.fillStyle = gr;
      c.fill();
      c.restore();
    }
    var hasPrev = v.prevSuccess !== null && v.prevSuccess !== undefined;
    if (hasPrev) {
      var pk = Math.min(1, v.prevSuccess / goal);
      var mx = bx + Math.max(6, bw * pk);
      c.fillStyle = LILAC;
      rr(c, mx - 2.5, by - 7, 5, bh + 14, 2.5);
      c.fill();
    }
    var ly = by + bh + (big ? 30 : 24);
    var left = reached ? '¡Superaste la meta!' : 'Faltan ' + (goal - s.success) + ' para la meta';
    text(c, left, bx, ly, INK2, 500, big ? 22 : 18);
    if (hasPrev) text(c, '▍Campaña anterior: ' + v.prevSuccess, bx + bw, ly, LILAC, 500, big ? 22 : 18, 'right');
  }

  // reparto de las llamadas ya resueltas por resultado
  function donut(c, x, y, w, h, v, big) {
    var s = v.stats,
      total = OD.CONFIG.totalCalls;
    card(c, x, y, w, h);
    text(c, 'Resultados', x + 28, y + (big ? 48 : 42), INK2, 500, big ? 28 : 22);

    var R = big ? 96 : 68,
      lw = big ? 26 : 20,
      cx = x + 28 + R + lw / 2,
      cy = y + h / 2 + (big ? 22 : 18);
    c.lineCap = 'round';
    c.lineWidth = lw;
    c.strokeStyle = CARD2;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.stroke();
    var a = -Math.PI / 2,
      resolved = 0,
      gap = 0.045;
    ORDER.forEach(function (key) {
      var n = s[key] || 0;
      resolved += n;
      if (!n) return;
      var da = (n / total) * Math.PI * 2;
      if (da > gap * 2.2) {
        c.strokeStyle = OD.CONFIG.colors[key];
        c.beginPath();
        c.arc(cx, cy, R, a + gap, a + da - gap);
        c.stroke();
      }
      a += da;
    });
    c.lineCap = 'butt';
    text(c, String(resolved), cx, cy - (big ? 8 : 6), INK, 600, big ? 50 : 40, 'center');
    text(c, 'de ' + total, cx, cy + (big ? 30 : 24), INK3, 500, big ? 20 : 16, 'center');

    // leyenda
    var lx = cx + R + lw / 2 + (big ? 36 : 26),
      rx = x + w - 28,
      top = y + (big ? 86 : 74),
      rowH = (y + h - (big ? 22 : 18) - top) / ORDER.length,
      fs = big ? 22 : 16;
    ORDER.forEach(function (key, i) {
      var ry = top + rowH * (i + 0.5);
      dot(c, lx + 6, ry, big ? 7 : 6, OD.CONFIG.colors[key]);
      font(c, 500, fs);
      c.fillStyle = INK2;
      c.fillText(clip(c, LABEL[key], rx - lx - 22 - (big ? 50 : 30)), lx + 22, ry + 1);
      text(c, String(s[key] || 0), rx, ry + 1, INK, 600, fs, 'right');
    });
  }

  // el empleado digital: estado, llamadas en curso y sugerencias
  function botCard(c, x, y, w, h, v) {
    var b = v.bot || {};
    card(c, x, y, w, h);
    var ax = x + 58,
      ay = y + 62,
      ar = 32;
    if (v.live) {
      c.save();
      c.strokeStyle = MINT;
      c.lineWidth = 3;
      c.shadowColor = MINT;
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(ax, ay, ar + 7, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    // carita del botcito
    dot(c, ax, ay, ar, b.color || '#EEF1EF');
    rr(c, ax - 21, ay - 12, 42, 24, 12);
    c.fillStyle = '#111312';
    c.fill();
    dot(c, ax - 9, ay, 4.5, MINT, 6);
    dot(c, ax + 9, ay, 4.5, MINT, 6);

    var tx = ax + ar + 20;
    fit(c, b.name || 'Empleado digital', x + w - tx - 20, 26, 600, 16);
    c.fillStyle = INK;
    c.fillText(b.name || 'Empleado digital', tx, ay - 14);
    dot(c, tx + 6, ay + 16, 6, b.statusColor || '#9A99B3');
    font(c, 500, 18);
    c.fillStyle = INK2;
    c.fillText(clip(c, b.status || '', x + w - tx - 40), tx + 20, ay + 17);

    var lead = v.live ? 'Revisa cada llamada en vivo' : 'Revisa cada llamada de la campaña';
    fit(c, lead, w - 48, 17, 500, 12);
    c.fillStyle = INK3;
    c.fillText(lead, x + 24, y + 128);

    // tres cifras, una por fila
    var items = [
      ['Llamadas en curso', v.active || 0, INK],
      ['Oportunidades de mejora', b.sugs || 0, b.sugs ? MINT : INK],
      ['Aplicadas', b.applied || 0, b.applied ? MINT : INK]
    ];
    var bx = x + 20,
      bw = w - 40,
      top = y + 146,
      rowH = (y + h - 18 - top) / items.length;
    rr(c, bx, top, bw, rowH * items.length, 18);
    c.fillStyle = CARD2;
    c.fill();
    items.forEach(function (it, i) {
      var ry = top + rowH * (i + 0.5);
      if (i > 0) {
        c.fillStyle = LINE;
        c.fillRect(bx + 14, top + rowH * i, bw - 28, 1);
      }
      font(c, 600, 22);
      var nw = c.measureText(String(it[1])).width;
      fit(c, it[0], bw - 32 - nw - 10, 17, 500, 11);
      c.fillStyle = INK2;
      c.fillText(it[0], bx + 16, ry + 1);
      text(c, String(it[1]), bx + bw - 16, ry + 1, it[2], 600, 22, 'right');
    });
  }

  // embudo: de las marcadas a las aceptadas
  function funnel(c, x, y, w, h, v) {
    var s = v.stats,
      C = OD.CONFIG.colors,
      total = OD.CONFIG.totalCalls;
    card(c, x, y, w, h);
    text(c, 'Embudo', x + 28, y + 42, INK2, 500, 22);
    var rows = [
      ['Marcadas', s.dialed, C.ringing, s.dialed ? pct(s.dialed, total) + '% de ' + total : null],
      ['Contestaron', s.answered, '#E9ECEA', s.decided ? pct(s.answered, s.decided) + '%' : null],
      ['Aceptaron', s.success, C.success, s.ended ? pct(s.success, s.ended) + '%' : null]
    ];
    var ry0 = y + 78,
      rowH = 56,
      bw = w - 56;
    rows.forEach(function (r, i) {
      var ry = ry0 + i * rowH;
      text(c, r[0], x + 28, ry, INK, 500, 18);
      var bx = x + 28,
        by = ry + 16,
        bh = 12;
      rr(c, bx, by, bw, bh, 6);
      c.fillStyle = CARD2;
      c.fill();
      var k = Math.min(1, r[1] / total);
      if (k > 0.003) {
        rr(c, bx, by, Math.max(bh, bw * k), bh, 6);
        c.fillStyle = r[2];
        c.fill();
      }
      font(c, 600, 18);
      var vw = c.measureText(String(r[1])).width;
      text(c, String(r[1]), x + w - 28, ry, INK, 600, 18, 'right');
      if (r[3]) {
        font(c, 600, 13);
        var pw = c.measureText(r[3]).width + 16;
        var px = x + w - 28 - vw - 10 - pw;
        rr(c, px, ry - 11, pw, 22, 11);
        c.fillStyle = hexA(r[2], 0.18);
        c.fill();
        c.fillStyle = r[2];
        c.fillText(r[3], px + 8, ry + 1);
      }
    });

    // dos datos sueltos abajo
    var kp = v.kpis || {},
      tm = v.topMotive;
    var mini = [
      ['Piden que los llamen', String(kp.pending || 0)],
      ['Motivo principal del «no»', tm && tm.n ? tm.name + ' · ' + tm.n : '—']
    ];
    var gx = 10,
      mw = (w - 56 - gx) / 2,
      mh = 64,
      my = y + h - mh - 22;
    mini.forEach(function (m, i) {
      var mx = x + 28 + i * (mw + gx);
      rr(c, mx, my, mw, mh, 16);
      c.fillStyle = CARD2;
      c.fill();
      fit(c, m[0], mw - 24, 14, 500, 10);
      c.fillStyle = INK3;
      c.fillText(m[0], mx + 14, my + 20);
      fit(c, m[1], mw - 24, 22, 600, 12);
      c.fillStyle = INK;
      c.fillText(m[1], mx + 14, my + 45);
    });
  }

  // lo que el empleado digital acaba de revisar, la última arriba
  function feed(c, x, y, w, h, v, maxRows, big) {
    card(c, x, y, w, h);
    var b = v.bot || {};
    var ts = big ? 28 : 22;
    text(c, 'Lo que revisó ' + (b.name || 'el empleado digital'), x + 28, y + (big ? 48 : 42), INK2, 500, ts);
    var done = v.stats.decided ? (v.stats.noAnswer || 0) + (v.stats.voicemail || 0) + (v.stats.ended || 0) : 0;
    text(c, done + ' revisadas', x + w - 28, y + (big ? 48 : 42), INK3, 500, big ? 22 : 17, 'right');

    // tabla, como un panel hundido dentro de la tarjeta
    var tx = x + 20,
      tw = w - 40,
      ty = y + (big ? 80 : 68),
      th = y + h - 20 - ty;
    rr(c, tx, ty, tw, th, 20);
    c.fillStyle = GLASS ? 'rgba(16,18,17,0.7)' : '#101211';
    c.fill();

    var fs = big ? 23 : 17,
      hs = big ? 18 : 14,
      cols = [0.04, 0.17, 0.31, 0.6].map(function (f) {
        return tx + tw * f;
      });
    var hy = ty + (big ? 30 : 24);
    ['Llamada', 'Hora', 'Resultado', 'Detalle'].forEach(function (t, i) {
      text(c, t, cols[i], hy, INK3, 500, hs);
    });

    var items = (v.feed || []).slice(0, maxRows);
    var top = hy + (big ? 22 : 18),
      rowH = (ty + th - 10 - top) / maxRows;
    if (!items.length) {
      text(c, 'Las llamadas aparecerán aquí cuando empiece la campaña.', tx + tw / 2, top + (ty + th - top) / 2 - 6, INK3, 500, fs, 'center');
      return;
    }
    items.forEach(function (it, i) {
      var ry = top + rowH * (i + 0.5);
      if (i > 0) {
        c.fillStyle = LINE;
        c.fillRect(tx + 18, top + rowH * i, tw - 36, 1);
      }
      if (it.fresh) {
        c.save();
        c.shadowColor = MINT;
        c.shadowBlur = 10;
        rr(c, tx + 6, ry - rowH * 0.32, 4, rowH * 0.64, 2);
        c.fillStyle = MINT;
        c.fill();
        c.restore();
      }
      var color = OD.CONFIG.colors[it.o] || INK2;
      text(c, 'n.º ' + it.n, cols[0], ry + 1, INK, 600, fs);
      text(c, it.time, cols[1], ry + 1, INK2, 500, fs);
      pill(c, LABEL[it.o] || it.o, cols[2], ry, color, big ? 19 : 14);
      font(c, 500, fs);
      c.fillStyle = INK2;
      c.fillText(clip(c, it.motive || DETAIL[it.o] || '', tx + tw - 20 - cols[3]), cols[3], ry + 1);
    });
  }

  // ------------------------------------------------------------------ tablero completo
  OD.drawDashboard = function (ctx, w, h, view) {
    var c = ctx;
    var wall = view.mode === 'wall';
    GLASS = !wall;
    c.save();
    c.scale(w / W, h / H);
    c.clearRect(0, 0, W, H);
    c.textBaseline = 'middle';

    rr(c, 0, 0, W, H, 32);
    c.fillStyle = bgFill();
    c.fill();
    // brillo verde muy suave en una esquina
    var g1 = c.createRadialGradient(W, 0, 10, W, 0, 520);
    g1.addColorStop(0, 'rgba(43,224,122,0.07)');
    g1.addColorStop(1, 'rgba(43,224,122,0)');
    c.fillStyle = g1;
    c.fillRect(0, 0, W, H);
    var g2 = c.createRadialGradient(0, H, 10, 0, H, 520);
    g2.addColorStop(0, 'rgba(255,255,255,0.03)');
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g2;
    c.fillRect(0, 0, W, H);

    header(c, view, wall);

    if (wall) {
      // pared: dos tarjetas grandes arriba y las últimas llamadas abajo
      hero(c, 32, 100, 600, 300, view, true);
      donut(c, 648, 100, 600, 300, view, true);
      feed(c, 32, 416, 1216, 272, view, 3, true);
    } else {
      // vista ampliada: bento con todo el detalle
      hero(c, 32, 96, 500, 250, view, false);
      donut(c, 548, 96, 420, 250, view, false);
      botCard(c, 984, 96, 264, 250, view);
      funnel(c, 32, 362, 400, 300, view);
      feed(c, 448, 362, 800, 300, view, 5, false);
      if (view.hours !== null && view.hours !== undefined) {
        var hrs = view.hours >= 10 ? Math.round(view.hours) : Math.round(view.hours * 10) / 10;
        text(c, 'Equivale a ' + String(hrs).replace('.', ',') + ' h de un agente humano', 36, 692, INK2, 500, 18);
      }
      text(c, 'Cifras de demostración', W - 36, 692, INK3, 500, 16, 'right');
    }

    c.restore();
  };
})();
