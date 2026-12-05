/*
 * Oficina Digital · la oficina
 * Una habitación pequeña en 3D, de formas simples (low poly), vista en diagonal.
 * Todo se dibuja desde cero con formas básicas.
 *
 * Ejes: x hacia la derecha, z hacia la cámara, y hacia arriba.
 * Paredes: la del fondo (z = -4) y la izquierda (x = -5). Las otras dos quedan abiertas.
 */
(function () {
  var T = window.THREE;
  var OD = window.OD;
  var FONT = 'Poppins, system-ui, sans-serif';

  function stdMat(color, o) {
    return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.85, metalness: 0, flatShading: true }, o || {}));
  }
  function box(parent, w, h, d, color, x, y, z, o) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), color && color.isMaterial ? color : stdMat(color, o));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(parent, rt, rb, h, color, x, y, z, seg, o) {
    var m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 14), color && color.isMaterial ? color : stdMat(color, o));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function sph(parent, r, color, x, y, z, sx, sy, sz) {
    var m = new T.Mesh(new T.SphereGeometry(r, 18, 14), stdMat(color));
    m.position.set(x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function canvasTex(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var tex = new T.CanvasTexture(c);
    tex.anisotropy = 4;
    return { canvas: c, ctx: c.getContext('2d'), tex: tex };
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
  function fitText(c, text, maxW, size, weight) {
    c.font = weight + ' ' + size + 'px ' + FONT;
    while (c.measureText(text).width > maxW && size > 12) {
      size -= 2;
      c.font = weight + ' ' + size + 'px ' + FONT;
    }
    return size;
  }
  // alfombra a cuadros (cols x rows), en tonos grafito
  function checkerMat(cols, rows) {
    var w = cols * 32,
      h = rows * 32;
    var t = canvasTex(w, h);
    for (var i = 0; i < cols; i++)
      for (var j = 0; j < rows; j++) {
        t.ctx.fillStyle = (i + j) % 2 ? '#2E3330' : '#363C39';
        t.ctx.fillRect(i * 32, j * 32, 32, 32);
      }
    t.tex.needsUpdate = true;
    return stdMat('#FFFFFF', { map: t.tex });
  }
  function lerpHex(a, b, k) {
    var ca = new T.Color(a),
      cb = new T.Color(b);
    return '#' + ca.lerp(cb, k).getHexString();
  }

  OD.buildOffice = function (scene) {
    var O = { group: new T.Group() };
    var g = O.group;
    scene.add(g);

    // ------------------------------------------------------------ luces
    O.hemi = new T.HemisphereLight(0xf4f6f5, 0x505653, 1);
    g.add(O.hemi);
    O.sun = new T.DirectionalLight(0xfff3dc, 0.9);
    O.sun.position.set(8, 11, 8);
    O.sun.castShadow = true;
    O.sun.shadow.mapSize.set(2048, 2048);
    O.sun.shadow.camera.left = -11;
    O.sun.shadow.camera.right = 11;
    O.sun.shadow.camera.top = 11;
    O.sun.shadow.camera.bottom = -11;
    O.sun.shadow.camera.near = 1;
    O.sun.shadow.camera.far = 30;
    O.sun.shadow.bias = -0.0006;
    g.add(O.sun);
    O.lampLight = new T.PointLight(0xffc27a, 0, 8, 2);
    O.lampLight.position.set(5.3, 1.0, -3.4);
    g.add(O.lampLight);

    // ------------------------------------------------------------ piso y paredes
    var floorTex = canvasTex(256, 256);
    (function () {
      var c = floorTex.ctx;
      c.fillStyle = '#4C524F';
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 3;
      c.strokeRect(1.5, 1.5, 253, 253);
      floorTex.tex.wrapS = floorTex.tex.wrapT = T.RepeatWrapping;
      floorTex.tex.repeat.set(6.5, 4.5);
      floorTex.tex.needsUpdate = true;
    })();
    // sala de 13 x 9: x de -5 a 8, z de -4 a 5
    var floor = new T.Mesh(new T.BoxGeometry(13, 0.3, 9), new T.MeshStandardMaterial({ map: floorTex.tex, roughness: 0.9 }));
    floor.position.set(1.5, -0.15, 0.5);
    floor.receiveShadow = true;
    g.add(floor);
    box(g, 13.5, 0.3, 9.5, '#1A1D1C', 1.5, -0.45, 0.5);

    box(g, 13.5, 4.3, 0.25, '#1E2220', 1.5, 2.15, -4.125);
    box(g, 0.25, 4.3, 9.5, '#2C312E', -5.125, 2.15, 0.5);
    box(g, 13.5, 0.08, 0.3, '#141716', 1.5, 4.34, -4.125);
    box(g, 0.3, 0.08, 9.5, '#141716', -5.125, 4.34, 0.5);
    box(g, 13, 0.18, 0.06, '#0F1110', 1.5, 0.09, -3.97);
    box(g, 0.06, 0.18, 9, '#1A1D1C', -4.97, 0.09, 0.5);

    // alfombra bajo el escritorio y la silla (no llega a los tubos)
    box(g, 3.5, 0.03, 2.9, checkerMat(7, 6), -0.85, 0.015, -1.65);
    // otra en el rincón del gato
    box(g, 2.6, 0.02, 2.0, checkerMat(6, 5), 5.6, 0.01, 2.05);

    // ------------------------------------------------------------ ventana (día y noche)
    var sky = canvasTex(160, 150);
    var stars = [];
    for (var s = 0; s < 14; s++) stars.push([10 + ((s * 37) % 140), 8 + ((s * 53) % 80), 1 + (s % 3) * 0.6]);
    function drawSky(day) {
      var c = sky.ctx;
      var gr = c.createLinearGradient(0, 0, 0, 150);
      gr.addColorStop(0, lerpHex('#1A2147', '#7EC8F5', day));
      gr.addColorStop(1, lerpHex('#34406F', '#EAF7FF', day));
      c.fillStyle = gr;
      c.fillRect(0, 0, 160, 150);
      if (day < 0.5) {
        c.fillStyle = 'rgba(255,255,255,' + (0.9 - day * 1.6).toFixed(2) + ')';
        stars.forEach(function (st) {
          c.beginPath();
          c.arc(st[0], st[1], st[2], 0, Math.PI * 2);
          c.fill();
        });
      }
      var sx = 120 - day * 70,
        sy = 110 - day * 62;
      c.fillStyle = lerpHex('#E8ECFF', '#FFE27A', day);
      c.beginPath();
      c.arc(sx, sy, 17, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,' + (0.15 + day * 0.2).toFixed(2) + ')';
      c.beginPath();
      c.arc(sx, sy, 26, 0, Math.PI * 2);
      c.fill();
      sky.tex.needsUpdate = true;
    }
    drawSky(0.12);
    var winG = new T.Group();
    winG.position.set(6.7, 2.55, -3.95);
    g.add(winG);
    box(winG, 1.95, 1.85, 0.1, '#FFFFFF', 0, 0, 0);
    var skyMesh = new T.Mesh(new T.PlaneGeometry(1.65, 1.55), new T.MeshBasicMaterial({ map: sky.tex }));
    skyMesh.position.z = 0.056;
    winG.add(skyMesh);
    box(winG, 1.7, 0.05, 0.05, '#FFFFFF', 0, 0, 0.07);
    box(winG, 0.05, 1.6, 0.05, '#FFFFFF', 0, 0, 0.07);
    box(winG, 2.15, 0.08, 0.28, '#FFFFFF', 0, -0.96, 0.1);

    // ------------------------------------------------------------ logo de la empresa (pared)
    var logo = canvasTex(512, 288);
    var logoG = new T.Group();
    logoG.position.set(-3.5, 2.55, -3.95);
    g.add(logoG);
    box(logoG, 2.0, 1.18, 0.08, '#FFFFFF', 0, 0, 0);
    var logoMesh = new T.Mesh(new T.PlaneGeometry(1.86, 1.04), new T.MeshBasicMaterial({ map: logo.tex }));
    logoMesh.position.z = 0.045;
    logoG.add(logoMesh);

    // ------------------------------------------------------------ dashboard (pared)
    O.dash = canvasTex(1536, 864); // más resolución que la pantalla, para que el texto se lea nítido en 3D
    var dashG = new T.Group();
    dashG.position.set(1.0, 2.45, -3.95); // centrado sobre el escritorio y los tubos
    g.add(dashG);
    box(dashG, 4.3, 2.5, 0.1, '#0E100F', 0, 0, 0);
    O.dashMesh = new T.Mesh(new T.PlaneGeometry(4.0, 2.25), new T.MeshBasicMaterial({ map: O.dash.tex }));
    O.dashMesh.position.z = 0.056;
    dashG.add(O.dashMesh);

    // ------------------------------------------------------------ puerta (pared izquierda)
    var doorSign = canvasTex(512, 160);
    var doorG = new T.Group();
    doorG.position.set(-4.95, 0, 1.2);
    g.add(doorG);
    // puerta grafito con marco oscuro y manilla metálica, a juego con la sala
    box(doorG, 0.1, 2.4, 1.25, '#111312', 0, 1.2, 0);
    box(doorG, 0.14, 2.2, 1.0, '#2A2E2C', 0.01, 1.1, 0);
    box(doorG, 0.15, 0.9, 0.7, '#252927', 0.012, 1.55, 0); // panel superior
    box(doorG, 0.15, 0.62, 0.7, '#252927', 0.012, 0.5, 0); // panel inferior
    box(doorG, 0.1, 0.03, 0.18, '#C9CECB', 0.11, 1.1, 0.33, { roughness: 0.3, metalness: 0.45 });
    sph(doorG, 0.04, '#C9CECB', 0.15, 1.1, 0.4);
    var signMesh = new T.Mesh(new T.PlaneGeometry(1.3, 0.4), new T.MeshBasicMaterial({ map: doorSign.tex }));
    signMesh.position.set(0.1, 2.7, 0);
    signMesh.rotation.y = Math.PI / 2;
    doorG.add(signMesh);

    // ------------------------------------------------------------ escritorio y silla
    var wood = '#CE9D70';
    // escritorio de 2,4 de ancho: de x = -2,05 a 0,35
    box(g, 2.4, 0.1, 1.1, '#1C1F1E', -0.85, 0.85, -1.2);
    [
      [-1.95, -1.65],
      [-1.95, -0.75],
      [0.25, -1.65],
      [0.25, -0.75]
    ].forEach(function (p) {
      box(g, 0.08, 0.8, 0.08, '#121413', p[0], 0.4, p[1]);
    });
    box(g, 0.6, 0.62, 0.95, '#262A28', -0.08, 0.5, -1.2);
    // chair
    var chairC = '#3A403D';
    box(g, 0.72, 0.1, 0.72, chairC, -1.4, 0.46, -2.4);
    box(g, 0.72, 0.9, 0.1, chairC, -1.4, 0.95, -2.8);
    cyl(g, 0.06, 0.06, 0.4, '#3A3F3D', -1.4, 0.24, -2.4, 10);
    cyl(g, 0.36, 0.36, 0.05, '#3A3F3D', -1.4, 0.03, -2.4, 14);

    // mini tablet (400 lucecitas): apoyada de lado, frente al botcito, sin taparlo
    var COLS = 25,
      ROWS = 16,
      GAP = 0.03,
      SZ = 0.024;
    var boardPivot = new T.Group();
    boardPivot.position.set(-1.4, 0.9, -0.95);
    boardPivot.rotation.x = -1.15;
    g.add(boardPivot);
    var TW = COLS * GAP + 0.1,
      TH = ROWS * GAP + 0.1;
    box(boardPivot, TW, TH, 0.035, '#2A2E2C', 0, TH / 2, 0); // marco grafito
    box(boardPivot, TW - 0.04, TH - 0.04, 0.02, '#0E100F', 0, TH / 2, 0.012);
    var lightMesh = new T.InstancedMesh(new T.BoxGeometry(SZ, SZ, 0.012), new T.MeshBasicMaterial({ color: 0xffffff }), COLS * ROWS);
    var m4 = new T.Matrix4();
    var col = new T.Color(0x1f2321);
    for (var i = 0; i < COLS * ROWS; i++) {
      var cx = (i % COLS) - (COLS - 1) / 2;
      var cy = ROWS - 1 - Math.floor(i / COLS);
      m4.makeTranslation(cx * GAP, 0.05 + cy * GAP + GAP / 2, 0.026);
      lightMesh.setMatrixAt(i, m4);
      lightMesh.setColorAt(i, col);
    }
    lightMesh.instanceMatrix.needsUpdate = true;
    boardPivot.add(lightMesh);
    box(g, 0.5, 0.05, 0.05, '#3A3F3D', -1.4, 0.93, -1.42); // soporte trasero de la tablet

    var lightKey = new Int32Array(COLS * ROWS).fill(-1);
    var tmp = new T.Color();
    O.board = {
      mesh: lightMesh,
      pivot: boardPivot,
      cols: COLS,
      rows: ROWS,
      count: COLS * ROWS,
      // i: lucecita, hex: color, k: brillo 0..1
      set: function (i, hex, k) {
        var key = (hex << 4) ^ Math.round(k * 12);
        if (lightKey[i] === key) return;
        lightKey[i] = key;
        tmp.setHex(hex).multiplyScalar(k);
        lightMesh.setColorAt(i, tmp);
        O.board._dirty = true;
      },
      flush: function () {
        if (O.board._dirty) {
          lightMesh.instanceColor.needsUpdate = true;
          O.board._dirty = false;
        }
      },
      reset: function () {
        lightKey.fill(-1);
        for (var j = 0; j < COLS * ROWS; j++) lightMesh.setColorAt(j, col);
        lightMesh.instanceColor.needsUpdate = true;
      }
    };

    // plaquita con el nombre del empleado digital
    var plaque = canvasTex(360, 100);
    var plaqueG = new T.Group();
    plaqueG.position.set(-0.5, 0.9, -0.75);
    plaqueG.rotation.x = -0.35;
    g.add(plaqueG);
    box(plaqueG, 1.0, 0.26, 0.05, '#FFFFFF', 0, 0.13, 0);
    var plaqueMesh = new T.Mesh(new T.PlaneGeometry(0.94, 0.22), new T.MeshBasicMaterial({ map: plaque.tex }));
    plaqueMesh.position.set(0, 0.13, 0.027);
    plaqueG.add(plaqueMesh);

    // vaso de café sobre el escritorio (aparece después del descanso)
    O.deskCup = new T.Group();
    var dcBody = new T.Mesh(new T.CylinderGeometry(0.15, 0.12, 0.26, 14), stdMat('#FFFFFF'));
    var dcSleeve = new T.Mesh(new T.CylinderGeometry(0.152, 0.132, 0.1, 14), stdMat('#C98B5A'));
    dcSleeve.position.y = -0.02;
    O.deskCup.add(dcBody);
    O.deskCup.add(dcSleeve);
    O.deskCup.scale.set(0.8, 0.8, 0.8);
    O.deskCup.position.set(-0.75, 1.0, -1.5);
    O.deskCup.visible = false;
    g.add(O.deskCup);

    // ------------------------------------------------------------ cafetería
    box(g, 1.0, 0.9, 1.9, '#E9ECEA', -4.5, 0.45, -2.6);
    box(g, 1.06, 0.06, 1.96, '#3A3F3D', -4.5, 0.93, -2.6);
    // cafetera espresso: cuerpo de acero, grupo con portafiltro, bandeja, vaporizador,
    // manómetro, tolva de granos y una tacita. Mira hacia la sala (+x).
    (function () {
      var cm = new T.Group();
      cm.position.set(-4.62, 0.96, -3.0);
      g.add(cm);
      var steel = stdMat('#C9CECB', { roughness: 0.32, metalness: 0.45, flatShading: false });
      var steelDark = stdMat('#8C9390', { roughness: 0.4, metalness: 0.4, flatShading: false });
      var black = stdMat('#151717', { roughness: 0.55, flatShading: false });
      // base y bandeja de goteo con rejilla
      box(cm, 0.4, 0.05, 0.44, black, 0.02, 0.025, 0);
      box(cm, 0.2, 0.012, 0.36, steelDark, 0.1, 0.056, 0);
      for (var gi = -3; gi <= 3; gi++) box(cm, 0.2, 0.004, 0.008, black, 0.1, 0.063, gi * 0.045);
      // cuerpo (atrás) y cabezal (arriba, sale hacia adelante)
      box(cm, 0.2, 0.42, 0.44, steel, -0.08, 0.26, 0);
      box(cm, 0.38, 0.12, 0.44, steel, 0.01, 0.53, 0);
      box(cm, 0.39, 0.012, 0.45, black, 0.01, 0.594, 0); // tapa superior
      // panel frontal del cabezal: pantalla con botones verdes y manómetro
      box(cm, 0.006, 0.07, 0.16, black, 0.203, 0.53, 0.07);
      [0.03, 0.07, 0.11].forEach(function (z) {
        box(cm, 0.008, 0.022, 0.022, '#2BE07A', 0.207, 0.53, z, { emissive: 0x2be07a, emissiveIntensity: 0.8 });
      });
      var gauge = cyl(cm, 0.038, 0.038, 0.012, '#F4F6F5', 0.205, 0.53, -0.11, 20, { flatShading: false, roughness: 0.3 });
      gauge.rotation.z = Math.PI / 2;
      var rim = cyl(cm, 0.044, 0.044, 0.008, steelDark, 0.2, 0.53, -0.11, 20);
      rim.rotation.z = Math.PI / 2;
      var needle = box(cm, 0.004, 0.03, 0.004, '#E5484D', 0.213, 0.535, -0.105);
      needle.rotation.x = 0.7;
      // grupo, portafiltro y su mango
      cyl(cm, 0.05, 0.055, 0.05, steelDark, 0.09, 0.445, 0, 20, { flatShading: false });
      cyl(cm, 0.055, 0.05, 0.035, black, 0.09, 0.405, 0, 20);
      var handle = box(cm, 0.17, 0.028, 0.034, black, 0.2, 0.4, 0);
      handle.rotation.z = -0.08;
      // tacita de espresso bajo el grupo
      cyl(cm, 0.032, 0.026, 0.05, '#FFFFFF', 0.09, 0.087, 0, 16, { flatShading: false, roughness: 0.4 });
      cyl(cm, 0.03, 0.03, 0.004, '#4A2C1A', 0.09, 0.11, 0, 16);
      // vaporizador
      var wand = cyl(cm, 0.007, 0.007, 0.22, steel, 0.14, 0.33, 0.17, 8);
      wand.rotation.z = 0.25;
      cyl(cm, 0.018, 0.018, 0.03, black, 0.11, 0.45, 0.17, 10);
      // tolva de granos: vidrio con café adentro
      cyl(cm, 0.07, 0.05, 0.13, '#5A3520', -0.08, 0.66, 0.1, 16, { flatShading: false });
      cyl(cm, 0.085, 0.06, 0.18, new T.MeshStandardMaterial({ color: 0xeef3f0, transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false }), -0.08, 0.69, 0.1, 16);
      cyl(cm, 0.088, 0.088, 0.02, black, -0.08, 0.79, 0.1, 16);
      // tazas apiladas sobre la tapa (se calientan ahí)
      cyl(cm, 0.032, 0.026, 0.05, '#FFFFFF', 0.0, 0.625, -0.13, 14);
      cyl(cm, 0.032, 0.026, 0.05, '#FFFFFF', 0.07, 0.625, -0.13, 14);
    })();
    var mug = cyl(g, 0.09, 0.08, 0.14, '#2BE07A', -4.35, 1.03, -2.2, 12);
    mug.rotation.y = 0.3;
    // estante pequeño
    box(g, 0.12, 0.05, 1.2, '#CE9D70', -4.93, 2.0, -2.6);
    cyl(g, 0.08, 0.07, 0.13, '#FFFFFF', -4.88, 2.1, -2.9, 10);
    cyl(g, 0.08, 0.07, 0.13, '#2BE07A', -4.88, 2.1, -2.55, 10);
    cyl(g, 0.08, 0.07, 0.13, '#F8D55B', -4.88, 2.1, -2.2, 10);

    // ------------------------------------------------------------ mini gym
    box(g, 1.15, 0.05, 2.2, '#1F2D27', -3.2, 0.03, 2.4);
    var db = new T.Group();
    db.position.set(-3.0, 0.13, 2.0);
    cyl(db, 0.03, 0.03, 0.34, '#3A3F3D', 0, 0, 0, 8).rotation.z = Math.PI / 2;
    [-0.17, 0.17].forEach(function (x) {
      var d = cyl(db, 0.1, 0.1, 0.08, '#3A3F3D', x, 0, 0, 10);
      d.rotation.z = Math.PI / 2;
    });
    g.add(db);
    O.dumbbells = db;
    sph(g, 0.34, '#2BE07A', -4.2, 0.34, 3.1);
    sph(g, 0.14, '#4A504D', -2.6, 0.17, 3.0, 1, 0.9, 1);

    // ------------------------------------------------------------ cama y lámpara
    box(g, 1.75, 0.3, 2.45, '#2F3432', 6.7, 0.15, -2.78);
    box(g, 1.62, 0.22, 2.3, '#E4E7E5', 6.7, 0.41, -2.78);
    box(g, 1.85, 0.95, 0.1, '#2F3432', 6.7, 0.78, -3.97);
    box(g, 0.95, 0.14, 0.58, '#FFFFFF', 6.7, 0.59, -3.05);
    box(g, 0.56, 0.56, 0.5, '#CE9D70', 5.3, 0.28, -3.7);
    cyl(g, 0.12, 0.12, 0.04, '#3A3F3D', 5.3, 0.58, -3.7, 12);
    cyl(g, 0.025, 0.025, 0.3, '#3A3F3D', 5.3, 0.75, -3.7, 8);
    O.lampShadeMat = new T.MeshStandardMaterial({ color: 0xffe6b8, emissive: 0xffc27a, emissiveIntensity: 0.05, roughness: 0.6, flatShading: true });
    var shade = cyl(g, 0.13, 0.22, 0.26, O.lampShadeMat, 5.3, 1.0, -3.7, 14);
    shade.castShadow = false;

    // ------------------------------------------------------------ planta
    cyl(g, 0.3, 0.22, 0.42, '#E58F6B', 7.4, 0.21, 0.2, 12);
    var plantG = new T.Group();
    plantG.position.set(7.4, 0.42, 0.2);
    g.add(plantG);
    for (var l = 0; l < 7; l++) {
      var a = (l / 7) * Math.PI * 2;
      var leaf = new T.Mesh(new T.ConeGeometry(0.1, 0.85, 6), stdMat(l % 2 ? '#4CBF8A' : '#38A877'));
      leaf.position.set(Math.cos(a) * 0.12, 0.38, Math.sin(a) * 0.12);
      leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      leaf.castShadow = true;
      plantG.add(leaf);
    }
    var perk = 0;
    O.plantPerk = function () {
      perk = 1;
    };

    // ------------------------------------------------------------ gato y su plato
    var cat = new T.Group();
    var REST = { x: 6.3, z: 1.6, ry: -0.6 };
    // cojín del gato: marca su rincón
    cyl(g, 0.6, 0.6, 0.06, '#F6C9A0', REST.x, 0.03, REST.z, 20);
    var EAT = { x: 5.95, z: 2.0, ry: -Math.PI / 2 };
    cat.position.set(REST.x, 0, REST.z);
    cat.rotation.y = REST.ry;
    g.add(cat);
    var catBody = sph(cat, 0.36, '#F0A25C', 0, 0.28, 0, 0.8, 0.7, 1.3);
    var headG = new T.Group();
    headG.position.set(0, 0.42, 0.42);
    cat.add(headG);
    sph(headG, 0.22, '#F0A25C', 0, 0, 0);
    [-1, 1].forEach(function (s) {
      var ear = new T.Mesh(new T.ConeGeometry(0.07, 0.14, 4), stdMat('#E08C45'));
      ear.position.set(s * 0.13, 0.22, 0);
      headG.add(ear);
      var eye = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), stdMat('#111312'));
      eye.position.set(s * 0.09, 0.03, 0.19);
      headG.add(eye);
    });
    var tail = new T.Mesh(new T.TorusGeometry(0.2, 0.05, 6, 12, Math.PI * 1.1), stdMat('#E08C45'));
    tail.position.set(0.0, 0.3, -0.45);
    tail.rotation.y = Math.PI / 2;
    cat.add(tail);
    // patitas
    var legs = [];
    [
      [-0.14, 0.3],
      [0.14, 0.3],
      [-0.14, -0.28],
      [0.14, -0.28]
    ].forEach(function (p) {
      var lg = new T.Mesh(new T.BoxGeometry(0.09, 0.2, 0.09), stdMat('#E08C45'));
      lg.position.set(p[0], 0.1, p[1]);
      cat.add(lg);
      legs.push(lg);
    });
    cyl(g, 0.2, 0.16, 0.07, '#2BE07A', 5.45, 0.04, 2.0, 14);
    // croquetas en el plato
    var kibble = new T.Group();
    kibble.position.set(5.45, 0.08, 2.0);
    for (var kq = 0; kq < 9; kq++) {
      var ka = kq * 2.4;
      var kb = new T.Mesh(new T.SphereGeometry(0.045, 6, 5), stdMat('#9A5B33'));
      kb.position.set(Math.cos(ka) * 0.09 * (kq % 3 ? 1 : 0.4), (kq % 3) * 0.03, Math.sin(ka) * 0.09 * (kq % 3 ? 1 : 0.4));
      kibble.add(kb);
    }
    kibble.visible = false;
    g.add(kibble);
    O.kibble = function (k) {
      kibble.visible = k > 0.02;
      kibble.scale.setScalar(Math.max(k, 0.01));
    };
    // bolsa de comida (en el piso, junto al plato)
    var foodBag = new T.Group();
    foodBag.position.set(4.55, 0.0, 2.75);
    box(foodBag, 0.34, 0.5, 0.22, '#E86F5A', 0, 0.25, 0);
    box(foodBag, 0.26, 0.16, 0.01, '#FFFFFF', 0, 0.26, 0.115);
    g.add(foodBag);
    O.foodBag = foodBag;

    // estado del gato: 'rest' (dormido en su cojín), 'eat' (comiendo en el plato) o
    // 'watch' (curioso: mirando las bolitas de un tubo)
    var catMode = 'rest',
      catT = 0,
      catMoving = false;
    var WATCH = { x: 0, z: 0, ry: Math.PI }; // mira hacia los tubos (hacia el fondo de la sala)
    var watchLeft = 0, // segundos de curiosidad que le quedan; al acabarse vuelve a su cojín
      swipeT = 0;
    O.catGo = function (mode) {
      catMode = mode;
    };
    // se acerca a mirar un tubo (x, z: dónde sentarse). Si está comiendo, la comida gana.
    O.catWatch = function (x, z) {
      if (catMode === 'eat') return;
      catMode = 'watch';
      WATCH.x = x;
      WATCH.z = z;
      watchLeft = 9;
    };
    O.catMode = function () {
      return catMode;
    };
    // cabeza del gato en la sala (para que le salgan corazones)
    O.catHead = function (out) {
      return headG.getWorldPosition(out);
    };
    function angLerp(a0, a1, k) {
      var d = ((a1 - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return a0 + d * k;
    }

    // corazoncitos
    var heartTex = canvasTex(64, 64);
    (function () {
      var c = heartTex.ctx;
      c.fillStyle = '#F2628A';
      c.beginPath();
      c.moveTo(32, 54);
      c.bezierCurveTo(2, 34, 8, 8, 32, 22);
      c.bezierCurveTo(56, 8, 62, 34, 32, 54);
      c.fill();
      heartTex.tex.needsUpdate = true;
    })();
    var hearts = [];
    for (var h = 0; h < 6; h++) {
      var hs = new T.Sprite(new T.SpriteMaterial({ map: heartTex.tex, transparent: true, depthWrite: false }));
      hs.visible = false;
      hs.userData = { life: 0 };
      g.add(hs);
      hearts.push(hs);
    }
    var heartIdx = 0;
    O.hearts = function (x, y, z) {
      var hs = hearts[heartIdx++ % hearts.length];
      hs.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.2);
      hs.userData.life = 1;
      hs.visible = true;
    };

    // gotas de agua (regadera)
    var drops = [];
    var dropMat = new T.MeshBasicMaterial({ color: 0x7EC8F5 });
    for (var dd = 0; dd < 14; dd++) {
      var dm = new T.Mesh(new T.SphereGeometry(0.025, 6, 5), dropMat);
      dm.visible = false;
      dm.userData = { y: 0, a: false, x: 0, z: 0 };
      g.add(dm);
      drops.push(dm);
    }
    var waterOn = false,
      dropAcc = 0,
      WATER = { x: 7.05, y: 0.95, z: 0.3 };
    O.water = function (on) {
      waterOn = on;
    };

    // ------------------------------------------------------------ ambientación neón
    // Luces blancas que bañan las paredes desde arriba, letrero de neón verde con el nombre del empleado
    // digital y bordes verdes en el escritorio. Brillan más de noche (ver setDaylight).
    var ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    // haz de luz: brillante arriba y se apaga hacia abajo
    function washTex(r, gg, b) {
      var t = canvasTex(128, 256);
      var c = t.ctx;
      c.save();
      c.translate(64, 0);
      c.scale(0.42, 1);
      var gr = c.createRadialGradient(0, 0, 0, 0, 0, 250);
      gr.addColorStop(0, 'rgba(' + r + ',' + gg + ',' + b + ',0.95)');
      gr.addColorStop(0.35, 'rgba(' + r + ',' + gg + ',' + b + ',0.45)');
      gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
      c.fillStyle = gr;
      c.fillRect(-160, 0, 320, 256);
      c.restore();
      t.tex.needsUpdate = true;
      return t.tex;
    }
    function spotTex(r, gg, b) {
      var t = canvasTex(128, 128);
      var c = t.ctx;
      var gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(' + r + ',' + gg + ',' + b + ',0.8)');
      gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 128, 128);
      t.tex.needsUpdate = true;
      return t.tex;
    }
    var washMat = new T.MeshBasicMaterial(Object.assign({ map: washTex(235, 242, 238), opacity: 0.8 }, ADD));
    var washMatSide = new T.MeshBasicMaterial(Object.assign({ map: washTex(43, 224, 122), opacity: 0.6 }, ADD));
    var fixtureMat = stdMat('#0F1110');
    var washes = [];
    // pared del fondo
    [-3.9, -1.3, 1.8, 4.45].forEach(function (x) {
      var p = new T.Mesh(new T.PlaneGeometry(1.9, 2.7), washMat);
      p.position.set(x, 2.95, -3.99);
      g.add(p);
      box(g, 0.24, 0.07, 0.14, fixtureMat, x, 4.18, -3.94);
    });
    // pared izquierda
    [-2.4, 0.4, 3.2].forEach(function (z) {
      var p = new T.Mesh(new T.PlaneGeometry(1.9, 2.7), washMatSide);
      p.rotation.y = Math.PI / 2;
      p.position.set(-4.99, 2.95, z);
      g.add(p);
      box(g, 0.14, 0.07, 0.24, fixtureMat, -4.94, 4.18, z);
    });
    washes.push(washMat, washMatSide);
    // luces de color: tiñen los objetos de la sala
    O.neonLights = [new T.PointLight(0xeef3f0, 0.8, 8, 2), new T.PointLight(0xeef3f0, 0.8, 8, 2), new T.PointLight(0x2be07a, 0.6, 3, 2)];
    O.neonLights[0].position.set(-2.2, 3.4, -3.2);
    O.neonLights[1].position.set(3.6, 3.4, -3.2);
    O.neonLights[2].position.set(-0.85, 0.45, -0.3);
    O.neonLights.forEach(function (l) {
      g.add(l);
    });

    // letrero de neón con el nombre del empleado digital (pared del fondo, entre el dashboard y la ventana)
    var neon = canvasTex(1024, 320);
    var neonMat = new T.MeshBasicMaterial(Object.assign({ map: neon.tex, opacity: 1 }, ADD));
    var neonMesh = new T.Mesh(new T.PlaneGeometry(2.7, 0.84), neonMat);
    neonMesh.position.set(4.45, 2.95, -3.96);
    g.add(neonMesh);
    function drawNeon(name) {
      var c = neon.ctx;
      c.clearRect(0, 0, 1024, 320);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      fitText(c, name, 900, 250, 600);
      c.lineJoin = 'round';
      c.shadowColor = '#2BE07A';
      c.shadowBlur = 42;
      c.lineWidth = 14;
      c.strokeStyle = 'rgba(43,224,122,0.85)';
      c.strokeText(name, 512, 165);
      c.shadowBlur = 18;
      c.strokeText(name, 512, 165);
      c.shadowBlur = 0;
      c.lineWidth = 5;
      c.strokeStyle = '#EFFFF5';
      c.strokeText(name, 512, 165);
      neon.tex.needsUpdate = true;
    }

    // escritorio con borde de neón verde y su reflejo en el piso
    var cyanMat = new T.MeshBasicMaterial({ color: 0x2be07a });
    [
      [2.44, 0.03, 0.03, -0.85, 0.8, -0.64],
      [2.44, 0.03, 0.03, -0.85, 0.8, -1.76],
      [0.03, 0.03, 1.12, -2.06, 0.8, -1.2],
      [0.03, 0.03, 1.12, 0.36, 0.8, -1.2]
    ].forEach(function (s) {
      var m = new T.Mesh(new T.BoxGeometry(s[0], s[1], s[2]), cyanMat);
      m.position.set(s[3], s[4], s[5]);
      g.add(m);
    });
    var deskGlowMat = new T.MeshBasicMaterial(Object.assign({ map: spotTex(43, 224, 122), opacity: 0.55 }, ADD));
    var deskGlow = new T.Mesh(new T.PlaneGeometry(3.6, 2.2), deskGlowMat);
    deskGlow.rotation.x = -Math.PI / 2;
    deskGlow.position.set(-0.85, 0.04, -1.2);
    g.add(deskGlow);
    washes.push(deskGlowMat);

    // ------------------------------------------------------------ interruptor de la luz (pared de la puerta)
    // Se toca con el mouse: apaga o prende la luz del cuarto. Un halo verde lo hace fácil de encontrar.
    var swG = new T.Group();
    swG.position.set(-4.97, 1.3, 2.3);
    g.add(swG);
    var swPlate = box(swG, 0.03, 0.3, 0.2, '#E9ECEA', 0, 0, 0);
    var swKey = box(swG, 0.05, 0.11, 0.08, '#C9CECB', 0.03, 0, 0);
    swPlate.userData.lightSwitch = swKey.userData.lightSwitch = true;
    var swHaloMat = new T.MeshBasicMaterial(Object.assign({ map: spotTex(43, 224, 122), opacity: 0 }, ADD));
    var swHalo = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), swHaloMat);
    swHalo.rotation.y = Math.PI / 2;
    swHalo.position.x = -0.012;
    swG.add(swHalo);
    O.lightSwitch = {
      pick: swG,
      pos: new T.Vector3(-4.95, 1.48, 2.3),
      // on: posición de la tecla; hint: brillo del halo (0..1)
      set: function (on, hint) {
        swKey.rotation.z = on ? 0.35 : -0.35;
        swHaloMat.opacity = hint;
      }
    };
    // luz del techo (cálida): se nota de noche, cuando el cuarto tiene la luz prendida
    O.ceilLight = new T.PointLight(0xfff0e0, 0, 16, 1.4);
    O.ceilLight.position.set(1.5, 4.0, 0.5);
    g.add(O.ceilLight);

    // ------------------------------------------------------------ retrato familiar (pared de la puerta, junto al interruptor)
    // El empleado digital con su gato Mishi y su pareja. Toma el color que elija el cliente.
    var portrait = canvasTex(512, 420);
    var portraitG = new T.Group();
    portraitG.position.set(-4.96, 2.25, 3.35);
    g.add(portraitG);
    var pFrame = box(portraitG, 0.05, 0.98, 1.16, '#111312', 0, 0, 0);
    var pMesh = new T.Mesh(new T.PlaneGeometry(1.04, 0.86), new T.MeshBasicMaterial({ map: portrait.tex }));
    pMesh.rotation.y = Math.PI / 2;
    pMesh.position.x = 0.03;
    portraitG.add(pMesh);
    pFrame.userData.portrait = pMesh.userData.portrait = true;
    O.portrait = portraitG;
    var portraitColor = '#EEF1EF';
    // un botcito dibujado de frente: cabeza redonda, visor oscuro con ojos felices y antena
    function bot2D(c, x, y, s, color, eyes) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y + s * 1.05, s * 0.6, s * 0.55, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#3A3F3D';
      c.lineWidth = s * 0.07;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, y - s * 0.95);
      c.lineTo(x, y - s * 1.32);
      c.stroke();
      c.fillStyle = eyes;
      c.beginPath();
      c.arc(x, y - s * 1.38, s * 0.12, 0, Math.PI * 2);
      c.fill();
      var gr = c.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.1, x, y, s);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, s, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = gr;
      c.fill();
      rr(c, x - s * 0.74, y - s * 0.3, s * 1.48, s * 0.72, s * 0.36);
      c.fillStyle = '#111312';
      c.fill();
      c.strokeStyle = eyes;
      c.lineWidth = s * 0.1;
      [-1, 1].forEach(function (k) {
        c.beginPath();
        c.arc(x + k * s * 0.32, y + s * 0.1, s * 0.15, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      });
      c.lineWidth = s * 0.07;
      c.beginPath();
      c.arc(x, y + s * 0.1, s * 0.13, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
    }
    function cat2D(c, x, y, k) {
      c.strokeStyle = '#E08C45';
      c.lineWidth = k * 0.16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x + k * 0.5, y + k * 0.6);
      c.quadraticCurveTo(x + k * 1.05, y + k * 0.5, x + k * 0.9, y - k * 0.05);
      c.stroke();
      c.fillStyle = '#F0A25C';
      c.beginPath();
      c.ellipse(x, y + k * 0.45, k * 0.62, k * 0.48, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#E08C45';
      [-1, 1].forEach(function (s) {
        c.beginPath();
        c.moveTo(x + s * k * 0.38, y - k * 0.5);
        c.lineTo(x + s * k * 0.12, y - k * 0.42);
        c.lineTo(x + s * k * 0.36, y - k * 0.2);
        c.fill();
      });
      c.fillStyle = '#F0A25C';
      c.beginPath();
      c.arc(x, y - k * 0.12, k * 0.42, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#3A2A1E';
      c.lineWidth = k * 0.06;
      [-1, 1].forEach(function (s) {
        c.beginPath();
        c.arc(x + s * k * 0.16, y - k * 0.14, k * 0.08, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      });
      c.fillStyle = '#E8707A';
      c.beginPath();
      c.arc(x, y - k * 0.02, k * 0.045, 0, Math.PI * 2);
      c.fill();
    }
    function heart2D(c, x, y, s, color) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x, y + s * 0.9);
      c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.6, y - s * 1.2, x, y - s * 0.35);
      c.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
      c.fill();
    }
    function drawPortrait() {
      var c = portrait.ctx;
      c.clearRect(0, 0, 512, 420);
      c.fillStyle = '#ECEFED'; // paspartú
      c.fillRect(0, 0, 512, 420);
      // la foto: fondo grafito (a juego con la sala, y así Mishi resalta), con luces desenfocadas y un piso suave
      c.save();
      rr(c, 24, 22, 464, 376, 8);
      c.clip();
      var bg = c.createLinearGradient(0, 22, 0, 398);
      bg.addColorStop(0, '#3E4441');
      bg.addColorStop(1, '#202422');
      c.fillStyle = bg;
      c.fillRect(24, 22, 464, 376);
      [[86, 84, 38], [430, 74, 28], [462, 210, 44], [62, 250, 24]].forEach(function (b) {
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.beginPath();
        c.arc(b[0], b[1], b[2], 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath();
      c.ellipse(256, 382, 230, 44, 0, 0, Math.PI * 2);
      c.fill();
      // la pareja (otro color, para distinguirla) y el empleado digital, juntitos
      var partner = portraitColor.toUpperCase() === '#F8D55B' ? '#EEF1EF' : '#F8D55B';
      bot2D(c, 340, 192, 78, partner, '#7FD0FF');
      bot2D(c, 178, 200, 74, portraitColor, '#2BE07A');
      heart2D(c, 259, 92, 21, '#F2628A');
      // Mishi adelante, al centro
      cat2D(c, 259, 304, 74);
      c.restore();
      portrait.tex.needsUpdate = true;
    }
    // color del cuerpo del empleado digital en el retrato
    O.setPortraitColor = function (color) {
      portraitColor = color;
      drawPortrait();
    };

    // ------------------------------------------------------------ muro de logros (pared de la puerta)
    // Cada campaña terminada cuelga un cuadro con sus aceptaciones. Arriba, un neón verde con unos
    // audífonos y una onda de voz, en lo alto de la pared, sobre el reloj y el calendario.
    var trophyNeon = canvasTex(1024, 320);
    (function () {
      var c = trophyNeon.ctx;
      function glow(fn) {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(43,224,122,0.85)';
        c.shadowColor = '#2BE07A';
        c.shadowBlur = 36;
        c.lineWidth = 13;
        fn();
        c.shadowBlur = 14;
        fn();
        c.shadowBlur = 0;
        c.lineWidth = 4.5;
        c.strokeStyle = '#EFFFF5';
        fn();
      }
      // audífonos
      glow(function () {
        c.beginPath();
        c.arc(170, 175, 95, Math.PI * 1.05, Math.PI * 1.95);
        c.stroke();
        rr(c, 62, 165, 46, 92, 18);
        c.stroke();
        rr(c, 232, 165, 46, 92, 18);
        c.stroke();
      });
      // onda de voz
      glow(function () {
        c.beginPath();
        var hs = [30, 70, 110, 60, 95, 40, 75, 25];
        hs.forEach(function (h, i) {
          var x = 330 + i * 34;
          c.moveTo(x, 175 - h / 2);
          c.lineTo(x, 175 + h / 2);
        });
        c.stroke();
      });
      // texto
      c.font = '600 120px ' + FONT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      glow(function () {
        c.strokeText('Logros', 630, 178);
      });
      trophyNeon.tex.needsUpdate = true;
    })();
    var trophyNeonMat = new T.MeshBasicMaterial(Object.assign({ map: trophyNeon.tex, opacity: 0.9 }, ADD));
    var trophyNeonMesh = new T.Mesh(new T.PlaneGeometry(2.0, 0.625), trophyNeonMat);
    trophyNeonMesh.rotation.y = Math.PI / 2;
    trophyNeonMesh.position.set(-4.965, 3.62, -0.55);
    g.add(trophyNeonMesh);
    // placa oscura detrás del neón, para que resalte sobre la pared
    box(g, 0.03, 0.66, 2.05, '#151717', -4.985, 3.62, -0.55);

    // tres cuadros entre el café y la puerta, debajo del reloj y el calendario (se ven desde la cámara inicial);
    // si hay más campañas, quedan las tres últimas
    var TROPHY_SLOTS = [
      [1.55, -1.25],
      [1.55, -0.55],
      [1.55, 0.15]
    ]; // [y, z]
    var trophyG = new T.Group();
    g.add(trophyG);
    var trophyList = []; // { rec, g, pop }
    var trophyCount = 0;
    function drawTrophy(c, rec) {
      var W = 256,
        H = 300;
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#151717';
      c.fillRect(0, 0, W, H);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (!rec) {
        // cuadro vacío: invita a lanzar la primera campaña
        c.setLineDash([12, 10]);
        c.strokeStyle = 'rgba(43,224,122,0.6)';
        c.lineWidth = 5;
        c.strokeRect(14, 14, W - 28, H - 28);
        c.setLineDash([]);
        c.fillStyle = '#2BE07A';
        c.font = '500 30px ' + FONT;
        c.fillText('Aquí colgarán', W / 2, H / 2 - 22);
        c.fillText('tus campañas', W / 2, H / 2 + 20);
        return;
      }
      var goal = rec.success >= rec.goal;
      var accent = goal ? '#2BE07A' : '#E9ECEA';
      c.strokeStyle = accent;
      c.lineWidth = 8;
      c.strokeRect(8, 8, W - 16, H - 16);
      c.fillStyle = '#FFFFFF';
      c.font = '600 32px ' + FONT;
      c.fillText('Campaña ' + rec.n, W / 2, 46);
      c.fillStyle = '#9AA19D';
      c.font = '500 22px ' + FONT;
      c.fillText(rec.which === 'tomorrow' ? 'con tus cambios' : 'la primera', W / 2, 78);
      c.fillStyle = accent;
      c.font = '600 72px ' + FONT;
      c.fillText(rec.success + '/' + rec.goal, W / 2, 140);
      c.fillStyle = '#D5DAD7';
      c.font = '500 22px ' + FONT;
      c.fillText('aceptaciones', W / 2, 188);
      // barra de avance hacia la meta
      rr(c, 30, 210, W - 60, 16, 8);
      c.fillStyle = '#2A2E2C';
      c.fill();
      rr(c, 30, 210, Math.max(16, (W - 60) * Math.min(1, rec.success / rec.goal)), 16, 8);
      c.fillStyle = accent;
      c.fill();
      c.fillStyle = goal ? '#2BE07A' : '#9AA19D';
      c.font = '600 24px ' + FONT;
      c.fillText(goal ? '⭐ ¡Meta cumplida!' : rec.applied ? rec.applied + (rec.applied === 1 ? ' cambio' : ' cambios') : 'sin cambios', W / 2, 258);
    }
    function makeFrame(rec, slot) {
      var fg = new T.Group();
      var s = TROPHY_SLOTS[slot];
      fg.position.set(-4.96, s[0], s[1]);
      var frame = box(fg, 0.05, 0.74, 0.64, '#0E100F', 0, 0, 0);
      var t = canvasTex(256, 300);
      drawTrophy(t.ctx, rec);
      t.tex.needsUpdate = true;
      var pic = new T.Mesh(new T.PlaneGeometry(0.56, 0.66), new T.MeshBasicMaterial({ map: t.tex }));
      pic.rotation.y = Math.PI / 2;
      pic.position.x = 0.03;
      fg.add(pic);
      frame.userData.trophy = pic.userData.trophy = rec || { empty: true };
      trophyG.add(fg);
      return fg;
    }
    var placeholder = makeFrame(null, 0);
    O.trophies = {
      pickables: [trophyG],
      // rec: { which, success, goal, applied }
      add: function (rec) {
        trophyCount++;
        rec.n = trophyCount;
        if (trophyList.length >= TROPHY_SLOTS.length) {
          var old = trophyList.shift();
          trophyG.remove(old.g);
        }
        trophyList.push({ rec: rec, g: null, pop: 0 });
        // se vuelven a colgar en orden: el más antiguo arriba a la izquierda
        trophyList.forEach(function (tr, i) {
          if (tr.g) trophyG.remove(tr.g);
          tr.g = makeFrame(tr.rec, i);
        });
        trophyList[trophyList.length - 1].pop = 1;
        placeholder.visible = false;
      },
      clear: function () {
        trophyList.forEach(function (tr) {
          trophyG.remove(tr.g);
        });
        trophyList = [];
        trophyCount = 0;
        placeholder.visible = true;
      },
      update: function (dt) {
        trophyList.forEach(function (tr) {
          if (tr.pop > 0) {
            tr.pop = Math.max(0, tr.pop - dt * 1.6);
            var k = 1 - tr.pop;
            tr.g.scale.setScalar(k < 1 ? 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.25 : 1);
          }
        });
      }
    };

    // ------------------------------------------------------------ puntos de interés para el botcito
    O.points = {
      chair: [-1.4, -2.4],
      coffee: [-3.7, -2.6],
      lamp: [5.3, -2.95],
      bedside: [5.5, -2.45],
      bed: { x: 6.7, y: 0.92, z: -2.1 },
      bedFront: [6.7, -1.2], // al pie de la cama, en el piso
      bedSeat: [6.7, -1.85], // sentado en el borde del pie de la cama, mirando a la cámara
      party: [-2.6, 0.9],
      sideX: 5.0, // pasillo entre los tubos y la cama, hacia el gato y la planta
      bedCorner: [5.0, -1.4], // frente a la esquina de la cama, para pasar de atrás al pasillo sin chocar
      deskSideX: 0.8, // hueco entre el escritorio y los tubos, por donde baja a señalar
      gym: [-3.2, 2.1],
      catPour: [5.1, 2.25],
      catPat: [5.75, 1.5],
      plant: [6.65, 0.56],
      bag: [4.55, 2.3]
    };

    // ------------------------------------------------------------ textos personalizables
    O.setName = function (name) {
      var c = plaque.ctx;
      c.clearRect(0, 0, 360, 100);
      rr(c, 2, 2, 356, 96, 18);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.fillStyle = '#6B716E';
      c.font = '500 20px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Empleado digital', 180, 24);
      fitText(c, name, 320, 46, 600);
      c.fillStyle = '#111312';
      c.fillText(name, 180, 64);
      plaque.tex.needsUpdate = true;
      drawNeon(name);
    };

    O.setCompany = function (company, img) {
      var c = logo.ctx;
      c.clearRect(0, 0, 512, 288);
      rr(c, 0, 0, 512, 288, 24);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (img && img.width) {
        var k = Math.min(420 / img.width, 220 / img.height);
        var w = img.width * k,
          h = img.height * k;
        c.drawImage(img, 256 - w / 2, 144 - h / 2, w, h);
      } else {
        c.fillStyle = '#111312';
        c.beginPath();
        c.arc(256, 108, 58, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#2BE07A';
        c.font = '600 70px ' + FONT;
        c.fillText((company || '?').charAt(0).toUpperCase(), 256, 112);
        fitText(c, company, 420, 52, 600);
        c.fillStyle = '#111312';
        c.fillText(company, 256, 220);
      }
      logo.tex.needsUpdate = true;

      var d = doorSign.ctx;
      d.clearRect(0, 0, 512, 160);
      rr(d, 2, 2, 508, 156, 26);
      d.fillStyle = '#111312';
      d.fill();
      d.textAlign = 'center';
      d.textBaseline = 'middle';
      d.fillStyle = '#2BE07A';
      fitText(d, company, 440, 70, 600);
      d.fillText(company, 256, 82);
      doorSign.tex.needsUpdate = true;
    };

    O.drawDash = function (view) {
      view.mode = 'wall';
      OD.drawDashboard(O.dash.ctx, O.dash.canvas.width, O.dash.canvas.height, view);
      O.dash.tex.needsUpdate = true;
    };

    // ------------------------------------------------------------ día y noche
    var lastSky = 0.12;
    O.day = 0.12;
    O.room = 0; // luz del cuarto (0 apagada, 1 prendida); solo se nota de noche
    O.setRoomLight = function (k) {
      O.room = k;
    };
    O.setDaylight = function (v) {
      O.day = v;
      var night = 1 - v;
      // de día, más claro, para distinguir bien el color de cada bolita
      O.hemi.intensity = 0.34 + 0.5 * v + 0.55 * O.room * night;
      O.sun.intensity = 0.05 + 0.7 * v;
      if (O.ceilLight) O.ceilLight.intensity = 0.9 * O.room * night;
      O.sun.color.set(lerpHex('#C8D0DA', '#FFF6E8', v));
      if (washes) {
        washes[0].opacity = 0.22 + 0.22 * (1 - v);
        washes[1].opacity = 0.18 + 0.22 * (1 - v);
        washes[2].opacity = 0.35 + 0.3 * (1 - v);
        if (trophyNeonMat) trophyNeonMat.opacity = 0.7 + 0.3 * (1 - v);
        O.neonLights[0].intensity = O.neonLights[1].intensity = 0.45 + 0.4 * (1 - v);
        O.neonLights[2].intensity = 0.35 + 0.5 * (1 - v);
      }
      if (Math.abs(v - lastSky) > 0.012) {
        lastSky = v;
        drawSky(v);
      }
    };
    O.setLamp = function (on) {
      O.lampShadeMat.emissiveIntensity = on ? 1.3 : 0.05;
      O.lampLight.intensity = on ? 1.4 : 0;
    };
    O.setDaylight(0.12);

    // ------------------------------------------------------------ animación del ambiente
    O.update = function (t, dt) {
      dt = Math.min(dt || 0.016, 0.1);
      O.trophies.update(dt);
      // gato
      var tg = catMode === 'eat' ? EAT : catMode === 'watch' ? WATCH : REST;
      var dx = tg.x - cat.position.x,
        dz = tg.z - cat.position.z,
        dist = Math.sqrt(dx * dx + dz * dz);
      catMoving = dist > 0.03;
      var watching = catMode === 'watch' && !catMoving;
      // la curiosidad se le pasa sola: sin bolitas nuevas que mirar, vuelve a dormir
      if (watching) {
        watchLeft -= dt;
        if (watchLeft <= 0) catMode = 'rest';
      }
      headG.rotation.x = 0;
      headG.rotation.y = 0;
      legs[0].position.z = 0.3;
      if (catMoving) {
        // a la comida va corriendo
        var step = Math.min(dist, (catMode === 'eat' ? 1.8 : 1.1) * dt);
        cat.position.x += (dx / dist) * step;
        cat.position.z += (dz / dist) * step;
        cat.rotation.y = angLerp(cat.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 8));
        catT += dt * 9;
        legs.forEach(function (lg, i) {
          lg.position.y = 0.1 + Math.max(0, Math.sin(catT + (i % 3 ? 0 : Math.PI))) * 0.05;
        });
        headG.position.y = 0.46;
      } else {
        legs.forEach(function (lg) {
          lg.position.y = 0.1;
        });
        cat.rotation.y = angLerp(cat.rotation.y, tg.ry, Math.min(1, dt * 6));
        if (catMode === 'eat') {
          headG.position.y = 0.3 + Math.sin(t * 7) * 0.025;
          headG.position.z = 0.5;
        } else if (watching) {
          // mira hacia arriba, siguiendo las bolitas, y de vez en cuando les tira un zarpazo
          headG.position.y = 0.46;
          headG.position.z = 0.42;
          headG.rotation.x = -0.45 + Math.sin(t * 2.3) * 0.12;
          headG.rotation.y = Math.sin(t * 0.9) * 0.3;
          swipeT += dt;
          var ph = swipeT % 2.4;
          var lift = ph < 0.45 ? Math.sin((ph / 0.45) * Math.PI) : 0;
          legs[0].position.y = 0.1 + lift * 0.22;
          legs[0].position.z = 0.3 + lift * 0.12;
        } else {
          headG.position.y = 0.42;
          headG.position.z = 0.42;
        }
      }
      catBody.scale.y = 0.7 * (1 + Math.sin(t * 1.6) * 0.03);
      // curioso, mueve la cola rápido
      tail.rotation.z = catMode === 'watch' ? Math.sin(t * 4) * 0.4 : Math.sin(t * 1.3) * 0.25;
      // corazones
      hearts.forEach(function (hs) {
        if (!hs.visible) return;
        hs.userData.life -= dt * 0.7;
        if (hs.userData.life <= 0) {
          hs.visible = false;
          return;
        }
        hs.position.y += dt * 0.5;
        hs.scale.setScalar(0.2 + 0.12 * Math.min(1, (1 - hs.userData.life) * 4));
        hs.material.opacity = Math.min(1, hs.userData.life * 2);
      });
      // agua
      if (waterOn) {
        dropAcc += dt * 18;
        while (dropAcc >= 1) {
          dropAcc -= 1;
          var free = drops.filter(function (d) {
            return !d.userData.a;
          })[0];
          if (free) {
            free.userData.a = true;
            free.userData.y = WATER.y;
            free.userData.x = WATER.x + (Math.random() - 0.5) * 0.12;
            free.userData.z = WATER.z + (Math.random() - 0.5) * 0.12;
          }
        }
      }
      drops.forEach(function (d) {
        if (!d.userData.a) return;
        d.userData.y -= dt * 1.6;
        if (d.userData.y < 0.55) {
          d.userData.a = false;
          d.visible = false;
          return;
        }
        d.visible = true;
        d.position.set(d.userData.x + (7.4 - d.userData.x) * 0.1, d.userData.y, d.userData.z);
      });
      // planta contenta
      if (perk > 0) {
        perk = Math.max(0, perk - dt * 0.8);
        var k = 1 + Math.sin((1 - perk) * Math.PI) * 0.14;
        plantG.scale.set(k, k, k);
      }
    };

    return O;
  };
})();
