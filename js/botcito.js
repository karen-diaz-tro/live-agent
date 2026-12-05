/*
 * Oficina Digital · el botcito
 * Se dibuja desde cero con formas básicas: esferas, cápsulas y una pantalla donde
 * se pintan los ojos. Sin modelos descargados.
 *
 * El director (main.js) cambia estas propiedades y el botcito se mueve suave hacia ellas:
 *   face     'dormido' | 'concentrado' | 'sonriente' | 'pensativo' | 'cansado' | 'feliz' | 'analizando'
 *   arms     'down' | 'type' | 'wave' | 'up' | 'cheer' | 'cup' | 'pattern' | 'lamp'
 *   walk     true mientras camina
 *   sit      0..1 (de pie .. sentado)
 *   lie      0..1 (de pie .. acostado)
 *   headset  true cuando lleva la diadema
 *   cup      true cuando lleva el vaso de café
 *   ant      brillo extra de la antena (0..1)
 *   lean, squat  0..1 inclinarse / agacharse; prop 'food'|'can'|'dumbbell'|null
 */
(function () {
  var T = window.THREE;
  var OD = window.OD;
  var MINT = '#2BE07A';
  var FONT = 'Poppins, system-ui, sans-serif';
  var SCALE = 0.48;

  function capsuleGeo(r, len) {
    var pts = [],
      n = 8,
      i,
      a;
    for (i = 0; i <= n; i++) {
      a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
      pts.push(new T.Vector2(Math.max(r * Math.cos(a), 0.0001), -len / 2 + r * Math.sin(a)));
    }
    for (i = 0; i <= n; i++) {
      a = (i / n) * (Math.PI / 2);
      pts.push(new T.Vector2(Math.max(r * Math.cos(a), 0.0001), len / 2 + r * Math.sin(a)));
    }
    return new T.LatheGeometry(pts, 28);
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function radialTexture(stops) {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(function (s) {
      g.addColorStop(s[0], s[1]);
    });
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  // Cómo se coloca la cabeza y qué tan brillante está la antena según la cara
  var FACE_POSE = {
    dormido: { hx: 0.34, hz: 0.04, ant: 0.1, breath: 0.5 },
    concentrado: { hx: 0.06, hz: 0, ant: 0.55, breath: 1 },
    sonriente: { hx: -0.04, hz: 0.05, ant: 0.85, breath: 1 },
    pensativo: { hx: -0.1, hz: 0.16, ant: 0.4, breath: 1 },
    cansado: { hx: 0.2, hz: -0.05, ant: 0.15, breath: 0.7 },
    feliz: { hx: -0.12, hz: 0, ant: 1, breath: 1.2 }
  };
  var BLINKABLE = { concentrado: 1, pensativo: 1, cansado: 1 };

  function Botcito() {
    var self = this;
    this.root = new T.Group();
    this.root.scale.set(SCALE, SCALE, SCALE);
    this.inner = new T.Group();
    this.root.add(this.inner);
    var bot = this.inner;
    // parte de arriba (torso, brazos, cabeza): se inclina y se agacha desde la cadera; los pies quedan en el piso
    var feetG = bot;
    this.upper = new T.Group();
    this.upper.position.y = 0.5;
    bot.add(this.upper);
    var upIn = new T.Group();
    upIn.position.y = -0.5;
    this.upper.add(upIn);
    bot = upIn;

    // ---- estado deseado
    this.face = 'dormido';
    this.arms = 'down';
    this.walk = false;
    this.sit = 0;
    this.lie = 1;
    this.headset = false;
    this.cup = false;
    this.ant = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.lean = 0; // 0..1 inclinarse hacia adelante
    this.squat = 0; // 0..1 agacharse
    this.prop = null; // 'food' | 'can' | 'dumbbell' | null
    this.reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    // ---- estado suavizado
    this.p = { hx: 0.34, hz: 0.04, rzR: 0.15, rxR: 0, rzL: 0.15, rxL: 0, headset: 0, ant: 0.1, yaw: 0, pitch: 0, cup: 0, lean: 0, squat: 0 };
    this._walkPhase = 0;
    this._blinkUntil = 0;
    this._nextBlink = 2.5;
    this._lastFaceKey = '';

    // ---- materiales
    this.bodyMat = new T.MeshPhysicalMaterial({ color: 0xeef1ef, roughness: 0.45, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 });
    this.bodyTarget = new T.Color(0xeef1ef);
    var darkMat = new T.MeshStandardMaterial({ color: 0x1c1f1e, roughness: 0.5 });
    this.mintMat = new T.MeshStandardMaterial({ color: 0x2be07a, emissive: 0x2be07a, emissiveIntensity: 1.1, roughness: 0.4 });

    // ---- torso
    this.torsoG = new T.Group();
    this.torsoG.position.y = 0.74;
    this.torsoG.scale.set(0.78, 0.72, 0.7);
    bot.add(this.torsoG);
    var torso = new T.Mesh(new T.SphereGeometry(1, 48, 32), this.bodyMat);
    torso.castShadow = true;
    this.torsoG.add(torso);

    // pecho: placa con el logo de la empresa
    this.chestCanvas = document.createElement('canvas');
    this.chestCanvas.width = 256;
    this.chestCanvas.height = 124;
    this.chestTex = new T.CanvasTexture(this.chestCanvas);
    var chest = new T.Mesh(
      new T.SphereGeometry(1.012, 40, 24, Math.PI / 2 - 0.44, 0.88, Math.PI / 2 - 0.02, 0.44),
      new T.MeshBasicMaterial({ map: this.chestTex, transparent: true })
    );
    this.torsoG.add(chest);
    this.setChest(OD.CONFIG.company, null);

    // ---- brazos
    function makeArm(side) {
      var piv = new T.Group();
      piv.position.set(side * 0.76, 1.06, 0);
      var arm = new T.Mesh(capsuleGeo(0.17, 0.55), self.bodyMat);
      arm.position.y = -0.38;
      arm.castShadow = true;
      piv.add(arm);
      bot.add(piv);
      return piv;
    }
    this.armR = makeArm(1);
    this.armL = makeArm(-1);

    // vaso de café en la mano derecha
    this.cupMesh = new T.Group();
    var cupBody = new T.Mesh(new T.CylinderGeometry(0.15, 0.12, 0.26, 16), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
    var cupSleeve = new T.Mesh(new T.CylinderGeometry(0.152, 0.132, 0.1, 16), new T.MeshStandardMaterial({ color: 0xc98b5a, roughness: 0.8 }));
    cupSleeve.position.y = -0.02;
    this.cupMesh.add(cupBody);
    this.cupMesh.add(cupSleeve);
    this.cupMesh.position.set(0, -0.66, 0.02);
    this.cupMesh.visible = false;
    this.armR.add(this.cupMesh);

    // objetos que lleva en las manos
    function propMat(c) {
      return new T.MeshStandardMaterial({ color: c, roughness: 0.7 });
    }
    this.propFood = new T.Group();
    var fb = new T.Mesh(new T.BoxGeometry(0.3, 0.42, 0.2), propMat(0xe86f5a));
    var fl = new T.Mesh(new T.BoxGeometry(0.22, 0.14, 0.01), propMat(0xffffff));
    fl.position.z = 0.105;
    this.propFood.add(fb);
    this.propFood.add(fl);
    this.propFood.position.set(0, -0.72, 0.1);
    this.propFood.visible = false;
    this.armR.add(this.propFood);
    this.propCan = new T.Group();
    var cb = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.26, 14), propMat(0x7ec8f5));
    var sp = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 0.34, 8), propMat(0x7ec8f5));
    sp.position.set(0.0, 0.1, 0.27);
    sp.rotation.x = 1.0;
    this.propCan.add(cb);
    this.propCan.add(sp);
    this.propCan.position.set(0, -0.72, 0.08);
    this.propCan.visible = false;
    this.armR.add(this.propCan);
    this.propDb = [];
    [this.armR, this.armL].forEach(function (arm) {
      var d = new T.Group();
      var bar = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.3, 8), darkMat);
      bar.rotation.z = Math.PI / 2;
      d.add(bar);
      [-0.15, 0.15].forEach(function (x) {
        var w = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.07, 10), darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.x = x;
        d.add(w);
      });
      d.position.set(0, -0.68, 0.04);
      d.visible = false;
      arm.add(d);
      self.propDb.push(d);
    });

    // ---- pies
    this.feet = [];
    [-1, 1].forEach(function (side) {
      var f = new T.Mesh(new T.SphereGeometry(0.2, 16, 12), darkMat);
      f.scale.set(1, 0.6, 1.5);
      f.position.set(side * 0.34, 0.1, 0.12);
      f.castShadow = true;
      feetG.add(f);
      self.feet.push(f);
    });

    // ---- cabeza
    this.head = new T.Group();
    this.head.position.y = 1.85;
    bot.add(this.head);
    var skull = new T.Mesh(new T.SphereGeometry(1, 56, 40), this.bodyMat);
    skull.scale.set(1.2, 0.95, 1);
    skull.castShadow = true;
    this.head.add(skull);

    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 512;
    this.faceCanvas.height = 276;
    this.faceTex = new T.CanvasTexture(this.faceCanvas);
    var visor = new T.Mesh(
      new T.SphereGeometry(1.012, 56, 36, Math.PI / 2 - 0.78, 1.56, Math.PI / 2 - 0.52, 1.04),
      new T.MeshBasicMaterial({ map: this.faceTex, transparent: true })
    );
    visor.scale.set(1.2, 0.95, 1);
    this.head.add(visor);
    this._fctx = this.faceCanvas.getContext('2d');
    this._drawFace('dormido', false);

    // diadema con aros luminosos
    this.headsetG = new T.Group();
    this.head.add(this.headsetG);
    var self2 = this;
    [1, -1].forEach(function (side) {
      var ear = new T.Group();
      ear.position.set(side * 1.17, 0, 0);
      ear.rotation.y = (side * Math.PI) / 2;
      var cyl = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.26, 32), darkMat);
      cyl.rotation.x = Math.PI / 2;
      cyl.castShadow = true;
      ear.add(cyl);
      var ring = new T.Mesh(new T.TorusGeometry(0.22, 0.045, 12, 40), self2.mintMat);
      ring.position.z = 0.14;
      ear.add(ring);
      self2.headsetG.add(ear);
    });
    var band = new T.Mesh(new T.TorusGeometry(1.24, 0.05, 10, 64, Math.PI), darkMat);
    band.scale.y = 0.8;
    this.headsetG.add(band);
    this.headsetG.visible = false;
    this.headsetG.scale.set(0.001, 0.001, 0.001);

    // antena
    var stalk = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.4, 16), darkMat);
    stalk.position.y = 1.1;
    this.head.add(stalk);
    this.ball = new T.Mesh(new T.SphereGeometry(0.14, 24, 16), this.mintMat);
    this.ball.position.y = 1.42;
    this.head.add(this.ball);
    this.halo = new T.Sprite(
      new T.SpriteMaterial({
        map: radialTexture([
          [0, 'rgba(43,224,122,0.85)'],
          [0.45, 'rgba(43,224,122,0.3)'],
          [1, 'rgba(43,224,122,0)']
        ]),
        transparent: true,
        depthWrite: false
      })
    );
    this.halo.position.y = 1.42;
    this.head.add(this.halo);
  }

  // ---- caras (se dibujan en la pantalla de la cabeza)
  Botcito.prototype._drawFace = function (name, blink) {
    var c = this._fctx;
    var W = 512,
      H = 276,
      L = 170,
      R = 342,
      y = 120;
    c.clearRect(0, 0, W, H);
    c.shadowBlur = 0;
    roundRect(c, 6, 6, W - 12, H - 12, 110);
    c.fillStyle = '#12111D';
    c.fill();
    c.save();
    roundRect(c, 6, 6, W - 12, H - 12, 110);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.beginPath();
    c.ellipse(150, 38, 210, 46, -0.2, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.strokeStyle = MINT;
    c.fillStyle = MINT;
    c.lineWidth = 16;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = MINT;
    c.shadowBlur = 28;

    function closedEye(x) {
      c.beginPath();
      c.moveTo(x - 44, y);
      c.quadraticCurveTo(x, y + 34, x + 44, y);
      c.stroke();
    }
    function arch(x, w, h) {
      c.beginPath();
      c.moveTo(x - w, y + h);
      c.quadraticCurveTo(x, y - h * 1.6, x + w, y + h);
      c.stroke();
    }
    function zed(x, yy, s) {
      c.beginPath();
      c.moveTo(x, yy);
      c.lineTo(x + s, yy);
      c.lineTo(x, yy + s);
      c.lineTo(x + s, yy + s);
      c.lineWidth = 9;
      c.stroke();
      c.lineWidth = 16;
    }
    function star(x, yy, r) {
      c.beginPath();
      c.moveTo(x, yy - r);
      c.quadraticCurveTo(x, yy, x + r, yy);
      c.quadraticCurveTo(x, yy, x, yy + r);
      c.quadraticCurveTo(x, yy, x - r, yy);
      c.quadraticCurveTo(x, yy, x, yy - r);
      c.fill();
    }

    if (name === 'dormido') {
      closedEye(L);
      closedEye(R);
      zed(372, 52, 30);
      zed(414, 28, 22);
    } else if (name === 'concentrado') {
      if (blink) {
        closedEye(L);
        closedEye(R);
      } else {
        roundRect(c, L - 32, y - 19, 64, 38, 19);
        c.fill();
        roundRect(c, R - 32, y - 19, 64, 38, 19);
        c.fill();
      }
      c.beginPath();
      c.moveTo(232, 208);
      c.lineTo(280, 208);
      c.stroke();
    } else if (name === 'sonriente') {
      arch(L, 46, 30);
      arch(R, 46, 30);
      c.beginPath();
      c.moveTo(226, 196);
      c.quadraticCurveTo(256, 228, 286, 196);
      c.stroke();
    } else if (name === 'pensativo') {
      if (blink) {
        closedEye(L + 10);
        closedEye(R + 10);
      } else {
        c.beginPath();
        c.arc(L + 12, y - 6, 24, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(R + 12, y - 6, 24, 0, Math.PI * 2);
        c.fill();
      }
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(L - 26, y - 50);
      c.lineTo(L + 30, y - 68);
      c.stroke();
      c.lineWidth = 10;
      c.beginPath();
      c.arc(300, 206, 11, 0, Math.PI * 2);
      c.stroke();
    } else if (name === 'cansado') {
      if (blink) {
        closedEye(L);
        closedEye(R);
      } else {
        c.beginPath();
        c.arc(L, y, 30, 0, Math.PI, false);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(R, y, 30, 0, Math.PI, false);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.moveTo(228, 206);
      c.quadraticCurveTo(256, 192, 284, 206);
      c.stroke();
      c.fillStyle = '#8FD3FF';
      c.shadowColor = '#8FD3FF';
      c.beginPath();
      c.moveTo(432, 40);
      c.quadraticCurveTo(454, 72, 432, 86);
      c.quadraticCurveTo(410, 72, 432, 40);
      c.fill();
    } else if (name === 'analizando') {
      // ojos entrecerrados que van de un lado a otro, como leyendo, y una lupa en la esquina
      var off = this._scan || 0;
      roundRect(c, L - 30 + off, y - 13, 60, 26, 13);
      c.fill();
      roundRect(c, R - 30 + off, y - 13, 60, 26, 13);
      c.fill();
      c.beginPath();
      c.moveTo(236, 204);
      c.lineTo(276, 198);
      c.stroke();
      c.lineWidth = 9;
      c.beginPath();
      c.arc(418, 66, 20, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(432, 80);
      c.lineTo(450, 98);
      c.stroke();
      c.lineWidth = 16;
    } else if (name === 'feliz') {
      arch(L, 50, 36);
      arch(R, 50, 36);
      c.beginPath();
      c.moveTo(214, 186);
      c.lineTo(298, 186);
      c.arc(256, 186, 42, 0, Math.PI, false);
      c.closePath();
      c.fill();
      star(92, 78, 16);
      star(424, 70, 13);
      star(104, 214, 10);
    }
    this.faceTex.needsUpdate = true;
  };

  // Placa del pecho: logo de la empresa (imagen) o una inicial con su nombre
  Botcito.prototype.setChest = function (company, img) {
    var c = this.chestCanvas.getContext('2d');
    c.clearRect(0, 0, 256, 124);
    roundRect(c, 4, 4, 248, 116, 46);
    c.fillStyle = '#12111D';
    c.fill();
    if (img && img.width) {
      var maxW = 190,
        maxH = 84;
      var k = Math.min(maxW / img.width, maxH / img.height);
      var w = img.width * k,
        h = img.height * k;
      c.drawImage(img, 128 - w / 2, 62 - h / 2, w, h);
    } else {
      c.fillStyle = MINT;
      c.shadowColor = MINT;
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(66, 62, 24, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#12111D';
      c.font = '600 28px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText((company || '?').charAt(0).toUpperCase(), 66, 64);
      c.fillStyle = MINT;
      c.textAlign = 'left';
      var size = 30;
      c.font = '600 ' + size + 'px ' + FONT;
      while (c.measureText(company).width > 118 && size > 14) {
        size -= 2;
        c.font = '600 ' + size + 'px ' + FONT;
      }
      c.fillText(company || '', 100, 64);
    }
    this.chestTex.needsUpdate = true;
  };

  Botcito.prototype.setColor = function (hex) {
    this.bodyTarget.set(hex);
  };

  // Posición de la antena en el mundo (para colocar la etiqueta)
  Botcito.prototype.antennaWorld = function (out) {
    this.ball.getWorldPosition(out);
    return out;
  };

  function clamp(v, a, b) {
    return Math.min(b, Math.max(a, v));
  }

  Botcito.prototype.update = function (dt, t) {
    var k = 1 - Math.exp(-dt * 7);
    var amp = this.reduceMotion ? 0.35 : 1;
    var fp = FACE_POSE[this.face] || FACE_POSE.concentrado;
    var p = this.p;

    // ---- brazos
    var rzR = 0.15,
      rxR = 0,
      rzL = 0.15,
      rxL = 0;
    var antBoost = 0;
    switch (this.arms) {
      case 'type':
        rzR = 0.3;
        rxR = -1.0 + Math.sin(t * 14) * 0.1 * amp;
        rzL = 0.3;
        rxL = -1.0 + Math.cos(t * 13) * 0.1 * amp;
        break;
      case 'wave':
        rzR = 2.45 + Math.sin(t * 11) * 0.28 * amp;
        break;
      case 'up':
        rzR = 2.9 + Math.sin(t * 6) * 0.08 * amp;
        rzL = 2.9 - Math.sin(t * 6) * 0.08 * amp;
        break;
      case 'cheer':
        rzR = 2.5 + Math.sin(t * 9) * 0.25 * amp;
        rzL = 2.5 + Math.cos(t * 9) * 0.25 * amp;
        break;
      case 'cup':
        rzR = 0.3;
        rxR = -1.05;
        break;
      case 'pattern':
        rzR = 2.7;
        antBoost = 0.5 + 0.5 * Math.sin(t * 14);
        break;
      case 'lamp':
        rzR = 0.45;
        rxR = -1.35;
        break;
      case 'pour':
        rzR = 0.3;
        rxR = -1.25;
        break;
      case 'water':
        rzR = 0.35;
        rxR = -1.9;
        break;
      case 'pat':
        rzR = 0.3;
        rxR = -1.1 + Math.sin(t * 8) * 0.22 * amp;
        break;
      case 'curl':
        var cs = 0.5 + 0.5 * Math.sin(t * 5.5);
        rzR = rzL = 0.25;
        rxR = -0.1 - cs * 1.9;
        rxL = -0.1 - (1 - cs) * 1.9;
        break;
      case 'press':
        var ps = 0.5 + 0.5 * Math.sin(t * 4);
        rzR = rzL = 1.2 + ps * 1.6;
        break;
    }
    if (this.walk) {
      this._walkPhase += dt * 9 * (this.reduceMotion ? 0.7 : 1);
      if (this.arms === 'down') {
        rxR = Math.sin(this._walkPhase) * 0.5;
        rxL = -Math.sin(this._walkPhase) * 0.5;
      }
    }
    p.rzR += (rzR - p.rzR) * k;
    p.rxR += (rxR - p.rxR) * k;
    p.rzL += (rzL - p.rzL) * k;
    p.rxL += (rxL - p.rxL) * k;
    this.armR.rotation.set(p.rxR, 0, p.rzR);
    this.armL.rotation.set(p.rxL, 0, -p.rzL);

    // ---- inclinación y sentadilla
    p.lean += (this.lean - p.lean) * k;
    p.squat += (this.squat - p.squat) * k;
    this.upper.rotation.x = p.lean * 0.75;
    this.upper.position.y = 0.5 - p.squat * 0.24 - p.lean * 0.03;

    // ---- cabeza
    var hx = fp.hx;
    var awake = this.face !== 'dormido';
    p.hx += (hx - p.hx) * k;
    p.hz += (fp.hz - p.hz) * k;
    p.yaw += (this.lookYaw - p.yaw) * k;
    p.pitch += (this.lookPitch - p.pitch) * k;
    this.head.rotation.set(p.hx + p.pitch, p.yaw, p.hz);

    // ---- diadema (aparece y desaparece creciendo)
    p.headset += ((this.headset ? 1 : 0) - p.headset) * k;
    this.headsetG.visible = p.headset > 0.03;
    var hs = Math.max(p.headset, 0.001);
    this.headsetG.scale.set(hs, hs, hs);

    // ---- vaso
    this.cupMesh.visible = this.cup;
    this.propFood.visible = this.prop === 'food';
    this.propCan.visible = this.prop === 'can';
    this.propDb[0].visible = this.propDb[1].visible = this.prop === 'dumbbell';

    // ---- pies: caminar y sentarse
    var sit = this.sit;
    var swing = this.walk ? Math.sin(this._walkPhase) : 0;
    for (var i = 0; i < 2; i++) {
      var s = i === 0 ? 1 : -1;
      var f = this.feet[i];
      var lift = this.walk ? Math.max(0, Math.cos(this._walkPhase + (s > 0 ? 0 : Math.PI))) * 0.12 : 0;
      f.position.y = 0.1 + sit * 0.18 + lift;
      f.position.z = 0.12 + sit * 0.42 + (this.walk ? s * swing * 0.3 : 0) + p.squat * 0.1;
    }

    // ---- respiración, saltitos al caminar
    var bob = this.walk ? Math.abs(Math.sin(this._walkPhase)) * 0.07 : Math.sin(t * 1.8) * 0.02 * fp.breath * amp;
    this.inner.position.y = bob;
    this.torsoG.scale.y = 0.72 * (1 + Math.sin(t * 2) * 0.012 * fp.breath * amp);

    // ---- antena
    p.ant += (fp.ant - p.ant) * k;
    var ant = clamp(p.ant + antBoost + this.ant, 0, 1.6);
    this.mintMat.emissiveIntensity = 0.5 + ant * 1.1;
    this.halo.material.opacity = clamp(0.2 + ant * 0.6, 0, 1);
    var hsz = 0.7 + ant * 0.55;
    this.halo.scale.set(hsz, hsz, 1);

    // ---- color del cuerpo
    this.bodyMat.color.lerp(this.bodyTarget, k);

    // ---- cara (con parpadeo)
    if (t > this._nextBlink) {
      this._blinkUntil = t + 0.14;
      this._nextBlink = t + 2.5 + Math.random() * 3;
    }
    var blinking = t < this._blinkUntil && BLINKABLE[this.face];
    // analizando: los ojos recorren de un lado a otro (se redibuja en pasos, no en cada cuadro)
    var scanKey = '';
    if (this.face === 'analizando') {
      var sv = Math.round(Math.sin(t * 2.4) * 4);
      this._scan = sv * 7;
      scanKey = ':' + sv;
    }
    var key = this.face + (blinking ? '-b' : '') + scanKey;
    if (key !== this._lastFaceKey) {
      this._lastFaceKey = key;
      this._drawFace(this.face, !!blinking);
    }
    return awake;
  };

  OD.Botcito = Botcito;
  OD.BOT_SCALE = SCALE;
})();
