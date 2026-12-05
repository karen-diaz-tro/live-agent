/*
 * Oficina Digital · muro de resultados
 * Cada llamada que termina sale de la tablet como una bolita y cae en el tubo de su resultado.
 * Una bolita = una llamada. Las aceptaciones suben a un tablero de meta en la pared, con un hueco
 * por aceptación.
 * Es «sin estado»: la posición de cada bolita sale del momento de la campaña (u), así funciona igual
 * a 1x, a 2x y al reiniciar.
 *
 * Dónde está (nada queda detrás de nada):
 *  - los tubos, en una fila recta paralela a la pared del fondo, a la derecha del escritorio y a su misma
 *    profundidad (z = -1,2), de x = 1,4 a 4,1. Van bien separados, así desde la cámara ningún tubo tapa
 *    a otro ni al escritorio. El botcito baja por el hueco entre el escritorio y la fila (x = 0,8) y señala desde adelante del primer tubo,
 *    y el gato y la planta se alcanzan por el pasillo entre los tubos y la cama (x = 5).
 *  - el tablero de meta, colgado en la pared del fondo entre el logo y el dashboard.
 */
(function () {
  var T = window.THREE;
  var OD = window.OD;

  var BALL = 0.07; // diámetro de una bolita
  var PER_ROW = 3, // bolitas a lo ancho de un tubo
    PER_LAYER = 9; // 3 x 3 por capa
  var TUBE_W = 0.28; // ancho y fondo exterior de un tubo
  var PITCH = 0.5; // distancia entre tubos
  var GROUP_GAP = 0.2; // respiro entre «sin contacto» y «contestaron»
  var ROW_X = 1.4, // el primer tubo
    ROW_Z = -1.2; // la misma profundidad del escritorio
  var ROW_ANG = 0; // la fila va derecha, paralela a la pared del fondo
  var TOP = 0.12; // altura de la superficie de la base
  var TUBE_H = 1.1;
  var Y0 = TOP + 0.04 + BALL / 2; // centro de la primera capa
  var LAYER_H = BALL * 0.97;
  var FLY = 0.8; // segundos (de campaña) que tarda una bolita en volar de la tablet a su lugar
  var ARC = 0.6; // altura del arco del vuelo
  var GOAL_COLS = 4;
  var SP = 0.11; // separación entre huecos del tablero
  var BOARD_POS = new T.Vector3(-2.07, 2.62, -3.95); // centro del tablero (pared del fondo)

  function ease(p) {
    return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  }
  function mat(color, o) {
    return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.8, metalness: 0, flatShading: true }, o || {}));
  }
  function box(parent, w, h, d, m, x, y, z) {
    var mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  OD.buildFunnel = function (scene) {
    var C = OD.CONFIG;
    var F = { group: new T.Group(), pickables: [] };
    var g = F.group;
    scene.add(g);

    var GROUP_COLOR = { none: '#6B716E', contact: '#A3AAA6', success: '#2BE07A' };
    var BALL_COLOR = {
      noAnswer: C.colors.noAnswer,
      voicemail: C.colors.voicemail,
      notHolder: C.colors.notHolder,
      cut: C.colors.cut,
      callback: C.colors.callback,
      notInterested: C.colors.notInterested,
      success: C.colors.success
    };

    // ------------------------------------------------------------ posiciones de los tubos
    // La fila vive en un grupo girado: en él, los tubos van a lo largo de x (local) y z = 0.
    var row = new T.Group();
    row.position.set(ROW_X, 0, ROW_Z);
    row.rotation.y = ROW_ANG;
    g.add(row);
    var COS = Math.cos(ROW_ANG),
      SIN = Math.sin(ROW_ANG);
    // de coordenadas de la fila (lx a lo largo, lz hacia la cámara) a coordenadas de la sala
    function toWorld(lx, y, lz, out) {
      return out.set(ROW_X + lx * COS + lz * SIN, y, ROW_Z - lx * SIN + lz * COS);
    }
    var LX = {},
      IDX = {};
    var x = 0;
    C.tubes.forEach(function (t, i) {
      if (i > 0 && C.tubes[i - 1].group !== t.group) x += GROUP_GAP;
      LX[t.key] = x;
      IDX[t.key] = i;
      x += PITCH;
    });
    var lastX = x - PITCH;

    // ------------------------------------------------------------ la base de los tubos
    var baseL = -TUBE_W / 2 - 0.05,
      baseR = lastX + TUBE_W / 2 + 0.05;
    var base = box(row, baseR - baseL, TOP, 0.42, mat('#232725'), (baseL + baseR) / 2, TOP / 2, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    // línea de neón en el borde delantero de la base
    box(row, baseR - baseL, 0.025, 0.025, new T.MeshBasicMaterial({ color: 0x2be07a }), (baseL + baseR) / 2, TOP - 0.02, 0.215);
    var groups = {};
    C.tubes.forEach(function (t) {
      var gx = groups[t.group] || (groups[t.group] = [Infinity, -Infinity]);
      gx[0] = Math.min(gx[0], LX[t.key] - PITCH / 2 + 0.01);
      gx[1] = Math.max(gx[1], LX[t.key] + PITCH / 2 - 0.01);
    });
    F.groupCenters = {};
    Object.keys(groups).forEach(function (k) {
      var s = box(row, groups[k][1] - groups[k][0], 0.012, 0.38, mat(GROUP_COLOR[k]), (groups[k][0] + groups[k][1]) / 2, TOP + 0.006, 0);
      s.receiveShadow = true;
      // las etiquetas de grupo se separan un poco hacia afuera, para que no se toquen
      var cx = (groups[k][0] + groups[k][1]) / 2 + (k === 'none' ? -0.18 : 0.18);
      F.groupCenters[k] = toWorld(cx, 0, 0.26, new T.Vector3());
    });

    // ------------------------------------------------------------ tubos de vidrio
    var glassMat = new T.MeshStandardMaterial({ color: 0xeef3ff, transparent: true, opacity: 0.2, roughness: 0.1, metalness: 0, depthWrite: false });
    var edgeMat = new T.LineBasicMaterial({ color: 0xaab3ae, transparent: true, opacity: 0.85 }); // se ve de día y de noche
    var ringMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    var rings = {};
    C.tubes.forEach(function (t) {
      var tx = LX[t.key];
      box(row, TUBE_W + 0.03, 0.04, TUBE_W + 0.03, mat(GROUP_COLOR[t.group]), tx, TOP + 0.02, 0);
      var gGeo = new T.BoxGeometry(TUBE_W, TUBE_H, TUBE_W);
      var glass = new T.Mesh(gGeo, glassMat);
      glass.position.set(tx, TOP + 0.04 + TUBE_H / 2, 0);
      glass.renderOrder = 2;
      glass.userData.key = t.key;
      row.add(glass);
      var edges = new T.LineSegments(new T.EdgesGeometry(gGeo), edgeMat);
      edges.position.copy(glass.position);
      row.add(edges);
      box(row, TUBE_W + 0.03, 0.02, TUBE_W + 0.03, mat('#FFFFFF'), tx, TOP + 0.04 + TUBE_H, 0);
      F.pickables.push(glass);
      // anillo «ayer»: marca la altura que tuvo este tubo en la campaña anterior
      var ring = box(row, TUBE_W + 0.04, 0.014, TUBE_W + 0.04, ringMat, tx, 0, 0);
      ring.visible = false;
      rings[t.key] = ring;
    });

    // ------------------------------------------------------------ tablero de meta (pared del fondo)
    var goalRows = Math.ceil(C.goal / GOAL_COLS);
    var boardW = GOAL_COLS * SP + 0.1,
      boardH = goalRows * SP + 0.2;
    var boardG = new T.Group();
    boardG.position.copy(BOARD_POS);
    g.add(boardG);
    var board = box(boardG, boardW, boardH, 0.05, mat('#151717'), 0, 0, 0);
    board.userData.key = 'success';
    F.pickables.push(board);
    box(boardG, boardW + 0.05, 0.035, 0.07, mat('#2BE07A'), 0, -boardH / 2, 0.01);
    box(boardG, boardW + 0.05, 0.035, 0.07, mat('#2BE07A'), 0, boardH / 2, 0.01);
    // encabezado «Meta»
    var head = document.createElement('canvas');
    head.width = 256;
    head.height = 64;
    var headTex = new T.CanvasTexture(head);
    var headMesh = new T.Mesh(new T.PlaneGeometry(boardW - 0.04, (boardW - 0.04) * (64 / 256)), new T.MeshBasicMaterial({ map: headTex, transparent: true }));
    headMesh.position.set(0, boardH / 2 - 0.08, 0.027);
    boardG.add(headMesh);
    function drawHead(prev) {
      var c = head.getContext('2d');
      c.clearRect(0, 0, 256, 64);
      c.fillStyle = '#2BE07A';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '600 34px Poppins, system-ui, sans-serif';
      c.fillText('Meta · ' + C.goal, 128, prev !== null && prev !== undefined ? 22 : 32);
      if (prev !== null && prev !== undefined) {
        c.fillStyle = '#C9CECB';
        c.font = '500 22px Poppins, system-ui, sans-serif';
        c.fillText('ayer ' + prev, 128, 50);
      }
      headTex.needsUpdate = true;
    }
    drawHead(null);
    // huecos
    var cupMat = mat('#2A2E2C'),
      cupPrevMat = mat('#6B716E');
    var cups = [];
    var goalLocal = [];
    for (var gi = 0; gi < C.goal; gi++) {
      var col = gi % GOAL_COLS,
        row = Math.floor(gi / GOAL_COLS);
      var lx = (col - (GOAL_COLS - 1) / 2) * SP,
        ly = boardH / 2 - 0.2 - row * SP;
      var cup = new T.Mesh(new T.CylinderGeometry(0.042, 0.042, 0.02, 14), cupMat);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(lx, ly, 0.03);
      boardG.add(cup);
      cups.push(cup);
      goalLocal.push(new T.Vector3(lx, ly, 0.07));
    }
    g.updateMatrixWorld(true);
    var goalWorld = goalLocal.map(function (v) {
      return v.clone().applyMatrix4(boardG.matrixWorld);
    });
    // aceptaciones por encima de la meta: en fila sobre el borde superior del tablero
    function extraWorld(k, out) {
      out.set(((k % 6) - 2.5) * 0.08, boardH / 2 + 0.07 + Math.floor(k / 6) * 0.08, 0.06).applyMatrix4(boardG.matrixWorld);
      return out;
    }
    var SUCCESS_SCALE = 1.25; // en el tablero las bolitas son un poco más grandes, para que se vean desde lejos

    // ------------------------------------------------------------ bolitas
    var N = C.totalCalls;
    var balls = new T.InstancedMesh(new T.SphereGeometry(BALL / 2, 12, 9), new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0 }), N);
    balls.frustumCulled = false;
    balls.castShadow = false;
    var dummy = new T.Object3D();
    var zero = new T.Matrix4().makeScale(0, 0, 0);
    var col3 = new T.Color();
    var white = new T.Color(0xffffff);
    for (var b = 0; b < N; b++) {
      balls.setMatrixAt(b, zero);
      balls.setColorAt(b, col3.set('#ffffff'));
    }
    g.add(balls);

    var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var calls = null; // [{key, motive, r (u en que se resuelve), slot}]
    var tablet = new T.Vector3(-1.4, 1.05, -0.9);
    var vEnd = new T.Vector3(),
      vStart = new T.Vector3();
    var lastHlKey = '';

    function slotPos(key, k, out) {
      if (key === 'success') {
        if (k < goalWorld.length) return out.copy(goalWorld[k]);
        return extraWorld(k - goalWorld.length, out);
      }
      var L = Math.floor(k / PER_LAYER),
        j = k % PER_LAYER;
      var off = (L % 2) * 0.008; // capas un poco desplazadas, para que se vea natural
      return toWorld(LX[key] + ((j % PER_ROW) - 1) * BALL + off, Y0 + L * LAYER_H, (Math.floor(j / PER_ROW) - 1) * BALL + off, out);
    }
    function heightFor(n) {
      return TOP + 0.04 + Math.ceil(n / PER_LAYER) * LAYER_H + 0.006;
    }

    // Carga una campaña (o null para vaciar). prev: resultados de la campaña anterior, para los anillos «ayer».
    F.load = function (camp, prev) {
      calls = null;
      for (var i = 0; i < N; i++) balls.setMatrixAt(i, zero);
      balls.instanceMatrix.needsUpdate = true;
      if (camp) {
        calls = camp.calls.map(function (c) {
          return { key: c.o, motive: c.motive || null, r: c.answered ? c.end : c.connect, slot: 0 };
        });
        // cada resultado se va llenando en el orden en que terminan sus llamadas
        var byKey = {};
        calls
          .map(function (c, i) {
            return i;
          })
          .sort(function (a, b) {
            return calls[a].r - calls[b].r;
          })
          .forEach(function (i) {
            var k = calls[i].key;
            calls[i].slot = byKey[k] = byKey[k] === undefined ? 0 : byKey[k] + 1;
          });
        calls.forEach(function (c, i) {
          balls.setColorAt(i, col3.set(BALL_COLOR[c.key]));
        });
        balls.instanceColor.needsUpdate = true;
        lastHlKey = '';
      }
      C.tubes.forEach(function (t) {
        var r = rings[t.key];
        r.visible = !!prev;
        if (prev) r.position.y = heightFor(prev[t.key] || 0);
      });
      cups.forEach(function (cp, k) {
        cp.material = prev && k < prev.success ? cupPrevMat : cupMat;
      });
      drawHead(prev ? prev.success : null);
    };

    /*
     * u: momento de la campaña (0..1); duration: segundos que dura; t: reloj (para el brillo)
     * hl: { tube, motive } resalta las bolitas que prueban una sugerencia (o null)
     */
    F.update = function (u, duration, t, hl) {
      if (!calls) return;
      var fly = reduce ? 0.25 : FLY;
      for (var i = 0; i < calls.length; i++) {
        var c = calls[i];
        if (u < c.r) {
          balls.setMatrixAt(i, zero);
          continue;
        }
        slotPos(c.key, c.slot, vEnd);
        var age = (u - c.r) * duration;
        if (age < fly) {
          var a = age / fly,
            e = ease(a);
          vStart.copy(tablet);
          vStart.x += ((i * 37) % 9) * 0.015 - 0.06;
          dummy.position.lerpVectors(vStart, vEnd, e);
          if (!reduce) dummy.position.y += 4 * a * (1 - a) * ARC;
        } else {
          dummy.position.copy(vEnd);
        }
        dummy.scale.setScalar(c.key === 'success' ? 1 + (SUCCESS_SCALE - 1) * Math.min(1, age / fly) : 1);
        dummy.updateMatrix();
        balls.setMatrixAt(i, dummy.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;

      // resaltado: brillan las bolitas que prueban el patrón; las demás del mismo tubo se apagan un poco
      var hlKey = hl ? hl.tube + '/' + (hl.motive || '') : '';
      if (hl || hlKey !== lastHlKey) {
        var pulse = 0.35 + 0.3 * Math.sin(t * 6);
        for (var j = 0; j < calls.length; j++) {
          var cj = calls[j];
          col3.set(BALL_COLOR[cj.key]);
          if (hl && cj.key === hl.tube) {
            if (!hl.motive || cj.motive === hl.motive) col3.lerp(white, pulse);
            else col3.multiplyScalar(0.55);
          }
          balls.setColorAt(j, col3);
        }
        balls.instanceColor.needsUpdate = true;
        lastHlKey = hlKey;
      }
    };

    // Punto sobre el tubo, para su número. Los tubos están muy juntos: los impares llevan el número
    // un poco más arriba, para que no se encimen. lift: altura extra (para los marcadores «!»).
    F.anchor = function (key, out, lift) {
      if (key === 'success') return out.set(0, boardH / 2 + 0.1 + (lift || 0), 0.05).applyMatrix4(boardG.matrixWorld);
      return toWorld(LX[key], TOP + 0.04 + TUBE_H + 0.05 + (IDX[key] % 2) * 0.2 + (lift || 0) * (1 + (IDX[key] % 2) * 0.8), 0, out);
    };
    F.groupAnchor = function (k, out) {
      if (k === 'success') return out.set(0, -boardH / 2 - 0.05, 0.05).applyMatrix4(boardG.matrixWorld);
      return out.copy(F.groupCenters[k]);
    };
    // Dónde se para el botcito para señalar: adelante y a la izquierda del primer tubo (del lado de la
    // cámara), mirando hacia el centro de la fila. Así no queda ni delante ni detrás de ningún tubo.
    // face: hacia dónde mira.
    var standV = toWorld(-0.95, 0, 1.15, new T.Vector3());
    var rowMid = toWorld(lastX / 2, 0, 0, new T.Vector3());
    F.stand = { x: standV.x, z: standV.z, face: Math.atan2(rowMid.x - standV.x, rowMid.z - standV.z) };
    // dónde se sienta el gato a mirar un tubo: adelante de la base, del lado de la cámara
    F.catSpot = function (key, out) {
      if (LX[key] === undefined) return null;
      return toWorld(LX[key], 0, 0.9, out);
    };
    F.pick = function (raycaster) {
      var hits = raycaster.intersectObjects(F.pickables, false);
      return hits.length ? hits[0].object.userData.key : null;
    };
    return F;
  };
})();
