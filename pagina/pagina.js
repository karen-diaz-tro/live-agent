/*
 * Oficina Digital · página de presentación
 * Hero: la misma Lía de la demo (js/botcito.js), en 3D, flotando sobre una plataforma de luz.
 * Sigue el puntero con la cabeza, saluda al cargar y cuando le haces clic.
 */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------ barra de navegación
  var nav = document.getElementById('nav');
  function onScroll() {
    nav.classList.toggle('scrolled', window.scrollY > 20);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ------------------------------------------------------------------ aparición al hacer scroll
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    items.forEach(function (el, i) {
      el.style.transitionDelay = (i % 3) * 80 + 'ms';
      io.observe(el);
    });
  } else {
    items.forEach(function (el) {
      el.classList.add('in');
    });
  }

  // ------------------------------------------------------------------ contadores de las cifras
  var counters = document.querySelectorAll('[data-count]');
  function runCounter(el) {
    var end = +el.dataset.count,
      t0 = performance.now(),
      dur = 1400;
    (function tick(now) {
      var k = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var co = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            runCounter(e.target);
            co.unobserve(e.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach(function (el) {
      el.textContent = '0';
      co.observe(el);
    });
  }

  // ------------------------------------------------------------------ Lía en 3D
  var stage = document.getElementById('stage');
  if (!stage) return; // la pestaña «Claude y seguridad» no tiene a Lía en 3D
  var canvas = document.getElementById('lia');
  var sayEl = document.getElementById('say');
  var platform = stage.querySelector('.platform');

  function fallback() {
    canvas.hidden = true;
    stage.querySelector('.liaFallback').hidden = false;
    platform.hidden = true;
    sayEl.hidden = true;
  }
  if (!window.THREE || !window.OD || !OD.Botcito) return fallback();

  var T = THREE,
    renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (e) {
    return fallback();
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0.62, 3.5);
  camera.lookAt(0, 0.44, 0);

  // luces: como en la oficina, más un contraluz verde que la recorta del fondo
  scene.add(new T.HemisphereLight(0xf4f6f5, 0x2a302d, 1.0));
  var key = new T.DirectionalLight(0xffffff, 0.95);
  key.position.set(2.2, 3, 3);
  scene.add(key);
  var rim = new T.PointLight(0x2be07a, 1.6, 6);
  rim.position.set(-1.6, 1.2, -1.2);
  scene.add(rim);
  var rim2 = new T.PointLight(0x5fd4ff, 0.9, 6);
  rim2.position.set(1.8, 0.6, -1.4);
  scene.add(rim2);

  var bot = new OD.Botcito();
  bot.setChest('Horizonts', null);
  bot.lie = 0;
  bot.sit = 0;
  bot.face = 'feliz';
  bot.arms = 'wave';
  bot.headset = true;
  scene.add(bot.root);
  // deja que tome su pose de pie antes del primer cuadro
  for (var w = 0; w < 90; w++) bot.update(1 / 30, w / 30);

  // medida real de Lía, para encuadrarla sin adivinar distancias
  var box = new T.Box3().setFromObject(bot.root);
  var size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3());
  function resize() {
    var r = stage.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    // Lía ocupa cerca del 58 % del alto del escenario (y entra completa también en pantallas angostas)
    var vfov = (camera.fov * Math.PI) / 180;
    var hNeed = Math.max(size.y / 0.58, size.x / 0.5 / camera.aspect);
    var d = hNeed / (2 * Math.tan(vfov / 2));
    // un poco más arriba del centro, para dejar la plataforma de luz debajo
    camera.position.set(0, center.y + size.y * 0.08, center.z + d);
    camera.lookAt(0, center.y + size.y * 0.06, center.z);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  // la cabeza sigue al puntero
  var look = { x: 0, y: 0 };
  window.addEventListener(
    'pointermove',
    function (e) {
      var r = stage.getBoundingClientRect();
      look.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.8)));
      look.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.4)) / (r.height * 0.8)));
    },
    { passive: true }
  );

  // globo y saludo
  var PHRASES = ['¡Hola! Soy Lía 👋', '¿Lanzamos una campaña?', 'Hoy revisé 400 llamadas 📞', 'Mishi te manda saludos 🐱', 'Tengo 6 oportunidades de mejora para ti ✦'];
  var phraseI = 0,
    waveUntil = 2.6,
    sayTimer = null,
    clock = 0;
  function say(text, ms) {
    sayEl.textContent = text;
    sayEl.classList.add('on');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () {
      sayEl.classList.remove('on');
    }, ms || 2600);
  }
  function greet() {
    bot.arms = 'wave';
    bot.face = 'feliz';
    waveUntil = clock + 2.2;
    say(PHRASES[phraseI++ % PHRASES.length]);
  }
  canvas.addEventListener('click', greet);
  setTimeout(function () {
    say(PHRASES[phraseI++]);
  }, 600);

  // solo se dibuja mientras el hero está a la vista
  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
    }).observe(stage);
  }

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    // el primer cuadro puede traer una marca de tiempo anterior a «last»: dt nunca negativo
    var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    if (!visible) return;
    clock += dt;
    var t = clock;
    if (clock > waveUntil && bot.arms === 'wave') {
      bot.arms = 'down';
      bot.face = 'sonriente';
    }
    // flota suave y gira un poco hacia el puntero
    var f = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.5);
    bot.root.position.y = 0.04 + f * 0.09;
    bot.root.rotation.y += (look.x * 0.5 - 0.18 + (reduce ? 0 : Math.sin(t * 0.45) * 0.08) - bot.root.rotation.y) * Math.min(1, dt * 3);
    bot.root.rotation.z = reduce ? 0 : Math.sin(t * 1.1) * 0.025;
    bot.lookYaw = look.x * 0.35;
    bot.lookPitch = look.y * 0.25;
    platform.style.setProperty('--lift', f.toFixed(3));
    rim.intensity = 1.4 + f * 0.5;
    bot.update(dt, t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  // para ajustar a mano desde la consola
  window.LIA = { bot: bot, camera: camera, say: say, greet: greet };
})();
