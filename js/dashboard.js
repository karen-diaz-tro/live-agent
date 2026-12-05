/*
 * Oficina Digital · dashboard
 * Se dibuja en un canvas 2D. Lo usa la pantalla de la pared y la vista ampliada.
 * view = { stats, goal, title, live, prevSuccess, kpis, prevKpis, hours }
 */
(function () {
  var OD = window.OD;
  var FONT = 'Fredoka, system-ui, sans-serif';

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  OD.drawDashboard = function (ctx, w, h, view) {
    var C = OD.CONFIG.colors;
    var s = view.stats;
    var goal = view.goal;
    ctx.save();
    ctx.scale(w / 1024, h / 576);
    ctx.clearRect(0, 0, 1024, 576);

    // fondo
    rr(ctx, 0, 0, 1024, 576, 28);
    ctx.fillStyle = '#17162A';
    ctx.fill();

    // encabezado
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 32px ' + FONT;
    ctx.fillText(view.title, 40, 52);
    var live = view.live;
    var pillText = view.statusText || (live ? 'En vivo' : 'Terminada');
    ctx.font = '500 22px ' + FONT;
    var pw = ctx.measureText(pillText).width + 52;
    rr(ctx, 984 - pw, 32, pw, 40, 20);
    ctx.fillStyle = '#24233B';
    ctx.fill();
    ctx.fillStyle = live ? '#2FD98C' : '#8B8FA8';
    ctx.beginPath();
    ctx.arc(984 - pw + 22, 52, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E8E7F8';
    ctx.fillText(pillText, 984 - pw + 38, 53);

    // meta
    var reached = s.success >= goal;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 28px ' + FONT;
    ctx.fillText((reached ? 'Meta cumplida: ' : 'Meta: ') + s.success + ' de ' + goal + ' aceptaciones', 40, 112);
    var bx = 40,
      by = 140,
      bw = 944,
      bh = 30;
    rr(ctx, bx, by, bw, bh, 15);
    ctx.fillStyle = '#2C2B45';
    ctx.fill();
    // campaña anterior (línea tenue)
    if (view.prevSuccess !== null && view.prevSuccess !== undefined) {
      var pk = Math.min(1, view.prevSuccess / goal);
      if (pk > 0.01) {
        rr(ctx, bx, by, Math.max(30, bw * pk), bh, 15);
        ctx.fillStyle = 'rgba(155,140,255,0.38)';
        ctx.fill();
      }
      ctx.fillStyle = '#B9B2F4';
      ctx.font = '500 20px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText('Campaña anterior: ' + view.prevSuccess, 984, 112);
      ctx.textAlign = 'left';
    }
    var k = Math.min(1, s.success / goal);
    if (k > 0.005) {
      rr(ctx, bx, by, Math.max(30, bw * k), bh, 15);
      ctx.fillStyle = reached ? '#5BF0B4' : C.success;
      ctx.fill();
    }

    // métricas
    var tiles = [
      ['Llamadas realizadas', s.dialed, C.ringing],
      ['Contestadas', s.answered, C.talking],
      ['No contestadas', s.noAnswer, C.noAnswer],
      ['Buzón de voz', s.voicemail, C.voicemail],
      ['No es titular', s.notHolder, C.answered],
      ['Llamadas cortadas', s.cut, C.answered],
      ['Éxito', s.success, C.success],
      ['Volver a llamar', s.callback, C.answered],
      ['No interesado', s.notInterested, C.answered]
    ];
    var tw = 204,
      th = 96,
      gx = 14,
      gy = 12,
      x0 = 40,
      y0 = 196;
    tiles.forEach(function (t, i) {
      var x = x0 + (i % 3) * (tw + gx);
      var y = y0 + Math.floor(i / 3) * (th + gy);
      rr(ctx, x, y, tw, th, 18);
      ctx.fillStyle = '#24233B';
      ctx.fill();
      if (t[0] === 'Éxito') {
        ctx.strokeStyle = C.success;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = t[2];
      ctx.beginPath();
      ctx.arc(x + 22, y + 28, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B7B6D6';
      var fs = 21;
      ctx.font = '500 ' + fs + 'px ' + FONT;
      while (ctx.measureText(t[0]).width > tw - 46 && fs > 13) {
        fs -= 1;
        ctx.font = '500 ' + fs + 'px ' + FONT;
      }
      ctx.fillText(t[0], x + 38, y + 29);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 42px ' + FONT;
      ctx.fillText(String(t[1]), x + 22, y + 68);
    });

    // impacto: métricas de operación (cifras de demostración)
    var kp = view.kpis,
      pk2 = view.prevKpis;
    if (kp) {
      var ix = 704,
        iw = 280;
      ctx.fillStyle = '#E8E7F8';
      ctx.font = '600 22px ' + FONT;
      ctx.fillText('Resumen', ix + 4, 207);
      // [nombre, valor, delta, mejor si sube?]
      var rows = [
        ['Contestaron', s.decided ? s.answered + ' de ' + s.decided : '—', null],
        ['Aceptaron, de los que contestaron', s.ended ? s.success + ' de ' + s.ended : '—', null],
        ['Piden que los llamen después', String(kp.pending), null],
        ['Motivo principal del «no»', view.topMotive && view.topMotive.n ? view.topMotive.name + ' · ' + view.topMotive.n : '—', null]
      ];
      rows.forEach(function (r, i) {
        var y = 222 + i * 70;
        rr(ctx, ix, y, iw, 64, 16);
        ctx.fillStyle = '#24233B';
        ctx.fill();
        ctx.fillStyle = '#B7B6D6';
        ctx.font = '500 18px ' + FONT;
        ctx.textAlign = 'left';
        ctx.fillText(r[0], ix + 16, y + 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 30px ' + FONT;
        ctx.fillText(r[1], ix + 16, y + 46);
        var d = r[2];
        if (d) {
          var v = Math.round(d[0]);
          if (v !== 0) {
            var txt = (v > 0 ? '+' : '−') + Math.abs(v) + d[1];
            var good = v * d[2] > 0;
            ctx.fillStyle = good ? '#5BF0B4' : '#FF8FA3';
            ctx.font = '600 20px ' + FONT;
            ctx.textAlign = 'right';
            ctx.fillText(txt, ix + iw - 14, y + 46);
            ctx.textAlign = 'left';
          }
        }
      });
    }

    // pie: horas que habría tomado a una persona
    if (view.hours !== null && view.hours !== undefined) {
      ctx.fillStyle = '#A9A8C9';
      ctx.font = '500 19px ' + FONT;
      var hrs = view.hours >= 10 ? Math.round(view.hours) : Math.round(view.hours * 10) / 10;
      ctx.fillText('Equivale a ' + String(hrs).replace('.', ',') + ' h de un agente humano  ·  cifras de demostración', 40, 545);
    }

    ctx.restore();
  };
})();
