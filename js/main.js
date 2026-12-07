/*
 * Oficina Digital · director
 * Une todo: la cámara, el botcito, la oficina, el simulador y los botones.
 * El botcito sigue un guion de tareas (caminar, sentarse, tomar café, dormir...)
 * mientras el simulador de campaña corre por su cuenta.
 */
(function () {
  'use strict';
  var OD = window.OD;
  var T = window.THREE;
  var C = OD.CONFIG;
  function $(id) {
    return document.getElementById(id);
  }
  var stage = $('stage');

  // =================================================================== renderer y escena
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch (err) {
    $('fallback').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Oficina digital en 3D con su empleado digital');
  stage.insertBefore(renderer.domElement, stage.firstChild);

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
  var office = OD.buildOffice(scene);
  var bot = new OD.Botcito();
  scene.add(bot.root);
  var funnel = OD.buildFunnel(scene);
  var decisions = OD.buildDecisions(scene); // objetos que dejan en la sala las sugerencias aplicadas

  // =================================================================== estado
  var custom = { name: C.botName, color: C.botColors[0][1], company: C.company, logo: null };
  var S = {
    phase: 'idle', // idle | running | done
    which: 'today', // today | tomorrow
    speed: 1,
    boost: 1, // «Acelerar para demo»: multiplica solo el avance de la campaña
    camp: null,
    prev: null, // historial de la campaña anterior (para la línea tenue)
    applied: [],
    ms: {},
    day: 0.12,
    dayTarget: 0.12,
    status: 'sleeping',
    light: false, // luz del cuarto
    roomK: 0,
    bedSeat: false, // sentado en la cama (tiempo libre)
    restT: 0,
    restI: 0,
    faceUntil: 0,
    faceTemp: null,
    simTime: 0,
    lastFaceEval: 0,
    did: {}, // rutinas ya hechas en esta campaña
    dashTimer: 0,
    lastStats: null,
    shown: {}, // sugerencias ya detectadas (en el panel o esperando su turno)
    pendingSug: [], // detectadas que esperan su turno para entrar al panel
    lastSugU: -1, // momento (0..1) en que entró la última sugerencia
    clockStart: null, // hora de inicio de la campaña en curso
    hlId: null, // sugerencia resaltada en el muro de resultados (por un rato, hasta hlUntil)
    hlUntil: 0,
    hover: null, // sugerencia bajo el mouse o con el foco en el panel
    todayStats: null, // resultados de la campaña de hoy, para el resumen
    catT: 8, // segundos hasta que el gato vuelva a curiosear los tubos
    catVisits: 0,
    forceApplied: null // solo para pruebas: ?aplicar=...
  };
  var targetYaw = 0;
  var BED = office.points.bed;

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v));
  }
  function ease(p) {
    return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  }
  function lerp(a, b, k) {
    return a + (b - a) * k;
  }
  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function fmt(s, vars) {
    return s.replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] !== undefined ? vars[k] : m;
    });
  }
  function lerpHex(a, b, k) {
    var ca = new T.Color(a),
      cb = new T.Color(b);
    return '#' + ca.lerp(cb, k).getHexString();
  }

  // =================================================================== etiqueta, globo y avisos
  var tag = $('tag'),
    dotEl = $('dot'),
    tagText = $('tagText'),
    bubble = $('bubble'),
    notice = $('notice');
  function refreshTag() {
    var st = C.status[S.status] || C.status.working;
    tagText.textContent = custom.name + ' · ' + st[0];
    dotEl.style.background = st[1];
  }
  function setStatus(key) {
    S.status = key;
    refreshTag();
  }
  var sayTimer = null;
  function say(text, sec) {
    bubble.textContent = text;
    bubble.classList.add('on');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () {
      bubble.classList.remove('on');
    }, (sec || 3.6) * 1000);
  }
  var noticeTimer = null;
  function showNotice(text, sec) {
    notice.textContent = text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    if (sec) noticeTimer = setTimeout(function () {
      notice.hidden = true;
    }, sec * 1000);
  }
  function hideNotice() {
    clearTimeout(noticeTimer);
    notice.hidden = true;
  }
  function tempFace(name, sec) {
    S.faceTemp = name;
    S.faceUntil = S.simTime + sec;
  }

  // =================================================================== cámara
  var cam = { az: 0.62, el: 0.62, dist: 21.5 };
  var HOME = { az: 0.62, el: 0.62, dist: 21.5 };
  var AZ_MIN = 0.08,
    AZ_MAX = 1.5,
    EL_MIN = 0.18,
    EL_MAX = 1.3,
    D_MIN = 4,
    D_MAX = 30;
  var camTween = null;
  var HOME_TARGET = new T.Vector3(1.4, 0.9, 0.1); // centro de la sala (x de -5 a 8, z de -4 a 5)
  var target = HOME_TARGET.clone();
  var aspect = 1;
  var panMode = false; // modo «mano»: arrastrar mueve la cámara de lado en vez de girarla

  function goHome() {
    camTween = { t: 0, from: { az: cam.az, el: cam.el, dist: cam.dist, target: target.clone() } };
  }
  // distancia efectiva de la cámara (en pantallas angostas se aleja un poco)
  function camDist() {
    return cam.dist * (aspect < 1.25 ? Math.pow(1.25 / aspect, 0.95) : 1);
  }
  function clampTarget() {
    target.x = clamp(target.x, -4.8, 7.8);
    target.y = clamp(target.y, 0.3, 3.8);
    target.z = clamp(target.z, -3.8, 4.8);
  }
  // mueve la cámara en el plano de la pantalla: lo que está bajo el mouse sigue al mouse.
  // Arrastrar hacia arriba o abajo sube o baja la vista (mirando de frente) o la lleva hacia el fondo (mirando desde arriba).
  function panBy(dx, dy) {
    var h = stage.clientHeight || 1;
    var k = (2 * camDist() * Math.tan((camera.fov * Math.PI) / 360)) / h; // unidades de la sala por pixel
    var ca = Math.cos(cam.az),
      sa = Math.sin(cam.az),
      ce = Math.cos(cam.el),
      se = Math.sin(cam.el);
    // derecha de la pantalla: (cos az, 0, -sin az); arriba de la pantalla: (-sin el sin az, cos el, -sin el cos az)
    target.x += -dx * k * ca + dy * k * -se * sa;
    target.y += dy * k * ce;
    target.z += dx * k * sa + dy * k * -se * ca;
    clampTarget();
  }
  // doble clic: acerca la cámara a lo que está bajo el mouse (un cuadro, la foto, un tubo…)
  function focusAt(point) {
    camTween = { t: 0, from: { az: cam.az, el: cam.el, dist: cam.dist, target: target.clone() }, to: { az: cam.az, el: cam.el, dist: Math.max(D_MIN, Math.min(cam.dist, 6)), target: point.clone() } };
  }
  // acerca o aleja hacia el punto que está bajo el mouse, para no perderse al hacer zoom
  var zoomPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  var zoomHit = new T.Vector3();
  function zoomAt(clientX, clientY, newDist) {
    newDist = clamp(newDist, D_MIN, D_MAX);
    var old = cam.dist;
    if (clientX != null) {
      var r = el.getBoundingClientRect();
      nd.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      rc.setFromCamera(nd, camera);
      // primero, el objeto bajo el mouse (pared, cuadro, mueble); si no hay, el plano a la altura de la vista
      var hit = rc.intersectObjects(scene.children, true).filter(function (h) {
        return h.object.visible && !(h.object.material && h.object.material.blending === T.AdditiveBlending);
      })[0];
      var ok = false;
      if (hit) {
        zoomHit.copy(hit.point);
        ok = true;
      } else {
        zoomPlane.constant = -target.y;
        ok = !!rc.ray.intersectPlane(zoomPlane, zoomHit);
      }
      if (ok) {
        var f = 1 - newDist / old;
        target.x += (zoomHit.x - target.x) * f;
        target.y += (zoomHit.y - target.y) * f;
        target.z += (zoomHit.z - target.z) * f;
        clampTarget();
      }
    }
    cam.dist = newDist;
  }
  function setPanMode(on) {
    panMode = on;
    var b = $('bPan');
    if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.classList.toggle('pan', on);
  }

  function resize() {
    var w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize);
  resize();

  // =================================================================== entrada del usuario
  var el = renderer.domElement;
  var ptrs = {};
  var nPtrs = 0;
  var dragInfo = null;
  var pinch0 = null;
  var hoverX = 0,
    hoverY = 0,
    hovering = false;
  var rc = new T.Raycaster();
  var nd = new T.Vector2();

  function pinchMid() {
    var k = Object.keys(ptrs);
    var a = ptrs[k[0]],
      b = ptrs[k[1]];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function pinchDist() {
    var k = Object.keys(ptrs);
    var a = ptrs[k[0]],
      b = ptrs[k[1]];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }
  el.addEventListener('pointerdown', function (e) {
    ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    nPtrs++;
    if (nPtrs === 1) {
      // clic derecho, rueda apretada, Shift o el modo «mano»: mover de lado
      var pan = panMode || e.button === 1 || e.button === 2 || e.shiftKey;
      dragInfo = { sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, pan: pan };
      if (pan) el.classList.add('grabbing');
    } else {
      if (dragInfo) dragInfo.moved = true;
      var m = pinchMid();
      pinch0 = { d: pinchDist(), dist: cam.dist, mx: m.x, my: m.y };
    }
    try {
      el.setPointerCapture(e.pointerId);
    } catch (x) {}
    camTween = null;
  });
  el.addEventListener('pointermove', function (e) {
    var r = el.getBoundingClientRect();
    hoverX = ((e.clientX - r.left) / r.width) * 2 - 1;
    hoverY = ((e.clientY - r.top) / r.height) * 2 - 1;
    hovering = true;
    if (!ptrs[e.pointerId]) return;
    ptrs[e.pointerId].x = e.clientX;
    ptrs[e.pointerId].y = e.clientY;
    if (nPtrs >= 2 && pinch0) {
      // dos dedos: pellizcar acerca y arrastrar mueve de lado
      var m = pinchMid();
      zoomAt(m.x, m.y, (pinch0.dist * pinch0.d) / pinchDist());
      panBy(m.x - pinch0.mx, m.y - pinch0.my);
      pinch0.mx = m.x;
      pinch0.my = m.y;
    } else if (dragInfo) {
      if (Math.abs(e.clientX - dragInfo.sx) + Math.abs(e.clientY - dragInfo.sy) > 6) dragInfo.moved = true;
      if (dragInfo.moved && dragInfo.pan) {
        panBy(e.clientX - dragInfo.lx, e.clientY - dragInfo.ly);
      } else if (dragInfo.moved) {
        cam.az = clamp(cam.az - (e.clientX - dragInfo.lx) * 0.008, AZ_MIN, AZ_MAX);
        cam.el = clamp(cam.el + (e.clientY - dragInfo.ly) * 0.006, EL_MIN, EL_MAX);
      }
      dragInfo.lx = e.clientX;
      dragInfo.ly = e.clientY;
    }
  });
  function endPointer(e, canceled) {
    if (!ptrs[e.pointerId]) return;
    var wasClick = nPtrs === 1 && dragInfo && !dragInfo.moved && !canceled;
    delete ptrs[e.pointerId];
    nPtrs = Math.max(0, nPtrs - 1);
    if (nPtrs < 2) pinch0 = null;
    if (nPtrs === 0) {
      dragInfo = null;
      el.classList.remove('grabbing');
    }
    if (wasClick) onClick(e);
  }
  el.addEventListener('pointerup', function (e) {
    endPointer(e, false);
  });
  el.addEventListener('dblclick', function (e) {
    var r = el.getBoundingClientRect();
    nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    rc.setFromCamera(nd, camera);
    var hits = rc.intersectObjects(scene.children, true).filter(function (h) {
      return h.object.visible && !(h.object.material && h.object.material.blending === T.AdditiveBlending);
    });
    if (!hits.length) return;
    var p = hits[0].point.clone();
    p.x = clamp(p.x, -4.8, 7.8);
    p.y = clamp(p.y, 0.3, 3.8);
    p.z = clamp(p.z, -3.8, 4.8);
    focusAt(p);
  });
  el.addEventListener('pointercancel', function (e) {
    endPointer(e, true);
  });
  el.addEventListener('pointerleave', function () {
    hovering = false;
  });
  el.addEventListener(
    'wheel',
    function (e) {
      e.preventDefault();
      camTween = null;
      zoomAt(e.clientX, e.clientY, cam.dist * Math.exp(e.deltaY * 0.001));
    },
    { passive: false }
  );
  el.addEventListener('contextmenu', function (e) {
    e.preventDefault(); // el clic derecho mueve la cámara
  });

  function insideObj(o, root) {
    while (o) {
      if (o === root) return true;
      o = o.parent;
    }
    return false;
  }
  function isBotObject(o) {
    while (o) {
      if (o === bot.root) return true;
      o = o.parent;
    }
    return false;
  }
  function onClick(e) {
    var r = el.getBoundingClientRect();
    nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    rc.setFromCamera(nd, camera);
    var hits = rc.intersectObjects([bot.root, office.dashMesh, office.board.pivot, office.lightSwitch.pick, office.portrait].concat(funnel.pickables, decisions.pickables, office.trophies.pickables), true);
    if (!hits.length) return;
    if (hits[0].object.userData.lightSwitch) {
      toggleLight();
      return;
    }
    // el retrato familiar: el botcito lo cuenta
    if (hits[0].object.userData.portrait) {
      say(C.say.portrait, 3.5);
      return;
    }
    // un cuadro del muro de logros: el botcito lo cuenta
    var tr = hits[0].object.userData.trophy;
    if (tr) {
      if (tr.empty) say(C.say.trophyEmpty, 3.2);
      else
        say(
          fmt(tr.success >= tr.goal ? C.say.trophyGoal : C.say.trophy, {
            n: tr.n,
            success: tr.success,
            goal: tr.goal,
            changes: tr.applied ? tr.applied + (tr.applied === 1 ? ' cambio' : ' cambios') : 'sin cambios'
          }),
          4
        );
      return;
    }
    if (hits[0].object.userData.key) {
      openLights(hits[0].object.userData.key);
      return;
    }
    // un objeto de decisión (reloj, libreta, caja, router, calendario): abre su sugerencia si ya existe
    if (hits[0].object.userData.sug) {
      focusSuggestion(hits[0].object.userData.sug);
      return;
    }
    if (insideObj(hits[0].object, office.board.pivot)) {
      openLights();
      return;
    }
    if (hits[0].object === office.dashMesh) openZoom();
    else if (isBotObject(hits[0].object)) botClick();
  }

  // =================================================================== dashboard ampliado
  var zoomEl = $('zoom'),
    zoomCanvas = $('zoomCanvas');
  function dashView() {
    var camp = S.camp;
    var stats = camp ? camp.stats : S.lastStats || emptyStats();
    var prevSuccess = null,
      prevKpis = null;
    // la campaña de mañana se compara con la de hoy en el mismo momento (barra y métricas de impacto)
    if (S.which === 'tomorrow' && camp) {
      if (camp.finished && S.todayStats) prevKpis = OD.kpis(S.todayStats);
      else if (S.prev) {
        var then = OD.historyAt(S.prev, camp.u);
        if (then) prevKpis = OD.kpis(then);
      }
      if (S.prev) prevSuccess = OD.successAt(S.prev, camp.u);
    }
    return {
      stats: stats,
      goal: C.goal,
      title: 'Campaña · ' + C.campaignName,
      live: S.phase === 'running' || S.phase === 'running-wake',
      statusText:
        S.phase === 'idle'
          ? 'En espera'
          : S.phase === 'done' || (camp && camp.finished)
          ? 'Terminada'
          : 'En vivo' + (camp ? ' · ' + clockText(camp.u) : ''),
      prevSuccess: prevSuccess,
      kpis: OD.kpis(stats),
      topMotive: topMotive(stats),
      prevKpis: prevKpis,
      hours: stats.dialed > 0 ? OD.humanHours(stats) : null,
      feed: recentCalls(camp, 6),
      active: activeCalls(camp),
      bot: {
        name: custom.name,
        color: custom.color,
        status: (C.status[S.status] || C.status.working)[0],
        statusColor: (C.status[S.status] || C.status.working)[1],
        sugs: $('sugList').children.length,
        applied: S.applied.length
      }
    };
  }
  // últimas llamadas que el empleado digital terminó de revisar (la más reciente primero)
  function recentCalls(camp, n) {
    var out = [];
    if (!camp) return out;
    for (var i = camp.cursor - 1; i >= 0 && out.length < n; i--) {
      var e = camp.events[i];
      if (e.type === 'end' || (e.type === 'decide' && !e.c.answered)) {
        out.push({
          n: e.c.i + 1,
          time: clockText(e.u),
          o: e.c.o,
          motive: e.c.motive && C.motives[e.c.motive] ? C.motives[e.c.motive].name : null,
          fresh: !camp.finished && camp.u - e.u < 0.005
        });
      }
    }
    return out;
  }
  // llamadas timbrando o en conversación en este momento
  function activeCalls(camp) {
    if (!camp || camp.finished) return 0;
    var n = 0;
    for (var i = 0; i < camp.calls.length; i++) {
      var st = camp.lightState(i);
      if (st === 1 || st === 2) n++;
    }
    return n;
  }
  function emptyStats() {
    return { dialed: 0, decided: 0, ended: 0, answered: 0, noAnswer: 0, voicemail: 0, notHolder: 0, cut: 0, callback: 0, notInterested: 0, success: 0, motives: {} };
  }
  // ---- diálogos (dashboard ampliado y resumen): guardan el foco al abrir y lo devuelven al cerrar
  var lastFocus = null;
  function openDialogs() {
    return [$('call'), $('guion'), $('lights'), $('zoom'), $('summary')].filter(function (d) {
      return !d.hidden;
    });
  }
  function rememberFocus() {
    if (!openDialogs().length) lastFocus = document.activeElement;
  }
  function restoreFocus() {
    if (openDialogs().length) return;
    var f = lastFocus;
    lastFocus = null;
    function usable(n) {
      return n && n !== document.body && n.focus && document.body.contains(n) && !n.disabled && !n.closest('[hidden]');
    }
    // si el elemento de antes ya no está disponible, el foco va al botón principal visible
    if (!usable(f)) f = [$('bSummary'), $('bNext'), $('bSim')].filter(usable)[0];
    if (f) f.focus();
  }
  // ---- tablero ampliado: todas las lucecitas en grande
  var lightsEl = $('lights'),
    lightsCv = $('lightsCanvas'),
    lightHover = -1,
    lightsFilter = null;
  var LEGEND = [
    ['Aceptó el plan', C.colors.success],
    ['Timbró sin respuesta', C.colors.noAnswer],
    ['Buzón de voz', C.colors.voicemail],
    ['No es titular', C.colors.notHolder],
    ['Llamada cortada', C.colors.cut],
    ['Volver a llamar', C.colors.callback],
    ['No interesado', C.colors.notInterested],
    ['En curso', C.colors.talking],
    ['Aún no se marca', '#1F2321']
  ];
  (function () {
    var lg = $('lightsLegend');
    LEGEND.forEach(function (l) {
      var sp = el_('span');
      var dot = el_('i');
      dot.style.background = l[1];
      sp.appendChild(dot);
      sp.appendChild(document.createTextNode(l[0]));
      lg.appendChild(sp);
    });
  })();
  function drawLights() {
    var camp = S.camp,
      ctx = lightsCv.getContext('2d'),
      W = lightsCv.width,
      H = lightsCv.height,
      cols = office.board.cols,
      rows = office.board.rows,
      cell = Math.min((W - 40) / cols, (H - 40) / rows),
      ox = (W - cell * cols) / 2,
      oy = (H - cell * rows) / 2;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < cols * rows; i++) {
      var x = ox + (i % cols) * cell,
        y = oy + Math.floor(i / cols) * cell;
      var col = C.colors.ringing,
        a = 1,
        c = camp && camp.calls[i];
      var hex = '#1F2321';
      if (c) {
        var st = camp.lightState(i);
        if (st === 1) hex = C.colors.ringing;
        else if (st === 2) hex = C.colors.talking;
        else if (st === 3) hex = C.colors[c.o] || C.colors.answered;
        // abierto desde un tubo: solo se destacan las llamadas de ese resultado
        if (lightsFilter && !(st === 3 && c.o === lightsFilter)) a = 0.16;
      } else if (lightsFilter) a = 0.16;
      ctx.globalAlpha = a;
      ctx.fillStyle = hex;
      rr(ctx, x + cell * 0.1, y + cell * 0.1, cell * 0.8, cell * 0.8, cell * 0.2);
      ctx.fill();
      if (i === lightHover) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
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
  function lightAt(e) {
    var r = lightsCv.getBoundingClientRect(),
      W = lightsCv.width,
      H = lightsCv.height,
      cols = office.board.cols,
      rows = office.board.rows,
      cell = Math.min((W - 40) / cols, (H - 40) / rows),
      px = ((e.clientX - r.left) / r.width) * W - (W - cell * cols) / 2,
      py = ((e.clientY - r.top) / r.height) * H - (H - cell * rows) / 2,
      cx = Math.floor(px / cell),
      cy = Math.floor(py / cell);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
    return cy * cols + cx;
  }
  lightsCv.addEventListener('click', function (e) {
    var i = lightAt(e);
    if (i >= 0) openCall(i);
  });
  lightsCv.addEventListener('mousemove', function (e) {
    var i = lightAt(e);
    if (i !== lightHover) {
      lightHover = i;
      drawLights();
    }
  });
  lightsCv.addEventListener('mouseleave', function () {
    lightHover = -1;
    drawLights();
  });
  // filter: resultado a destacar (al abrir desde un tubo del muro), o nada para ver todas
  function openLights(filter) {
    lightsFilter = typeof filter === 'string' ? filter : null;
    var n = lightsFilter && S.camp ? S.camp.stats[lightsFilter] || 0 : 0;
    $('lightsTitle').textContent = lightsFilter ? outcomeName(lightsFilter) + ' · ' + n + (n === 1 ? ' llamada' : ' llamadas') : 'Las ' + C.totalCalls + ' llamadas de la campaña';
    rememberFocus();
    lightsEl.hidden = false;
    drawLights();
    $('lightsClose').focus();
  }
  function closeLights() {
    if (lightsEl.hidden) return;
    lightsEl.hidden = true;
    lightsFilter = null;
    restoreFocus();
  }
  function outcomeName(key) {
    if (key === 'success') return 'Aceptaron el plan';
    var t = C.tubes.filter(function (x) {
      return x.key === key;
    })[0];
    return t ? t.name : key;
  }
  $('lightsClose').addEventListener('click', closeLights);
  lightsEl.addEventListener('click', function (e) {
    if (e.target === lightsEl) closeLights();
  });

  // ---- detalle de una llamada (clic en una lucecita de la tablet)
  var callEl = $('call');
  function openCall(i) {
    var camp = S.camp;
    if (!camp || !camp.calls[i]) return;
    var c = camp.calls[i];
    var st = camp.lightState(i);
    var body = $('callBody');
    body.innerHTML = '';
    $('callTitle').textContent = 'Llamada n.º ' + (i + 1);
    if (st < 3) {
      $('callSub').textContent = 'Campaña · ' + C.campaignName;
      $('callBadge').textContent = st === 0 ? 'Aún no se marca' : st === 1 ? 'Timbrando' : 'En conversación';
      body.appendChild(el_('p', 'callNote', st === 0 ? 'Esta llamada todavía no sale. Espera a que la campaña avance.' : 'Esta llamada sigue en curso. Cuando termine verás qué pasó.'));
    } else {
      var key = C.callScripts[c.motive] ? c.motive : c.o;
      var sc = C.callScripts[key];
      // ejemplo de esta llamada: va rotando entre las llamadas con el mismo resultado,
      // así dos llamadas seguidas del mismo tipo no muestran la misma conversación
      var nth = 0;
      for (var j = 0; j < i; j++) {
        var cj = camp.calls[j];
        if ((C.callScripts[cj.motive] ? cj.motive : cj.o) === key) nth++;
      }
      var ex = sc.examples[nth % sc.examples.length];
      var who = { bot: custom.name, company: custom.company };
      $('callSub').textContent = 'Campaña · ' + C.campaignName + ' · ' + clockText(c.end);
      $('callBadge').textContent = sc.badge;
      if (ex.talk.length) {
        var talk = el_('div', 'talk');
        talk.appendChild(el_('small', '', 'Conversación de ejemplo, inventada'));
        ex.talk.forEach(function (ln) {
          var isBot = ln[0] === 'bot';
          var b = el_('div', 'bub ' + (isBot ? 'lia' : 'cli') + (ln[2] === 'bad' ? ' hot' : ''));
          b.appendChild(el_('b', '', isBot ? custom.name : ln[0]));
          b.appendChild(document.createTextNode(fmt(ln[1], who)));
          talk.appendChild(b);
        });
        body.appendChild(talk);
      }
      var note = el_('div', 'callNote');
      note.appendChild(el_('strong', '', 'Lo que concluyó Claude'));
      note.appendChild(document.createTextNode(ex.concl));
      body.appendChild(note);
      var sg = sc.sug && C.suggestions.filter(function (x) {
        return x.id === sc.sug;
      })[0];
      if (sg) {
        var rel = el_('div', 'callNote');
        rel.appendChild(el_('strong', '', 'Oportunidad de mejora que salió de esto'));
        rel.appendChild(document.createTextNode(sg.label + ' · ' + sg.effect.charAt(0).toLowerCase() + sg.effect.slice(1)));
        body.appendChild(rel);
      }
    }
    rememberFocus();
    callEl.hidden = false;
    $('callClose').focus();
  }
  function closeCall() {
    if (callEl.hidden) return;
    callEl.hidden = true;
    restoreFocus();
  }
  $('callClose').addEventListener('click', closeCall);
  callEl.addEventListener('click', function (e) {
    if (e.target === callEl) closeCall();
  });

  // ---- asesoría de Lía: guion de ventas con ramas, árbol animado y propuesta descargable
  var guionEl = $('guion'),
    gCv = $('gCanvas');
  var G = { tone: 'formal', data: null, lay: null, dpr: 1, t0: 0, raf: 0, T: 0, sel: null, hover: null, timers: [], focusKey: null, growing: false, dimT0: 0 };
  (function () {
    var lg = $('gLegend');
    Object.keys(OD.Guion.TYPES).forEach(function (k) {
      var sp = el_('span');
      var dot = el_('i');
      dot.style.background = OD.Guion.TYPES[k].color;
      sp.appendChild(dot);
      sp.appendChild(document.createTextNode(OD.Guion.TYPES[k].name));
      lg.appendChild(sp);
    });
    lg.appendChild(el_('span', 'gRefHint', 'Cada línea = un posible camino de la conversación'));
    lg.appendChild(el_('span', 'gRefHint', '↪ atajo a un paso que ya está en el guion'));
  })();
  Array.prototype.forEach.call(guionEl.querySelectorAll('.gTone'), function (b) {
    b.addEventListener('click', function () {
      setTone(b.dataset.tone);
    });
    // flechas dentro del grupo de tonos, como en un grupo de opciones
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      e.stopPropagation();
      var next = G.tone === 'formal' ? 'cercano' : 'formal';
      setTone(next);
      guionEl.querySelector('.gTone[data-tone="' + next + '"]').focus();
    });
  });
  function setTone(t) {
    G.tone = t;
    Array.prototype.forEach.call(guionEl.querySelectorAll('.gTone'), function (b) {
      var on = b.dataset.tone === t;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  // sugerencias que salieron en el panel: el guion las usa como evidencia
  function seenSugs() {
    return Array.prototype.map.call(sugList.children, function (li) {
      return li.dataset.id;
    });
  }
  function gShow(step) {
    $('gForm').hidden = step !== 'form';
    $('gWork').hidden = step !== 'work';
    $('gResult').hidden = step !== 'result';
    guionEl.querySelector('.guionCard').classList.toggle('wide', step === 'result');
  }
  function gClearTimers() {
    G.timers.forEach(clearTimeout);
    G.timers = [];
    cancelAnimationFrame(G.raf);
    G.raf = 0;
    G.growing = false;
  }
  // fromId: la oportunidad de mejora desde la que se pidió la asesoría ('precio', 'insistencia'…)
  function openGuion(fromId) {
    G.focusKey = typeof fromId === 'string' ? fromId : null;
    $('gSub').textContent = 'Asesoría de ' + custom.name + ' · Ventas';
    $('gTitle').textContent = 'Guion de ventas';
    $('gLead').textContent =
      custom.name + ' estudia el objetivo de la campaña y lo que vio en las llamadas, y te arma un guion de ventas con los posibles caminos del flujo de la conversación, según lo que responda el cliente. Incluye las objeciones y el vocabulario que conviene usar.';
    var goal = $('gGoal');
    goal.innerHTML = '';
    var rows = [
      ['Campaña', '«' + C.campaignName + '» · ' + custom.company],
      ['Objetivo', 'Pasar al plan de 20 GB (el doble de gigas)'],
      ['Precio', '$9.900 más al mes']
    ];
    var seen = seenSugs()
      .map(function (id) {
        var s = C.suggestions.filter(function (x) {
          return x.id === id;
        })[0];
        return s && (id === 'precio' || id === 'insistencia' || id === 'recontacto') ? s.title : null;
      })
      .filter(Boolean);
    if (seen.length) rows.push(['Lo que vio', seen.join(' · ')]);
    rows.forEach(function (r) {
      var d = el_('div');
      d.appendChild(el_('span', '', r[0]));
      d.appendChild(el_('b', '', r[1]));
      goal.appendChild(d);
    });
    $('gCompany').value = custom.company;
    setTone(G.tone);
    gClearTimers();
    gShow('form');
    rememberFocus();
    guionEl.hidden = false;
    $('gCompany').focus();
  }
  function closeGuion() {
    if (guionEl.hidden) return;
    gClearTimers();
    guionEl.hidden = true;
    restoreFocus();
  }
  function buildGuion() {
    var empresa = $('gCompany').value.trim() || custom.company;
    G.data = OD.Guion.build({ bot: custom.name, empresa: empresa, tono: G.tone, seen: seenSugs(), campaign: C.campaignName, focus: G.focusKey });
    $('gTitle').textContent = 'Guion para ' + empresa;
    gShow('work');
    // Lía se pone a analizar en la oficina (se ve detrás del diálogo translúcido)
    tempFace('analizando', 3.2);
    say('Déjame estudiar la campaña…', 2.6);
    var lines = ['Estudio el objetivo de la campaña…', 'Reviso por qué dijeron que no…', 'Armo los caminos y las objeciones…'];
    var gap = bot.reduceMotion ? 350 : 750;
    lines.forEach(function (t, i) {
      G.timers.push(
        setTimeout(function () {
          $('gStatus').textContent = t;
        }, i * gap)
      );
    });
    G.timers.push(
      setTimeout(function () {
        gShow('result');
        startTree();
        tempFace('sonriente', 2);
        say(G.data.focus ? 'Te marqué en ámbar dónde se perdían clientes.' : '¡Listo! Toca cada paso para ver qué digo.', 3);
        $('gDownload').focus();
      }, lines.length * gap)
    );
  }
  function startTree() {
    G.lay = OD.Guion.layout();
    G.dpr = Math.min(2, window.devicePixelRatio || 1);
    gCv.width = Math.round(G.lay.W * G.dpr);
    gCv.height = Math.round(G.lay.H * G.dpr);
    G.sel = null;
    G.hover = null;
    renderDetail(null);
    var total = OD.Guion.totalT(G.lay);
    var first = G.data.focus ? G.data.focus.fail : 'N1';
    if (bot.reduceMotion) {
      G.T = Infinity;
      G.growing = false;
      selectStep(first);
      return;
    }
    G.growing = true;
    G.t0 = performance.now();
    (function frame(now) {
      if (G.growing) {
        G.T = ((now - G.t0) / 1000) * (total / 2.8);
        if (G.T >= total) {
          G.T = Infinity;
          G.growing = false;
          G.dimT0 = now;
          selectStep(first);
          // sin camino que iluminar no hace falta seguir animando
          if (!G.data.focus) {
            G.raf = 0;
            return;
          }
        }
      }
      drawTree(now);
      G.raf = requestAnimationFrame(frame);
    })(G.t0);
  }
  function drawTree(now) {
    if (!G.lay) return;
    var ctx = gCv.getContext('2d');
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    var opt = { T: G.T, sel: G.sel, hover: G.hover };
    // camino donde fallaba la campaña: cuando terminan de crecer las ramas, el resto se atenúa y el camino late
    if (G.data && G.data.focus) {
      opt.focus = G.data.focus;
      if (G.growing) opt.dim = 0;
      else if (bot.reduceMotion) {
        opt.dim = 1;
        opt.pulse = 0.5;
      } else {
        var t = ((now || performance.now()) - G.dimT0) / 1000;
        opt.dim = Math.min(1, t / 0.6);
        opt.pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
      }
    }
    OD.Guion.draw(ctx, G.lay, opt);
  }
  function selectStep(id) {
    G.sel = id;
    drawTree();
    renderDetail(id);
  }
  // detalle del paso elegido: la frase en el tono elegido, la alternativa y a dónde lleva cada respuesta
  function renderDetail(id) {
    var box = $('gDetail');
    box.innerHTML = '';
    if (!id || !G.data) {
      box.appendChild(el_('p', 'gHint', 'Mira cómo se arma el flujo: cada línea es un posible camino de la conversación, según lo que responda el cliente.'));
      return;
    }
    var s = G.data.byId[id],
      tp = OD.Guion.TYPES[s.type];
    var head = el_('div', 'gdHead');
    var dot = el_('i');
    dot.style.background = tp.color;
    head.appendChild(dot);
    head.appendChild(el_('b', '', s.n + '. ' + s.title));
    head.appendChild(el_('span', '', tp.name));
    box.appendChild(head);
    if (G.data.focus && id === G.data.focus.fail) box.appendChild(el_('p', 'gdFail', G.data.focus.why));
    if (s.heard) box.appendChild(el_('p', 'gdHeard', 'Cuando el cliente dice ' + s.heard));
    var q = el_('blockquote', '', '«' + s.text + '»');
    q.style.borderColor = tp.color;
    box.appendChild(q);
    box.appendChild(el_('p', 'gdAlt', 'En tono ' + (G.data.tone === 'formal' ? 'cercano' : 'formal') + ': «' + s.alt + '»'));
    if (s.note) box.appendChild(el_('p', 'gdNote', 'Clave: ' + s.note));
    if (s.routes.length) {
      var rt = el_('div', 'gdRoutes');
      s.routes.forEach(function (r) {
        var b = el_('button', 'gRoute');
        b.type = 'button';
        b.appendChild(el_('span', '', r.say));
        var to = el_('b', '', '→ ' + r.title);
        to.style.color = OD.Guion.TYPES[r.type].color;
        b.appendChild(to);
        b.addEventListener('click', function () {
          selectStep(r.to);
        });
        rt.appendChild(b);
      });
      box.appendChild(rt);
    } else if (s.end) box.appendChild(el_('p', 'gdEnd', '→ ' + s.end));
  }
  function treePoint(e) {
    var r = gCv.getBoundingClientRect();
    return OD.Guion.hit(G.lay, ((e.clientX - r.left) / r.width) * G.lay.W, ((e.clientY - r.top) / r.height) * G.lay.H);
  }
  gCv.addEventListener('click', function (e) {
    if (!G.lay || G.growing) return;
    var it = treePoint(e);
    if (it) selectStep(it.id);
  });
  gCv.addEventListener('mousemove', function (e) {
    if (!G.lay || G.growing) return;
    var it = treePoint(e);
    gCv.style.cursor = it ? 'pointer' : '';
    if (it !== G.hover) {
      G.hover = it;
      drawTree();
    }
  });
  gCv.addEventListener('mouseleave', function () {
    if (G.hover) {
      G.hover = null;
      drawTree();
    }
  });
  $('gBuild').addEventListener('click', buildGuion);
  $('gCompany').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') buildGuion();
  });
  $('gBack').addEventListener('click', function () {
    gClearTimers();
    gShow('form');
    $('gCompany').focus();
  });
  $('gDownload').addEventListener('click', function () {
    if (!G.data) return;
    var bytes = OD.Docx.build(G.data, OD.Guion.png(2));
    var name = ('Propuesta guion ventas - ' + G.data.empresa).replace(/[\\/:*?"<>|]+/g, '').trim();
    OD.Docx.download(bytes, name + '.docx');
    say('¡Listo! Ahí tienes la propuesta del guion.', 3);
  });
  $('gClose').addEventListener('click', closeGuion);
  guionEl.addEventListener('click', function (e) {
    if (e.target === guionEl) closeGuion();
  });

  function openZoom() {
    rememberFocus();
    zoomEl.hidden = false;
    drawZoom();
    $('zoomClose').focus();
  }
  function closeZoom() {
    if (zoomEl.hidden) return;
    zoomEl.hidden = true;
    restoreFocus();
  }
  function drawZoom() {
    // el botón de acelerar solo tiene sentido mientras la campaña corre
    var boostBtn = $('zoomBoost'),
      run = S.phase === 'running' && S.camp && !S.camp.finished;
    if (boostBtn.hidden === !!run) boostBtn.hidden = !run;
    var view = dashView();
    view.mode = 'zoom';
    OD.drawDashboard(zoomCanvas.getContext('2d'), zoomCanvas.width, zoomCanvas.height, view);
    zoomCanvas.setAttribute('aria-label', dashText(view));
  }
  $('zoomClose').addEventListener('click', closeZoom);
  // los datos se llenan en cámara rápida: lo que falta de campaña pasa en unos 2,5 segundos
  $('zoomBoost').addEventListener('click', function () {
    var camp = S.camp;
    if (S.phase !== 'running' || !camp || camp.finished) return;
    S.boost = Math.max(1, (camp.duration * (1 - camp.u)) / (2.5 * S.speed));
    this.disabled = true;
    this.textContent = '⏩ Acelerando…';
    $('zoomClose').focus();
  });
  function resetBoost() {
    S.boost = 1;
    var b = $('zoomBoost');
    b.disabled = false;
    b.textContent = '⏩ Acelerar para demo';
  }
  zoomEl.addEventListener('click', function (e) {
    if (e.target === zoomEl) closeZoom();
  });
  document.addEventListener('keydown', function (e) {
    // flechas: mover la cámara de lado (si no se está escribiendo)
    var tagN = e.target && e.target.tagName;
    if (tagN !== 'INPUT' && tagN !== 'TEXTAREA' && tagN !== 'SELECT' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      var step = 40;
      var mv = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (mv) {
        e.preventDefault();
        camTween = null;
        panBy(mv[0], mv[1]);
        return;
      }
    }
    if (e.key === 'Escape') {
      if (!callEl.hidden) {
        closeCall();
        return;
      }
      if (!guionEl.hidden) {
        closeGuion();
        return;
      }
      closeLights();
      closeZoom();
      closeSummary();
      setCustomOpen(false);
      return;
    }
    // con un diálogo abierto, Tab no sale de él
    if (e.key === 'Tab') {
      var dlg = openDialogs()[0];
      if (!dlg) return;
      var items = Array.prototype.filter.call(dlg.querySelectorAll('button, [href], input, summary, [tabindex]:not([tabindex="-1"])'), function (n) {
        return !n.disabled && n.offsetParent !== null;
      });
      if (!items.length) return;
      var first = items[0],
        last = items[items.length - 1];
      if (!dlg.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // motivo de rechazo más frecuente entre las conversaciones ya terminadas
  function topMotive(s) {
    var best = null;
    Object.keys(s.motives || {}).forEach(function (k) {
      if (!best || s.motives[k] > s.motives[best]) best = k;
    });
    return best ? { name: C.motives[best].short, n: s.motives[best], text: C.motives[best].name + ' (' + s.motives[best] + ')' } : { name: '—', n: 0, text: 'sin datos' };
  }
  // texto del dashboard para lectores de pantalla (el dashboard en sí es un dibujo)
  function dashText(v) {
    var s = v.stats,
      k = v.kpis;
    var t =
      v.title + '. ' + v.statusText + '. ' +
      'Aceptaciones: ' + s.success + ' de la meta de ' + v.goal + (v.prevSuccess !== null ? ' (campaña anterior en este momento: ' + v.prevSuccess + ')' : '') + '. ' +
      'Llamadas realizadas ' + s.dialed + ', contestadas ' + s.answered + ', no contestadas ' + s.noAnswer + ', buzón de voz ' + s.voicemail +
      ', no es titular ' + s.notHolder + ', cortadas ' + s.cut + ', volver a llamar ' + s.callback + ', no interesado ' + s.notInterested + '.';
    if (k) {
      t +=
        ' Resumen, cifras de demostración: contestaron ' + s.answered + ' de ' + s.decided + ', aceptaron ' + s.success + ' de ' + s.ended +
        ', piden que los llamen después ' + k.pending + ', motivo principal de rechazo ' + topMotive(s).text + '.';
    }
    if (v.bot) t += ' ' + v.bot.name + ': ' + v.bot.status + ', ' + v.active + ' llamadas en curso, ' + v.bot.sugs + ' oportunidades de mejora.';
    if (v.feed && v.feed.length) {
      var f = v.feed[0];
      t += ' Última llamada revisada: n.º ' + f.n + ' a las ' + f.time + ', ' + outcomeName(f.o).toLowerCase() + '.';
    }
    return t;
  }

  // =================================================================== guion del botcito (tareas en fila)
  var Q = [];
  var cur = null;
  // suelta lo que tenga en las manos y deja todo en su sitio (si una rutina se interrumpe)
  function dropProps() {
    bot.prop = null;
    bot.lean = 0;
    bot.squat = 0;
    office.water(false);
    office.dumbbells.visible = true;
    office.foodBag.visible = true;
    office.catGo('rest');
    office.kibble(0);
  }
  function clearQ() {
    Q.length = 0;
    cur = null;
    dropProps();
  }
  function push(t) {
    Q.push(t);
  }
  function tickQ(dt) {
    if (!cur) {
      cur = Q.shift();
      if (!cur) return;
      if (cur.s) cur.s();
    }
    var done = cur.u ? cur.u(dt) : true;
    if (done) {
      if (cur.e) cur.e();
      cur = null;
    }
  }
  function Wait(sec) {
    var t = 0;
    return {
      s: function () {
        t = 0;
      },
      u: function (dt) {
        t += dt;
        return t >= sec;
      }
    };
  }
  function Do(fn) {
    return { s: fn };
  }
  function Tween(sec, fn, init) {
    var t = 0;
    return {
      s: function () {
        t = 0;
        if (init) init();
        fn(0);
      },
      u: function (dt) {
        t += dt;
        var p = Math.min(1, t / sec);
        fn(ease(p));
        return p >= 1;
      }
    };
  }
  function Move(pts, speed) {
    var i = 0;
    return {
      s: function () {
        i = 0;
        bot.walk = true;
        if (['party', 'cat', 'gym', 'plant', 'coffee', 'thinking'].indexOf(S.status) < 0) setStatus('walking');
      },
      u: function (dt) {
        var pos = bot.root.position;
        var p = pts[i];
        var dx = p[0] - pos.x,
          dz = p[1] - pos.z;
        var d = Math.hypot(dx, dz);
        var step = (speed || 2.4) * dt;
        if (d > 0.001) targetYaw = Math.atan2(dx, dz);
        if (d <= step) {
          pos.x = p[0];
          pos.z = p[1];
          i++;
          if (i >= pts.length) return true;
        } else {
          pos.x += (dx / d) * step;
          pos.z += (dz / d) * step;
        }
        return false;
      },
      e: function () {
        bot.walk = false;
      }
    };
  }
  function SitDown() {
    var y0, s0;
    return Tween(
      0.6,
      function (p) {
        bot.root.position.y = lerp(y0, 0.52, p);
        bot.sit = lerp(s0, 1, p);
      },
      function () {
        y0 = bot.root.position.y;
        s0 = bot.sit;
        targetYaw = 0;
      }
    );
  }
  function StandUp() {
    var y0, s0;
    return Tween(
      0.5,
      function (p) {
        bot.root.position.y = lerp(y0, 0, p);
        bot.sit = lerp(s0, 0, p);
      },
      function () {
        y0 = bot.root.position.y;
        s0 = bot.sit;
      }
    );
  }
  function GoToBed() {
    var f;
    var l0;
    return Tween(
      1.4,
      function (p) {
        bot.root.position.x = lerp(f.x, BED.x, p);
        bot.root.position.z = lerp(f.z, BED.z, p);
        bot.root.position.y = lerp(0, BED.y, p) + Math.sin(p * Math.PI) * 0.35;
        bot.lie = lerp(l0, 1, p);
      },
      function () {
        f = bot.root.position.clone();
        l0 = bot.lie;
        targetYaw = 0;
      }
    );
  }
  function GetOutOfBed() {
    var to = office.points.bedside;
    return Tween(
      1.3,
      function (p) {
        bot.root.position.x = lerp(BED.x, to[0], p);
        bot.root.position.z = lerp(BED.z, to[1], p);
        bot.root.position.y = lerp(BED.y, 0, p) + Math.sin(p * Math.PI) * 0.3;
        bot.lie = lerp(1, 0, p);
      },
      function () {
        targetYaw = 0;
      }
    );
  }

  function StandUpIf() {
    var inner = null;
    return {
      s: function () {
        inner = bot.sit > 0.01 ? StandUp() : null;
        if (inner) inner.s();
      },
      u: function (dt) {
        return inner ? inner.u(dt) : true;
      }
    };
  }
  // tarea con tiempo lineal: fn(t, p) con t en segundos y p de 0 a 1
  function Timed(sec, fn) {
    var t = 0;
    return {
      s: function () {
        t = 0;
      },
      u: function (dt) {
        t += dt;
        fn(t, Math.min(1, t / sec));
        return t >= sec;
      }
    };
  }
  function Face(face, arms) {
    return Do(function () {
      if (face) bot.face = face;
      if (arms) bot.arms = arms;
    });
  }
  // ir a la estación: se levanta y camina por la ruta
  function leaveDesk(status, line, route) {
    push(
      Do(function () {
        bot.face = 'sonriente';
        setStatus(status);
        if (line) say(line, 2.6);
      })
    );
    push(Wait(0.5));
    push(StandUp());
    push(Face('concentrado', 'down'));
    push(Move(route, 2.8));
  }
  function backToDesk(route) {
    push(Face('sonriente', 'down'));
    push(Move(route.concat([office.points.chair]), 2.8));
    push(SitDown());
    push(
      Do(function () {
        bot.arms = 'type';
        bot.face = 'concentrado';
        setStatus('working');
      })
    );
  }
  function face(yaw) {
    return Do(function () {
      targetYaw = yaw;
    });
  }

  // corazones que salen de los dos, por turnos: de la cabeza del botcito y de la del gato
  var heartV = new T.Vector3(),
    heartBox = new T.Box3();
  function catHearts(i) {
    if (i % 2) {
      office.catHead(heartV);
      heartV.y += 0.3;
    } else {
      heartBox.setFromObject(bot.root);
      heartV.copy(bot.root.position);
      heartV.y = heartBox.max.y + 0.1;
    }
    office.hearts(heartV.x, heartV.y, heartV.z);
  }

  // el gato, curioso: durante la campaña se acerca a mirar el tubo donde acaba de caer una bolita.
  // Tras unas cuantas visitas se le pasa la curiosidad y vuelve a dormir un rato.
  var catSpotV = new T.Vector3();
  function catCuriosity(dt) {
    if (S.phase !== 'running' || !S.camp || S.status === 'cat' || office.catMode() === 'eat') return;
    S.catT -= dt;
    if (S.catT > 0) return;
    S.catVisits++;
    if (S.catVisits > 5) {
      S.catVisits = 0;
      S.catT = 16; // siesta
      return;
    }
    var last = recentCalls(S.camp, 1)[0];
    var spot = last && funnel.catSpot(last.o, catSpotV);
    if (!spot) {
      S.catT = 1.5;
      return;
    }
    office.catWatch(spot.x, spot.z);
    S.catT = 4.5 + Math.random() * 2.5;
  }

  // ---- el gato: le sirve comida y lo acaricia
  function seqCat() {
    var p = office.points;
    // por detrás, rodeando la esquina de la cama y bajando por el pasillo de la derecha (x = sideX)
    leaveDesk('cat', C.say.cat, [[p.bedCorner[0], p.chair[1]], p.bedCorner, [p.sideX, -1.15], [p.sideX, 1.0], p.bag]);
    push(face(0));
    push(Tween(0.5, function (k) { bot.lean = k; }));
    push(
      Do(function () {
        bot.prop = 'food';
        office.foodBag.visible = false;
      })
    );
    push(Tween(0.5, function (k) { bot.lean = 1 - k; }));
    push(Move([p.catPour], 2.6));
    push(face(Math.atan2(5.45 - p.catPour[0], 2.0 - p.catPour[1])));
    push(
      Do(function () {
        bot.arms = 'pour';
        office.catGo('eat');
      })
    );
    var hb = 0,
      hn = 0;
    push(
      Timed(1.8, function (t, k) {
        bot.lean = 0.35 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5);
        office.kibble(Math.min(1, k * 2));
        if (k > 0.3 && t - hb > 0.45) {
          hb = t;
          catHearts(hn++);
        }
      })
    );
    push(
      Do(function () {
        bot.prop = null;
        bot.lean = 0;
        office.foodBag.visible = true;
        bot.arms = 'down';
        bot.face = 'feliz';
      })
    );
    push(Move([p.catPat], 2.4));
    push(face(Math.atan2(5.95 - p.catPat[0], 2.0 - p.catPat[1])));
    push(
      Do(function () {
        bot.arms = 'pat';
        hb = 0;
      })
    );
    push(
      Timed(3.6, function (t, k) {
        office.kibble(1 - 0.85 * k);
        if (t - hb > 0.4) {
          hb = t;
          catHearts(hn++);
        }
      })
    );
    push(
      Do(function () {
        say(C.say.catDone, 2.6);
        office.catGo('rest');
        office.kibble(0);
        bot.arms = 'down';
      })
    );
    push(Wait(0.4));
    backToDesk([[p.sideX, p.catPat[1]], [p.sideX, -1.15], p.bedCorner, [p.bedCorner[0], p.chair[1]]]);
  }

  // ---- pausa activa: pesas, sentadillas y estiramiento
  function seqGym() {
    var p = office.points;
    leaveDesk('gym', C.say.gym, [[-2.6, p.chair[1]], [-2.6, 1.2], p.gym]);
    push(face(0));
    push(Tween(0.5, function (k) { bot.lean = k; }));
    push(
      Do(function () {
        bot.prop = 'dumbbell';
        office.dumbbells.visible = false;
      })
    );
    push(Tween(0.5, function (k) { bot.lean = 1 - k; }));
    push(Face('concentrado', 'curl'));
    push(Wait(3.2));
    push(Face('concentrado', 'press'));
    push(Wait(2.2));
    push(Face('concentrado', 'type'));
    push(
      Timed(3.0, function (t, k) {
        bot.squat = 0.5 - 0.5 * Math.cos(Math.PI * 2 * 3 * k);
      })
    );
    push(Do(function () { bot.squat = 0; }));
    push(Face('feliz', 'up'));
    push(Wait(1.3));
    push(Face('cansado', 'down'));
    push(Do(function () { say(C.say.gymDone, 2.6); }));
    push(Wait(1.0));
    push(Tween(0.5, function (k) { bot.lean = k; }));
    push(
      Do(function () {
        bot.prop = null;
        office.dumbbells.visible = true;
      })
    );
    push(Tween(0.5, function (k) { bot.lean = 1 - k; }));
    backToDesk([[-2.6, 1.2], [-2.6, p.chair[1]]]);
  }

  // ---- la plantita
  function seqPlant() {
    var p = office.points;
    leaveDesk('plant', C.say.plant, [[p.bedCorner[0], p.chair[1]], p.bedCorner, [p.sideX, -1.15], [p.sideX, p.plant[1]], p.plant]);
    push(face(Math.atan2(7.4 - p.plant[0], 0.2 - p.plant[1])));
    push(
      Do(function () {
        bot.prop = 'can';
        bot.arms = 'water';
      })
    );
    push(Wait(0.6));
    push(Do(function () { office.water(true); }));
    push(Wait(2.4));
    push(
      Do(function () {
        office.water(false);
        office.plantPerk();
        bot.prop = null;
        bot.arms = 'down';
        bot.face = 'feliz';
        say(C.say.plantDone, 2.6);
      })
    );
    push(Wait(1.2));
    backToDesk([[p.sideX, p.plant[1]], [p.sideX, -1.15], p.bedCorner, [p.bedCorner[0], p.chair[1]]]);
  }

  // ---- guiones completos
  function seqWake() {
    push(
      Do(function () {
        S.dayTarget = 1;
        bot.face = 'cansado';
        setStatus('walking');
      })
    );
    push(GetOutOfBed());
    push(
      Do(function () {
        bot.arms = 'up';
        bot.face = 'sonriente';
      })
    );
    push(Wait(1.3));
    push(
      Do(function () {
        bot.arms = 'down';
        bot.face = 'concentrado';
      })
    );
    push(Move([office.points.chair], 2.4));
    push(SitDown());
    push(
      Do(function () {
        bot.headset = true;
        bot.arms = 'type';
        bot.face = 'concentrado';
        setStatus('working');
        startSim();
      })
    );
  }

  function seqCoffee() {
    var p = office.points;
    push(
      Do(function () {
        bot.face = 'cansado';
        setStatus('coffee');
      })
    );
    push(Wait(0.9));
    push(StandUp());
    push(
      Do(function () {
        bot.arms = 'down';
        bot.face = 'concentrado';
      })
    );
    push(Move([[p.coffee[0], p.chair[1]], p.coffee], 2.4));
    push(
      Do(function () {
        targetYaw = -Math.PI / 2;
        bot.arms = 'lamp';
        bot.face = 'sonriente';
      })
    );
    push(Wait(1.8));
    push(
      Do(function () {
        bot.cup = true;
        bot.arms = 'cup';
        say(C.say.coffee, 2.6);
      })
    );
    push(Wait(0.8));
    push(Move([[p.coffee[0], p.chair[1]], p.chair], 2.2));
    push(SitDown());
    push(
      Do(function () {
        bot.cup = false;
        office.deskCup.visible = true;
        bot.arms = 'type';
        bot.face = 'concentrado';
        setStatus('working');
      })
    );
  }

  // Terminó la campaña: cae la noche, pero la luz del cuarto queda prendida para revisar los tubos.
  // El botcito se sienta en la cama a disfrutar su tiempo libre y pide que le apaguen la luz.
  function seqBedtime() {
    var p = office.points;
    push(
      Do(function () {
        S.dayTarget = 0.1;
        S.light = true;
        office.setLamp(true);
        bot.headset = false;
        bot.face = 'cansado';
        setStatus('done');
      })
    );
    push(Wait(1.6));
    push(StandUpIf());
    push(
      Do(function () {
        dropProps();
        bot.arms = 'down';
        office.deskCup.visible = false;
        setStatus('walking');
      })
    );
    push(Move([[p.sideX, p.chair[1]], [p.sideX, p.bedFront[1]], p.bedFront], 2.4));
    push(SitOnBed());
    push(
      Do(function () {
        S.bedSeat = true;
        bot.face = 'sonriente';
        setStatus('resting');
        S.restI = 0;
        S.restT = 7; // primero se lee lo que dijo al terminar
        finishDay();
      })
    );
  }

  // sentarse en el borde del pie de la cama (desde el piso, frente a la cama)
  function SitOnBed() {
    var seat = office.points.bedSeat;
    var f, s0;
    return Tween(
      0.9,
      function (p) {
        bot.root.position.x = lerp(f.x, seat[0], p);
        bot.root.position.z = lerp(f.z, seat[1], p);
        bot.root.position.y = lerp(f.y, 0.52, p) + Math.sin(p * Math.PI) * 0.12;
        bot.sit = lerp(s0, 1, p);
      },
      function () {
        f = bot.root.position.clone();
        s0 = bot.sit;
        targetYaw = 0;
      }
    );
  }
  // de sentado en la cama a acostado (al apagar la luz)
  function LieDown() {
    var f, s0;
    return Tween(
      1.2,
      function (p) {
        bot.root.position.x = lerp(f.x, BED.x, p);
        bot.root.position.z = lerp(f.z, BED.z, p);
        bot.root.position.y = lerp(f.y, BED.y, p) + Math.sin(p * Math.PI) * 0.15;
        bot.sit = lerp(s0, 0, p);
        bot.lie = p;
      },
      function () {
        f = bot.root.position.clone();
        s0 = bot.sit;
        targetYaw = 0;
      }
    );
  }
  // de acostado a sentado en la cama (al prender la luz)
  function SitUpInBed() {
    var seat = office.points.bedSeat;
    return Tween(
      1.1,
      function (p) {
        bot.root.position.x = lerp(BED.x, seat[0], p);
        bot.root.position.z = lerp(BED.z, seat[1], p);
        bot.root.position.y = lerp(BED.y, 0.52, p) + Math.sin(p * Math.PI) * 0.15;
        bot.sit = p;
        bot.lie = 1 - p;
      },
      function () {
        targetYaw = 0;
      }
    );
  }

  // el interruptor de la pared: apaga o prende la luz del cuarto
  function toggleLight() {
    if (S.phase === 'running' || S.phase === 'running-wake') {
      say(C.say.lightsBusy, 2.6);
      return;
    }
    S.light = !S.light;
    office.setLamp(S.light);
    if (!S.light) {
      // con la luz apagada, se acuesta a dormir
      if (S.bedSeat) {
        clearQ();
        S.bedSeat = false;
        push(
          Do(function () {
            bot.face = 'cansado';
            bot.arms = 'wave';
            say(C.say.lightsOff, 2.4);
          })
        );
        push(Wait(0.9));
        push(
          Do(function () {
            bot.arms = 'down';
          })
        );
        push(LieDown());
        push(
          Do(function () {
            bot.face = 'dormido';
            setStatus('sleeping');
          })
        );
      }
    } else if (bot.lie > 0.5 && !cur && Q.length === 0) {
      // prendieron la luz: se despierta y se sienta en la cama
      push(SitUpInBed());
      push(
        Do(function () {
          S.bedSeat = true;
          bot.face = 'sonriente';
          setStatus('resting');
          say(S.phase === 'idle' ? C.say.lightsOnIdle : C.say.lightsOnDone, 3.5);
          S.restT = 7;
        })
      );
    }
  }

  function seqParty() {
    var p = office.points;
    // si venía con el café, lo deja en el escritorio antes de celebrar
    if (bot.cup) office.deskCup.visible = true;
    clearQ();
    bot.walk = false;
    bot.cup = false;
    S.ms.party = true;
    push(
      Do(function () {
        setStatus('party');
        bot.face = 'feliz';
        bot.headset = true;
        say('¡Llegamos a la meta!', 3.5);
        startConfetti();
      })
    );
    if (bot.sit > 0.01) push(StandUp());
    push(Move([[p.chair[0] - 1.2, p.chair[1]], [-2.6, p.party[1]], [p.party[0] + 1.4, p.party[1]]], 2.6));
    var t0 = 0;
    push({
      s: function () {
        t0 = 0;
        bot.arms = 'cheer';
        bot.face = 'feliz';
      },
      u: function (dt) {
        t0 += dt;
        bot.root.position.y = Math.abs(Math.sin(t0 * 6)) * 0.34;
        targetYaw = Math.sin(t0 * 1.5) * 0.9;
        return t0 > 6;
      },
      e: function () {
        bot.root.position.y = 0;
      }
    });
    push(
      Do(function () {
        bot.arms = 'down';
        targetYaw = 0;
      })
    );
    push(Move([[-2.6, p.party[1]], [-2.6, -2.4], office.points.chair], 2.6));
    push(SitDown());
    push(
      Do(function () {
        bot.arms = 'type';
        bot.face = 'sonriente';
        setStatus('working');
      })
    );
  }

  // =================================================================== confeti
  var CONF_N = 160;
  var confMesh = new T.InstancedMesh(new T.BoxGeometry(0.12, 0.025, 0.08), new T.MeshBasicMaterial({ color: 0xffffff }), CONF_N);
  confMesh.frustumCulled = false;
  confMesh.visible = false;
  scene.add(confMesh);
  var confData = [];
  var confColors = ['#2BE07A', '#FFFFFF', '#F8D55B', '#1FC468', '#C9CECB', '#9FEFC2'];
  var confActive = false;
  var dummy = new T.Object3D();
  var cc = new T.Color();
  function startConfetti() {
    confMesh.visible = true;
    confActive = true;
    confData = [];
    for (var i = 0; i < CONF_N; i++) {
      confData.push({
        x: 1.5 + (Math.random() - 0.5) * 11,
        y: 5 + Math.random() * 4,
        z: -3 + Math.random() * 7.5,
        vy: -(0.7 + Math.random() * 0.9),
        sw: Math.random() * 6,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        delay: Math.random() * 2.2,
        life: 0
      });
      cc.set(confColors[i % confColors.length]);
      confMesh.setColorAt(i, cc);
    }
    confMesh.instanceColor.needsUpdate = true;
  }
  function stopConfetti() {
    confActive = false;
    confMesh.visible = false;
  }
  function updateConfetti(dt) {
    if (!confActive) return;
    var any = false;
    for (var i = 0; i < CONF_N; i++) {
      var c = confData[i];
      c.life += dt;
      if (c.life > c.delay && c.y > 0.03) {
        c.y += c.vy * dt;
        c.sw += dt * 3;
        c.x += Math.sin(c.sw) * dt * 0.5;
        c.rx += dt * 4;
        c.ry += dt * 3;
      }
      if (c.y > 0.03) any = true;
      dummy.position.set(c.x, Math.max(c.y, 0.03), c.z);
      dummy.rotation.set(c.y > 0.03 ? c.rx : 0, c.y > 0.03 ? c.ry : c.ry, 0);
      dummy.updateMatrix();
      confMesh.setMatrixAt(i, dummy.matrix);
    }
    confMesh.instanceMatrix.needsUpdate = true;
  }

  // =================================================================== campaña
  function startSim() {
    var seed = S.which === 'today' ? C.seeds.today : C.seeds.tomorrow;
    var ids = S.which === 'today' ? [] : S.forceApplied || S.applied;
    // si el cliente aplicó «Lanzar en la tarde», la campaña sale a las 2:00 p. m. y los buzones ya no se amontonan al inicio
    var afternoon = ids.indexOf('horario') >= 0;
    S.clockStart = afternoon ? C.clockStartAfternoon : C.clockStart;
    S.camp = new OD.Campaign(OD.totalsFor(ids), seed, C.duration, OD.motivesFor(ids), { morningVoicemail: !afternoon });
    S.pendingSug = [];
    S.lastSugU = -1;
    // muro de resultados; en la campaña de mañana, cada tubo marca la altura que tuvo hoy
    funnel.load(S.camp, S.which === 'tomorrow' ? S.todayStats : null);
    S.ms = {};
    S.did = {};
    S.phase = 'running';
    S.faceTemp = null;
    S.catT = 8;
    S.catVisits = 0;
    office.board.reset();
    S.camp.on(function (name) {
      if (name === 'goal') onGoal();
      else if (name === 'finish') onFinish();
    });
    setButtons();
  }

  function onGoal() {
    if (S.ms.party) return;
    seqParty();
  }

  function onFinish() {
    var st = S.camp.stats;
    S.lastStats = st;
    hideNotice();
    if (S.which === 'today') {
      detectPatterns(S.camp, true);
      S.prev = S.camp.history;
      S.todayStats = JSON.parse(JSON.stringify(st));
      say(C.say.endToday, 8);
    } else {
      say(resultLine(S.todayStats, st), 5);
    }
    // si el botcito estaba de fiesta, que termine antes de irse a dormir
    seqBedtime();
  }

  // frase del botcito al terminar la campaña de mañana (no dice «mejoramos» si no subieron las aceptaciones)
  function resultLine(a, b) {
    if (b.success >= C.goal) return C.say.endTomorrow;
    var before = a ? a.success : b.success;
    return fmt(b.success > before ? C.say.endPartial : C.say.endNoGain, { before: before, after: b.success });
  }

  function finishDay() {
    S.phase = 'done';
    S.lastStats = S.camp.stats;
    // cuelga el cuadro de esta campaña en el muro de logros
    office.trophies.add({
      which: S.which,
      success: S.camp.stats.success,
      goal: C.goal,
      applied: S.which === 'tomorrow' ? (S.forceApplied || S.applied || []).length : 0
    });
    setButtons();
    drawDash();
    if (S.which === 'tomorrow') openSummary();
  }

  // luces del tablero
  var HEX = { idle: 0x1f2321 };
  Object.keys(C.colors).forEach(function (k) {
    HEX[k] = parseInt(C.colors[k].slice(1), 16);
  });
  function updateLights() {
    var camp = S.camp;
    if (!camp) return;
    var u = camp.u,
      real = camp.t;
    for (var i = 0; i < camp.calls.length; i++) {
      var c = camp.calls[i];
      var st = camp.lightState(i);
      if (st === 0) office.board.set(i, HEX.idle, 1);
      else if (st === 1) {
        var k = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(real * 7 + i * 1.7));
        office.board.set(i, HEX.ringing, k);
      } else if (st === 2) {
        office.board.set(i, HEX.talking, 0.7 + 0.3 * Math.sin(real * 3 + i));
      } else {
        var hex = HEX[c.o] !== undefined ? HEX[c.o] : HEX.answered;
        var since = (u - (c.answered ? c.end : c.connect)) * camp.duration;
        office.board.set(i, hex, since < 0.5 ? 1 : 0.62);
      }
    }
    office.board.flush();
    if (lightsEl && !lightsEl.hidden) drawLights();
  }

  // cómo va la campaña: cara y comentarios del botcito
  function workFace() {
    if (S.faceTemp && S.simTime < S.faceUntil) return S.faceTemp;
    S.faceTemp = null;
    var rate = S.camp ? S.camp.recentAnswerRate() : null;
    if (rate !== null) {
      // umbrales para un contacto realista (~45%): contestar 55% o más es un buen rato
      if (rate >= 0.55) return 'sonriente';
      if (rate < 0.36) return 'pensativo';
    }
    return 'concentrado';
  }

  function watchCampaign() {
    var camp = S.camp;
    if (!camp || S.phase !== 'running') return;
    var atDesk = bot.sit > 0.99 && !cur && Q.length === 0;
    var u = camp.u;

    if (bot.sit > 0.99 && !S.ms.party && status() === 'working' && S.simTime - S.lastFaceEval > 0.4) {
      S.lastFaceEval = S.simTime;
      bot.face = workFace();
    }

    if (!S.ms.start && u > 0.08) {
      var rate = camp.recentAnswerRate();
      if (rate !== null) {
        S.ms.start = true;
        if (rate >= 0.45) {
          say(C.say.goodStart, 3.8);
          tempFace('sonriente', 4);
        } else {
          say(C.say.lowAnswer, 3.8);
          tempFace('pensativo', 4);
        }
      }
    }
    if (!S.ms.half && camp.stats.success >= C.goal / 2) {
      S.ms.half = true;
      say(C.say.halfGoal, 3.6);
      tempFace('sonriente', 4);
    }
    // primero los patrones: si hay uno, el botcito va a señalarlo antes que tomarse un descanso
    // (solo en la campaña de hoy)
    if (S.which === 'today') detectPatterns(camp, false);
    atDesk = botFree();

    // rutinas con vida: un descanso a la vez, solo si está en su escritorio y no hay un patrón por avisar
    if (atDesk && !S.pendingSug.length && !S.ms.party && !camp.finished && u < 0.88) {
      var routines = [
        ['cat', 0.08, seqCat],
        ['coffee', 0.3, seqCoffee],
        ['gym', 0.48, seqGym],
        ['plant', 0.7, seqPlant]
      ];
      for (var ri = 0; ri < routines.length; ri++) {
        var r = routines[ri];
        if (!S.did[r[0]] && u >= r[1]) {
          S.did[r[0]] = true;
          r[2]();
          break;
        }
      }
    }
  }
  // el botcito está sentado trabajando, sin nada en fila
  function botFree() {
    return bot.sit > 0.99 && !cur && Q.length === 0 && S.status === 'working';
  }

  // Revisa las reglas de cada sugerencia. Las que se cumplen esperan en fila y entran de a una,
  // separadas por C.suggestionGap. Al terminar la campaña (final = true) entran todas las que queden.
  function detectPatterns(camp, final) {
    var st = camp.stats;
    C.suggestions.forEach(function (s) {
      if (S.shown[s.id]) return;
      var proof = s.detect(st);
      if (!proof) return;
      S.shown[s.id] = true;
      S.pendingSug.push({ s: s, proof: proof, u: camp.u });
    });
    // en vivo, espera a que el botcito esté libre para ir a señalarlo (sin esperar de más: máximo 0,08 de campaña)
    if (!final && S.pendingSug.length && !botFree() && camp.u - S.pendingSug[0].u < 0.08) return;
    while (S.pendingSug.length && (final || S.lastSugU < 0 || camp.u - S.lastSugU >= C.suggestionGap)) {
      var p = S.pendingSug.shift();
      // cifras al momento de avisar (si el patrón se diluyó mientras esperaba, las de cuando se detectó)
      addSuggestion(p.s, st, camp.u, p.s.detect(st) || p.proof);
      S.lastSugU = camp.u;
      if (!final) {
        patternGesture(p.s);
        break;
      }
    }
  }

  // resalta en el muro las bolitas que prueban una sugerencia, durante unos segundos
  function flashEvidence(id, ms) {
    S.hlId = id;
    S.hlUntil = performance.now() + (ms || 4500);
  }

  // detectó algo: se levanta y recorre los tubos analizándolos, se detiene en algunos y termina
  // señalando el tubo donde está la evidencia. El recorrido cambia cada vez, para que no se repita.
  // Revisa desde atrás de los tubos (entre la fila y la pared del fondo): así mira los tubos y a la cámara
  // a la vez, como quien revisa una vitrina. El gato curiosea por delante, así que no se cruzan.
  var BEHIND = 0.75; // distancia detrás de la fila
  var patN = 0;
  var tubeV = new T.Vector3();
  function rnd(a, b) {
    return a + Math.floor(Math.random() * (b - a + 1));
  }
  function patternGesture(s) {
    say(C.say.pattern, 2.6);
    if (!botFree() || !s.tube) {
      flashEvidence(s.id);
      return;
    }
    var p = office.points;
    var keys = C.tubes.map(function (t) {
      return t.key;
    });
    var xs = keys.map(function (k) {
      return funnel.anchor(k, tubeV).x;
    });
    var ti = Math.max(0, keys.indexOf(s.tube)),
      last = xs.length - 1;
    // paradas antes del tubo de la evidencia:
    //  - por el camino: uno o dos tubos anteriores, en orden
    //  - de ida y vuelta: llega hasta un tubo más allá y se devuelve
    var stops = [];
    var goPast = ti < last && (patN % 2 === 1 || ti === 0);
    patN++;
    if (goPast) {
      stops.push(rnd(ti + 1, last));
    } else {
      var a = rnd(0, ti - 1);
      stops.push(a);
      if (ti - a > 1 && Math.random() < 0.6) stops.push(rnd(a + 1, ti - 1));
    }
    stops.push(ti);

    var laneZ = funnel.anchor(keys[ti], tubeV).z - BEHIND;
    // por detrás del escritorio, por el pasillo de la pared del fondo, hasta quedar detrás de la fila
    leaveDesk('thinking', null, [[p.deskSideX, p.chair[1]]]);
    push(
      Do(function () {
        bot.face = 'analizando';
        say(C.say.analyze[rnd(0, C.say.analyze.length - 1)], 2.4);
      })
    );
    stops.forEach(function (i, n) {
      var isTarget = n === stops.length - 1;
      // justo detrás del tubo, de frente a la sala: mira el tubo y se le ve la cara
      push(Move([[xs[i], laneZ]], 1.3));
      push(face(0));
      push(Face('analizando', 'down'));
      if (!isTarget) {
        // se inclina a mirar las bolitas de cerca
        push(Tween(0.35, function (k) { bot.lean = 0.28 * k; }));
        push(Wait(0.8 + Math.random() * 0.7));
        push(Tween(0.3, function (k) { bot.lean = 0.28 * (1 - k); }));
      } else {
        push(Wait(0.5));
        push(
          Do(function () {
            bot.lean = 0;
            bot.arms = 'pattern';
            bot.face = 'pensativo';
            say(s.title, 3.4);
            flashEvidence(s.id, 4200);
          })
        );
        push(Wait(2.6));
      }
    });
    push(Face('sonriente', 'down'));
    // de vuelta por el mismo pasillo de atrás
    backToDesk([[xs[ti], p.chair[1]]]);
  }
  function status() {
    return S.status;
  }

  // =================================================================== panel de sugerencias
  var panelEl = $('panel'),
    sugList = $('sugList'),
    panelEmpty = $('panelEmpty'),
    panelCount = $('panelCount'),
    badge = $('badge');

  function clockText(u) {
    var m = Math.round(((S.clockStart || C.clockStart) + u * C.clockHours) * 60);
    var h = Math.floor(m / 60),
      mm = m % 60;
    return h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function el_(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function refreshPanelEmpty() {
    var n = sugList.children.length;
    panelEmpty.textContent = n ? '' : 'Aquí aparecerán las oportunidades de mejora mientras corre la campaña.';
    panelCount.textContent = n ? S.applied.length + ' de ' + n + ' aplicadas' : '';
    badge.hidden = !n;
    badge.textContent = String(n);
  }

  function clearPanel() {
    sugList.innerHTML = '';
    clearMarkers();
    S.shown = {};
    S.pendingSug = [];
    S.lastSugU = -1;
    S.applied = [];
    decisions.set([]);
    refreshPanelEmpty();
  }

  // cuando sale la campaña de mañana, las decisiones quedan fijas
  function lockPanel() {
    // la asesoría del guion sigue disponible: no cambia las decisiones
    var bs = sugList.querySelectorAll('button:not(.askBtn)');
    for (var i = 0; i < bs.length; i++) bs[i].disabled = true;
  }

  // Dato que el botcito observó en la campaña (no es una promesa de mejora)
  var OBSERVED = {
    horario: ['Llamadas en buzón', 'voicemail'],
    precio: ['Colgaron por el precio', 'motive:precio'],
    base: ['Contestó otra persona', 'notHolder'],
    insistencia: ['Se molestaron por insistir', 'motive:molesto'],
    linea: ['Llamadas cortadas', 'cut'],
    recontacto: ['Piden que los llamen', 'callback']
  };
  function impactChips(s, stats) {
    var o = OBSERVED[s.id];
    if (!o) return [];
    var n = o[1].indexOf('motive:') === 0 ? (stats.motives || {})[o[1].slice(7)] || 0 : stats[o[1]] || 0;
    return [[o[0], String(n)]];
  }
  function addSuggestion(s, stats, u, proof) {
    var li = el_('li', 'sug');
    li.dataset.id = s.id;
    // pasar el mouse (o el foco) por la tarjeta hace brillar su evidencia en el muro de resultados
    function hoverOn() {
      S.hover = s.id;
    }
    function hoverOff() {
      if (S.hover === s.id) S.hover = null;
    }
    li.addEventListener('mouseenter', hoverOn);
    li.addEventListener('mouseleave', hoverOff);
    li.addEventListener('focusin', hoverOn);
    li.addEventListener('focusout', hoverOff);
    var top = el_('div', 'sugTop');
    top.appendChild(el_('span', 'sugTime', clockText(u)));
    top.appendChild(el_('h3', '', s.title));
    li.appendChild(top);
    li.appendChild(el_('p', '', fmt(s.happened, proof)));
    li.appendChild(el_('p', 'advice', s.advice));
    if (s.rule) li.appendChild(el_('p', 'rule', 'Por qué lo avisé: ' + s.rule.charAt(0).toLowerCase() + s.rule.slice(1)));
    var chips = impactChips(s, stats);
    if (chips.length) {
      var imp = el_('div', 'impact');
      chips.forEach(function (c) {
        var d = el_('div', 'chip');
        d.appendChild(el_('span', 'chipL', c[0]));
        d.appendChild(el_('span', 'chipV', c[1]));
        imp.appendChild(d);
      });
      li.appendChild(imp);
    }

    if (s.analysis) {
      var det = el_('details');
      det.appendChild(el_('summary', '', 'Ver lo que leyó Claude'));
      var conv = el_('div', 'conv');
      s.analysis.forEach(function (ln) {
        var p = el_('p');
        p.appendChild(el_('strong', '', ln[0] + ': '));
        p.appendChild(document.createTextNode(ln[1]));
        conv.appendChild(p);
      });
      conv.appendChild(el_('small', '', 'Conversación de ejemplo, inventada. En producción, Claude analiza las conversaciones reales de tu campaña.'));
      det.appendChild(conv);
      li.appendChild(det);
    }

    var act = el_('div', 'sugAct');
    var btn = el_('button', 'btn', s.button);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', function () {
      var i = S.applied.indexOf(s.id);
      if (i >= 0) S.applied.splice(i, 1);
      else S.applied.push(s.id);
      var on = S.applied.indexOf(s.id) >= 0;
      li.classList.toggle('applied', on);
      btn.classList.toggle('applied', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '✓ Aplicado para mañana' : s.button;
      setMarkerApplied(s.id, on);
      decisions.set(S.applied);
      refreshPanelEmpty();
    });
    act.appendChild(btn);
    act.appendChild(el_('span', 'effect', 'Mañana: ' + s.effect.charAt(0).toLowerCase() + s.effect.slice(1)));
    // en las sugerencias de guion, el cliente puede pedirle a Lía que le arme el guion con ramas
    if (s.button === 'Ajustar guion') {
      var ask = el_('button', 'btn ghost askBtn', '✦ Pedir asesoría a ' + custom.name);
      ask.type = 'button';
      ask.addEventListener('click', function () {
        openGuion(s.id);
      });
      act.appendChild(ask);
    }
    li.appendChild(act);

    sugList.insertBefore(li, sugList.firstChild);
    addMarker(s);
    refreshPanelEmpty();
  }

  // =================================================================== muro de resultados: etiquetas y marcadores
  // Son botones HTML encima del 3D: se leen a cualquier distancia y se pueden usar con teclado.
  var tubeLabelsEl = $('tubeLabels'),
    markersEl = $('markers');
  var LABEL_KEYS = C.tubes.map(function (t) {
    return t.key;
  }).concat(['success']);
  var labels = {};
  LABEL_KEYS.forEach(function (key) {
    var b = el_('button', 'tubeLbl' + (key === 'success' ? ' goal' : ''));
    b.type = 'button';
    var num = el_('b', '', '0');
    var nm = el_('span', 'nm', outcomeName(key));
    var prev = el_('small', 'prev');
    b.appendChild(num);
    b.appendChild(nm);
    b.appendChild(prev);
    b.addEventListener('click', function () {
      openLights(key);
    });
    tubeLabelsEl.appendChild(b);
    labels[key] = { el: b, num: num, prev: prev, last: '' };
  });
  // solo el tablero de meta lleva etiqueta; los tubos ya se leen por su color y su número
  var GROUP_NAMES = { success: 'Aceptaron' };
  var groupLbls = {};
  Object.keys(GROUP_NAMES).forEach(function (k) {
    var sp = el_('span', 'grpLbl ' + k, GROUP_NAMES[k]);
    sp.setAttribute('aria-hidden', 'true');
    tubeLabelsEl.appendChild(sp);
    groupLbls[k] = sp;
  });

  // botón sobre el interruptor de la luz: se ve cuando no hay campaña corriendo
  var swLbl = el_('button', 'swLbl', '');
  swLbl.type = 'button';
  swLbl.addEventListener('click', toggleLight);
  markersEl.appendChild(swLbl);
  var swLast = '';
  var swBelow = office.lightSwitch.pos.clone();
  swBelow.y -= 0.36; // borde inferior de la placa del interruptor

  var markers = []; // { id, tube, el, slot }
  function addMarker(s) {
    if (!s.tube) return;
    var slot = markers.filter(function (m) {
      return m.tube === s.tube;
    }).length;
    var b = el_('button', 'mk', '!');
    b.type = 'button';
    b.setAttribute('aria-label', 'Patrón detectado: ' + s.title + '. Ver la oportunidad de mejora');
    b.title = s.title;
    b.addEventListener('click', function () {
      focusSuggestion(s.id);
    });
    b.addEventListener('mouseenter', function () {
      S.hover = s.id;
    });
    b.addEventListener('mouseleave', function () {
      if (S.hover === s.id) S.hover = null;
    });
    markersEl.appendChild(b);
    markers.push({ id: s.id, tube: s.tube, el: b, slot: slot });
  }
  function setMarkerApplied(id, on) {
    markers.forEach(function (m) {
      if (m.id !== id) return;
      m.el.classList.toggle('ok', on);
      m.el.textContent = on ? '✓' : '!';
    });
  }
  function clearMarkers() {
    markers.forEach(function (m) {
      m.el.remove();
    });
    markers = [];
    S.hover = null;
    S.hlId = null;
  }
  // clic en un marcador: abre su tarjeta en el panel y hace brillar la evidencia
  function focusSuggestion(id) {
    var li = sugList.querySelector('[data-id="' + id + '"]');
    if (!li) return;
    if (!panelEl.classList.contains('open') && window.matchMedia('(max-width: 899px)').matches) {
      panelEl.classList.add('open');
      $('bPanel').setAttribute('aria-expanded', 'true');
    }
    li.scrollIntoView({ block: 'nearest', behavior: bot.reduceMotion ? 'auto' : 'smooth' });
    li.classList.remove('flash');
    void li.offsetWidth;
    li.classList.add('flash');
    flashEvidence(id);
  }
  // qué resaltar ahora en el muro: lo que está bajo el mouse, o lo último que se señaló
  function currentHighlight() {
    var id = S.hover || (S.hlId && performance.now() < S.hlUntil ? S.hlId : null);
    if (!id) return null;
    var s = C.suggestions.filter(function (x) {
      return x.id === id;
    })[0];
    return s && s.tube ? { id: id, tube: s.tube, motive: s.motive || null } : null;
  }

  var scr = new T.Vector3();
  function place(el, v, dy) {
    scr.copy(v).project(camera);
    if (scr.z > 1) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = '';
    var x = (scr.x * 0.5 + 0.5) * stage.clientWidth,
      y = (-scr.y * 0.5 + 0.5) * stage.clientHeight + (dy || 0);
    el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
  }
  var anchorV = new T.Vector3();
  function updateOverlays(t) {
    var camp = S.camp;
    var st = camp ? camp.stats : S.lastStats;
    var prev = S.which === 'tomorrow' && camp ? S.todayStats : null;
    var hl = currentHighlight();
    LABEL_KEYS.forEach(function (key) {
      var L = labels[key];
      var n = st ? st[key] || 0 : 0;
      var txt = key === 'success' ? n + ' / ' + C.goal : String(n);
      var ptxt = prev ? 'ayer ' + (prev[key] || 0) : '';
      if (txt + ptxt !== L.last) {
        L.last = txt + ptxt;
        L.num.textContent = txt;
        L.prev.textContent = ptxt;
        L.el.setAttribute('aria-label', outcomeName(key) + ': ' + (key === 'success' ? n + ' de la meta de ' + C.goal : n + (n === 1 ? ' llamada' : ' llamadas')) + (prev ? ', ayer ' + (prev[key] || 0) : '') + '. Ver estas llamadas');
      }
      // un tubo vacío no lleva número: aparece cuando cae la primera bolita (la meta sí se ve siempre: 0 / 24)
      var empty = key !== 'success' && n === 0;
      if (L.el.hidden !== empty) L.el.hidden = empty;
      if (empty) return;
      L.el.classList.toggle('hl', !!hl && hl.tube === key);
      place(L.el, funnel.anchor(key, anchorV), -4);
    });
    Object.keys(groupLbls).forEach(function (k) {
      place(groupLbls[k], funnel.groupAnchor(k, anchorV), 22);
    });
    var busy = S.phase === 'running' || S.phase === 'running-wake';
    swLbl.hidden = busy;
    if (!busy) {
      var swTxt = S.light ? '💡 Apagar la luz' : '💡 Prender la luz';
      if (swTxt !== swLast) {
        swLast = swTxt;
        swLbl.textContent = swTxt;
      }
      swLbl.classList.toggle('pulse', S.bedSeat && S.light);
      // debajo del interruptor: se ancla en su borde inferior y baja su propia altura
      place(swLbl, swBelow, swLbl.offsetHeight + 6);
    }
    markers.forEach(function (m) {
      // más alto en los tubos impares (igual que sus números), para que marcadores vecinos no se encimen
      funnel.anchor(m.tube, anchorV, 0.3 + m.slot * 0.28);
      if (!bot.reduceMotion) anchorV.y += Math.sin(t * 3 + m.slot) * 0.03;
      m.el.classList.toggle('hl', !!hl && hl.id === m.id);
      place(m.el, anchorV, 0);
    });
  }

  $('bPanel').addEventListener('click', function () {
    var open = !panelEl.classList.contains('open');
    panelEl.classList.toggle('open', open);
    $('bPanel').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('bPanelClose').addEventListener('click', function () {
    panelEl.classList.remove('open');
    $('bPanel').setAttribute('aria-expanded', 'false');
  });

  // =================================================================== resumen «Antes vs. Ahora»
  var sumEl = $('summary');
  function closeSummary() {
    if (sumEl.hidden) return;
    sumEl.hidden = true;
    restoreFocus();
  }
  $('sumClose').addEventListener('click', closeSummary);
  sumEl.addEventListener('click', function (e) {
    if (e.target === sumEl) closeSummary();
  });
  $('bSummary').addEventListener('click', openSummary);

  function signed(d) {
    return d === 0 ? '—' : (d > 0 ? '+' : '−') + Math.abs(d);
  }
  // «−32 buzones, +2 aceptaciones»: lo que cambió una sugerencia (sin contar los «no interesados», que suben al haber más contacto)
  function describeFx(fx) {
    var keys = Object.keys(fx).filter(function (k) {
      return fx[k] !== 0 && k !== 'notInterested';
    });
    keys.sort(function (a, b) {
      return Math.abs(fx[b]) - Math.abs(fx[a]);
    });
    return keys
      .slice(0, 3)
      .map(function (k) {
        var nm = C.outcomeNames[k];
        return signed(fx[k]) + ' ' + (Math.abs(fx[k]) === 1 ? nm[0] : nm[1]);
      })
      .join(', ');
  }

  function openSummary() {
    var a = S.todayStats,
      b = S.camp ? S.camp.stats : S.lastStats;
    if (!a || !b) return;
    var reached = b.success >= C.goal;
    $('sumTitle').textContent = 'Antes vs. Ahora';
    var lead;
    if (reached) {
      lead = C.say.endTomorrow + ' Pasaste de ' + a.success + ' a ' + b.success + ' aceptaciones y llegaste a la meta de ' + C.goal + '.';
    } else {
      lead = resultLine(a, b) + ' Faltaron ' + (C.goal - b.success) + ' para la meta de ' + C.goal + '.';
    }
    $('sumLead').textContent = lead;

    var rows = [
      ['Aceptaciones', 'success', true],
      ['Contestadas', 'answered'],
      ['Buzón de voz', 'voicemail'],
      ['Timbró sin respuesta', 'noAnswer'],
      ['No es titular', 'notHolder'],
      ['Llamadas cortadas', 'cut'],
      ['Volver a llamar', 'callback'],
      ['No interesado', 'notInterested']
    ];
    var tbl = $('sumTable');
    tbl.innerHTML = '';
    var thead = el_('thead');
    var hr = el_('tr');
    ['', 'Antes (hoy)', 'Ahora (mañana)', 'Cambio'].forEach(function (h) {
      var th = el_('th', '', h);
      th.scope = 'col';
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    tbl.appendChild(thead);
    var tbody = el_('tbody');
    rows.forEach(function (r) {
      var tr = el_('tr', r[2] ? 'key' : '');
      tr.appendChild(el_('td', '', r[0]));
      tr.appendChild(el_('td', '', String(a[r[1]])));
      tr.appendChild(el_('td', '', String(b[r[1]])));
      tr.appendChild(el_('td', '', signed(b[r[1]] - a[r[1]])));
      tbody.appendChild(tr);
    });
    // métricas de impacto (cifras de demostración)
    var kA = OD.kpis(a),
      kB = OD.kpis(b);
    var sep = el_('tr');
    var sepTd = el_('td', '', 'Resumen de la operación (cifras de demostración)');
    sepTd.colSpan = 4;
    sepTd.style.textAlign = 'left';
    sepTd.style.fontWeight = '600';
    sep.appendChild(sepTd);
    tbody.appendChild(sep);
    [
      ['Contestaron', a.answered + ' de ' + a.dialed, b.answered + ' de ' + b.dialed, signed(b.answered - a.answered)],
      ['Aceptaron, de los que contestaron', a.success + ' de ' + a.answered, b.success + ' de ' + b.answered, signed(b.success - a.success)],
      ['Piden que los llamen después', String(kA.pending), String(kB.pending), signed(kB.pending - kA.pending)],
      ['Rechazos por insistencia', String(a.motives.molesto || 0), String(b.motives.molesto || 0), signed((b.motives.molesto || 0) - (a.motives.molesto || 0))]
    ].forEach(function (r) {
      var tr = el_('tr');
      r.forEach(function (v, ci) {
        var td = el_('td', '', v);
        if (ci > 0) td.style.whiteSpace = 'nowrap';
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);

    var why = $('sumWhy');
    why.innerHTML = '';
    why.className = 'sumWhy';
    var used = C.suggestions.filter(function (s) {
      return (S.forceApplied || S.applied).indexOf(s.id) >= 0;
    });
    var unused = C.suggestions.filter(function (s) {
      return used.indexOf(s) < 0;
    });
    if (used.length) {
      why.appendChild(el_('h3', '', 'Qué logró cada decisión'));
      var ul = el_('ul');
      used.forEach(function (s) {
        var li = el_('li');
        li.appendChild(el_('strong', '', s.label + ': '));
        li.appendChild(document.createTextNode(describeFx(s.fx)));
        ul.appendChild(li);
      });
      why.appendChild(ul);
    } else {
      why.appendChild(el_('p', 'sumLead', 'No aplicaste ninguna oportunidad de mejora, así que esta campaña salió igual que la de hoy.'));
    }
    if (unused.length && used.length) {
      why.appendChild(el_('h3', '', 'Lo que no aplicaste'));
      var ul2 = el_('ul');
      unused.forEach(function (s) {
        var li = el_('li');
        li.appendChild(el_('strong', '', s.label + ': '));
        li.appendChild(document.createTextNode('podía dar ' + describeFx(s.fx)));
        ul2.appendChild(li);
      });
      why.appendChild(ul2);
    }
    var hrsN = OD.humanHours(b);
    why.appendChild(
      el_(
        'p',
        'sumLead',
        custom.name + ' hizo en ' + C.clockHours + ' horas lo que a una persona le tomaría unas ' + Math.round(hrsN) + ' h (unas ' + String(Math.round((hrsN / 8) * 10) / 10).replace('.', ',') + ' jornadas de 8 h). Los resultados son estimados y de demostración: con campañas reales pueden variar.'
      )
    );
    rememberFocus();
    sumEl.hidden = false;
    $('sumClose').focus();
  }

  // =================================================================== botones
  var bSim = $('bSim'),
    bNext = $('bNext'),
    bCustom = $('bCustom');

  var bSummary = $('bSummary');
  function setButtons() {
    var running = S.phase === 'running' || S.phase === 'running-wake';
    bSim.disabled = running;
    bNext.hidden = !((S.phase === 'done' && S.which === 'today') || OD.FEATURE_NEXT);
    bNext.disabled = S.phase !== 'done';
    bSummary.hidden = !(S.phase === 'done' && S.which === 'tomorrow');
  }

  function launch(which) {
    if (S.phase === 'running' || S.phase === 'running-wake') return;
    if (which === 'today') {
      S.prev = null;
      S.todayStats = null;
      clearPanel();
    } else {
      lockPanel();
    }
    closeSummary();
    S.which = which;
    S.lastStats = null;
    hideNotice();
    stopConfetti();
    if (which === 'today') showNotice(C.notices.today, 9);
    // desde la cama o desde donde esté, el botcito arranca su día
    clearQ();
    bubble.classList.remove('on'); // ya no está en su tiempo libre
    S.phase = 'running-wake';
    var wasOnBed = S.bedSeat; // sentado en la cama: primero se levanta y se baja
    S.bedSeat = false;
    S.camp = null;
    S.hlId = null;
    funnel.load(null);
    office.board.reset();
    resetDashboard();
    bSim.disabled = true;
    bNext.disabled = true;
    S.light = true;
    if (bot.lie > 0.5) seqWake();
    else {
      if (wasOnBed) {
        push(StandUpIf());
        push(Move([office.points.bedFront, [office.points.sideX, office.points.chair[1]]], 2.2));
      }
      push(
        Do(function () {
          S.dayTarget = 1;
          setStatus('walking');
        })
      );
      push(Move([office.points.chair], 2.4));
      push(SitDown());
      push(
        Do(function () {
          bot.headset = true;
          bot.arms = 'type';
          bot.face = 'concentrado';
          setStatus('working');
          startSim();
        })
      );
    }
  }

  bSim.addEventListener('click', function () {
    launch('today');
  });
  bNext.addEventListener('click', function () {
    launch('tomorrow');
  });
  $('bHome').addEventListener('click', goHome);
  $('bPan').addEventListener('click', function () {
    setPanMode(!panMode);
  });
  $('bReset').addEventListener('click', resetDemo);

  function setSpeed(n) {
    S.speed = n;
    [1, 2, 4].forEach(function (k) {
      $('s' + k).setAttribute('aria-pressed', n === k ? 'true' : 'false');
    });
  }
  [1, 2, 4].forEach(function (k) {
    $('s' + k).addEventListener('click', function () {
      setSpeed(k);
    });
  });

  function resetDemo() {
    clearQ();
    stopConfetti();
    closeZoom();
    closeSummary();
    closeGuion();
    clearPanel();
    S.todayStats = null;
    S.phase = 'idle';
    S.which = 'today';
    S.camp = null;
    funnel.load(null);
    S.clockStart = null;
    S.prev = null;
    S.applied = [];
    S.ms = {};
    S.did = {};
    S.lastStats = null;
    S.dayTarget = 0.12;
    S.day = 0.12;
    S.faceTemp = null;
    S.light = false;
    S.bedSeat = false;
    office.trophies.clear();
    office.setLamp(false);
    office.deskCup.visible = false;
    office.board.reset();
    resetDashboard();
    putToBed();
    bubble.classList.remove('on');
    showNotice(C.notices.welcome, 0);
    setButtons();
    goHome();
  }

  function putToBed() {
    bot.root.position.set(BED.x, BED.y, BED.z);
    bot.lie = 1;
    bot.sit = 0;
    bot.walk = false;
    bot.cup = false;
    bot.headset = false;
    bot.arms = 'down';
    bot.face = 'dormido';
    targetYaw = 0;
    bot.root.rotation.y = 0;
    setStatus('sleeping');
  }

  // =================================================================== personalizar
  var customEl = $('custom');
  function setCustomOpen(open) {
    customEl.hidden = !open;
    bCustom.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  bCustom.addEventListener('click', function () {
    setCustomOpen(customEl.hidden);
  });
  $('bCustomDone').addEventListener('click', function () {
    setCustomOpen(false);
  });

  var fName = $('fName'),
    fCompany = $('fCompany'),
    fColors = $('fColors');
  fName.value = custom.name;
  fCompany.value = custom.company;
  var swBtns = [];
  C.botColors.forEach(function (cl, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = cl[1];
    b.setAttribute('aria-label', cl[0]);
    b.title = cl[0];
    b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.addEventListener('click', function () {
      custom.color = cl[1];
      bot.setColor(cl[1]);
      office.setPortraitColor(cl[1]);
      swBtns.forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
    });
    fColors.appendChild(b);
    swBtns.push(b);
  });
  fName.addEventListener('input', function () {
    custom.name = fName.value.trim() || C.botName;
    office.setName(custom.name);
    refreshTag();
    refreshPanelEmpty();
  });
  fCompany.addEventListener('input', function () {
    custom.company = fCompany.value.trim() || C.company;
    applyCompany();
  });
  $('fLogo').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      if (!img.width || !img.height) {
        logoError();
        return;
      }
      custom.logo = img;
      applyCompany();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      logoError();
    };
    img.src = url;
  });
  $('bNoLogo').addEventListener('click', function () {
    custom.logo = null;
    $('fLogo').value = '';
    applyCompany();
  });
  function logoError() {
    $('fLogo').value = '';
    showNotice('No pudimos leer esa imagen. Prueba con un PNG o un JPG.', 5);
  }
  function applyCompany() {
    office.setCompany(custom.company, custom.logo);
    bot.setChest(custom.company, custom.logo);
  }

  // =================================================================== dashboard en la pared
  var dashTextEl = $('dashText');
  function drawDash() {
    var view = dashView();
    office.drawDash(view);
    var txt = dashText(view);
    if (dashTextEl.textContent !== txt) dashTextEl.textContent = txt;
    if (!zoomEl.hidden) drawZoom();
  }
  function resetDashboard() {
    drawDash();
  }

  // =================================================================== clic en el botcito
  function botClick() {
    var camp = S.camp;
    if (S.phase === 'running' && camp) {
      say(fmt(C.say.progress, { dialed: camp.stats.dialed, total: C.totalCalls, success: camp.stats.success }), 4);
    } else if (S.phase === 'idle' && !cur && Q.length === 0) {
      // Acto 1: se despierta un segundo, saluda y vuelve a dormir
      bot.face = 'sonriente';
      bot.arms = 'wave';
      say(C.say.hello, 2.2);
      push(Wait(2.2));
      push(
        Do(function () {
          bot.arms = 'down';
          bot.face = S.bedSeat ? 'sonriente' : 'dormido';
        })
      );
    } else if (S.phase === 'done') {
      say(S.bedSeat ? C.say.rest[S.restI++ % C.say.rest.length] : C.say.asleep, 3);
    }
  }

  // =================================================================== bucle principal
  var clock = new T.Clock();
  var tagAnchor = new T.Vector3();
  var lastSky = -1;

  var ffT = 0; // reloj extra que suma el avance rápido de pruebas
  function frame() {
    requestAnimationFrame(frame);
    var rdt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime + ffT;
    step(rdt, t);
    render(rdt, t);
  }

  // un paso de la oficina (sin dibujar): día, guion del botcito, campaña, muro y dashboard
  function step(rdt, t) {
    var dt = rdt * S.speed;
    S.simTime += dt;

    // día y noche, y la luz del cuarto (se prende y se apaga rápido, no depende de la velocidad)
    S.day += (S.dayTarget - S.day) * (1 - Math.exp(-dt * 0.9));
    S.roomK += ((S.light ? 1 : 0) - S.roomK) * (1 - Math.exp(-rdt * 7));
    office.setRoomLight(S.roomK);
    office.setDaylight(S.day);
    // el halo del interruptor brilla cuando el botcito espera que le apaguen (o prendan) la luz
    var swHint = S.phase === 'running' || S.phase === 'running-wake' ? 0 : S.bedSeat && S.light ? 0.55 + 0.35 * Math.sin(t * 3) : 0.35;
    office.lightSwitch.set(S.light, swHint);
    // tiempo libre: sentado en la cama con la luz prendida, va diciendo sus frases
    if (S.bedSeat && S.light && S.phase === 'done' && !cur && Q.length === 0) {
      S.restT -= rdt;
      if (S.restT <= 0) {
        say(C.say.rest[S.restI++ % C.say.rest.length], 4.5);
        S.restT = 7.5;
      }
    }
    if (Math.abs(S.day - lastSky) > 0.01) {
      lastSky = S.day;
      // fondo oscuro siempre (ambiente neón); de día, un poco más claro
      stage.style.setProperty('--sky1', lerpHex('#1A1D1C', '#2A2E2C', S.day));
      stage.style.setProperty('--sky2', lerpHex('#080909', '#121413', S.day));
    }

    // guion y campaña
    tickQ(dt);
    if (S.camp && S.phase === 'running') {
      S.camp.update(dt * S.boost);
      updateLights();
      watchCampaign();
    }
    if (S.boost !== 1 && (!S.camp || S.phase !== 'running' || S.camp.finished)) {
      resetBoost();
      if (!zoomEl.hidden) drawZoom();
    }
    catCuriosity(dt);
    updateConfetti(dt);

    // el botcito
    var rootY = bot.root.rotation.y;
    bot.root.rotation.y += normAngle(targetYaw - rootY) * (1 - Math.exp(-dt * 9));
    bot.root.rotation.x = -bot.lie * (Math.PI / 2);
    var awake = bot.face !== 'dormido' && bot.lie < 0.5;
    bot.lookYaw = awake ? clamp(normAngle(cam.az - bot.root.rotation.y) * 0.45, -0.6, 0.6) + (hovering ? hoverX * 0.25 : 0) : 0;
    bot.lookPitch = awake && hovering ? -hoverY * 0.1 : 0;
    bot.update(dt, t);
    office.update(t, dt);
    if (S.camp) funnel.update(S.camp.u, S.camp.duration, t, currentHighlight());
    // el reloj de pared marca la hora de la campaña; el router destella con cada llamada cortada
    var hourNow = (S.clockStart || C.clockStart) + (S.camp ? S.camp.u * C.clockHours : 0);
    decisions.update(t, dt, hourNow, S.camp ? S.camp.stats.cut : 0);

    // dashboard (varias veces por segundo)
    S.dashTimer += rdt;
    if (S.dashTimer > 0.2) {
      S.dashTimer = 0;
      if (S.phase === 'running' || S.phase === 'running-wake') drawDash();
    }
  }

  // solo para pruebas y capturas: adelanta la demo «sec» segundos de una vez, sin dibujar cada cuadro
  function fastForward(sec) {
    var n = Math.round(sec / 0.05);
    for (var i = 0; i < n; i++) {
      ffT += 0.05;
      step(0.05, clock.elapsedTime + ffT);
    }
    drawDash();
  }

  function render(rdt, t) {
    // cámara
    if (camTween) {
      camTween.t += rdt / 0.7;
      var k = ease(Math.min(1, camTween.t));
      var to = camTween.to || { az: HOME.az, el: HOME.el, dist: HOME.dist, target: HOME_TARGET };
      cam.az = lerp(camTween.from.az, to.az, k);
      cam.el = lerp(camTween.from.el, to.el, k);
      cam.dist = lerp(camTween.from.dist, to.dist, k);
      target.lerpVectors(camTween.from.target, to.target, k);
      if (camTween.t >= 1) camTween = null;
    }
    var dEff = camDist();
    camera.position.set(
      target.x + dEff * Math.cos(cam.el) * Math.sin(cam.az),
      target.y + dEff * Math.sin(cam.el),
      target.z + dEff * Math.cos(cam.el) * Math.cos(cam.az)
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();

    // etiqueta y globo sobre el botcito
    bot.antennaWorld(tagAnchor);
    tagAnchor.y += 0.12;
    tagAnchor.project(camera);
    var w = stage.clientWidth,
      h = stage.clientHeight;
    var tx = (tagAnchor.x * 0.5 + 0.5) * w;
    var ty = (-tagAnchor.y * 0.5 + 0.5) * h;
    tag.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + (ty - 8).toFixed(1) + 'px) translate(-50%,-100%)';
    bubble.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + (ty - 46).toFixed(1) + 'px) translate(-50%,-100%)';
    updateOverlays(t);

    renderer.render(scene, camera);
  }

  // =================================================================== arranque
  function init() {
    bot.setColor(custom.color);
    bot.bodyMat.color.set(custom.color);
    office.setPortraitColor(custom.color);
    office.setName(custom.name);
    applyCompany();
    putToBed();
    setSpeed(1);
    setButtons();
    refreshPanelEmpty();
    drawDash();
    showNotice(C.notices.welcome, 0);
  }
  init();

  // la tipografía se carga aparte: al llegar, se vuelven a dibujar los textos del 3D
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('600 30px Poppins'), document.fonts.load('500 20px Poppins')])
      .then(function () {
        office.setName(custom.name);
        applyCompany();
        drawDash();
      })
      .catch(function () {});
  }

  frame();

  // ganchos para pruebas y para ajustar a mano desde la consola del navegador
  OD.api = {
    state: S,
    camera: camera,
    bot: bot,
    office: office,
    cam: cam,
    setSpeed: setSpeed,
    launch: launch,
    apply: function (ids) {
      S.forceApplied = ids.slice();
      decisions.set(S.forceApplied);
      OD.FEATURE_NEXT = true;
      setButtons();
    },
    reset: resetDemo,
    fastForward: fastForward,
    // abrir paneles sin hacer clic en el 3D (capturas y ensayos)
    openLights: openLights,
    openZoom: openZoom,
    openCall: openCall,
    openGuion: openGuion,
    toggleLight: toggleLight
  };

  // prueba rápida: index.html?aplicar=horario,precio,... deja lista la campaña de mañana
  try {
    var q = new URLSearchParams(location.search).get('aplicar');
    if (q) OD.api.apply(q === 'todo' ? C.suggestions.map(function (s) { return s.id; }) : q.split(','));
    // index.html?auto=hoy lanza la campaña de hoy sola (para capturas y pruebas); &vel=2 la acelera
    var qp = new URLSearchParams(location.search);
    if (qp.get('vel') === '2' || qp.get('vel') === '4') setSpeed(+qp.get('vel'));
    if (qp.get('dist')) cam.dist = clamp(parseFloat(qp.get('dist')), D_MIN, D_MAX);
    if (qp.get('giro')) cam.az = clamp(parseFloat(qp.get('giro')), AZ_MIN, AZ_MAX);
    // &mover=300,0 arrastra la cámara de lado esos pixeles (como el modo «mano»)
    if (qp.get('mover')) {
      var mvq = qp.get('mover').split(',').map(parseFloat);
      camera.updateMatrixWorld();
      panBy(mvq[0] || 0, mvq[1] || 0);
    }
    if (qp.get('auto') === 'hoy') launch('today');
    // index.html?auto=manana corre la de hoy, aplica las sugerencias (o las de &aplicar=...) con sus botones y lanza la de mañana
    if (qp.get('auto') === 'manana') {
      launch('today');
      fastForward(200 / S.speed);
      var want = q && q !== 'todo' ? q.split(',') : null;
      Array.prototype.forEach.call(sugList.querySelectorAll('li.sug'), function (li) {
        if (!want || want.indexOf(li.dataset.id) >= 0) li.querySelector('.sugAct button').click();
      });
      S.forceApplied = null;
      launch('tomorrow');
    }
    // &saltar=60 adelanta 60 segundos de demo (con &vel=2, equivalen a 120 s de campaña)
    if (qp.get('saltar')) fastForward(parseFloat(qp.get('saltar')) || 0);
    // &interruptor=1 toca el interruptor de la luz (después de saltar) y deja pasar 3 s
    if (qp.get('interruptor')) {
      for (var ti = 0; ti < (parseInt(qp.get('interruptor'), 10) || 1); ti++) {
        toggleLight();
        fastForward(3);
      }
    }
  } catch (e) {
    console.error(e);
  }
})();
