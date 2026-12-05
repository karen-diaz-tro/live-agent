/*
 * Oficina Digital · la oficina recuerda tus decisiones
 * Cada sugerencia aplicada deja un objeto en la sala, en el momento en que se aplica:
 *   horario     → nota «Próxima: 2 p. m.» en el reloj de pared (el reloj marca la hora de la campaña)
 *   precio      → nota amarilla en la libreta del guion
 *   insistencia → nota rosa en la libreta del guion
 *   base        → caja «Base nueva» sobre el mesón del café
 *   linea       → el router pasa de parpadear en ámbar a verde fijo (antes destella en rojo con cada corte)
 *   recontacto  → día marcado en el calendario
 * Cada objeto lleva userData.sug: al tocarlo se abre su sugerencia.
 */
(function () {
  var T = window.THREE;
  var OD = window.OD;
  var FONT = 'Poppins, system-ui, sans-serif';

  function mat(color, o) {
    return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.8, metalness: 0, flatShading: true }, o || {}));
  }
  function box(parent, w, h, d, m, x, y, z) {
    var mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m && m.isMaterial ? m : mat(m));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function tex(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    return { c: c, ctx: c.getContext('2d'), tex: t };
  }
  function plane(parent, w, h, t, x, y, z) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t.tex, transparent: true }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  // texto en varias líneas, centrado
  function lines(c, arr, cx, y0, size, lh, color, weight) {
    c.fillStyle = color;
    c.font = (weight || 600) + ' ' + size + 'px ' + FONT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    arr.forEach(function (s, i) {
      c.fillText(s, cx, y0 + i * lh);
    });
  }
  // nota adhesiva: un cuadrado de color con texto
  function sticky(color, text) {
    var t = tex(160, 160);
    var c = t.ctx;
    c.fillStyle = color;
    c.fillRect(0, 0, 160, 160);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.fillRect(0, 0, 160, 20);
    lines(c, text, 80, 62, 26, 32, '#3A3420', 600);
    t.tex.needsUpdate = true;
    return t;
  }

  OD.buildDecisions = function (scene) {
    var D = { group: new T.Group(), pickables: [] };
    var g = D.group;
    scene.add(g);
    var items = {}; // id → { obj, pop, on }
    function track(id, obj) {
      obj.visible = false;
      obj.traverse(function (o) {
        if (o.isMesh) {
          o.userData.sug = id;
          D.pickables.push(o);
        }
      });
      items[id] = { obj: obj, pop: 0, on: false };
    }

    // ------------------------------------------------------------ reloj de pared (pared izquierda)
    var clockG = new T.Group();
    clockG.position.set(-4.96, 2.8, -1.0);
    clockG.rotation.y = Math.PI / 2;
    g.add(clockG);
    var rim = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.06, 32), mat('#2A2E2C'));
    rim.rotation.x = Math.PI / 2;
    clockG.add(rim);
    var face = tex(256, 256);
    var faceMesh = plane(clockG, 0.6, 0.6, face, 0, 0, 0.032);
    var lastMin = -1;
    function drawClock(hours) {
      var c = face.ctx,
        m = Math.round(hours * 60);
      if (m === lastMin) return;
      lastMin = m;
      c.clearRect(0, 0, 256, 256);
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(128, 128, 126, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#111312';
      for (var i = 0; i < 12; i++) {
        var a = (i / 12) * Math.PI * 2;
        c.beginPath();
        c.arc(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104, i % 3 ? 4 : 7, 0, Math.PI * 2);
        c.fill();
      }
      var h = Math.floor(m / 60),
        mm = m % 60;
      lines(c, [h < 12 ? 'a. m.' : 'p. m.'], 128, 176, 24, 0, '#8B8FA8', 500);
      function hand(ang, len, wdt, col) {
        c.strokeStyle = col;
        c.lineWidth = wdt;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(128, 128);
        c.lineTo(128 + Math.sin(ang) * len, 128 - Math.cos(ang) * len);
        c.stroke();
      }
      hand((((h % 12) + mm / 60) / 12) * Math.PI * 2, 58, 11, '#111312');
      hand((mm / 60) * Math.PI * 2, 88, 7, '#111312');
      c.fillStyle = '#E8A020';
      c.beginPath();
      c.arc(128, 128, 9, 0, Math.PI * 2);
      c.fill();
      face.tex.needsUpdate = true;
    }
    drawClock(9);
    faceMesh.userData.sug = 'horario';
    D.pickables.push(faceMesh);
    // nota «Próxima: 2 p. m.»
    var nextNote = new T.Group();
    nextNote.position.set(0.3, -0.3, 0.05);
    nextNote.rotation.z = -0.12;
    clockG.add(nextNote);
    plane(nextNote, 0.32, 0.32, sticky('#F8D55B', ['Próxima', 'campaña:', '2 p. m.']), 0, 0, 0);
    track('horario', nextNote);

    // ------------------------------------------------------------ calendario (pared izquierda)
    var calG = new T.Group();
    calG.position.set(-4.96, 2.55, -0.05);
    calG.rotation.y = Math.PI / 2;
    g.add(calG);
    box(calG, 0.56, 0.66, 0.03, '#FFFFFF', 0, 0, 0);
    var cal = tex(224, 264);
    var calMesh = plane(calG, 0.54, 0.64, cal, 0, 0, 0.017);
    calMesh.userData.sug = 'recontacto';
    D.pickables.push(calMesh);
    function drawCal(marked) {
      var c = cal.ctx;
      c.clearRect(0, 0, 224, 264);
      c.fillStyle = '#F27272';
      c.fillRect(0, 0, 224, 52);
      lines(c, ['DICIEMBRE'], 112, 28, 26, 0, '#FFFFFF', 600);
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 52, 224, 212);
      for (var d = 0; d < 31; d++) {
        var col = (d + 1) % 7,
          row = Math.floor((d + 1) / 7);
        var x = 20 + col * 30,
          y = 76 + row * 34;
        lines(c, [String(d + 1)], x + 6, y, 17, 0, d === 4 ? '#111312' : '#8B8FA8', d === 4 ? 600 : 500);
        if (marked && d === 4) {
          c.strokeStyle = '#169A50';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(x + 6, y, 15, 0, Math.PI * 2);
          c.stroke();
        }
      }
      if (marked) {
        c.fillStyle = '#169A50';
        rr(c, 14, 228, 196, 30, 10);
        c.fill();
        lines(c, ['Recontactar'], 112, 244, 19, 0, '#FFFFFF', 600);
      }
      cal.tex.needsUpdate = true;
    }
    drawCal(false);
    // el calendario siempre está; lo que se «aplica» es la marca
    var calMark = new T.Group();
    calG.add(calMark);
    track('recontacto', calMark);

    // ------------------------------------------------------------ libreta del guion (escritorio)
    var bookG = new T.Group();
    bookG.position.set(-0.18, 0.905, -1.07);
    bookG.rotation.y = -0.25;
    g.add(bookG);
    box(bookG, 0.52, 0.025, 0.38, '#1C1F1E', 0, 0, 0);
    var page = tex(256, 188);
    (function () {
      var c = page.ctx;
      c.fillStyle = '#FFFDF6';
      c.fillRect(0, 0, 256, 188);
      c.strokeStyle = '#C9D6F2';
      c.lineWidth = 2;
      for (var y = 52; y < 188; y += 22) {
        c.beginPath();
        c.moveTo(10, y);
        c.lineTo(246, y);
        c.stroke();
      }
      c.strokeStyle = '#D5DAD7';
      c.beginPath();
      c.moveTo(128, 0);
      c.lineTo(128, 188);
      c.stroke();
      lines(c, ['Guion'], 64, 28, 24, 0, '#1C1F1E', 600);
      page.tex.needsUpdate = true;
    })();
    var pageMesh = new T.Mesh(new T.PlaneGeometry(0.5, 0.36), new T.MeshBasicMaterial({ map: page.tex }));
    pageMesh.rotation.x = -Math.PI / 2;
    pageMesh.position.y = 0.014;
    bookG.add(pageMesh);
    function noteOnBook(id, color, text, x, z, rot) {
      var n = new T.Group();
      n.position.set(x, 0.017, z);
      n.rotation.set(-Math.PI / 2, 0, rot);
      bookG.add(n);
      plane(n, 0.2, 0.2, sticky(color, text), 0, 0, 0);
      track(id, n);
    }
    noteOnBook('precio', '#F8D55B', ['Beneficio', 'antes del', 'precio'], -0.12, 0.02, 0.15);
    noteOnBook('insistencia', '#F6A9C4', ['Ofrecer', 'una vez', 'y ya'], 0.13, 0.03, -0.12);

    // ------------------------------------------------------------ caja «Base nueva» (mesón del café)
    var baseG = new T.Group();
    baseG.position.set(-4.5, 0.96, -1.95);
    g.add(baseG);
    box(baseG, 0.42, 0.28, 0.3, '#D9A86C', 0, 0.14, 0);
    box(baseG, 0.44, 0.03, 0.32, '#C79457', 0, 0.29, 0);
    var lbl = tex(200, 120);
    (function () {
      var c = lbl.ctx;
      c.fillStyle = '#FFFFFF';
      rr(c, 0, 0, 200, 120, 14);
      c.fill();
      lines(c, ['Base', 'nueva'], 100, 40, 36, 40, '#169A50', 600);
      lbl.tex.needsUpdate = true;
    })();
    var lblMesh = plane(baseG, 0.3, 0.18, lbl, 0.212, 0.15, 0);
    lblMesh.rotation.y = Math.PI / 2;
    track('base', baseG);

    // ------------------------------------------------------------ router (escritorio)
    var routerG = new T.Group();
    routerG.position.set(0.12, 0.905, -1.5);
    routerG.rotation.y = -0.3;
    g.add(routerG);
    box(routerG, 0.3, 0.06, 0.2, '#2A2E2C', 0, 0.03, 0);
    [-0.1, 0.1].forEach(function (x) {
      var a = box(routerG, 0.02, 0.2, 0.02, '#2A2E2C', x, 0.15, -0.08);
      a.rotation.z = x * 1.5;
    });
    var ledMat = new T.MeshBasicMaterial({ color: 0xf2c230 });
    var led = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), ledMat);
    led.position.set(0.08, 0.062, 0.1);
    routerG.add(led);
    routerG.traverse(function (o) {
      if (o.isMesh) {
        o.userData.sug = 'linea';
        D.pickables.push(o);
      }
    });
    var lineFixed = false,
      cutFlash = 0,
      lastCut = 0;
    var C_AMBER = new T.Color(0xf2c230),
      C_RED = new T.Color(0xff5a5a),
      C_GREEN = new T.Color(0x2fd98c),
      C_OFF = new T.Color(0x5a5340);

    // ------------------------------------------------------------ API
    // ids: sugerencias aplicadas. Lo que entra hace un pequeño «pop».
    D.set = function (ids) {
      Object.keys(items).forEach(function (id) {
        var it = items[id],
          on = ids.indexOf(id) >= 0;
        if (on && !it.on) it.pop = 1;
        it.on = on;
        it.obj.visible = on;
        if (!on) it.obj.scale.setScalar(1);
      });
      if (items.recontacto) drawCal(ids.indexOf('recontacto') >= 0);
      lineFixed = ids.indexOf('linea') >= 0;
    };
    /*
     * hours: hora de la campaña (por ejemplo 9,5 = 9:30) para el reloj
     * cuts: llamadas cortadas hasta ahora (el router destella con cada una nueva)
     */
    D.update = function (t, dt, hours, cuts) {
      drawClock(hours);
      Object.keys(items).forEach(function (id) {
        var it = items[id];
        if (it.pop > 0) {
          it.pop = Math.max(0, it.pop - dt * 2.2);
          var k = 1 + Math.sin((1 - it.pop) * Math.PI) * 0.35;
          it.obj.scale.setScalar(it.pop > 0 ? k : 1);
        }
      });
      if (cuts > lastCut) cutFlash = 0.6;
      lastCut = cuts;
      cutFlash = Math.max(0, cutFlash - dt);
      if (lineFixed) ledMat.color.copy(C_GREEN);
      else if (cutFlash > 0) ledMat.color.copy(C_RED);
      else ledMat.color.copy(Math.sin(t * 5) > 0 ? C_AMBER : C_OFF);
    };
    return D;
  };
})();
