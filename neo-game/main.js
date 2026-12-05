// ==========================================================================
// モバイルファースト 4列サイバーデュエルフィールド制御 & Canvas宇宙背景
// ==========================================================================

// Canvas & コンテキスト
const canvas = document.getElementById('bg-canvas');
const ctx = canvas.getContext('2d');

let width, height;
let mouseX = 0;
let mouseY = 0;
let targetTiltX = 0;
let targetTiltY = 0;
let currentTiltX = 0;
let currentTiltY = 0;

// 設定状態 (初期パース角度 30度)
const state = {
  tilt: 30,
  perspective: 800,
  zoom: 1.0,
  glow: 1.0,
  theme: 'cyan',
  frameStyle: 'cyber',
  showGrid: true,
  showParticles: true,
  showLabels: true,
  mouseTilt: true,
  showingCards: false
};

const frameStyles = [
  { id: 'cyber', name: 'サイバー' },
  { id: 'neon', name: 'ネオン発光' },
  { id: 'minimal', name: 'ミニマル' },
  { id: 'crystal', name: 'クリスタル' }
];

// カラーテーマ定義
const themeColors = {
  cyan: {
    primary: '#00e5ff',
    glow: 'rgba(0, 229, 255, 0.45)',
    subtle: 'rgba(0, 229, 255, 0.15)',
    border: 'rgba(0, 229, 255, 0.5)',
    bgDeep: '#02071a',
    gridColor: 'rgba(0, 200, 255, 0.18)'
  },
  blue: {
    primary: '#0077ff',
    glow: 'rgba(0, 119, 255, 0.55)',
    subtle: 'rgba(0, 119, 255, 0.18)',
    border: 'rgba(0, 119, 255, 0.55)',
    bgDeep: '#010514',
    gridColor: 'rgba(0, 119, 255, 0.22)'
  },
  purple: {
    primary: '#b800ff',
    glow: 'rgba(184, 0, 255, 0.45)',
    subtle: 'rgba(184, 0, 255, 0.15)',
    border: 'rgba(184, 0, 255, 0.5)',
    bgDeep: '#0a0214',
    gridColor: 'rgba(184, 0, 255, 0.2)'
  },
  emerald: {
    primary: '#00ffaa',
    glow: 'rgba(0, 255, 170, 0.45)',
    subtle: 'rgba(0, 255, 170, 0.15)',
    border: 'rgba(0, 255, 170, 0.5)',
    bgDeep: '#01120e',
    gridColor: 'rgba(0, 255, 170, 0.2)'
  },
  gold: {
    primary: '#ffb700',
    glow: 'rgba(255, 183, 0, 0.45)',
    subtle: 'rgba(255, 183, 0, 0.15)',
    border: 'rgba(255, 183, 0, 0.5)',
    bgDeep: '#140c01',
    gridColor: 'rgba(255, 183, 0, 0.2)'
  }
};

// パーティクル（星屑）管理
const PARTICLE_COUNT = 130;
const particles = [];

class Particle {
  constructor() {
    this.reset(true);
  }

  reset(initial = false) {
    this.x = (Math.random() - 0.5) * width * 1.5;
    this.y = initial ? (Math.random() - 0.5) * height * 1.5 : (Math.random() * 0.4 + 0.6) * height;
    this.z = Math.random() * 1000 + 100;
    this.radius = Math.random() * 1.6 + 0.5;
    this.speedZ = Math.random() * 0.8 + 0.3;
    this.alpha = Math.random() * 0.7 + 0.3;
    this.twinkle = Math.random() * Math.PI * 2;
    this.twinkleSpeed = Math.random() * 0.05 + 0.02;
  }

  update() {
    this.z -= this.speedZ;
    this.twinkle += this.twinkleSpeed;
    if (this.z <= 10) {
      this.reset();
    }
  }

  draw() {
    const fov = 400;
    const factor = fov / (fov + this.z);
    // 背景の星屑はパース角度変更で動かさず、宇宙の深淵として固定
    const screenX = width / 2 + this.x * factor;
    const screenY = height / 2 + this.y * factor;

    if (screenX < 0 || screenX > width || screenY < 0 || screenY > height) return;

    const r = this.radius * factor * 1.4;
    const currentAlpha = this.alpha * (0.6 + 0.4 * Math.sin(this.twinkle)) * (1 - this.z / 1200);

    ctx.beginPath();
    ctx.arc(screenX, screenY, Math.max(0.5, r), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 245, 255, ${currentAlpha})`;
    ctx.fill();

    if (r > 1.1) {
      ctx.beginPath();
      ctx.arc(screenX, screenY, r * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 229, 255, ${currentAlpha * 0.35})`;
      ctx.fill();
    }
  }
}

let gridOffset = 0;

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  if (particles.length === 0) {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push(new Particle());
    }
  }
}

window.addEventListener('resize', resize);
resize();

// アニメーションループ
function render() {
  requestAnimationFrame(render);

  // マウス/タッチパララックス（縦軸チルトのみ）
  if (state.mouseTilt) {
    currentTiltX += (targetTiltX - currentTiltX) * 0.06;
  } else {
    currentTiltX += (0 - currentTiltX) * 0.06;
  }
  currentTiltY = 0; // 横方向の動きは無効化

  // 手前のカード枠フィールドのみを3D傾斜（縦軸 rotateX のみ）
  const stage = document.getElementById('field-stage');
  if (stage) {
    const rx = state.tilt + currentTiltX * 5;
    stage.style.transform = `rotateX(${rx}deg) scale(${state.zoom})`;
  }

  // 背景Canvas描画クリア
  ctx.clearRect(0, 0, width, height);

  const curTheme = themeColors[state.theme] || themeColors.cyan;

  // 1. 深宇宙背景 (パース変更時も完全に固定)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, curTheme.bgDeep);
  bgGrad.addColorStop(0.35, '#030e28');
  bgGrad.addColorStop(0.7, '#02091e');
  bgGrad.addColorStop(1, curTheme.bgDeep);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. 宇宙星雲 (Nebula) の固定発光 (中央線に合わせて画面中央に配置)
  const nebulaGrad = ctx.createRadialGradient(
    width / 2,
    height * 0.50,
    10,
    width / 2,
    height * 0.50,
    width * 0.7
  );
  nebulaGrad.addColorStop(0, curTheme.glow);
  nebulaGrad.addColorStop(0.45, 'rgba(0, 70, 180, 0.16)');
  nebulaGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = nebulaGrad;
  ctx.fillRect(0, 0, width, height);

  // 3. 背景サイバーグリッド (奥の景色として固定)
  if (state.showGrid) {
    drawCyberGrid(curTheme);
  }

  // 4. 宇宙星屑パーティクル
  if (state.showParticles) {
    particles.forEach(p => {
      p.update();
      p.draw();
    });
  }
}

// 遠近サイバーグリッドの描画 (フィールド中央に水平線を配置)
function drawCyberGrid(theme) {
  gridOffset = (gridOffset + 0.45) % 40;

  // カードプレイフィールドの真ん中（画面中央 50%）に水平線を配置
  const horizonY = height * 0.50;
  const bottomY = height;
  const topY = 0;
  const vanishX = width / 2;

  ctx.save();
  ctx.lineWidth = 1;

  // 1. 放射状の縦グリッドライン (中央の地平線から手前および奥へ広がる)
  const lineCount = 28;
  const spacing = (width * 1.8) / lineCount;
  const startX = vanishX - (lineCount / 2) * spacing;

  for (let i = 0; i <= lineCount; i++) {
    const bottomX = startX + i * spacing;
    const topX = startX + i * spacing;
    const distRatio = 1 - Math.abs(i - lineCount / 2) / (lineCount / 2);
    const lineAlpha = Math.max(0.02, distRatio * 0.18);

    ctx.strokeStyle = theme.gridColor.replace(/[\d\.]+\)$/, `${lineAlpha})`);

    // 手前方向 (中央から画面下へ)
    ctx.beginPath();
    ctx.moveTo(vanishX, horizonY);
    ctx.lineTo(bottomX, bottomY);
    ctx.stroke();

    // 奥方向 (中央から画面上へ)
    ctx.beginPath();
    ctx.moveTo(vanishX, horizonY);
    ctx.lineTo(topX, topY);
    ctx.stroke();
  }

  // 2. 横グリッドライン (中央から手前へ広がるパース)
  const horizLines = 10;
  for (let j = 1; j <= horizLines; j++) {
    const p = Math.pow(j / horizLines, 2.0);
    const lineY = horizonY + (bottomY - horizonY) * p;
    const alpha = p * 0.25;

    ctx.strokeStyle = theme.gridColor.replace(/[\d\.]+\)$/, `${alpha})`);
    ctx.beginPath();
    ctx.moveTo(0, lineY);
    ctx.lineTo(width, lineY);
    ctx.stroke();
  }

  // 3. 横グリッドライン (中央から奥へ広がるパース)
  for (let k = 1; k <= 8; k++) {
    const pTop = Math.pow(k / 8, 2.0);
    const lineYTop = horizonY - (horizonY - topY) * pTop;
    const alphaTop = pTop * 0.15;

    ctx.strokeStyle = theme.gridColor.replace(/[\d\.]+\)$/, `${alphaTop})`);
    ctx.beginPath();
    ctx.moveTo(0, lineYTop);
    ctx.lineTo(width, lineYTop);
    ctx.stroke();
  }

  // 4. フィールド中央のメイン水平ライン (美しく輝く中央境界線)
  // メインのシャープな光線
  ctx.strokeStyle = theme.primary;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // 中央線のグロービーム (広がる光彩)
  const horizonGrad = ctx.createLinearGradient(0, horizonY - 6, 0, horizonY + 6);
  horizonGrad.addColorStop(0, 'transparent');
  horizonGrad.addColorStop(0.5, theme.primary);
  horizonGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = horizonGrad;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, horizonY - 6, width, 12);
  ctx.globalAlpha = 1.0;

  ctx.restore();
}

// ==========================================================================
// インタラクション & タッチ・マウス操作
// ==========================================================================

window.addEventListener('mousemove', (e) => {
  mouseY = e.clientY;
  targetTiltX = (mouseY / height - 0.5) * 2;
});

// タッチ操作対応 (縦軸のみ)
window.addEventListener('touchmove', (e) => {
  if (e.touches.length > 0) {
    mouseY = e.touches[0].clientY;
    targetTiltX = (mouseY / height - 0.5) * 2;
  }
}, { passive: true });

// UI 要素の取得
const sliderTilt = document.getElementById('slider-tilt');
const sliderPerspective = document.getElementById('slider-perspective');
const sliderZoom = document.getElementById('slider-zoom');
const sliderGlow = document.getElementById('slider-glow');

const valTilt = document.getElementById('val-tilt');
const valPerspective = document.getElementById('val-perspective');
const valZoom = document.getElementById('val-zoom');
const valGlow = document.getElementById('val-glow');

const chkGrid = document.getElementById('chk-grid');
const chkParticles = document.getElementById('chk-particles');
const chkLabels = document.getElementById('chk-labels');
const chkMouseTilt = document.getElementById('chk-mouse-tilt');

const controlsPanel = document.getElementById('controls-panel');
const btnToggleUi = document.getElementById('btn-toggle-ui');
const btnClosePanel = document.getElementById('btn-close-panel');
const btnNewGame = document.getElementById('btn-new-game');
const btnCycleFrameStyle = document.getElementById('btn-cycle-frame-style');
const currentFrameLabel = document.getElementById('current-frame-label');
const btnResetView = document.getElementById('btn-reset-view');
const tooltip = document.getElementById('slot-tooltip');

// 角度変更関数 (10°, 20°, 30°, その他)
function setFieldAngle(angle) {
  state.tilt = angle;
  sliderTilt.value = angle;
  valTilt.textContent = `${angle}°`;
  document.documentElement.style.setProperty('--field-tilt', `${angle}deg`);

  document.querySelectorAll('.angle-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-angle'), 10) === angle);
  });

  document.querySelectorAll('.preset-angle-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-angle'), 10) === angle);
  });
}

// ヘッダーの角度ボタンクリックイベント (10°, 20°, 30°)
document.querySelectorAll('.angle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const angle = parseInt(btn.getAttribute('data-angle'), 10);
    setFieldAngle(angle);
  });
});

// 設定パネルのプリセット角度ボタン
document.querySelectorAll('.preset-angle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const angle = parseInt(btn.getAttribute('data-angle'), 10);
    setFieldAngle(angle);
  });
});

sliderTilt.addEventListener('input', (e) => {
  const angle = parseFloat(e.target.value);
  state.tilt = angle;
  valTilt.textContent = `${angle}°`;
  document.documentElement.style.setProperty('--field-tilt', `${angle}deg`);

  document.querySelectorAll('.angle-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-angle'), 10) === angle);
  });
  document.querySelectorAll('.preset-angle-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-angle'), 10) === angle);
  });
});

// 枠スタイル切り替え関数
function setFrameStyle(styleId) {
  state.frameStyle = styleId;
  const styleObj = frameStyles.find(s => s.id === styleId) || frameStyles[0];

  document.body.classList.remove('frame-cyber', 'frame-neon', 'frame-minimal', 'frame-crystal');
  if (styleId !== 'cyber') {
    document.body.classList.add(`frame-${styleId}`);
  }

  if (currentFrameLabel) {
    currentFrameLabel.textContent = styleObj.name;
  }

  document.querySelectorAll('.frame-style-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-style') === styleId);
  });
}

btnCycleFrameStyle.addEventListener('click', () => {
  const currentIndex = frameStyles.findIndex(s => s.id === state.frameStyle);
  const nextIndex = (currentIndex + 1) % frameStyles.length;
  setFrameStyle(frameStyles[nextIndex].id);
});

document.querySelectorAll('.frame-style-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const styleId = btn.getAttribute('data-style');
    setFrameStyle(styleId);
  });
});

sliderPerspective.addEventListener('input', (e) => {
  state.perspective = parseInt(e.target.value, 10);
  valPerspective.textContent = `${state.perspective}px`;
  document.documentElement.style.setProperty('--field-perspective', `${state.perspective}px`);
});

sliderZoom.addEventListener('input', (e) => {
  state.zoom = parseInt(e.target.value, 10) / 100;
  valZoom.textContent = `${e.target.value}%`;
  document.documentElement.style.setProperty('--field-zoom', state.zoom);
});

sliderGlow.addEventListener('input', (e) => {
  state.glow = parseInt(e.target.value, 10) / 100;
  valGlow.textContent = `${e.target.value}%`;
  document.documentElement.style.setProperty('--glow-intensity', state.glow);
});

chkGrid.addEventListener('change', (e) => { state.showGrid = e.target.checked; });
chkParticles.addEventListener('change', (e) => { state.showParticles = e.target.checked; });
chkLabels.addEventListener('change', (e) => {
  state.showLabels = e.target.checked;
  document.body.classList.toggle('hide-labels', !state.showLabels);
});
chkMouseTilt.addEventListener('change', (e) => { state.mouseTilt = e.target.checked; });

// パネル開閉
btnToggleUi.addEventListener('click', () => {
  controlsPanel.classList.toggle('hidden');
});
btnClosePanel.addEventListener('click', () => {
  controlsPanel.classList.add('hidden');
});

// テーマカラー切り替え
document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const colorKey = btn.getAttribute('data-color');
    setTheme(colorKey);
  });
});

function setTheme(themeKey) {
  state.theme = themeKey;
  const t = themeColors[themeKey];
  if (!t) return;

  document.documentElement.style.setProperty('--primary-color', t.primary);
  document.documentElement.style.setProperty('--primary-glow', t.glow);
  document.documentElement.style.setProperty('--primary-subtle', t.subtle);
  document.documentElement.style.setProperty('--primary-border', t.border);
  document.documentElement.style.setProperty('--bg-deep', t.bgDeep);
}

btnResetView.addEventListener('click', () => {
  setFieldAngle(30);
  state.perspective = 800;
  state.zoom = 1.0;
  sliderPerspective.value = 800;
  sliderZoom.value = 100;
  valPerspective.textContent = '800px';
  valZoom.textContent = '100%';
  document.documentElement.style.setProperty('--field-perspective', '800px');
  document.documentElement.style.setProperty('--field-zoom', '1');
});


// ==========================================================================
// FORCE OF THE HORSE ゲームロジック
// （foth-tutorial_16.html のフリープレイエンジンを、このサイバーデュエル
//   フィールドの各ゾーン data-zone に合わせて移植したもの）
//
// ゾーン対応表:
//   player-spell-1..4 (id=lane-nige/senko/sashi/oikomi) → 山札4レーン
//   player-monster-1  (id=zone-field)   → フィールド（走破中の馬）
//   player-monster-4  (id=zone-farm)    → ファーム（使用済みカード置き場）
//   emz-left          (id=zone-situation) → 状況カード
//   emz-right         (id=zone-deck-total) → 山札残り枚数表示
//   opp-monster-1     (id=zone-opp-hand)  → 相手の手札枚数
//   その他のゾーンは今回のフリープレイでは未使用（予備ゾーンとして表示）
// ==========================================================================
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ===================== カードデータ ===================== */
  var TYPE_LABEL = { force: 'フォース', horse: '馬', item: 'アイテム', situation: '状況' };
  var uidCounter = 0;
  function uid() { uidCounter++; return 'c' + uidCounter; }
  function makeCard(type, name, icon, stat, extra) {
    var c = { id: uid(), type: type, name: name, icon: icon, stat: stat };
    if (extra) for (var k in extra) c[k] = extra[k];
    return c;
  }
  function forceCard() { return makeCard('force', 'フォース', '🏇', ''); }
  function itemCard(name, effect, code, effectType, effectValue) {
    return makeCard('item', name, '🧪', effect, { code: code, effectType: effectType, effectValue: effectValue });
  }
  function horseCard(name, en, run, guard, style, dist, fav, cost) {
    return makeCard('horse', name, '🐎', '', { en: en, run: run, guard: guard, style: style, dist: dist, fav: fav, cost: cost || 2 });
  }
  function situationCard(name, stat) {
    return makeCard('situation', name, '☀️', stat || '全馬 走破+1');
  }

  function goldShip() { return horseCard('ゴールドシップ', 'GOLD SHIP', 3, 1, '先行・差し', '中・長', '中山/京都/阪神・良', 2); }
  function rousham() { return horseCard('ローシャムパーク', 'ROUSHAM PARK', 3, 2, '先行・差し', '中', '中山/函館・良', 2); }
  function seferRasiel() { return horseCard('セファーラジエル', 'SAFER RASIEL', 3, 2, '先行・差し', '中・長', '中京・良', 2); }

  function whip() { return itemCard('鞭', '走破数を+1する', 'SDF-074', 'run_bonus', 1); }
  function hibiscus() { return itemCard('ハイビスカス', 'ガード値を+1する', 'SDF-075', 'guard_bonus', 1); }
  function recoveryPotion() { return itemCard('回復薬', '手札を1枚引く', 'SDF-076', 'draw', 1); }
  function interferenceFog() { return itemCard('妨害の霧', '相手の手札を1枚減らす', 'SDF-077', 'discard_opponent', 1); }

  var FREEPLAY_POOL = [
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return whip(); },
    function () { return hibiscus(); },
    function () { return recoveryPotion(); },
    function () { return interferenceFog(); },
    function () { return goldShip(); },
    function () { return rousham(); },
    function () { return seferRasiel(); }
  ];

  /* ===================== ゲーム状態 ===================== */
  var hand = [];
  var farm = [];
  var field = null;
  var opponentHandCount = 0;
  var LANES = [
    { key: 'nige', label: '逃げ', count: 10 },
    { key: 'senko', label: '先行', count: 10 },
    { key: 'sashi', label: '差し', count: 10 },
    { key: 'oikomi', label: '追込', count: 10 }
  ];
  function currentLane() {
    for (var i = 0; i < LANES.length; i++) { if (LANES[i].count > 0) return LANES[i]; }
    return null;
  }
  function totalDeck() { return LANES.reduce(function (s, l) { return s + l.count; }, 0); }
  function drawOneFromDeck() { var l = currentLane(); if (!l) return null; l.count--; return l; }

  var situation = situationCard('かんかん照り', '馬場状態を一段階良くする');

  var phase = 'idle'; // idle | select_horse | select_force | select_item | guard_select | discard_select
  var prevPhase = 'idle';
  var selectedHorse = null, prevSelectedHorse = null;
  var selectedForces = [], prevSelectedForces = [];
  var runBonus = 0;
  var itemGuardBonus = 0;
  var guardValue = 0;
  var cpuRunValue = 0;
  var canDraw = true;
  var isCpuTurn = false;
  var hasRunThisTurn = false;
  var selectionNeeded = 0, selectionCount = 0;
  var pendingFinishRun = null;
  var lastDrawer = null;
  var victoryShown = false;

  /* ===================== DOM 参照 ===================== */
  var handRowEl = $('hand-row');
  var messageEl = $('game-message');
  var cmdBarEl = $('game-command-bar');
  var laneEls = {
    nige: $('lane-nige'), senko: $('lane-senko'), sashi: $('lane-sashi'), oikomi: $('lane-oikomi')
  };
  var fieldZoneEl = $('zone-field');
  var farmZoneEl = $('zone-farm');
  var situationZoneEl = $('zone-situation');
  var deckTotalZoneEl = $('zone-deck-total');
  var oppHandZoneEl = $('zone-opp-hand');
  var guardPopup = $('guard-popup');
  var guardDesc = $('guard-desc');
  var guardYes = $('guard-yes');
  var guardNo = $('guard-no');
  var bannerOverlay = $('banner-overlay');
  var bannerBox = $('banner-box');
  var opponentBubble = $('opponent-bubble');

  /* ===================== メッセージ ===================== */
  function setMessage(html) { if (messageEl) messageEl.innerHTML = html; }

  function showBanner(text, ms) {
    bannerBox.textContent = text;
    bannerBox.classList.add('show');
    bannerOverlay.classList.add('show');
    return sleep(ms || 1100).then(function () {
      bannerBox.classList.remove('show');
      bannerOverlay.classList.remove('show');
      return sleep(150);
    });
  }

  function showOpponentBubble(text) {
    if (!oppHandZoneEl) return sleep(600);
    var r = oppHandZoneEl.getBoundingClientRect();
    opponentBubble.textContent = text;
    opponentBubble.style.left = (r.left + r.width / 2) + 'px';
    opponentBubble.style.top = (r.top - 12) + 'px';
    opponentBubble.style.transform = 'translate(-50%,-100%)';
    opponentBubble.classList.add('show');
    return sleep(1200).then(function () { opponentBubble.classList.remove('show'); });
  }

  function shakeCard(id) {
    var el = handRowEl.querySelector('.card[data-id="' + id + '"]');
    if (!el) return;
    el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 400);
  }

  /* ===================== カード描画 ===================== */
  function buildCardEl(c) {
    var el = document.createElement('div');
    el.className = 'card type-' + c.type;
    el.dataset.id = c.id;

    var head = '<div class="card-head"><span class="card-type-tag">' + TYPE_LABEL[c.type] + '</span><span class="head-right">';
    if (c.type === 'horse') head += '<span class="cost-badge">' + c.cost + '</span>';
    head += '</span></div>';

    var art = '<div class="card-art"><span class="art-icon">' + c.icon + '</span>';
    if (c.type === 'horse') art += '<span class="art-en">' + c.en + '</span>';
    art += '</div>';

    var extra = '';
    if (c.type === 'horse') {
      var distActive = (c.dist || '').split('・');
      var styleActive = (c.style || '').split('・');
      var distChips = ['短', '中', '長'].map(function (d) {
        return '<span class="apt-chip' + (distActive.indexOf(d) >= 0 ? ' active' : '') + '">' + d + '</span>';
      }).join('');
      var styleMap = [['逃げ', 'nige'], ['先行', 'senko'], ['差し', 'sashi'], ['追込', 'oikomi']];
      var styleChips = styleMap.map(function (s) {
        var isActive = styleActive.indexOf(s[0]) >= 0;
        return '<span class="apt-chip style-chip' + (isActive ? ' active ' + s[1] : '') + '">' + s[0] + '</span>';
      }).join('');
      extra =
        '<div class="apt-block">' +
        '<div class="apt-label">適正距離</div><div class="apt-row">' + distChips + '</div>' +
        '<div class="apt-label">脚質</div><div class="apt-row">' + styleChips + '</div>' +
        '</div>' +
        '<div class="card-fav">得意 ' + c.fav + '</div>' +
        '<div class="card-stats">' +
        '<span class="pill run">走破' + c.run + '</span>' +
        '<span class="pill guard">ガード' + c.guard + '</span>' +
        '</div>';
    } else if (c.type === 'item' || c.type === 'situation') {
      extra = '<div class="card-effect">' + c.stat + '</div>';
    } else if (c.type === 'force') {
      extra = '<div class="card-flavor">走破のコストになる基本カード</div>';
    }

    el.innerHTML = head + '<div class="card-name">' + c.name + '</div>' + art + extra;
    return el;
  }

  function layoutHandFan() {
    var row = handRowEl;
    var cards = row.querySelectorAll('.card');
    var n = cards.length;
    if (!n) return;
    var rowW = row.clientWidth || row.offsetWidth || 340;
    var cardW = cards[0].offsetWidth || 98;
    var maxSpread = Math.min(34, 7 * (n - 1));
    var angleStep = n > 1 ? maxSpread / (n - 1) : 0;
    var idealGap = cardW * 0.62;
    var totalWidthIdeal = idealGap * (n - 1) + cardW;
    var gap = idealGap;
    if (totalWidthIdeal > rowW * 0.97 && n > 1) {
      gap = Math.max(cardW * 0.2, (rowW * 0.97 - cardW) / (n - 1));
    }
    var center = (n - 1) / 2;
    cards.forEach(function (el, i) {
      var offset = i - center;
      var rot = offset * angleStep;
      var x = offset * gap;
      var y = Math.abs(offset) * Math.abs(offset) * 1.1;
      el.style.setProperty('--fan-x', x.toFixed(1) + 'px');
      el.style.setProperty('--fan-rot', rot.toFixed(2) + 'deg');
      el.style.setProperty('--fan-y', y.toFixed(1) + 'px');
      el.style.zIndex = String(Math.round(100 - Math.abs(offset) * 2));
    });
  }
  window.addEventListener('resize', layoutHandFan);

  function renderHand() {
    handRowEl.innerHTML = '';
    hand.forEach(function (c) {
      var el = buildCardEl(c);
      if (!isCpuTurn) {
        if (phase === 'select_horse') el.classList.add(c.type === 'horse' ? 'selectable' : 'disabled');
        else if (phase === 'select_force') el.classList.add(c.type === 'force' ? 'selectable' : 'disabled');
        else if (phase === 'guard_select') el.classList.add(c.type === 'horse' ? 'selectable' : 'disabled');
        else if (phase === 'select_item') el.classList.add(c.type === 'item' ? 'selectable' : 'disabled');
        else if (phase === 'discard_select') el.classList.add('selectable');
        else if (phase === 'idle') el.classList.add('selectable');
      } else {
        el.classList.add('disabled');
      }
      handRowEl.appendChild(el);
    });
    layoutHandFan();
  }

  function renderLanes() {
    var active = currentLane();
    LANES.forEach(function (lane) {
      var slotEl = laneEls[lane.key];
      if (!slotEl) return;
      var isActive = active && lane.key === active.key;
      var isEmpty = lane.count <= 0;
      var old = slotEl.querySelector('.mini-fill');
      if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.className = 'mini-fill';
      wrap.innerHTML =
        '<div class="lane-mini' + (isEmpty ? ' empty' : '') + (isActive ? ' active' : '') + '">' +
        '<div class="lane-back"><span class="lane-count">' + lane.count + '</span><span class="lane-name">' + lane.label + '</span></div>' +
        '</div>';
      slotEl.appendChild(wrap);
    });
  }

  function renderField() {
    var old = fieldZoneEl.querySelector('.mini-fill');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'mini-fill';
    if (field) {
      wrap.innerHTML =
        '<div class="field-mini">' +
        '<span class="mini-icon">' + field.icon + '</span>' +
        '<span class="mini-name">' + field.name + '</span>' +
        '<div class="mini-stats"><span class="mini-pill run">走' + field.run + '</span><span class="mini-pill guard">守' + field.guard + '</span></div>' +
        '</div>';
    }
    fieldZoneEl.appendChild(wrap);
  }

  function renderFarm() {
    var old = farmZoneEl.querySelector('.mini-fill');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'mini-fill';
    if (farm.length) {
      var top = farm[farm.length - 1];
      wrap.innerHTML =
        '<div class="farm-mini-el"><span class="mini-icon">' + top.icon + '</span>' +
        '<span class="mini-name">' + top.name + '</span></div>' +
        '<span class="count-badge">' + farm.length + '</span>';
    }
    farmZoneEl.appendChild(wrap);
  }

  function renderSituation() {
    var old = situationZoneEl.querySelector('.mini-fill');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'mini-fill';
    wrap.innerHTML =
      '<div class="situation-mini"><span class="mini-icon">' + situation.icon + '</span>' +
      '<span class="mini-name">' + situation.name + '</span></div>';
    situationZoneEl.appendChild(wrap);
  }

  function renderOppHand() {
    var old = oppHandZoneEl.querySelector('.mini-fill');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'mini-fill';
    wrap.innerHTML =
      '<div class="opp-hand-mini"><div class="back">🂠</div></div>' +
      '<span class="count-badge">' + opponentHandCount + '</span>';
    oppHandZoneEl.appendChild(wrap);
  }

  function renderDeckTotal() {
    var old = deckTotalZoneEl.querySelector('.mini-fill');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'mini-fill';
    wrap.innerHTML =
      '<div class="deck-total-mini"><span class="num">' + totalDeck() + '</span><span class="lbl">残り</span></div>';
    deckTotalZoneEl.appendChild(wrap);
  }

  function updateCommandButtons() {
    var btns = cmdBarEl.querySelectorAll('.cmd-btn');
    btns.forEach(function (btn) {
      var cmd = btn.dataset.cmd;
      btn.disabled = false;
      if (isCpuTurn) { btn.disabled = true; return; }
      if (cmd === 'draw') { if (!canDraw || !currentLane()) btn.disabled = true; }
      if (cmd === 'run') {
        if (phase !== 'idle') btn.disabled = true;
        if (hasRunThisTurn) btn.disabled = true;
        if (hand.filter(function (c) { return c.type === 'horse'; }).length === 0) btn.disabled = true;
      }
      if (cmd === 'item') {
        if (phase === 'select_item' || phase === 'discard_select') btn.disabled = true;
        if (hand.filter(function (c) { return c.type === 'item'; }).length === 0) btn.disabled = true;
      }
      if (cmd === 'end') {
        if (phase === 'select_horse' || phase === 'select_force' || phase === 'discard_select') btn.disabled = true;
      }
    });
  }

  function renderAll() {
    renderHand(); renderLanes(); renderField(); renderFarm(); renderSituation();
    renderOppHand(); renderDeckTotal(); updateCommandButtons();
  }

  /* ===================== コマンド ===================== */
  function cmdDraw() {
    if (!canDraw || !currentLane() || isCpuTurn) return;
    var maker = FREEPLAY_POOL[Math.floor(Math.random() * FREEPLAY_POOL.length)];
    hand.push(maker());
    drawOneFromDeck();
    lastDrawer = 'player';
    canDraw = false;
    renderAll();
    setMessage('1枚引いたよ！');
    checkVictory();
    checkItemAvailableHint();
  }

  function cmdRun() {
    if (phase !== 'idle' || isCpuTurn || hasRunThisTurn) return;
    var horses = hand.filter(function (c) { return c.type === 'horse'; });
    if (horses.length === 0) { setMessage('手札に馬カードがありません。'); return; }
    hasRunThisTurn = true;
    phase = 'select_horse';
    selectedHorse = null; selectedForces = []; runBonus = 0;
    setMessage('走破する<b>馬カード</b>を選んでタップしてください。');
    renderAll();
  }

  function cmdItem() {
    if (phase === 'select_item' || isCpuTurn) return;
    var items = hand.filter(function (c) { return c.type === 'item'; });
    if (items.length === 0) { setMessage('手札にアイテムがありません。'); return; }
    prevPhase = phase; prevSelectedHorse = selectedHorse; prevSelectedForces = selectedForces.slice();
    phase = 'select_item';
    setMessage('使う<b>アイテムカード</b>を選んでタップしてください。');
    renderAll();
  }

  function cmdEndTurn() {
    if (phase === 'select_horse' || phase === 'select_force' || isCpuTurn) return;
    endTurn();
  }

  cmdBarEl.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.cmd-btn') : null;
    if (!btn || btn.disabled) return;
    var cmd = btn.dataset.cmd;
    if (cmd === 'draw') cmdDraw();
    else if (cmd === 'run') cmdRun();
    else if (cmd === 'item') cmdItem();
    else if (cmd === 'end') cmdEndTurn();
  });

  /* ===================== 山札レーンのタップで引く ===================== */
  Object.keys(laneEls).forEach(function (key) {
    var el = laneEls[key];
    if (!el) return;
    el.addEventListener('click', function () {
      if (isCpuTurn) return;
      cmdDraw();
    });
  });

  /* ===================== 手札カードのタップ ===================== */
  handRowEl.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.card') : null;
    if (!el) return;
    onHandCardClick(el.dataset.id);
  });

  function onHandCardClick(id) {
    if (isCpuTurn) return;
    var card = hand.filter(function (c) { return c.id === id; })[0];
    if (!card) return;

    if (phase === 'guard_select') {
      if (card.type !== 'horse') { shakeCard(id); return; }
      selectGuard(card);
      return;
    }

    if (phase === 'discard_select') {
      hand = hand.filter(function (c) { return c.id !== id; });
      farm.push(card);
      renderAll();
      selectionCount++;
      var remaining = selectionNeeded - selectionCount;
      if (remaining > 0) {
        setMessage('あと <b>' + remaining + '枚</b> 選んでファームに送ってください。');
      } else {
        phase = 'idle';
        var fn = pendingFinishRun;
        pendingFinishRun = null;
        if (fn) fn();
      }
      return;
    }

    if (phase === 'select_horse') {
      if (card.type !== 'horse') { shakeCard(id); return; }
      selectedHorse = card;
      var cost = card.cost || 2;
      var forces = hand.filter(function (c) { return c.type === 'force'; });
      if (forces.length < cost) {
        setMessage('フォースカードが足りません（必要 ' + cost + '枚）');
        phase = 'idle'; selectedHorse = null; hasRunThisTurn = false;
        renderAll();
        return;
      }
      phase = 'select_force';
      selectedForces = [];
      setMessage('コスト分の<b>フォースカード</b>を ' + cost + ' 枚選んでタップしてください。');
      renderAll();
      return;
    }

    if (phase === 'select_force') {
      if (card.type !== 'force') { shakeCard(id); return; }
      if (selectedForces.some(function (c) { return c.id === card.id; })) return;
      selectedForces.push(card);
      var cost2 = selectedHorse.cost || 2;
      if (selectedForces.length >= cost2) {
        executeRun();
      } else {
        setMessage('あと ' + (cost2 - selectedForces.length) + ' 枚選んでください。');
        renderHand();
      }
      return;
    }

    if (phase === 'select_item') {
      if (card.type !== 'item') { shakeCard(id); return; }
      hand = hand.filter(function (c) { return c.id !== card.id; });
      applyItemEffect(card);
      phase = prevPhase;
      selectedHorse = prevSelectedHorse;
      selectedForces = prevSelectedForces.slice();
      renderAll();
      if (phase === 'select_force') {
        var need = (selectedHorse ? selectedHorse.cost || 2 : 2) - selectedForces.length;
        if (need > 0) setMessage('あと ' + need + ' 枚のフォースを選んでください。');
        else executeRun();
      } else if (phase === 'idle') {
        setMessage(messageEl.innerHTML + '<br>続けてどうぞ。');
      }
      return;
    }

    if (phase === 'idle') {
      var toField = (card.type === 'horse');
      hand = hand.filter(function (c) { return c.id !== id; });
      if (toField) {
        if (field) farm.push(field);
        field = card;
      } else {
        farm.push(card);
      }
      renderAll();
      setMessage(toField ? '<b>' + card.name + '</b> をフィールドに出したよ。' : '<b>' + card.name + '</b> をファームに送ったよ。');
      return;
    }
  }

  /* ===================== 走破実行 ===================== */
  function executeRun() {
    if (!selectedHorse) return;
    var totalRun = (selectedHorse.run || 3) + runBonus;
    var horseInPlay = selectedHorse;
    var forcesToPay = selectedForces.slice();

    setMessage('コストとして<b>フォースカード</b>を支払うよ…');
    forcesToPay.forEach(function (fc) {
      hand = hand.filter(function (c) { return c.id !== fc.id; });
      farm.push(fc);
    });
    if (field) farm.push(field);
    field = horseInPlay;
    hand = hand.filter(function (c) { return c.id !== horseInPlay.id; });
    renderAll();
    setMessage('<b>' + horseInPlay.name + '</b> をフィールドに出したよ！');

    sleep(500).then(function () {
      var thinking = Math.random() < 0.5;
      if (!thinking) {
        return showBanner('走破成功！').then(function () {
          setMessage('相手はガードをしませんでした。走破成功です！');
          return continueRunLogic(totalRun, false, 0);
        });
      } else {
        var guardVal = Math.floor(Math.random() * 4) + 1;
        return showBanner('相手がガード！ ガード値 ' + guardVal).then(function () {
          if (guardVal > totalRun) {
            setMessage('❌ 相手のガードで走破が無効になった！ 走破値 ' + totalRun + ' < ガード値 ' + guardVal);
            return sendHorseToFarmAndReset();
          } else {
            var finalRun = totalRun - guardVal;
            setMessage('🛡️ ガード値 ' + guardVal + ' 分だけ走破値が減少！ 残り走破値 <b>' + finalRun + '</b>');
            return sleep(700).then(function () { return continueRunLogic(finalRun, true, guardVal); });
          }
        });
      }
    });

    function continueRunLogic(finalRun, usedGuard, usedGuardVal) {
      var drawCount = Math.min(finalRun, totalDeck());
      if (drawCount <= 0) {
        setMessage('走破値が0になったため、カードを引けませんでした。');
        return sendHorseToFarmAndReset();
      }
      for (var i = 0; i < drawCount; i++) {
        var maker = FREEPLAY_POOL[Math.floor(Math.random() * FREEPLAY_POOL.length)];
        hand.push(maker());
        drawOneFromDeck();
        lastDrawer = 'player';
      }
      renderAll();
      var discardCount = Math.max(0, drawCount - 1);
      var need = Math.min(discardCount, hand.length);
      if (need > 0) {
        phase = 'discard_select';
        selectionNeeded = need; selectionCount = 0;
        pendingFinishRun = function () { finishRun(finalRun, usedGuard, usedGuardVal); };
        setMessage('引いた中から <b>' + need + '枚</b> 選んでファームに送ってください。');
        renderAll();
        return Promise.resolve();
      } else {
        return finishRun(finalRun, usedGuard, usedGuardVal);
      }
    }

    function finishRun(finalRun, usedGuard, usedGuardVal) {
      var msg = '🏇 <b>走破成功！</b> ' + finalRun + '枚引いたよ！';
      if (usedGuard) msg += '（ガードで' + usedGuardVal + '減少）';
      if (runBonus > 0) msg += '（ボーナス+' + runBonus + '）';
      setMessage(msg);
      return sendHorseToFarmAndReset();
    }

    function sendHorseToFarmAndReset() {
      if (field) { farm.push(field); field = null; }
      phase = 'idle'; selectedHorse = null; selectedForces = []; runBonus = 0; canDraw = false;
      renderAll();
      checkVictory();
      if (!victoryShown) checkItemAvailableHint();
      return Promise.resolve();
    }
  }

  /* ===================== アイテム効果 ===================== */
  function applyItemEffect(card) {
    var msg = '🧪 アイテム「' + card.name + '」を使った！';
    switch (card.effectType) {
      case 'run_bonus':
        runBonus += card.effectValue;
        msg += ' 走破ボーナス +' + card.effectValue;
        break;
      case 'guard_bonus':
        itemGuardBonus += card.effectValue;
        msg += ' ガードボーナス +' + card.effectValue + '（次のガードで加算）';
        break;
      case 'draw':
        var drawn = 0;
        for (var i = 0; i < card.effectValue; i++) {
          if (!currentLane()) break;
          var maker = FREEPLAY_POOL[Math.floor(Math.random() * FREEPLAY_POOL.length)];
          hand.push(maker());
          drawOneFromDeck();
          drawn++;
        }
        msg += drawn > 0 ? (' 手札を' + drawn + '枚引いた！') : ' 山札が残っていなかった…';
        break;
      case 'discard_opponent':
        var before = opponentHandCount;
        opponentHandCount = Math.max(0, opponentHandCount - card.effectValue);
        msg += ' 相手の手札を' + (before - opponentHandCount) + '枚減らした！';
        break;
      default:
        msg += ' 効果を発動！';
    }
    setMessage(msg);
  }

  /* ===================== ターン終了 / CPUターン ===================== */
  function endTurn() {
    phase = 'idle';
    selectedHorse = null; selectedForces = []; runBonus = 0;
    canDraw = true;
    isCpuTurn = true;
    renderAll();
    setMessage('🧠 相手のターンです…');
    sleep(1000).then(cpuTurn);
  }

  function cpuTurn() {
    itemGuardBonus = 0;
    cpuRunValue = Math.floor(Math.random() * 3) + 2;
    var horseName = ['ゴールドシップ', 'ローシャムパーク', 'セファーラジエル'][Math.floor(Math.random() * 3)];
    showOpponentBubble(horseName + 'で走破！');
    setMessage('🧠 相手が「<b>' + horseName + '</b>」で走破を宣言！ 走破値 <b>' + cpuRunValue + '</b>');
    sleep(600).then(function () { showGuardPopup(cpuRunValue); });
  }

  function showGuardPopup(runValue) {
    guardDesc.innerHTML =
      '相手の走破を手札の馬カードでガードしますか？<br>' +
      '（ガード値分だけ相手のドローを減らせます）<br>' +
      '相手の走破値: <b>' + runValue + '</b>';
    guardPopup.classList.add('show');

    guardYes.onclick = function () {
      guardPopup.classList.remove('show');
      phase = 'guard_select';
      setMessage('🛡️ <b>ガードする馬カード</b>を選んでタップしてください。');
      renderAll();
    };
    guardNo.onclick = function () {
      guardPopup.classList.remove('show');
      guardValue = 0; itemGuardBonus = 0;
      executeCpuDraw(cpuRunValue);
    };
  }

  function selectGuard(card) {
    var guardVal = (card.guard || 0) + itemGuardBonus;
    itemGuardBonus = 0;
    guardValue = guardVal;
    hand = hand.filter(function (c) { return c.id !== card.id; });
    farm.push(card);
    phase = 'idle';
    renderAll();
    setMessage('🛡️ ガード値 <b>' + guardVal + '</b> でガード！ 相手のドローが ' + guardVal + ' 減少します。');
    sleep(700).then(function () { executeCpuDraw(cpuRunValue - guardVal); });
  }

  function executeCpuDraw(drawCount) {
    var actualDraw = Math.max(0, drawCount);
    if (actualDraw <= 0) {
      setMessage('🛡️ ガードで相手の走破を完全に防いだ！ 相手は1枚も引けなかった！');
      finishOpponentTurn();
      return;
    }
    var maxDraw = Math.min(actualDraw, totalDeck());
    setMessage('🧠 相手が ' + maxDraw + ' 枚引いた！（走破 ' + cpuRunValue + ' - ガード ' + guardValue + ' = ' + actualDraw + '）');
    for (var i = 0; i < maxDraw; i++) {
      opponentHandCount++;
      var maker = FREEPLAY_POOL[Math.floor(Math.random() * FREEPLAY_POOL.length)];
      farm.push(maker());
      drawOneFromDeck();
      lastDrawer = 'cpu';
    }
    renderAll();
    sleep(400).then(finishOpponentTurn);
  }

  function finishOpponentTurn() {
    setMessage('🧠 相手のターン終了！ あなたの番です。');
    isCpuTurn = false;
    canDraw = true;
    phase = 'idle';
    hasRunThisTurn = false;
    renderAll();
    checkVictory();
    if (!victoryShown) checkItemAvailableHint();
  }

  /* ===================== 勝敗判定 ===================== */
  function checkVictory() {
    if (victoryShown) return;
    if (totalDeck() <= 0) {
      victoryShown = true;
      var badge = document.createElement('div');
      badge.className = 'victory-badge';
      badge.textContent = (lastDrawer === 'cpu')
        ? '💔 相手が4つの距離エリアを引ききった…相手の勝ちだ。'
        : '🏆 4つの距離エリアを引ききった！あなたの勝ちだ！';
      document.body.appendChild(badge);
      cmdBarEl.style.display = 'none';
    }
  }

  function checkItemAvailableHint() {
    if (isCpuTurn || phase !== 'idle') return;
    var hasItem = hand.some(function (c) { return c.type === 'item'; });
    if (hasItem) {
      setMessage(messageEl.innerHTML + '<br>🧪 使用可能な<b>アイテムカード</b>が手札にあります。');
    }
  }

  /* ===================== 初期化 ===================== */
  function startGame() {
    hand = []; farm = []; field = null;
    LANES.forEach(function (l) { l.count = 10; });
    opponentHandCount = 0;
    phase = 'idle'; selectedHorse = null; selectedForces = []; runBonus = 0; itemGuardBonus = 0;
    canDraw = true; isCpuTurn = false; hasRunThisTurn = false; victoryShown = false; lastDrawer = null;

    var starters = [forceCard(), forceCard(), forceCard(), goldShip(), rousham(), seferRasiel(), whip()];
    starters.forEach(function (c) { hand.push(c); drawOneFromDeck(); });

    var oldBadge = document.querySelector('.victory-badge');
    if (oldBadge) oldBadge.remove();
    cmdBarEl.style.display = 'flex';

    setMessage('コマンドバーから操作しよう！<b>ドロー</b> → <b>突破</b> or <b>アイテム</b> → <b>ターン終了</b>');
    renderAll();
    checkItemAvailableHint();
  }

  if (btnNewGame) {
    btnNewGame.addEventListener('click', function () { location.reload(); });
  }

  startGame();
})();
