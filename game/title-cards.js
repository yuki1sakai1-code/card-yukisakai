/*
 * タイトル画面：浮かぶカードの演出
 *  1. 登場    … ロゴの奥から1枚ずつ配られる（弧を描いて飛び、回転しながら裏から表へ返る）
 *  2. 待機    … 複数の周波数を合成した揺れ＋奥行きの上下動
 *  3. 視差    … ポインタ／端末の傾きに追従して移動・傾き、ホロのグレアが流れる
 *  4. 近接    … ポインタが近づいたカードは持ち上がって光る
 *  5. 妙技    … 一定間隔で フリップ / スピン / トス / ウェーブ のどれかを披露する
 * prefers-reduced-motion のときは何もせず、CSSのゆるい浮遊アニメのままにする。
 */
(function () {
  'use strict';

  var layer = document.querySelector('.cards-layer');
  var viewport = document.querySelector('.game-viewport');
  if (!layer || !viewport) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // CSS側の初期姿勢 [rotateY, rotateX, rotateZ]（度）
  var POSES = {
    'card-behind-logo-tl': [18, -8, -16],
    'card-behind-logo-tr': [-8, 4, 6],
    'card-behind-logo-c': [0, 0, 0],
    'card-top-left': [-18, 14, 6],
    'card-top-right': [-22, 12, 9],
    'card-mid-left': [26, 12, -14],
    'card-mid-right': [-22, 15, 12],
    'card-bottom-left': [18, 12, -8],
    'card-bottom-far-right': [-22, 12, 13]
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOutBack(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

  var els = Array.prototype.slice.call(layer.querySelectorAll('.holo-card'));
  if (!els.length) return;

  layer.classList.add('anim-js');

  var cards = els.map(function (el, i) {
    var pose = [0, 0, 0];
    for (var k in POSES) { if (el.classList.contains(k)) { pose = POSES[k]; break; } }
    el.style.visibility = 'hidden';
    return {
      el: el,
      ry: pose[0], rx: pose[1], rz: pose[2],
      cx: 0, cy: 0, w: 0, h: 0,          // ホーム位置（レイヤー内の中心）
      depth: 1,                           // 大きいカードほど手前＝視差が大きい
      ph: rnd(0, Math.PI * 2),
      f1: rnd(0.55, 0.95), f2: rnd(0.8, 1.3),
      hover: 0,
      enterAt: 0, enterDur: 1150,
      entered: false,
      fl: null
    };
  });

  var layerRect = { left: 0, top: 0, width: 1, height: 1 };
  function measure() {
    var r = layer.getBoundingClientRect();
    layerRect = { left: r.left, top: r.top, width: r.width || 1, height: r.height || 1 };
    cards.forEach(function (c) {
      c.w = c.el.offsetWidth;
      c.h = c.el.offsetHeight;
      c.cx = c.el.offsetLeft + c.w / 2;
      c.cy = c.el.offsetTop + c.h / 2;
      c.depth = clamp(c.w / 105, 0.7, 1.5);
    });
  }
  measure();
  window.addEventListener('resize', measure);

  // ---- 入力（ポインタ／端末の傾き） ----
  var target = { x: 0, y: 0 };      // -1..1
  var cur = { x: 0, y: 0 };
  var pointer = null;               // {x,y} 画面座標。null なら自動ドリフト
  var tilt = null;                  // 端末の傾き由来

  function onPointer(e) {
    var r = viewport.getBoundingClientRect();
    pointer = { x: e.clientX, y: e.clientY };
    // ポインタに全カードが追従するとしつこいので、視差はごく控えめにする
    target.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1) * 0.2;
    target.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1) * 0.2;
  }
  function onLeave() { pointer = null; }
  viewport.addEventListener('pointermove', onPointer, { passive: true });
  viewport.addEventListener('pointerdown', onPointer, { passive: true });
  viewport.addEventListener('pointerleave', onLeave, { passive: true });
  viewport.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') onLeave(); }, { passive: true });
  viewport.addEventListener('pointercancel', onLeave, { passive: true });
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma == null || e.beta == null) return;
    tilt = { x: clamp(e.gamma / 28, -1, 1), y: clamp((e.beta - 50) / 28, -1, 1) };
  }, { passive: true });

  // ---- 妙技（フラリッシュ） ----
  var FLOURISH = {
    flip: { dur: 1150 },
    spin: { dur: 950 },
    toss: { dur: 1350 },
    wave: { dur: 760 }
  };
  var nextFlourishAt = 0;
  var lastWaveAt = 0;

  function startFlourish(c, type, now, delay) {
    c.fl = { type: type, t0: now + (delay || 0), dur: FLOURISH[type].dur, dir: Math.random() < 0.5 ? -1 : 1 };
  }

  function scheduleFlourish(now) {
    if (now < nextFlourishAt) return;
    for (var i = 0; i < cards.length; i++) { if (!cards[i].entered) return; }
    var busy = cards.some(function (c) { return c.fl; });
    if (busy) { nextFlourishAt = now + 400; return; }

    var wantWave = (now - lastWaveAt > 11000) && Math.random() < 0.35;
    if (wantWave) {
      lastWaveAt = now;
      var order = cards.slice().sort(function (a, b) { return (a.cy - b.cy) || (a.cx - b.cx); });
      order.forEach(function (c, idx) { startFlourish(c, 'wave', now, idx * 95); });
      nextFlourishAt = now + 3800;
      return;
    }
    var types = ['flip', 'spin', 'toss'];
    var type = types[Math.floor(Math.random() * types.length)];
    var c = cards[Math.floor(Math.random() * cards.length)];
    startFlourish(c, type, now, 0);
    // たまに2枚同時（少しずらして）
    if (Math.random() < 0.3) {
      var c2 = cards[Math.floor(Math.random() * cards.length)];
      if (c2 !== c) startFlourish(c2, types[Math.floor(Math.random() * types.length)], now, 260);
    }
    nextFlourishAt = now + rnd(2200, 4400);
  }

  // ---- 描画 ----
  var t0 = performance.now();
  var started = false;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!started) return;
    var sec = (now - t0) / 1000;

    // 視差ターゲット（ポインタ > 端末の傾き > 自動ドリフト）
    if (!pointer) {
      if (tilt) { target.x = tilt.x; target.y = tilt.y; }
      else { target.x = 0.38 * Math.sin(sec * 0.33); target.y = 0.26 * Math.cos(sec * 0.27 + 1.1); }
    }
    cur.x += (target.x - cur.x) * 0.07;
    cur.y += (target.y - cur.y) * 0.07;

    scheduleFlourish(now);

    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];

      var X = 0, Y = 0, Z = 0, RY = c.ry, RX = c.rx, RZ = c.rz, S = 1;
      var boost = 0; // グレアの強さ（0..1）

      // 1) 登場
      var te = (now - c.enterAt) / c.enterDur;
      if (te < 0) { continue; }
      if (!c.entered) {
        c.el.style.visibility = 'visible';
        if (te >= 1) c.entered = true;
        var t = clamp(te, 0, 1);
        var e = easeOutCubic(t);
        var ox = layerRect.width * 0.5 - c.cx;
        var oy = layerRect.height * 0.30 - c.cy;
        X += ox * (1 - e);
        Y += oy * (1 - e) - Math.sin(Math.PI * e) * 70;
        Z += Math.sin(Math.PI * e) * 120;
        S *= 0.25 + 0.75 * easeOutBack(t);
        RY += 540 * (1 - e);
        RZ += (i % 2 ? -1 : 1) * 300 * (1 - e);
        boost = Math.max(boost, 1 - t);
      }

      // 2) 待機の揺れ
      var T = sec;
      X += Math.sin(T * c.f1 + c.ph) * 5 + Math.sin(T * c.f2 * 1.7 + c.ph * 2) * 2.5;
      Y += Math.sin(T * c.f1 * 0.9 + c.ph * 1.3) * 8 + Math.sin(T * c.f2 * 2.1 + c.ph) * 3;
      Z += Math.sin(T * c.f2 + c.ph) * 14;
      RY += Math.sin(T * c.f1 * 0.8 + c.ph) * 4;
      RX += Math.cos(T * c.f2 * 0.9 + c.ph) * 3;
      RZ += Math.sin(T * c.f1 * 0.6 + c.ph * 2) * 2.5;

      // 3) 視差
      X += cur.x * c.depth * 16;
      Y += cur.y * c.depth * 10;
      RY += cur.x * c.depth * 8;
      RX -= cur.y * c.depth * 6;

      // 4) ポインタ近接
      var want = 0;
      if (pointer) {
        var px = pointer.x - layerRect.left - c.cx;
        var py = pointer.y - layerRect.top - c.cy;
        want = clamp(1 - Math.sqrt(px * px + py * py) / (c.w * 1.25), 0, 1);
      }
      c.hover += (want - c.hover) * 0.12;
      Z += c.hover * 10;
      S *= 1 + c.hover * 0.015;
      boost = Math.max(boost, c.hover * 0.4);

      // 5) 妙技
      if (c.fl) {
        var ft = (now - c.fl.t0) / c.fl.dur;
        if (ft >= 1) { c.fl = null; }
        else if (ft > 0) {
          var s = Math.sin(Math.PI * ft);
          switch (c.fl.type) {
            case 'flip':
              RY += 360 * c.fl.dir * easeInOutCubic(ft);
              Z += 90 * s; S *= 1 + 0.14 * s; Y -= 18 * s;
              break;
            case 'spin':
              RZ += 360 * c.fl.dir * easeInOutCubic(ft);
              Z += 60 * s; S *= 1 + 0.10 * s;
              break;
            case 'toss':
              Y -= Math.max(24, Math.min(90, c.cy - c.h * 0.5 - 8)) * s; // 画面上端からはみ出さない高さまで
              RX += 360 * easeInOutCubic(ft);
              RZ += 22 * Math.sin(2 * Math.PI * ft) * c.fl.dir;
              Z += 120 * s; S *= 1 + 0.2 * s;
              break;
            case 'wave':
              Z += 70 * s; Y -= 14 * s; RY += 30 * s;
              break;
          }
          boost = Math.max(boost, s);
        }
      }

      var el = c.el;
      el.style.transform =
        'translate3d(' + X.toFixed(2) + 'px,' + Y.toFixed(2) + 'px,' + Z.toFixed(2) + 'px) ' +
        'rotateY(' + RY.toFixed(2) + 'deg) rotateX(' + RX.toFixed(2) + 'deg) rotateZ(' + RZ.toFixed(2) + 'deg) ' +
        'scale(' + S.toFixed(4) + ')';

      // ホロのグレア（傾きと時間で流れる）
      var gx = 50 + cur.x * 34 + Math.sin(T * 0.8 + c.ph) * 18;
      var gy = 38 + cur.y * 26 + Math.cos(T * 0.7 + c.ph) * 14;
      el.style.setProperty('--gx', gx.toFixed(1) + '%');
      el.style.setProperty('--gy', gy.toFixed(1) + '%');
      el.style.setProperty('--ga', (0.10 + boost * 0.60).toFixed(2));
      el.style.setProperty('--sh', (50 + cur.x * 45 + Math.sin(T * 0.6 + c.ph) * 25).toFixed(1) + '%');
      el.style.setProperty('--lift', clamp(Z / 120, 0, 1.4).toFixed(2));
    }
  }

  function begin() {
    if (started) return;
    measure();
    var base = performance.now() + 350;
    cards.forEach(function (c, i) { c.enterAt = base + i * 120; });
    nextFlourishAt = base + cards.length * 120 + c0Duration() + 900;
    started = true;
  }
  function c0Duration() { return cards[0].enterDur; }

  requestAnimationFrame(frame);
  if (document.readyState === 'complete') begin();
  else window.addEventListener('load', begin);
  // 画像待ちで load が遅れても、一定時間後には必ず始める
  setTimeout(begin, 2500);
})();
