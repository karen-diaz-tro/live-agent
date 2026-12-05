/*
 * Oficina Digital · simulador de campaña
 * Reparte los resultados de la campaña entre las 400 llamadas y los va "ocurriendo" en el tiempo.
 * Es determinista: con la misma semilla, la campaña se repite igual.
 */
(function () {
  var OD = window.OD;

  function rng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /*
   * Campaign(totals, seed, duration)
   *  - totals: resultados por tipo (suman 400)
   *  - duration: segundos reales (a velocidad 1x) que dura la campaña
   * Tiempo normalizado u: 0..1
   */
  //  - opts.morningVoicemail: los buzones se concentran en las primeras horas (campaña lanzada en la mañana)
  function Campaign(totals, seed, duration, motives, opts) {
    var morning = !opts || opts.morningVoicemail !== false;
    var N = OD.CONFIG.totalCalls;
    var r = rng(seed);
    this.totals = totals;
    this.duration = duration;
    this.t = 0;
    this.u = 0;
    this.finished = false;
    this.goalReachedAt = null; // u en el que se llegó a la meta
    this.stats = {
      dialed: 0,
      decided: 0, // llamadas que ya dejaron de timbrar (contestadas o no)
      ended: 0, // llamadas contestadas cuya conversación ya terminó
      answered: 0,
      noAnswer: 0,
      voicemail: 0,
      notHolder: 0,
      cut: 0,
      callback: 0,
      notInterested: 0,
      success: 0,
      motives: {} // por qué dijeron que no (solo cuenta cuando termina la conversación)
    };
    this.history = []; // muestras de {u, success, dialed, decided, ended, answered} para comparar campañas
    this.recent = []; // últimas decisiones (contestó o no) para medir cómo va
    this.listeners = [];
    this._lastSample = -1;

    // 1) lista de resultados; en una campaña de mañana, los buzones se concentran al inicio
    var list = [];
    OD.OUTCOME_KEYS.forEach(function (k) {
      for (var i = 0; i < totals[k]; i++) list.push({ o: k, key: 0 });
    });
    list.forEach(function (it) {
      var x = r();
      it.key = it.o === 'voicemail' && morning ? x * 0.62 : x;
    });
    list.sort(function (a, b) {
      return a.key - b.key;
    });

    // 2) tiempos de cada llamada
    this.calls = list.map(function (it, i) {
      var start = 0.02 + 0.6 * (i / (N - 1));
      var ring = 0.03 + r() * 0.06;
      var o = it.o;
      var connect, end, answered;
      if (o === 'noAnswer') {
        ring = 0.05 + r() * 0.05;
        connect = start + ring;
        end = connect;
        answered = false;
      } else if (o === 'voicemail') {
        connect = start + ring;
        end = connect;
        answered = false;
      } else {
        connect = start + ring;
        var talk = o === 'success' ? 0.12 + r() * 0.14 : 0.06 + r() * 0.2;
        end = connect + talk;
        var cap = o === 'success' ? 0.9 - r() * 0.1 : 0.985 - r() * 0.02;
        end = Math.max(connect + 0.03, Math.min(end, cap));
        answered = true;
      }
      return { i: i, o: o, start: start, connect: connect, end: end, answered: answered };
    });

    // 2b) motivo de rechazo de cada «no interesado» (con su propia semilla, para no mover los tiempos)
    if (motives) {
      var pool = [];
      Object.keys(motives).forEach(function (k) {
        for (var j = 0; j < motives[k]; j++) pool.push(k);
      });
      var rm = rng(seed + 7919);
      for (var p = pool.length - 1; p > 0; p--) {
        var q = Math.floor(rm() * (p + 1));
        var tmp = pool[p];
        pool[p] = pool[q];
        pool[q] = tmp;
      }
      var pi = 0;
      this.calls.forEach(function (c) {
        if (c.o === 'notInterested') c.motive = pool[pi++];
      });
    }

    // 3) eventos ordenados en el tiempo
    var ev = [];
    this.calls.forEach(function (c) {
      ev.push({ u: c.start, type: 'dial', c: c });
      ev.push({ u: c.connect, type: 'decide', c: c });
      if (c.answered) ev.push({ u: c.end, type: 'end', c: c });
    });
    ev.sort(function (a, b) {
      return a.u - b.u;
    });
    this.events = ev;
    this.cursor = 0;
  }

  Campaign.prototype.on = function (fn) {
    this.listeners.push(fn);
  };

  Campaign.prototype._emit = function (name, data) {
    for (var i = 0; i < this.listeners.length; i++) this.listeners[i](name, data);
  };

  Campaign.prototype._apply = function (e) {
    var s = this.stats;
    var c = e.c;
    if (e.type === 'dial') {
      s.dialed++;
    } else if (e.type === 'decide') {
      s.decided++;
      this.recent.push(c.answered ? 1 : 0);
      if (this.recent.length > 40) this.recent.shift();
      if (c.answered) s.answered++;
      else s[c.o]++;
    } else if (e.type === 'end') {
      s.ended++;
      s[c.o]++;
      if (c.motive) s.motives[c.motive] = (s.motives[c.motive] || 0) + 1;
      if (c.o === 'success' && this.goalReachedAt === null && s.success >= OD.CONFIG.goal) {
        this.goalReachedAt = e.u;
        this._emit('goal', { u: e.u });
      }
    }
  };

  // Tasa de contestación de las últimas llamadas (0..1), o null si aún hay pocas
  Campaign.prototype.recentAnswerRate = function () {
    if (this.recent.length < 15) return null;
    var sum = 0;
    for (var i = 0; i < this.recent.length; i++) sum += this.recent[i];
    return sum / this.recent.length;
  };

  Campaign.prototype.update = function (dt) {
    if (this.finished) return;
    this.t += dt;
    var u = Math.min(1, this.t / this.duration);
    this.u = u;
    while (this.cursor < this.events.length && this.events[this.cursor].u <= u) {
      this._apply(this.events[this.cursor]);
      this.cursor++;
    }
    // muestra de la curva de aceptaciones, para compararla con otra campaña
    var bucket = Math.floor(u * 100);
    if (bucket !== this._lastSample) {
      this._lastSample = bucket;
      var st = this.stats;
      this.history[bucket] = { u: u, success: st.success, dialed: st.dialed, decided: st.decided, ended: st.ended, answered: st.answered };
    }
    if (u >= 1) {
      this.finished = true;
      this._emit('finish', {});
    }
  };

  // Estado de la lucecita i en el instante actual: 0 libre, 1 timbrando, 2 en llamada, 3 terminada
  Campaign.prototype.lightState = function (i) {
    var c = this.calls[i];
    var u = this.u;
    if (u < c.start) return 0;
    if (u < c.connect) return 1;
    if (c.answered && u < c.end) return 2;
    return 3;
  };

  OD.Campaign = Campaign;

  // Cómo iba una campaña ya terminada en el instante u (null si aún no hay muestra)
  OD.historyAt = function (history, u) {
    if (!history || !history.length) return null;
    var b = Math.min(history.length - 1, Math.floor(u * 100));
    for (var i = b; i >= 0; i--) if (history[i]) return history[i];
    return null;
  };
  // Curva (aceptaciones por tiempo) de una campaña ya terminada, para dibujar la línea tenue
  OD.successAt = function (history, u) {
    var h = OD.historyAt(history, u);
    return h ? h.success : 0;
  };
})();
