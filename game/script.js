(function () {
  "use strict";

  /* ===================== icon image helper ===================== */
  function iconImg(name, extraClass) {
    return '<img src="images/icon-' + name + '.svg" class="img-icon' + (extraClass ? ' ' + extraClass : '') + '" alt="">';
  }

  /* ===================== card data ===================== */
  var TYPE_LABEL = { force: 'エナジー', horse: 'モンスター', item: 'アイテム', jockey: '英雄', situation: 'フィールド' };
  var uidCounter = 0;
  function uid() { uidCounter++; return 'c' + uidCounter; }
  function makeCard(type, name, icon, stat, extra) {
    var c = { id: uid(), type: type, name: name, icon: icon, stat: stat };
    if (extra) for (var k in extra) c[k] = extra[k];
    return c;
  }
  var FORCE_IMG = 'images/cards/energy.jpg';
  function forceCard(name) {
    var c = makeCard('force', name || 'エナジー', iconImg('monster'), '');
    c.img = FORCE_IMG;
    return c;
  }
  // effectType: 'run_bonus' | 'guard_bonus' | 'draw' | 'discard_opponent' など。
  // 新しいアイテムを追加するときは、effectType/effectValue を指定するだけでよい
  // （分岐を増やす必要があるのは新しい effectType を作るときだけ。applyItemEffect を参照）。
  var starterFieldMaker = null; // 初期手札に入るフィールドカード（山札構築時に決まる）
  function itemCard(name, effect, code, effectType, effectValue) {
    return makeCard('item', name, iconImg('trophy'), effect, {
      code: code,
      effectType: effectType,
      effectValue: effectValue
    });
  }
  function jockeyCard(name, effect, code, effectType, effectValue) {
    return makeCard('jockey', name, iconImg('monster'), effect, { code: code, effectType: effectType, effectValue: effectValue });
  }
  function horseCard(name, en, run, guard, style, dist, fav, cost, surface) {
    return makeCard('horse', name, iconImg('monster'), '', {
      en: en, run: run, guard: guard, style: style, dist: dist, fav: fav, cost: cost || 2,
      hpCost: Math.max(1, (run || 1) - 1), // 墓地へ行くとき持ち主が払うHP（強いほど大きい）
      surface: surface || ['草原']
    });
  }
  var STAR_GRIMOIRE_IMG = 'images/cards/item-star-grimoire.jpg';
  var STAR_GRIMOIRE_ART = 'images/art/item-star-grimoire.jpg';

  function situationCard(name, stat, img, artImg) {
    var c = makeCard('situation', name, iconImg('sun'), stat || '全モンスター バトル+1（仮）');
    if (img) c.img = img;
    c.artImg = artImg || (img && img.indexOf('situation-star-grimoire') >= 0 ? STAR_GRIMOIRE_ART : (img || null));
    return c;
  }

  /* ---- フィールドカード（地形と天候をまとめて書き換えるフィールドカード） ----
     使うと フィールドステータス（地形・天候）が、カードに書かれたものに変わる。
     背景のイラストもそのカードの絵に切り替わる。 */
  // bonus: 手札から使って張り替えたときの特典 { type: 'heal'|'damage'|'draw'|'recover_energy', value: 数値, text: カード表記 }
  function fieldCard(name, terrain, weather, cardImg, artImg, bonus) {
    var c = situationCard(name, 'フィールドを「' + terrain + '・' + weather + '」に変える。ボーナス：' + bonus.text, cardImg, artImg);
    c.fieldTerrain = terrain;
    c.fieldWeather = weather;
    c.fieldBonus = bonus;
    return c;
  }
  function fieldMeadow() { return fieldCard('陽光の草原', '草原', '快晴', 'images/cards/situation-meadow.jpg', 'images/art/field-meadow.jpg', { type: 'heal', value: 2, text: '自分のHPを2回復' }); }
  function fieldStormCliff() { return fieldCard('荒波の断崖', '断崖', '嵐', 'images/cards/situation-storm-cliff.jpg', 'images/art/field-storm-cliff.jpg', { type: 'damage', value: 2, text: '相手に2ダメージ' }); }
  function fieldWasteland() { return fieldCard('曇天の荒野', '荒野', '曇天', 'images/cards/situation-wasteland.jpg', 'images/art/field-wasteland.jpg', { type: 'draw', value: 1, text: 'カードを1枚引く' }); }
  function fieldSeabed() { return fieldCard('沈みし古代神殿', '海底', '快晴', 'images/cards/situation-seabed.jpg', 'images/art/field-seabed.jpg', { type: 'recover_energy', value: 1, text: '墓地のエナジーを1枚手札に戻す' }); }
  // 星辰の魔導書：アイテムカード。使うと天候が一段階良くなる（嵐→曇天→快晴）
  function starGrimoire() {
    var c = itemCard('星辰の魔導書', '天候を一段階良くする', 'ITM-004', 'weather_up', 1);
    c.img = STAR_GRIMOIRE_IMG;
    return c;
  }
  var FIELD_CARD_MAKERS = [fieldMeadow, fieldStormCliff, fieldWasteland, fieldSeabed];

  function griffon() {
    var c = horseCard('グリフォン', 'GRIFFON', 3, 2, '', '中・遠', '断崖・快晴', 2);
    c.img = 'images/cards/monster-griffon.jpg';
    c.hpCost = 2;
    c.ability = 'flight'; // 飛行：バトル時、相手のブロック値-1
    return c;
  }
  function stoneGolem() {
    var c = horseCard('ストーンゴーレム', 'STONE GOLEM', 4, 5, '', '中', '岩山・曇天', 2);
    c.img = 'images/cards/monster-stone-golem.jpg';
    c.hpCost = 2;
    c.ability = 'fortress'; // 堅牢：ブロック時、ブロック値+2
    return c;
  }
  function hydra() {
    var c = horseCard('ヒュドラ', 'HYDRA', 4, 3, '', '中・遠', '沼地・嵐', 2);
    c.img = 'images/cards/monster-hydra.jpg';
    c.hpCost = 2;
    c.ability = 'venom'; // 猛毒：勝利時、相手の手札をランダムに1枚捨てさせる
    return c;
  }

  function chimera() {
    var c = horseCard('キマイラ', 'CHIMERA', 5, 3, '', '近・中', '荒野・嵐', 3, ['荒野']);
    c.img = 'images/cards/monster-chimera.jpg';
    c.hpCost = 3;
    return c;
  }
  function unicorn() {
    var c = horseCard('荒ぶるユニコーン', 'UNICORN', 4, 2, '', '中・遠', '森・快晴', 2);
    c.img = 'images/cards/monster-unicorn.jpg';
    c.hpCost = 2;
    c.ability = 'heal'; // 癒やし：勝利時、自分のHPを2回復
    return c;
  }
  function redDragon() {
    var c = horseCard('レッドドラゴン', 'RED DRAGON', 6, 4, '', '中', '火山・嵐', 3);
    c.img = 'images/cards/monster-red-dragon.jpg';
    c.hpCost = 4;
    c.ability = 'breath'; // ブレス：勝利時、相手に追加で2ダメージ
    return c;
  }
  function skeletonKnight() {
    var c = horseCard('スケルトンナイト', 'SKELETON KNIGHT', 3, 2, '', '近', '古城・曇天', 1);
    c.img = 'images/cards/monster-skeleton-knight.jpg';
    c.hpCost = 1;
    return c;
  }
  // ドワーフの重装戦士：バトルは控えめだが守りが硬い（ブロック4）。コスト2・墓地HPコスト1
  function dwarfWarrior() {
    var c = horseCard('ドワーフの重装戦士', 'DWARF WARRIOR', 3, 4, '', '近・中', '火山・曇天', 2);
    c.img = 'images/cards/monster-dwarf-warrior.jpg';
    c.hpCost = 1;
    return c;
  }
  // 黒猫：コスト1の小さなモンスター。バトルは弱いが、ブロックが硬く、墓地へ行くHPコストも軽い
  // ウルトラレア（UR）モンスター：疾風の女剣士
  function swiftSwordswomanUR() {
    var c = horseCard('疾風の女剣士', 'SWORDSWOMAN', 5, 4, '', '近・中', '荒野・快晴', 2);
    c.img = 'images/cards/monster-swift-swordswoman.jpg';
    c.hpCost = 3;
    c.ability = 'flight'; // 飛行：バトル時、相手のブロック値-1
    c.rarity = 'UR';
    return c;
  }
  // 星読みの大魔導師：ナレーターの魔法使いがモンスターカードに。サポート型（知略：勝利時にカードを1枚引く）
  function wizardMage() {
    var c = horseCard('星読みの大魔導師', 'WIZARD', 4, 4, '', '中・遠', '古城・曇天', 2);
    c.img = 'images/cards/monster-wizard.jpg?v=2';
    c.hpCost = 3;
    c.ability = 'scholar'; // 知略：勝利時、カードを1枚引く
    return c;
  }
  // 修道院の聖職者：守りの硬い癒やし手
  function cleric() {
    var c = horseCard('修道院の聖職者', 'CLERIC', 3, 4, '', '中', '古城・快晴', 2);
    c.img = 'images/cards/monster-cleric.jpg';
    c.hpCost = 1;
    c.ability = 'heal'; // 癒やし：勝利時、自分のHPを2回復
    return c;
  }
  // 森の弓使い：遠くから急所を射抜く
  function forestArcher() {
    var c = horseCard('森の弓使い', 'FOREST ARCHER', 4, 2, '', '遠', '森・快晴', 2);
    c.img = 'images/cards/monster-forest-archer.jpg';
    c.hpCost = 2;
    c.ability = 'flight'; // 飛行：バトル時、相手のブロック値-1
    return c;
  }
  // 歴戦の小銃兵：高コストの強力なアタッカー
  function rifleman() {
    var c = horseCard('歴戦の小銃兵', 'RIFLEMAN', 5, 2, '', '遠', '荒野・曇天', 3);
    c.img = 'images/cards/monster-rifleman.jpg';
    c.hpCost = 3;
    return c;
  }
  // 威厳の老王：バトルも守りも高水準
  function oldKing() {
    var c = horseCard('威厳の老王', 'OLD KING', 4, 5, '', '近・中', '古城・快晴', 3);
    c.img = 'images/cards/monster-king.jpg';
    c.hpCost = 3;
    c.ability = 'fortress'; // 堅牢：ブロック時、ブロック値+2
    return c;
  }
  // 若き剣士：バランス型
  function youngSwordsman() {
    var c = horseCard('若き剣士', 'YOUNG SWORDSMAN', 4, 3, '', '近・中', '荒野・快晴', 2);
    c.img = 'images/cards/monster-young-swordsman.jpg';
    c.hpCost = 2;
    return c;
  }
  function blackCat() {
    var c = horseCard('黒猫', 'BLACK CAT', 2, 4, '', '近・中', '廃墟・快晴', 1);
    c.img = 'images/cards/monster-black-cat.jpg';
    c.hpCost = 1;
    return c;
  }
  // CPU側がバトル時にランダムで使用するモンスターカードのプール
  var CPU_HORSE_POOL = [
    chimera,
    unicorn,
    redDragon,
    skeletonKnight,
    dwarfWarrior,
    cleric,
    forestArcher,
    rifleman,
    youngSwordsman
  ];

  /* ---- アイテムカード（例。effectType/effectValue を変えるだけで種類を増やせる） ---- */
  function runeSword() {
    var c = itemCard('古代のルーン大剣', '自分のモンスターのバトル数を+1する', 'ITM-001', 'run_bonus', 1);
    c.img = 'images/cards/item-rune-sword.jpg';
    return c;
  }
  function crystalStaff() {
    var c = itemCard('魔導師の蒼晶杖', '使用したモンスターのエナジー能力を使用できなくし、ブロック値がプラスされていたらその効果をなくす。ブロック値を-1する', 'ITM-002', 'guard_bonus', -1);
    c.img = 'images/cards/item-crystal-staff.jpg';
    return c;
  }
  function swiftSwordswoman() {
    var c = jockeyCard('疾風の女剣士', '自分のモンスターのバトル数を+1する。ブロック値を+1する', 'JKY-001', 'elite_jockey', 1);
    c.guardBonus = 1;
    c.img = 'images/cards/jockey-swift-swordswoman.jpg';
    return c;
  }
  // 雷撃：相手に直接ダメージ
  function thunderStrike() {
    var c = itemCard('雷撃', '相手に3ダメージを与える', 'ITM-005', 'direct_damage', 3);
    c.img = 'images/cards/item-thunder-strike.jpg';
    return c;
  }
  // 薬草：自分のHPを回復
  function arrowOfFate() {
    var c = itemCard('必中の矢', '次の自分のバトルは、相手にブロックされない（1回限り）', 'ITM-008', 'unblockable', 1);
    c.img = 'images/cards/item-sure-arrow.jpg';
    return c;
  }
  function springOfMana() {
    var c = itemCard('魔力の泉', (ADVANCED ? 'このターン中、自分がモンスターを場に出すのに必要なエナジーが0枚になる' : 'このターン中、自分のバトルに必要なエナジーが0枚になる'), 'ITM-009', 'free_attack', 1);
    c.img = 'images/cards/item-mana-spring.jpg';
    return c;
  }
  function healingHerb() {
    var c = itemCard('薬草', '自分のHPを3回復する', 'ITM-006', 'heal_self', 3);
    c.img = 'images/cards/item-healing-herb.jpg';
    return c;
  }
  // 地雷：次に相手がバトルを宣言したとき、相手のバトル数を下げる（1回限り）
  function landmine() {
    var c = itemCard('地雷', ADVANCED ? '【罠】お助けカード置き場にセットする。次に相手のモンスターがバトルしてきたとき、攻撃してきたモンスターを破壊する（1回限り）' : '次に相手がバトルしたとき、相手のバトル数を-2する（1回限り）', 'ITM-007', 'trap_battle', 2);
    c.img = 'images/cards/item-landmine.jpg';
    return c;
  }
  // 獅子紋章のカイトシールド：ブロック時にブロック値を上乗せ
  function lionShield() {
    var c = itemCard('獅子紋章のカイトシールド', 'ブロックするとき、ブロック値を+2する', 'ITM-010', 'guard_bonus', 2);
    c.img = 'images/cards/item-lion-shield.jpg';
    return c;
  }
  function redElixir() {
    var c = itemCard('紅の秘薬ポーション', '墓地からノーマルエナジーカードを1枚と、ゲームから除外されている自分のモンスターカードを1枚手札に戻してもよい', 'ITM-003', 'farm_recovery', 1);
    c.img = 'images/cards/item-red-elixir.jpg';
    return c;
  }

  /* ===================== プレイヤー山札（40枚）構成 =====================
     - フィールドカード: 自由対戦のみ 4枚（エナジー19→15枚）
     - アイテムカード: 4枚（星辰の魔導書, 疾風の女剣士, 古代のルーン大剣, 紅の秘薬ポーション）
     - モンスターカード: 17枚（グリフォン×3, ストーンゴーレム×3, ヒュドラ×3, キマイラ×2, 荒ぶるユニコーン×2, レッドドラゴン×2, スケルトンナイト×2）
     - エナジーカード: 19枚
     合計: 40枚
  ====================================================================== */
  var FREEPLAY_POOL = [
    // アイテムカード：星辰の魔導書（1枚 / 2.5%）
    function () { return starGrimoire(); },
    // アイテムカード（4枚 / 10%）
    function () { return swiftSwordswomanUR(); }, // ウルトラレアモンスター
    function () { return runeSword(); },
    function () { return crystalStaff(); },
    function () { return redElixir(); },
    // モンスターカード（17枚 / 42.5%）
    function () { return griffon(); },
    function () { return griffon(); },
    function () { return griffon(); },
    function () { return stoneGolem(); },
    function () { return stoneGolem(); },
    function () { return stoneGolem(); },
    function () { return hydra(); },
    function () { return hydra(); },
    function () { return hydra(); },
    function () { return chimera(); },
    function () { return chimera(); },
    function () { return unicorn(); },
    function () { return unicorn(); },
    function () { return redDragon(); },
    function () { return redDragon(); },
    function () { return skeletonKnight(); },
    function () { return skeletonKnight(); },
    // エナジーカード（19枚 / 47.5%）
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); },
    function () { return forceCard(); }
  ];

  function createPlayerDeck40(forTutorial) {
    var deck = [
      // 1. アイテムカード：星辰の魔導書（1枚）
      function () { return starGrimoire(); },

      // 2. アイテムカード（3枚）
      function () { return swiftSwordswomanUR(); }, // 疾風の女剣士はアイテム（英雄）ではなくモンスターカード
      function () { return runeSword(); },
      function () { return redElixir(); },

      // 3. モンスターカード（17枚）
      function () { return griffon(); },
      function () { return griffon(); },
      function () { return griffon(); },
      function () { return stoneGolem(); },
      function () { return stoneGolem(); },
      function () { return stoneGolem(); },
      function () { return hydra(); },
      function () { return hydra(); },
      function () { return hydra(); },
      function () { return chimera(); },
      function () { return chimera(); },
      function () { return unicorn(); },
      function () { return unicorn(); },
      function () { return redDragon(); },
      function () { return redDragon(); },
      function () { return skeletonKnight(); },
      function () { return skeletonKnight(); },

      // 4. エナジーカード（19枚）
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); },
      function () { return forceCard(); }
    ];

    if (forTutorial) {
      // チュートリアル用：1枚目に疾風の女剣士、2枚目に星辰の魔導書、残り38枚をシャッフル
      var first = function () { return swiftSwordswomanUR(); };
      var second = function () { return starGrimoire(); };
      var rest = deck.filter(function (fn, idx) {
        return idx !== 0 && idx !== 1;
      });
      for (var i = rest.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var temp = rest[i];
        rest[i] = rest[j];
        rest[j] = temp;
      }
      return [first, second].concat(rest);
    } else {
      // 自分で操作（マニュアルモード）：最初のドローと次の2枚のドロー（計3枚）をエナジーカードに確定
      var force1 = function () { return forceCard(); };
      var force2 = function () { return forceCard(); };
      var force3 = function () { return forceCard(); };
      // 初期手札のエナジー1枚は、フィールドカード（4種からランダム）に置き換える。山札側には同じカードを入れない
      var fieldMaker = FIELD_CARD_MAKERS[Math.floor(Math.random() * FIELD_CARD_MAKERS.length)];
      starterFieldMaker = fieldMaker;
      // 自由対戦の山札：フィールドカード4枚・新カード4枚を加え、重複モンスターとエナジーを減らして40枚に収める
      var restManual = manualDeckPool();
      // フィールドカードは山札に重複させず（4枚のまま）、かわりにエナジーを1枚足して50枚を保つ
      var fmIdx = restManual.indexOf(fieldMaker);
      if (fmIdx >= 0) restManual.splice(fmIdx, 1);
      var extraForce = function () { return forceCard(); };
      extraForce.isForce = true;
      restManual.push(extraForce);
      for (var k = restManual.length - 1; k > 0; k--) {
        var r = Math.floor(Math.random() * (k + 1));
        var tmp = restManual[k];
        restManual[k] = restManual[r];
        restManual[r] = tmp;
      }
      return [force1, force2, force3].concat(restManual);
    }
  }

  // 自由対戦用の山札（最初の3枚のエナジーを除く37枚）。内訳：アイテム7・モンスター15・フィールドカード4・エナジー11
  function manualDeckPool() {
    var force = function () { return forceCard(); };
    force.isForce = true; // 手札にエナジーがないときの救済ドローで判別する
    // 登録カードは必ず1枚以上入れる（アイテム9種・モンスター10種・フィールド4種・エナジー）。
    return [
      // アイテム 13枚（10種すべて1枚以上）
      starGrimoire, runeSword, runeSword, crystalStaff, redElixir, thunderStrike, thunderStrike, landmine, healingHerb, healingHerb, arrowOfFate, springOfMana, lionShield,
      // モンスター 19枚（16種すべて1枚以上。グリフォン・キマイラ・ユニコーンのみ2枚）
      griffon, griffon, stoneGolem, hydra, chimera, chimera, unicorn, unicorn, redDragon, skeletonKnight, wizardMage, blackCat, dwarfWarrior, swiftSwordswomanUR,
      cleric, forestArcher, rifleman, oldKing, youngSwordsman
    ].concat(FIELD_CARD_MAKERS).concat([force, force, force, force, force, force, force, force, force, force, force]);
  }

  // 自由対戦の相手（CPU）の山札：自分と同じ50枚構成から、最初の手札7枚ぶんを除いた43枚をシャッフルしたもの
  function buildCpuManualDeck() {
    var pool = manualDeckPool();
    var f = function () { return forceCard(); };
    f.isForce = true;
    pool.push(f, f, f);
    [unicorn, chimera, runeSword, griffon].forEach(function (maker) {
      var i = pool.indexOf(maker);
      if (i >= 0) pool.splice(i, 1);
    });
    for (var n = 0; n < 3; n++) {
      var fi = pool.findIndex(function (fn) { return fn.isForce; });
      if (fi >= 0) pool.splice(fi, 1);
    }
    for (var k = pool.length - 1; k > 0; k--) {
      var r = Math.floor(Math.random() * (k + 1));
      var t = pool[k]; pool[k] = pool[r]; pool[r] = t;
    }
    return pool;
  }

  var playerDeck = [];
  function resetPlayerDeck(forTutorial) {
    playerDeck = createPlayerDeck40(forTutorial);
  }
  function resetDrawQueue() {
    resetPlayerDeck(true);
  }

  var nextDrawOverride = null;

  function getNextPlayerDrawCard(forceEnergy) {
    if (nextDrawOverride) {
      var override = nextDrawOverride;
      nextDrawOverride = null;
      return typeof override === 'function' ? override() : override;
    }
    if (playerDeck && playerDeck.length > 0) {
      // 手札にエナジーがないときの救済ドロー：デッキからエナジーカードを1枚取り出す
      if (forceEnergy) {
        var fIdx = playerDeck.findIndex(function (fn) { return fn.isForce; });
        if (fIdx >= 0) return playerDeck.splice(fIdx, 1)[0]();
      }
      return playerDeck.shift()();
    }
    // フィールドカードはデッキ全体で1枚限りのため、既に存在（場/手札/墓地）する場合はフォールバックプールから除外
    var hasSituationAlready = (situation !== null) || hand.some(function (c) { return c.type === 'situation'; }) || farm.some(function (c) { return c.type === 'situation'; });
    var pool = FREEPLAY_POOL;
    if (hasSituationAlready) {
      pool = FREEPLAY_POOL.filter(function (fn) {
        var sample = fn();
        return sample.type !== 'situation';
      });
    }
    var maker = pool[Math.floor(Math.random() * pool.length)];
    return maker();
  }

  // 自分で操作モードでの相手（CPU）ドローキュー（既存のカード画像から組み合わせたデッキ）
  var cpuDrawQueue = [];
  function resetCpuDrawQueue() {
    cpuDrawQueue = [
      function () { return forceCard(); },       // 1手番目: エナジー（バトルコスト補充）
      function () { return skeletonKnight(); },          // 2手番目: スケルトンナイト（コスト1モンスター）
      function () { return runeSword(); },            // 3手番目: 古代のルーン大剣（バトルボーナス+1）
      function () { return forceCard(); },       // 4手番目: エナジー
      function () { return redElixir(); },    // 5手番目: 紅の秘薬ポーション（墓地回収）
      function () { return redDragon(); },         // 6手番目: レッドドラゴン（バトル6の強力モンスター）
      function () { return griffon(); },        // 7手番目: グリフォン
      function () { return skeletonKnight(); },          // 8手番目: スケルトンナイト（コスト1モンスター）
      function () { return forceCard(); },       // 9手番目: エナジー
      function () { return stoneGolem(); },         // 10手番目: ストーンゴーレム
      function () { return forceCard(); },       // 11手番目: エナジー
      function () { return swiftSwordswomanUR(); },     // 12手番目: 疾風の女剣士（モンスター）
      function () { return crystalStaff(); },         // 13手番目: 魔導師の蒼晶杖（ブロック-1）
      function () { return hydra(); },     // 14手番目: ヒュドラ
      function () { return forceCard(); }        // 15手番目: エナジー
    ];
  }

  function getNextCpuDrawCard() {
    if (cpuDrawQueue && cpuDrawQueue.length > 0) {
      return cpuDrawQueue.shift()();
    }
    var maker = FREEPLAY_POOL[Math.floor(Math.random() * FREEPLAY_POOL.length)];
    return maker();
  }

  function initCpuHandAndDeck(manual) {
    if (manual) {
      // 自由対戦：最初の手札7枚（モンスター3枚・エナジー3枚・アイテム1枚）＋ 山札43枚
      cpuHand = [unicorn(), chimera(), griffon(), forceCard(), forceCard(), forceCard(), runeSword()];
      opponentHandCount = cpuHand.length;
      cpuDrawQueue = buildCpuManualDeck();
      return;
    }
    // 相手の手札7枚（モンスターカード2枚、エナジーカード3枚、アイテム2枚：既存カード画像で構成）
    cpuHand = [
      unicorn(),      // 荒ぶるユニコーン (逃げ・先行 / 中・長, cost: 2, run: 3)
      chimera(),    // キマイラ (射程 近・中, cost: 3, run: 3)
      forceCard(),     // エナジーカード
      forceCard(),     // エナジーカード
      forceCard(),     // エナジーカード
      runeSword(),          // 古代のルーン大剣 (バトル数+1)
      runeSword()           // 古代のルーン大剣 (バトル数+1)
    ];
    opponentHandCount = cpuHand.length;
    resetCpuDrawQueue();
  }

  /* ===================== game state ===================== */
  var hand = [];
  var farm = [];
  var oppFarm = [];
  var field = null;
  var fieldGuard = null; // バトル中のモンスターカードに対してブロックが成立した時、そのモンスターカードを重ねて表示する
  var opponentHandCount = 0;
  // 山札は1つだけ（32枚）。旧4エリア方式の名残で配列のまま持つが、要素は常に1つ。
  var DECK_SIZE = 33; // 7枚引いたあとの山札枚数（40枚 − 7枚）
  // 山札は最初から場に置かれ、そこから7枚を引く。チュートリアルも通常対戦も40枚。
  var initialDeckTotal = 40;
  function cpuStartDeck() { return initialDeckTotal - 7; } // 相手は手札7枚 + 山札（残り）
  var LANES = [
    { key: 'deck', label: '山札', count: 0 }
  ];
  function currentLane() {
    for (var i = 0; i < LANES.length; i++) { if (LANES[i].count > 0) return LANES[i]; }
    return null;
  }
  var gameReady = false;
  function totalDeck() {
    return LANES.reduce(function (sum, l) { return sum + l.count; }, 0);
  }
  function drawOneFromDeck() {
    var lane = currentLane();
    if (!lane) return null;
    lane.count--;
    if (gameReady) checkVictory();
    return lane;
  }
  // 相手（CPU）自身の山札（自分の山札とは別に、同じく1つの山札を持つ）
  var CPU_LANES = [
    { key: 'deck', label: '山札', count: 0 }
  ];
  function cpuCurrentLane() {
    for (var i = 0; i < CPU_LANES.length; i++) { if (CPU_LANES[i].count > 0) return CPU_LANES[i]; }
    return null;
  }
  function cpuTotalDeck() {
    return CPU_LANES.reduce(function (sum, l) { return sum + l.count; }, 0);
  }
  function cpuDrawOneFromDeck() {
    var lane = cpuCurrentLane();
    if (!lane) return null;
    lane.count--;
    if (gameReady) checkVictory();
    return lane;
  }
  var situation = null;

  /* 本編ではこの情報を基準に、モンスターの適性をバトル値へ反映する。 */
  var race = { racecourse: '王都', surface: '草原', distance: '中距離', trackCondition: '快晴' };
  function raceDistanceKey(value) {
    if (value === '近距離') return '近';
    if (value === '中距離') return '中';
    return '遠';
  }
  function styleMatchesCurrentArea(card) {
    var lane = currentLane();
    return false; // 旧ルールの名残（現在は未使用）
  }
  function runModifiers(card) {
    var mods = [];
    if ((card.surface || []).indexOf(race.surface) < 0) mods.push({ value: -1, label: '地形不一致 -1' });
    if ((card.dist || '').indexOf(raceDistanceKey(race.distance)) < 0) mods.push({ value: -1, label: '射程不一致 -1' });

    return mods;
  }
  function effectiveRun(card, bonus) {
    return (card.run || 0) + (bonus || 0) + runModifiers(card).reduce(function (sum, mod) { return sum + mod.value; }, 0);
  }
  /* ===================== フィールドステータス（地形＋天候） =====================
     ゲーム開始時にランダムで決まる。モンスターの「得意」（例: 荒野・快晴/嵐）と
     地形・天候のどちらかが一致したら、そのモンスターを場に出すときのエナジーが1枚少なくて済む（最低1枚）。
     チュートリアル中は決まらない（null）ので、これまでどおりのコストになる。 */
  var FIELD_TERRAINS = ['断崖', '岩山', '沼地', '荒野', '森', '火山', '古城', '廃墟'];
  var FIELD_WEATHERS = ['快晴', '曇天', '嵐'];
  var FIELD_COST_DISCOUNT = 1;
  var fieldStatus = null; // { terrain: '荒野', weather: '嵐' } または null
  function favMatchesField(card) {
    if (!fieldStatus || !card || card.type !== 'horse' || !card.fav) return false;
    var parts = String(card.fav).split('・');
    if (parts.length < 2) return false;
    return parts[0] === fieldStatus.terrain || parts[1].split('/').indexOf(fieldStatus.weather) >= 0;
  }
  // バトルに必要なエナジー枚数（得意なフィールドなら-1、最低1枚）
  function effectiveCost(card) {
    if (freeAttackTurn && !isCpuTurn) return 0; // 魔力の泉：自分のターン中はモンスターを出すエナジーが0枚
    var base = (card && card.cost) || 2;
    return favMatchesField(card) ? Math.max(1, base - FIELD_COST_DISCOUNT) : base;
  }
  // 「フィールドカードを確認する」ボタン（盤面の墓地・山札に隠れて押せなくならないよう、FIELD 表示の中に置く）
  var fieldStatusBtnBound = false;
  function renderFieldStatus() {
    var el = $('field-status');
    if (!el) return;
    if (!fieldStatusBtnBound) {
      fieldStatusBtnBound = true;
      el.addEventListener('click', function (e) {
        if (!e.target.closest('.field-situation-check-btn')) return;
        e.stopPropagation();
        Haptics.tap();
        if (situation) CardCloseup.show(situation, { label: 'フィールドカード' });
      });
    }
    if (!fieldStatus) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<span class="fs-label">FIELD</span><b>' + fieldStatus.terrain + '</b><span class="fs-dot">・</span><b>' + fieldStatus.weather + '</b>' +
      (freeAttackTurn ? '<span class="fs-trap fs-buff">コスト0 発動中</span>' : '') +
      (unblockableNext ? '<span class="fs-trap fs-buff">必中 準備完了</span>' : '') +
      (situation ? '<button type="button" class="field-situation-check-btn" title="フィールドカードの詳細を確認する"><span class="check-btn-icon">' + iconImg('search') + '</span><span class="check-btn-label">フィールドカードを確認する</span></button>' : '') +
      (trapPenalty > 0 ? (ADVANCED ? '<span class="fs-trap" title="罠セット中：次に相手がバトルしたとき、攻撃モンスターを破壊">罠セット中</span>' : '<span class="fs-trap" title="地雷セット中：次に相手がバトルしたとき、バトル数-' + trapPenalty + '">地雷セット中</span>') : '');
    el.title = '得意に「' + fieldStatus.terrain + '」か「' + fieldStatus.weather + '」を持つモンスターは、' + (ADVANCED ? '場に出す' : 'バトルの') + 'エナジーが' + FIELD_COST_DISCOUNT + '枚少なくなります';
  }
  function rollFieldStatus() {
    fieldStatus = {
      terrain: FIELD_TERRAINS[Math.floor(Math.random() * FIELD_TERRAINS.length)],
      weather: FIELD_WEATHERS[Math.floor(Math.random() * FIELD_WEATHERS.length)]
    };
    renderFieldStatus();
    return fieldStatus;
  }
  function clearFieldStatus() { fieldStatus = null; renderFieldStatus(); }
  // 得意が一致しているモンスターのカード上に出す「コスト-1」バッジ
  function favoredBadgeHtml(c) {
    if (!favMatchesField(c)) return '';
    return '<span class="card-favored" title="得意なフィールド：' + (ADVANCED ? '場に出す' : 'バトルの') + 'エナジー-' + FIELD_COST_DISCOUNT + '"><svg viewBox="0 0 120 40" aria-hidden="true">' +
      '<rect x="2" y="2" width="116" height="36" rx="18" /><text x="60" y="21" text-anchor="middle" dominant-baseline="central">コスト-' + FIELD_COST_DISCOUNT + '</text></svg></span>';
  }
  function renderRaceInfo() {
    var el = $('race-info');
    if (el) el.innerHTML = iconImg('flag', 'img-icon-inline') + ' ' + race.racecourse + '・' + race.surface + '・' + race.distance + '・' + race.trackCondition;
  }

  var interactionMode = null;   // 'draw' | 'select-force' | 'select-horse' | 'select-any' | 'freeplay' | null
  var selectionNeeded = 0;
  var selectionCount = 0;
  var actionResolve = null;
  var currentArrowTarget = null;

  /* ===================== Freeplay state ===================== */
  var canDraw = true;
  var runBonus = 0;
  var selectedHorse = null;
  var selectedForces = [];
  var phase = 'idle';
  var prevPhase = 'idle';
  var prevSelectedHorse = null;
  var prevSelectedForces = [];
  var cpuRunValue = 0;
  var cpuHorseCard = null; // CPU側が今のバトルで使用しているモンスターカード（自分の手札から選ばれる）

  /* ---- モンスター置き場（お互いに3枠） ----
     fieldSlots / cpuSlots が正本。field / cpuHorseCard は「いまバトルに使う（直前に出した・選んだ）モンスター」を指す。 */
  // アドバンスルール（?mode=manual&adv=1）：モンスター置き場3枠・HP50・1ターン1体・アイテム置き場・場のモンスターでブロック
  // 通常ルールは置き場1枠（これまでどおり）
  var ADVANCED = false;
  try {
    var _sp = new URLSearchParams(window.location.search);
    ADVANCED = (_sp.get('adv') === '1' && _sp.get('mode') === 'manual');
  } catch (e) { }
  var SLOT_COUNT = ADVANCED ? 3 : 1;
  // 3枠用の盤面（tutorial-advanced.html）かどうか。通常ルールの1枠用UI（tutorial.html）は従来どおりの対角配置
  var BOARD3 = !!document.getElementById('board3');
  function makeSlots() { var a = []; for (var i = 0; i < SLOT_COUNT; i++) a.push(null); return a; }
  var fieldSlots = makeSlots();
  var activeSlot = 0;
  var cpuSlots = makeSlots();
  var cpuActiveSlot = 0;
  var itemZone = null;     // 自分が最後に使ったアイテム（次を使うと、前のカードは墓地へ）
  var cpuItemZone = null;  // 相手が最後に使ったアイテム
  // 空き枠は右（最後）のゾーンから順に使う
  function firstFreeSlot(arr) { for (var i = arr.length - 1; i >= 0; i--) { if (!arr[i]) return i; } return -1; }
  // 場に出す先の枠：空き枠があればそこ。通常ルール（1枠）は、いまの場のモンスターと入れ替える。アドバンスで満杯なら -1
  function pickPlaceSlot() { var i = firstFreeSlot(fieldSlots); return (i < 0 && SLOT_COUNT === 1) ? 0 : i; }
  // 相手は対角線上（自分と点対称）に出す＝画面の左（最初）のゾーンから順に使う
  function firstFreeCpuSlot() { for (var i = 0; i < cpuSlots.length; i++) { if (!cpuSlots[i]) return i; } return -1; }
  function placeInSlot(card, idx) { fieldSlots[idx] = card; activeSlot = idx; field = card; }
  function selectSlot(idx) { activeSlot = idx; field = fieldSlots[idx] || null; }
  function clearActiveSlot() { fieldSlots[activeSlot] = null; field = null; }
  function removeFromSlots(card) {
    for (var i = 0; i < fieldSlots.length; i++) {
      if (fieldSlots[i] && fieldSlots[i].id === card.id) { fieldSlots[i] = null; if (field && field.id === card.id) field = null; return true; }
    }
    return false;
  }
  function cpuPlaceInSlot(card, idx) { cpuSlots[idx] = card; cpuActiveSlot = idx; cpuHorseCard = card; }
  function cpuClearActive() { cpuSlots[cpuActiveSlot] = null; cpuHorseCard = null; }
  function resetSlots() {
    fieldSlots = makeSlots(); cpuSlots = makeSlots();
    activeSlot = 0; cpuActiveSlot = 0; field = null; cpuHorseCard = null;
    itemZone = null; cpuItemZone = null;
  }
  // 使ったアイテムはアイテム置き場に置く。前に置いてあったアイテムは墓地へ送る
  // アドバンスルール：中央の置き場は「お助けカード置き場」。罠カード（地雷）だけがここに伏せられ、それ以外のアイテムは使うと墓地へ行く
  function isTrapCard(card) { return !!card && card.effectType === 'trap_battle'; }
  function stashItem(card) {
    if (!ADVANCED || !isTrapCard(card)) { farm.push(card); return; }
    if (itemZone) farm.push(itemZone); // すでに罠があれば墓地へ（新しい罠に置き換え）
    itemZone = card;
  }
  function stashCpuItem(card) {
    if (!ADVANCED || !isTrapCard(card)) { oppFarm.push(card); return; }
    if (cpuItemZone) oppFarm.push(cpuItemZone);
    cpuItemZone = card;
  }
  var cpuHand = []; // CPU側の実際の手札（表には出さないが、バトルできるかの判定に使う）
  var cpuRunBonus = 0; // CPUのアイテム等によるバトルボーナス
  var unblockableNext = false; // 必中の矢：次の自分のバトルは相手にブロックされない
  var freeAttackTurn = false; // 魔力の泉：自分のターン中、バトルに必要なエナジーが0枚
  var trapPenalty = 0; // 地雷：次に相手がバトルしたとき、相手のバトル数から引く値（0ならしかけていない）
  var cpuItemGuardBonus = 0; // CPUのアイテム等によるブロックボーナス
  var cpuConsecutiveGuardCount = 0; // CPUが連続でブロックした回数（2回連続で次はブロック不可）
  var guardValue = 0;
  var itemGuardBonus = 0; // guard_bonus アイテムの効果を一時的に積んでおく変数
  var isCpuTurn = false;
  var hasRunThisTurn = false;
  // アドバンスルール：場のモンスターはそれぞれ1ターンに1回ずつバトルできる（全員攻撃可能）
  var attackedIds = {};
  function canAttackThisTurn(card) { return !!card && (!ADVANCED || !attackedIds[card.id]); }
  var placedThisTurn = false; // モンスターを場に出せるのは1ターンに1体まで
  var pendingFinishRun = null;
  var lastDrawer = null; // 'player' | 'cpu' — 山札を最後に引いたのはどちらか
  var gameTurn = 1; // ターン数（先攻1ターン目は1、以降増える）

  /* ===================== HP・手札上限 ===================== */
  var HP_MAX = 30;          // 初期HP（通常ルールもアドバンスルールもお互い30）
  var HAND_LIMIT = 7;       // 手札の上限（超えたら7枚になるまで墓地へ捨てる）
  var CPU_MUST_GUARD_HP = 12; // 相手（CPU）のHPがこの値以下なら、ガードできるときは必ずガードする
  var HAND_REFILL = 5;      // ターン開始時のドロー：手札がこの枚数未満ならこの枚数になるまで、以上なら1枚
  function turnDrawCount(handLen) {
    return handLen < HAND_REFILL ? (HAND_REFILL - handLen) : 1;
  }
  var playerHP = HP_MAX;
  var oppHP = HP_MAX;

  function setHpMeter(prefix, cur) {
    var t = $('hp-' + prefix + '-text');
    var f = $('hp-' + prefix + '-fill');
    if (t) t.textContent = String(Math.max(0, cur));
    if (f) {
      f.style.width = (Math.max(0, cur) / HP_MAX * 100) + '%';
      f.classList.toggle('low', cur <= HP_MAX * 0.3);
    }
  }
  // 画面上部のバー = 自分のHPゲージ（満タンから、ダメージで左へ減る）
  function renderOppTrack() {
    var pct = Math.max(0, Math.min(100, playerHP / HP_MAX * 100));
    var fillEl = $('track-fill');
    var horseEl = $('track-horse');
    var curEl = $('step-current');
    var totEl = $('step-total');
    var flagEl = $('track-flag');
    if (fillEl) {
      fillEl.style.width = pct + '%';
      fillEl.classList.toggle('low', playerHP <= HP_MAX * 0.3);
    }
    if (horseEl) horseEl.style.left = pct + '%';
    if (curEl) curEl.textContent = String(Math.max(0, playerHP));
    if (totEl) totEl.textContent = String(HP_MAX);
    if (flagEl) flagEl.classList.toggle('goal-reached', playerHP <= 0);
  }
  function renderHP() {
    setHpMeter('me', playerHP);
    setHpMeter('opp', oppHP);
    renderOppTrack();
    alignTopHpBar();
  }
  // PC：画面上部の自分のHPバーを、相手のHPバーと始まり・終わりの位置（左端・幅）をそろえる
  function alignTopHpBar() {
    var wrap = document.querySelector('.topbar .track-wrap');
    var track = wrap ? wrap.querySelector('.track') : null;
    var oppBar = document.querySelector('#hp-opp .hp-bar');
    if (!wrap || !track || !oppBar) return;
    if (!window.matchMedia('(min-width: 760px)').matches) {
      wrap.style.marginLeft = ''; track.style.width = '';
      return;
    }
    var o = oppBar.getBoundingClientRect();
    if (!o.width) return;
    track.style.width = o.width + 'px';
    var cur = parseFloat(wrap.style.marginLeft) || 0;
    var t = track.getBoundingClientRect();
    var next = Math.max(-16, cur + (o.left - t.left));
    if (Math.abs(next - cur) > 0.5) wrap.style.marginLeft = next + 'px';
  }
  window.addEventListener('resize', function () { alignTopHpBar(); });
  window.addEventListener('load', function () { alignTopHpBar(); setTimeout(alignTopHpBar, 600); setTimeout(alignTopHpBar, 2500); });
  function flashHp(prefix, kind) {
    var el = $('hp-' + prefix);
    if (!el) return;
    var cls = kind || 'hit';
    el.classList.remove('hit', 'heal');
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function damageOpp(n) {
    oppHP = Math.max(0, oppHP - Math.max(0, n));
    renderHP();
    flashHp('opp');
    if (window.SoundFX && typeof SoundFX.damage === 'function') SoundFX.damage();
    checkVictory();
  }
  function damagePlayer(n) {
    playerHP = Math.max(0, playerHP - Math.max(0, n));
    renderHP();
    flashHp('me');
    if (window.SoundFX && typeof SoundFX.damage === 'function') SoundFX.damage();
    if (typeof Haptics !== 'undefined' && Haptics.hit) Haptics.hit();
    checkVictory();
  }
  /* ---- 墓地へ行くモンスターのHPコスト ----
     モンスターが相手にやられて墓地へ送られるとき（バトルでブロックされたとき）だけ、
     そのカードの持ち主は card.hpCost 分のHPを払う。自分で入れ替えたり、ブロックに使ったりして墓地へ行くときは払わない。
     強いモンスターほどコストが大きく、安易に使うことがリスクになる。 */
  function hpCostOf(card) {
    return (card && card.type === 'horse' && card.hpCost > 0) ? card.hpCost : 0;
  }
  function payGraveyardHp(card, side) {
    if (interactionMode !== 'freeplay') return 0; // チュートリアル中は払わない
    var n = hpCostOf(card);
    if (n <= 0) return 0;
    if (side === 'player') damagePlayer(n); else damageOpp(n);
    showToast('【' + card.name + '】が墓地へ… ' + (side === 'player' ? 'あなた' : '相手') + 'のHPを ' + n + ' 支払う', 'info', 2600);
    return n;
  }
  // 墓地へ行くとき、ナレーターに添える「ペナルティコスト」の一文（チュートリアル中・コスト0は空）
  function penaltyNote(card, side) {
    if (interactionMode !== 'freeplay') return '';
    var n = hpCostOf(card);
    if (n <= 0) return '';
    return ' ペナルティコストとして' + (side === 'player' ? 'あなた' : '相手') + 'のHPを <b>' + n + '</b> 払います。';
  }
  // カード右上の宝石に重ねて表示する「墓地へ行くときのHPコスト」バッジ
  function hpCostBadgeHtml(c) {
    var n = hpCostOf(c);
    if (!n) return '';
    return '<span class="card-hpcost" title="墓地へ行くときに払うHP"><svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<text x="50" y="54" text-anchor="middle" dominant-baseline="central">' + n + '</text></svg></span>';
  }
  var ABILITY_BREATH_DAMAGE = 2;   // ブレスの追加ダメージ
  var ABILITY_HEAL_AMOUNT = 2;     // 癒やしの回復量
  var ABILITY_FORTRESS_BLOCK = 2;  // 堅牢のブロック上乗せ
  var ABILITY_TEXT = {
    flight: '飛行：バトル時、相手のブロック値-1',
    fortress: '堅牢：ブロック時、ブロック値+2',
    heal: '癒やし：勝利時、自分のHPを2回復',
    breath: 'ブレス：勝利時、相手に追加で2ダメージ',
    venom: '猛毒：勝利時、相手の手札を1枚捨てさせる',
    scholar: '知略：勝利時、カードを1枚引く'
  };
  var ABILITY_VENOM_DISCARD = 1;   // 猛毒で相手に捨てさせる手札の枚数
  var ABILITY_FLIGHT_PIERCE = 1;   // 飛行で下げる相手のブロック値

  function healPlayer(n) {
    playerHP = Math.min(HP_MAX, playerHP + Math.max(0, n));
    renderHP();
    flashHp('me', 'heal');
    if (window.SoundFX && typeof SoundFX.shimmer === 'function') SoundFX.shimmer();
  }
  function healOpp(n) {
    oppHP = Math.min(HP_MAX, oppHP + Math.max(0, n));
    renderHP();
    flashHp('opp', 'heal');
    if (window.SoundFX && typeof SoundFX.shimmer === 'function') SoundFX.shimmer();
  }
  function resetHP() {
    playerHP = HP_MAX;
    oppHP = HP_MAX;
    renderHP();
  }

  // 相手（CPU）が手札を捨てるときの選び方
  function cpuPickCardToDiscard() {
    if (!cpuHand.length) return null;
    // 1. アイテムカード
    var itemIdx = cpuHand.findIndex(function (c) { return c.type === 'item'; });
    if (itemIdx >= 0) return cpuHand.splice(itemIdx, 1)[0];
    // 2. モンスターが複数あればバトル値の低いものを捨てる
    var horses = cpuHand.filter(function (c) { return c.type === 'horse'; });
    if (horses.length > 1) {
      horses.sort(function (a, b) { return (a.run || 0) - (b.run || 0); });
      var worstId = horses[0].id;
      var hIdx = cpuHand.findIndex(function (c) { return c.id === worstId; });
      if (hIdx >= 0) return cpuHand.splice(hIdx, 1)[0];
    }
    // 3. エナジーが4枚以上あればエナジーを捨てる
    var forces = cpuHand.filter(function (c) { return c.type === 'force'; });
    if (forces.length >= 4) {
      var fIdx = cpuHand.findIndex(function (c) { return c.type === 'force'; });
      if (fIdx >= 0) return cpuHand.splice(fIdx, 1)[0];
    }
    // 4. その他は末尾
    return cpuHand.pop();
  }
  // 相手のターン終了時：手札が上限を超えていたら、上限になるまで墓地へ捨てる
  function cpuTrimHand() {
    var n = 0;
    while (cpuHand.length > HAND_LIMIT) {
      var c = cpuPickCardToDiscard();
      if (!c) break;
      oppFarm.push(c);
      n++;
    }
    opponentHandCount = cpuHand.length;
    if (n > 0) showToast('相手が手札を' + n + '枚捨てました（上限' + HAND_LIMIT + '枚）', 'info', 2200);
    return n;
  }

  /* ===================== dom helpers ===================== */
  function $(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function buildCardEl(c) {
    var el = document.createElement('div');
    el.className = 'card type-' + c.type;
    el.dataset.id = c.id;

    if (c.img) {
      el.classList.add('card-real-art');
      if (c.rarity === 'UR') el.classList.add('rarity-ur'); // 最高レア：カードの装飾が光る
      el.style.backgroundImage = 'url(' + c.img + ')';
      el.innerHTML = '<div class="card-shine"></div>' + hpCostBadgeHtml(c) + favoredBadgeHtml(c);
      return el;
    }

    var head = '<div class="card-head"><span class="card-type-tag">' + TYPE_LABEL[c.type] + '</span><span class="head-right">';
    if (c.type === 'horse') {
      head += '<span class="cost-badge">' + c.cost + '</span><span class="turf-badge"></span>';
    }
    head += '</span></div>';

    var art = '<div class="card-art"><span class="art-icon">' + c.icon + '</span>';
    if (c.type === 'horse') art += '<span class="art-en">' + c.en + '</span>';
    art += '</div>';

    var extra = '';
    if (c.type === 'horse') {
      var distActive = (c.dist || '').split('・');
      var distChips = ['近', '中', '遠'].map(function (d) {
        return '<span class="apt-chip' + (distActive.indexOf(d) >= 0 ? ' active' : '') + '">' + d + '</span>';
      }).join('');
      extra =
        '<div class="apt-block">' +
        '<div class="apt-label">射程</div><div class="apt-row">' + distChips + '</div>' +
        '</div>' +
        '<div class="card-fav">得意 ' + c.fav + '</div>' +
        '<div class="card-stats">' +
        '<span class="pill run">バトル' + c.run + '</span>' +
        '<span class="pill guard">ブロック' + c.guard + '</span>' +
        '</div>';
    } else if (c.type === 'item' || c.type === 'jockey' || c.type === 'situation') {
      extra = '<div class="card-effect">' + c.stat + '</div>';
    } else if (c.type === 'force') {
      extra = '<div class="card-flavor">バトルのコストになる基本カード</div>';
    }

    el.innerHTML = head + '<div class="card-name">' + c.name + '</div>' + art + extra + '<div class="card-shine"></div>';
    return el;
  }

  function layoutHandFan() {
    var row = $('hand-row');
    var cards = row.querySelectorAll('.card');
    var n = cards.length;
    var zone = $('zone-hand');
    var isManyCards = n >= 8;
    if (zone) {
      zone.classList.toggle('has-many-cards', isManyCards);
    }
    if (!n) return;
    var rowW = row.clientWidth || row.offsetWidth || 340;
    var cardW = cards[0].offsetWidth || 98;
    var isMobile = typeof window !== 'undefined' && window.innerWidth < 860;
    var maxSpread = isManyCards ? Math.min(22, 3.0 * (n - 1)) : Math.min(28, 5 * (n - 1));
    var angleStep = n > 1 ? maxSpread / (n - 1) : 0;
    // 8枚以上のときやモバイル時はカードを潰さず十分な間隔を確保してスクロール可能に
    var idealGapRatio = isMobile ? 0.38 : (isManyCards ? 0.46 : 0.62);
    var minGapRatio = isMobile ? 0.20 : (isManyCards ? 0.42 : 0.20);
    var idealGap = cardW * idealGapRatio;
    var totalWidthIdeal = idealGap * (n - 1) + cardW;
    var gap = idealGap;
    if (!isMobile && !isManyCards && totalWidthIdeal > rowW * 0.97 && n > 1) {
      gap = Math.max(cardW * minGapRatio, (rowW * 0.97 - cardW) / (n - 1));
    }
    var center = (n - 1) / 2;
    cards.forEach(function (el, i) {
      var offset = i - center;
      var rot = offset * angleStep;
      var x = offset * gap;
      var y = Math.abs(offset) * Math.abs(offset) * (isMobile ? 0.7 : (isManyCards ? 0.65 : 1.15));
      el.style.setProperty('--fan-x', x.toFixed(1) + 'px');
      el.style.setProperty('--fan-rot', rot.toFixed(2) + 'deg');
      el.style.setProperty('--fan-y', y.toFixed(1) + 'px');
      el.style.zIndex = String(Math.round(100 - Math.abs(offset) * 2));
    });
    if (isMobile || isManyCards) {
      requestAnimationFrame(function () {
        if (row.scrollWidth > row.clientWidth && row.scrollLeft === 0) {
          row.scrollLeft = Math.max(0, (row.scrollWidth - row.clientWidth) / 2);
        }
        updateHandNavState();
      });
    }
  }

  function updateHandNavState() {
    var row = $('hand-row');
    var prevBtn = $('hand-prev');
    var nextBtn = $('hand-next');
    if (!row || !prevBtn || !nextBtn) return;
    var canScroll = row.scrollWidth > row.clientWidth + 4;
    var atStart = row.scrollLeft <= 4;
    var atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
    prevBtn.classList.toggle('nav-disabled', !canScroll || atStart);
    nextBtn.classList.toggle('nav-disabled', !canScroll || atEnd);
  }

  function renderHand() {
    var row = $('hand-row');
    row.innerHTML = '';
    var isGuardSelect = (phase === 'guard_select');
    document.body.classList.toggle('guard-selecting', isGuardSelect);
    var distKey = race ? raceDistanceKey(race.distance) : '';

    hand.forEach(function (c) {
      var el = buildCardEl(c);
      if (isGuardSelect) {
        var isHorse = (c.type === 'horse');
        var isDistMatch = isHorse && ((c.dist || '').indexOf(distKey) >= 0);
        var isGuardItem = (c.type === 'item' || c.type === 'jockey') &&
          (c.effectType === 'guard_bonus' || c.effectType === 'elite_jockey' || (c.guardBonus != null && c.guardBonus !== 0));
        el.classList.add((isHorse && isDistMatch) || isGuardItem ? 'selectable' : 'disabled');
        if (isHorse) {
          // ブロック選択中：ブロック値が大きく一目でわかる専用バッジを表示
          var effectiveGuard = (c.guard || 0) + itemGuardBonus;
          var gBadge = document.createElement('div');
          gBadge.className = 'card-guard-floating-badge' + (isDistMatch ? ' is-valid' : ' is-invalid');
          gBadge.innerHTML =
            '<span class="guard-icon">' + iconImg('shield') + '</span>' +
            '<span class="guard-lbl">ブロック</span>' +
            '<span class="guard-val">' + effectiveGuard + (itemGuardBonus !== 0 ? ' <small style="color:#10b981;font-size:11px;font-weight:800;">(' + (itemGuardBonus > 0 ? '+' : '') + itemGuardBonus + ')</small>' : '') + '</span>' +
            (!isDistMatch ? '<span class="guard-dist-warn">距離外</span>' : '<span class="guard-dist-ok">適性○</span>');
          el.appendChild(gBadge);
        } else if (isGuardItem) {
          // ブロック支援アイテム用バッジ
          var iBadge = document.createElement('div');
          iBadge.className = 'card-guard-floating-badge is-valid';
          var bonusVal = c.effectType === 'elite_jockey' ? '+1' : ((c.effectValue || 0) > 0 ? ('+' + c.effectValue) : (c.effectValue || 0));
          iBadge.innerHTML =
            '<span class="guard-icon">' + iconImg('shield') + '</span>' +
            '<span class="guard-lbl">ブロック補正</span>' +
            '<span class="guard-val">' + bonusVal + '</span>' +
            '<span class="guard-dist-ok">タップで使用</span>';
          el.appendChild(iBadge);
        }
      } else if (interactionMode === 'select-force') {
        el.classList.add(c.type === 'force' ? 'selectable' : 'disabled');
      } else if (interactionMode === 'select-horse') {
        el.classList.add(c.type === 'horse' ? 'selectable' : 'disabled');
      } else if (phase === 'select_horse') {
        // アドバンスルール：バトルは場のモンスターを選ぶので、手札はハイライトしない
        if (!ADVANCED) el.classList.add(c.type === 'horse' ? 'selectable' : 'disabled');
      } else if (phase === 'select_force' || phase === 'summon_cost') {
        el.classList.add(c.type === 'force' ? 'selectable' : 'disabled');
      } else if (phase === 'select_item_run_guard') {
        el.classList.add(isRunBoostCard(c) ? 'selectable' : 'disabled');
      } else if (phase === 'select_item') {
        var isHorseSupport = c.type === 'item' || c.type === 'jockey';
        var isRunModifier = c.effectType === 'run_bonus' || c.effectType === 'run_penalty';
        el.classList.add(isHorseSupport && (prevPhase !== 'support_choice' || isRunModifier) ? 'selectable' : 'disabled');
      } else if (phase === 'select_item_idle') {
        var isEligibleIdleCard = c.type === 'item' &&
          c.effectType !== 'run_bonus' && c.effectType !== 'run_penalty';
        el.classList.add(isEligibleIdleCard ? 'selectable' : 'disabled');
      } else if (phase === 'select_situation') {
        el.classList.add(c.type === 'situation' ? 'selectable' : 'disabled');
      } else if (phase === 'support_choice') {
        el.classList.add('disabled');
      } else if (interactionMode === 'select-any' || (interactionMode === 'freeplay' && !isCpuTurn)) {
        el.classList.add('selectable');
      }
      row.appendChild(el);
    });
    layoutHandFan();
    var zone = $('zone-hand');
    if (zone) {
      zone.classList.toggle('has-cards', hand.length > 0);
      zone.classList.toggle('has-many-cards', hand.length >= 8);
    }
    document.body.classList.toggle('has-hand-cards', hand.length > 0);
  }
  window.addEventListener('resize', function () { layoutHandFan(); adjustFieldDiagonalLayout(); });

  function renderFarm() {
    var pile = $('farm-pile');
    var shown = farm.slice(-2);
    if (!shown.length) {
      pile.innerHTML = '';
    } else {
      var html = '<div class="farm-stack">';
      shown.forEach(function (c, i) {
        var cls = 'farm-mini type-' + c.type + (i === shown.length - 1 ? ' farm-back-0' : ' farm-back-1');
        if (c.img) {
          html += '<div class="' + cls + ' farm-mini-img" style="background-image:url(' + c.img + ')"></div>';
        } else {
          html += '<div class="' + cls + '">' + c.icon + '</div>';
        }
      });
      html += '</div>';
      pile.innerHTML = html;
    }
    $('farm-count').textContent = String(farm.length);
  }

  function renderOppFarm() {
    var pile = $('opp-farm-pile');
    if (!pile) return;
    var shown = oppFarm.slice(-2);
    if (!shown.length) {
      pile.innerHTML = '';
    } else {
      var html = '<div class="farm-stack">';
      shown.forEach(function (c, i) {
        var cls = 'farm-mini type-' + c.type + (i === shown.length - 1 ? ' farm-back-0' : ' farm-back-1');
        if (c.img) {
          html += '<div class="' + cls + ' farm-mini-img" style="background-image:url(' + c.img + ')"></div>';
        } else {
          html += '<div class="' + cls + '">' + c.icon + '</div>';
        }
      });
      html += '</div>';
      pile.innerHTML = html;
    }
    var countEl = $('opp-farm-count');
    if (countEl) countEl.textContent = String(oppFarm.length);
  }

  function slotMiniHtml(card, badgeHtml, extraCls) {
    badgeHtml = badgeHtml || ''; extraCls = extraCls || '';
    if (card.img) {
      return '<div class="field-mini-wrap">' + badgeHtml +
        '<div class="field-mini field-mini-img' + (card.rarity === 'UR' ? ' rarity-ur' : '') + extraCls + '" style="background-image:url(' + card.img + ')">' + hpCostBadgeHtml(card) + '</div></div>';
    }
    return '<div class="field-mini-wrap">' + badgeHtml +
      '<div class="field-mini type-horse' + extraCls + '">' +
      '<span class="stat-badge stat-badge-run" title="バトル">' + card.run + '</span>' +
      '<span class="stat-badge stat-badge-guard" title="ブロック">G' + card.guard + '</span>' +
      '<span class="fm-icon">' + card.icon + '</span>' +
      '<span class="fm-name">' + card.name + '</span>' +
      '</div></div>';
  }

  // 通常ルール（1枠）用の従来の盤面描画
  function renderFieldLegacy() {
    var body = $('field-body');
    if (!body) return;
    var isHorseSelect = (phase === 'select_horse' && !isCpuTurn && !!field);
    body.classList.toggle('selectable-horse', isHorseSelect);
    if (field) {
      var selCls = isHorseSelect ? ' selectable is-field-selectable' : '';
      var badgeHtml = isHorseSelect ? '<div class="field-reuse-badge">' + iconImg('reload', 'img-icon-inline') + 'タップで続けてバトル</div>' : '';
      if (field.img) {
        body.innerHTML = '<div class="field-mini-wrap">' + badgeHtml +
          '<div class="field-mini field-mini-img' + selCls + '" style="background-image:url(' + field.img + ')">' + hpCostBadgeHtml(field) + '</div></div>';
      } else {
        body.innerHTML = '<div class="field-mini-wrap">' + badgeHtml +
          '<div class="field-mini type-horse' + selCls + '">' +
          '<span class="stat-badge stat-badge-run" title="バトル">' + field.run + '</span>' +
          '<span class="stat-badge stat-badge-guard" title="ブロック">G' + field.guard + '</span>' +
          '<span class="fm-icon">' + field.icon + '</span>' +
          '<span class="fm-name">' + field.name + '</span>' +
          '</div></div>';
      }
    } else {
      body.innerHTML = '<div class="field-placeholder"></div>';
    }
    var obody = $('field-body-opp');
    if (obody) {
      var card = fieldGuard || cpuHorseCard;
      if (card) {
        var tagHtml = fieldGuard ? '<div class="field-opp-tag">' + iconImg('shield', 'img-icon-inline') + 'ブロック G' + (fieldGuard.guard || 0) + '</div>' : '';
        obody.innerHTML = tagHtml + slotMiniHtml(card);
      } else {
        obody.innerHTML = '<div class="field-placeholder field-placeholder-opp"></div>';
      }
    }
  }

  function renderField() {
    if (!BOARD3) { renderFieldLegacy(); return; }
    var body = $('field-body');
    if (!body) return;
    var anyMonster = fieldSlots.some(Boolean);
    var isHorseSelect = (phase === 'select_horse' && !isCpuTurn && anyMonster);
    var isGuardSel = (phase === 'guard_select' && !isCpuTurn);
    body.classList.toggle('selectable-horse', isHorseSelect);
    var html = '';
    for (var i = 0; i < SLOT_COUNT; i++) {
      var card = fieldSlots[i];
      var selAtk = !!card && isHorseSelect && canAttackThisTurn(card);
      var sel = card && (selAtk || (ADVANCED && isGuardSel && canGuardWith(card)));
      var cls = 'field-slot slot-item monster-slot' + (sel ? ' is-selectable' : '') + (card && field && card.id === field.id ? ' is-active' : '');
      var inner;
      if (card) {
        var badge = selAtk ? '<div class="field-reuse-badge">' + iconImg('reload', 'img-icon-inline') + 'タップでバトル</div>' :
          (ADVANCED && isGuardSel && canGuardWith(card) ? '<div class="field-reuse-badge">' + iconImg('shield', 'img-icon-inline') + 'タップでブロック</div>' : '');
        inner = slotMiniHtml(card, badge, sel ? ' selectable is-field-selectable' : '');
      } else {
        inner = '<div class="field-placeholder"></div>';
      }
      html += '<div class="' + cls + '" data-slot="' + i + '">' + inner + '</div>';
    }
    body.innerHTML = html;
    renderFieldOpp();
    renderGuardStage();
    renderItemZones();
  }

  // ブロックに使えるモンスターか（射程が今のバトル場に合うか）
  function canGuardWith(card) {
    if (!card || card.type !== 'horse') return false;
    var distKey = race ? raceDistanceKey(race.distance) : '';
    return !distKey || (card.dist || '').indexOf(distKey) >= 0;
  }

  // 相手のモンスターカード置き場（3枠）。カードは対戦相手視点に合わせて上下逆で表示する
  function renderFieldOpp() {
    var body = $('field-body-opp');
    if (!body) return;
    var html = '';
    for (var i = 0; i < SLOT_COUNT; i++) {
      var card = cpuSlots[i];
      html += '<div class="field-slot slot-item monster-slot" data-slot="' + i + '">' +
        (card ? slotMiniHtml(card) : '<div class="field-placeholder field-placeholder-opp"></div>') + '</div>';
    }
    body.innerHTML = html;
  }

  // ブロックに使われたモンスターは、盤面の中央に一時的に表示する
  function renderGuardStage() {
    var st = $('field-guard-stage');
    if (!st) return;
    if (fieldGuard) {
      st.innerHTML = '<div class="field-opp-tag">' + iconImg('shield', 'img-icon-inline') + 'ブロック G' + (fieldGuard.guard || 0) + '</div>' + slotMiniHtml(fieldGuard);
      st.classList.add('show');
    } else {
      st.innerHTML = '';
      st.classList.remove('show');
    }
  }

  // アイテム置き場：最後に使ったアイテムを表示
  function renderItemZones() {
    [['item-pile', itemZone], ['opp-item-pile', cpuItemZone]].forEach(function (pair) {
      var el = $(pair[0]);
      if (!el) return;
      var c = pair[1];
      el.classList.toggle('has-card', !!c);
      el.innerHTML = c ? ('<div class="farm-stack"><div class="farm-mini type-' + c.type + ' farm-back-0 farm-mini-img" style="background-image:url(' + (c.img || '') + ')"></div></div>') : '';
    });
  }

  /* フィールドカード：field-image-wrapの背景に、イラスト部分のみを表示（確認はボタンからのみ可能） */
  function renderSituation() {
    renderFieldStatus(); // 「フィールドカードを確認する」ボタンは FIELD 表示の中にある
    var bg = $('field-situation-bg');
    if (!bg) return;
    if (!situation) {
      bg.classList.remove('active');
      bg.innerHTML = '';
      return;
    }
    bg.classList.add('active');
    var btnHtml = '';
    var artSrc = situation.artImg || situation.img;
    if (artSrc) {
      bg.innerHTML =
        '<div class="field-situation-card' + (situation.fieldTerrain ? ' wide full' : '') + '" style="background-image:url(' + artSrc + ');">' +
        '<div class="card-shine"></div>' +
        btnHtml +
        '</div>';
    } else {
      bg.innerHTML =
        '<div class="field-situation-card card type-situation" style="display:flex; flex-direction:column; justify-content:center; align-items:center; padding:16px; background:rgba(20,30,48,0.72);">' +
        '<div class="card-art" style="font-size:72px; text-align:center;">' + situation.icon + '</div>' +
        '<div class="card-shine"></div>' +
        btnHtml +
        '</div>';
    }
  }


  function renderDeckLanes() {
    var wrap = $('lanes');
    var active = currentLane();
    var maxLaneCount = initialDeckTotal;
    wrap.innerHTML = LANES.map(function (lane) {
      var isActive = active && lane.key === active.key;
      var isEmpty = lane.count <= 0;
      var cls = 'lane slot-item spell-slot lane-slot' + (isEmpty ? ' empty' : '') + (isActive ? ' active' : '');
      var t = Math.max(0, Math.min(1, lane.count / maxLaneCount));
      // カードが1枚もない状態（配布前・引き切った後）は、うっすらカード裏面が
      // 見えてしまわないよう、カード画像自体を出さない空の枠にする
      var stackHtml = isEmpty ? '' :
        '<div class="lane-stack" style="--stack-t:' + t.toFixed(2) + '">' +
        '<div class="lane-card-back lane-back-2"></div>' +
        '<div class="lane-card-back lane-back-1"></div>' +
        '<div class="lane-card-back lane-back-0"><span class="lane-badge">' + lane.count + '</span></div>' +
        '</div>';
      return (
        '<div class="' + cls + '" data-lane="' + lane.key + '">' +
        '<span class="slot-bracket tl"></span><span class="slot-bracket tr"></span>' +
        '<span class="slot-bracket bl"></span><span class="slot-bracket br"></span>' +
        stackHtml +
        '<div class="lane-label">' + lane.label + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function deckSourceRect() {
    var el = document.querySelector('.lane.active .lane-stack');
    return el ? el.getBoundingClientRect() : $('lanes').getBoundingClientRect();
  }
  function cpuDeckSourceRect() {
    var el = document.querySelector('.opp-lane.active .lane-stack');
    return el ? el.getBoundingClientRect() : $('opp-lanes').getBoundingClientRect();
  }

  function renderOpponentDeck() {
    var wrap = $('opp-lanes');
    if (!wrap) return;
    var active = cpuCurrentLane();
    var maxLaneCount = initialDeckTotal;
    wrap.innerHTML = CPU_LANES.map(function (lane) {
      var isActive = active && lane.key === active.key;
      var isEmpty = lane.count <= 0;
      var cls = 'opp-lane slot-item spell-slot lane-slot' + (isEmpty ? ' empty' : '') + (isActive ? ' active' : '');
      var t = Math.max(0, Math.min(1, lane.count / maxLaneCount));
      var stackHtml = isEmpty ? '' :
        '<div class="lane-stack" style="--stack-t:' + t.toFixed(2) + '">' +
        '<div class="lane-card-back lane-back-2"></div>' +
        '<div class="lane-card-back lane-back-1"></div>' +
        '<div class="lane-card-back lane-back-0"><span class="lane-badge">' + lane.count + '</span></div>' +
        '</div>';
      return (
        '<div class="' + cls + '" data-lane="' + lane.key + '">' +
        '<span class="slot-bracket tl"></span><span class="slot-bracket tr"></span>' +
        '<span class="slot-bracket bl"></span><span class="slot-bracket br"></span>' +
        stackHtml +
        '<div class="lane-label">' + lane.label + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderAll() {
    renderHand(); renderFarm(); renderOppFarm(); renderField(); renderSituation(); renderDeckLanes(); renderOpponentDeck(); renderHP();
    updateOpponentHandDisplay();
    updateCommandButtons();
    adjustFieldDiagonalLayout();
  }

  // 画面サイズによっては、CSSだけで組んだ対角配置（自分／相手のモンスターカード置き場）が
  // 山札の列と重なってしまうことがあるため、実際の表示位置を測って重なりを検出し、
  // その分だけ追加でずらす（CSSの計算だけに頼らない安全策）
  function adjustFieldDiagonalLayout() {
    var zoneFieldEl = $('zone-field');

    // デスクトップ（860px以上）では 3D パース変換後に getBoundingClientRect() が
    // 実レイアウト位置と乖離するため、重なり補正を行うと逆に大きなスペースが生まれる。
    // デスクトップは grid の row-gap で十分なスペースを確保しているのでスキップする。
    if (typeof window !== 'undefined' && window.innerWidth >= 860) {
      if (zoneFieldEl) {
        zoneFieldEl.style.setProperty('--field-opp-extra-shift', '0px');
        zoneFieldEl.style.setProperty('--field-extra-shift', '0px');
      }
      return;
    }

    var oppDeckEl = $('zone-opp-deck');
    var fieldOppEl = $('field-body-opp');
    var deckEl = $('zone-deck');
    var fieldEl = $('field-body');
    if (!zoneFieldEl || !oppDeckEl || !fieldOppEl || !deckEl || !fieldEl) return;

    // 先に補正をリセットしてから素の位置を測る（前回の補正が残ったまま測ると
    // 毎回ずれが行ったり来たりしてしまうため）
    zoneFieldEl.style.setProperty('--field-opp-extra-shift', '0px');
    zoneFieldEl.style.setProperty('--field-extra-shift', '0px');

    var oppDeckRect = oppDeckEl.getBoundingClientRect();
    var fieldOppRect = fieldOppEl.getBoundingClientRect();
    var deckRect = deckEl.getBoundingClientRect();
    var fieldRect = fieldEl.getBoundingClientRect();
    if (oppDeckRect.width === 0 || fieldOppRect.width === 0 || deckRect.width === 0 || fieldRect.width === 0) return;

    // 相手のモンスターカード置き場が、相手の山札列と重なっていれば下にずらす
    // （#zone-field に設定することで、枠自体とブラケット装飾の両方に伝わる）
    var overlapTop = oppDeckRect.bottom - fieldOppRect.top;
    zoneFieldEl.style.setProperty('--field-opp-extra-shift', (overlapTop > 0 ? (overlapTop + 8) : 0) + 'px');

    // 自分のモンスターカード置き場が、自分の山札列と重なっていれば上にずらす
    var overlapBottom = fieldRect.bottom - deckRect.top;
    zoneFieldEl.style.setProperty('--field-extra-shift', (overlapBottom > 0 ? -(overlapBottom + 8) : 0) + 'px');
  }

  // 猛毒：相手（CPU）の手札からランダムに n 枚を墓地へ捨てさせる
  function cpuDiscardRandom(n, srcName) {
    var names = [];
    for (var i = 0; i < n && cpuHand.length > 0; i++) {
      var idx = Math.floor(Math.random() * cpuHand.length);
      var dc = cpuHand.splice(idx, 1)[0];
      oppFarm.push(dc);
      names.push(dc.name);
    }
    opponentHandCount = cpuHand.length;
    updateOpponentHandDisplay();
    renderAll();
    if (names.length) showToast('【' + srcName + '】の猛毒！ 相手は手札の「' + names.join('」「') + '」を捨てました', 'info', 2800);
  }

  function updateOpponentHandDisplay() {
    var el = $('opponent-hand-count');
    if (el) el.textContent = opponentHandCount;
    var el2 = $('opp-hand-num');
    if (el2) el2.textContent = opponentHandCount;
  }

  function setZoneActive(zoneId, active) {
    var z = $(zoneId);
    if (!z) return;
    z.classList.toggle('zone-active', !!active);
  }
  function clearZoneActive() {
    ['zone-opponent', 'zone-situation', 'zone-deck', 'zone-field', 'field-body', 'zone-farm', 'zone-hand'].forEach(function (id) {
      setZoneActive(id, false);
    });
    $('zone-deck').classList.remove('tappable');
  }

  /* ===================== arrow coach mark ===================== */
  function pointArrowAt(targetEl) {
    if (!targetEl) return hideArrow();
    var arrow = $('arrow');
    arrow.hidden = false;
    var r = targetEl.getBoundingClientRect();
    var narratorTop = $('narrator') ? $('narrator').getBoundingClientRect().top : window.innerHeight;
    var arrowH = 64, arrowW = 42;
    var top, flip;
    if (r.top - arrowH - 12 > 56) {
      top = r.top - arrowH - 6;
      flip = false;
    } else {
      top = Math.min(r.bottom + 6, narratorTop - arrowH - 6);
      flip = true;
    }
    var left = r.left + r.width / 2 - arrowW / 2;
    left = Math.max(6, Math.min(left, window.innerWidth - arrowW - 6));
    arrow.style.top = top + 'px';
    arrow.style.left = left + 'px';
    arrow.classList.toggle('arrow-flip', flip);
    currentArrowTarget = targetEl;
  }
  function hideArrow() {
    $('arrow').hidden = true;
    currentArrowTarget = null;
  }
  window.addEventListener('resize', function () {
    if (currentArrowTarget) pointArrowAt(currentArrowTarget);
  });

  /* ===================== narrator / progress ===================== */
  var narratorHistory = [];
  var narratorHistoryIndex = -1;

  function renderNarratorAt(idx) {
    narratorHistoryIndex = idx;
    var textEl = $('narrator-text');
    if (textEl) textEl.innerHTML = narratorHistory[idx] || '';
    updateNarratorNavButtons();
  }
  function updateNarratorNavButtons() {
    var backBtn = $('narrator-back');
    var fwdBtn = $('narrator-forward');
    var hasBack = narratorHistoryIndex > 0;
    var hasForward = narratorHistoryIndex < narratorHistory.length - 1;
    if (backBtn) backBtn.style.display = hasBack ? 'inline-block' : 'none';
    if (fwdBtn) fwdBtn.style.display = hasForward ? 'inline-block' : 'none';
    var narratorEl = $('narrator');
    if (narratorEl) narratorEl.classList.toggle('viewing-history', hasForward);
  }
  function setNarrator(html) {
    narratorHistory.push(html);
    renderNarratorAt(narratorHistory.length - 1);
  }

  var waitNextResolve = null;

  function showNextButton(show) {
    var narratorEl = $('narrator');
    if (narratorEl) narratorEl.classList.toggle('can-advance', !!show);
    // 「タップで進む」の文言は廃止。待ち受け中は画面全体がタップ／クリックで進む。
    // （iOS Safari は cursor:pointer でない要素のタップを document まで click として伝えないため、
    //   待ち受け中だけ body にクラスを付けて CSS で全要素を pointer 扱いにする）
    document.body.classList.toggle('awaiting-next', !!show);
    var oldBtn = $('narrator-next');
    if (oldBtn) oldBtn.style.display = 'none';
  }

  function advanceNarrator() {
    if (waitNextResolve) {
      var r = waitNextResolve;
      waitNextResolve = null;
      showNextButton(false);
      try { Haptics.tap(); } catch (e) { }
      r();
    }
  }

  function waitNext() {
    return new Promise(function (resolve) {
      waitNextResolve = resolve;
      showNextButton(true);
    });
  }

  // 吹き出し（ナレーター）自体のクリック・タップで次に進む
  var narratorEl = $('narrator');
  if (narratorEl) {
    narratorEl.addEventListener('click', function (e) {
      if (waitNextResolve) {
        e.stopPropagation();
        advanceNarrator();
      }
    });
  }

  // 「次へ」待ち受け中は、画面上のどこをタップ／クリックしても次に進める
  // （カードや設定ボタン、ポップアップなど個別操作が必要な要素は除外）
  document.addEventListener('click', function (e) {
    if (!waitNextResolve) return;
    if (e.target.closest('button, .card, .popup-box, #settings-overlay, #banner-overlay, .drag-handle, .lane, .opp-lane, .field-body, .field-body-opp, .farm-pile, #situation-body')) return;
    advanceNarrator();
  });

  var backBtn = $('narrator-back');
  if (backBtn) {
    backBtn.addEventListener('click', function () {
      if (narratorHistoryIndex > 0) {
        Haptics.tap();
        renderNarratorAt(narratorHistoryIndex - 1);
      }
    });
  }
  var fwdBtn = $('narrator-forward');
  if (fwdBtn) {
    fwdBtn.addEventListener('click', function () {
      if (narratorHistoryIndex < narratorHistory.length - 1) {
        Haptics.tap();
        renderNarratorAt(narratorHistoryIndex + 1);
      }
    });
  }

  var STEP_TOTAL = 16;
  // 上部バーは自分のHPゲージのため、チュートリアルの進行度では動かさない
  // （各ステップからの呼び出しは残してあるが、何もしない）
  function setProgress(step) { /* no-op: see renderOppTrack() */ }

  function showBanner(text, maxWait, horseCard, subText) {
    var overlay = $('banner-overlay');
    var box = $('banner-box');
    var cardBackdrop = $('banner-card-backdrop');
    var stage = $('banner-stage');
    var hasCard = false;
    var isGuard = text.indexOf('ブロック') >= 0;
    if (cardBackdrop) {
      cardBackdrop.innerHTML = '';
      var targetCard = horseCard || ((text.indexOf('バトル成功') >= 0 || text.indexOf('バトル！') >= 0 || isGuard) ? (fieldGuard || field || selectedHorse || cpuHorseCard || griffon()) : null);
      if (targetCard) {
        var cEl = buildCardEl(targetCard);
        cEl.classList.add('banner-horse-card');
        cardBackdrop.appendChild(cEl);
        cardBackdrop.style.display = 'block';
        hasCard = true;
      } else {
        cardBackdrop.style.display = 'none';
      }
    }
    if (stage) {
      stage.classList.toggle('has-card', hasCard);
      stage.classList.toggle('is-guard', isGuard && hasCard);
    }
    if (overlay) {
      overlay.classList.toggle('has-card', hasCard);
      overlay.classList.toggle('is-guard', isGuard && hasCard);
    }
    var isFreeplay = (interactionMode === 'freeplay');
    var waitClick = isFreeplay || isGuard;
    var tapHintHtml = '';
    var subHtml = subText ? '<div class="banner-sub-caption">' + subText + '</div>' : '';
    box.innerHTML = '<span class="banner-shine"></span><span class="banner-box-text">' + text + '</span>' + subHtml + tapHintHtml;
    box.classList.add('show');
    overlay.classList.add('active');
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        overlay.removeEventListener('click', finish);
        if (timer) clearTimeout(timer);
        box.classList.remove('show');
        overlay.classList.remove('active');
        if (stage) {
          stage.classList.remove('has-card');
          stage.classList.remove('is-guard');
        }
        if (overlay) {
          overlay.classList.remove('has-card');
          overlay.classList.remove('is-guard');
        }
        if (cardBackdrop) {
          cardBackdrop.style.display = 'none';
          cardBackdrop.innerHTML = '';
        }
        setTimeout(resolve, 250);
      }
      overlay.addEventListener('click', finish);
      // マニュアル操作（freeplay）またはブロック表示時は秒数自動スキップせず、ユーザーのタップ／クリック操作で次へ進む
      var timer = waitClick ? null : setTimeout(finish, maxWait || 3200);
    });
  }

  /* 汎用案内・指示ポップアップ（バトルドロー・手札破棄など） */
  function showNoticePopup(title, desc, btnText) {
    var popup = $('notice-action-popup');
    var titleEl = $('notice-action-title');
    var descEl = $('notice-action-desc');
    var btnEl = $('notice-action-btn');
    if (!popup) return Promise.resolve();
    if (titleEl) titleEl.innerHTML = title;
    if (descEl) descEl.innerHTML = desc;
    if (btnEl) btnEl.textContent = btnText || 'OK';
    popup.style.display = 'flex';

    return new Promise(function (resolve) {
      var finished = false;
      function onConfirm(e) {
        if (finished) return;
        finished = true;
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        popup.removeEventListener('click', onConfirm);
        if (btnEl) btnEl.removeEventListener('click', onConfirm);
        popup.style.display = 'none';
        resolve();
      }
      popup.addEventListener('click', onConfirm);
      if (btnEl) btnEl.addEventListener('click', onConfirm);
    });
  }

  /* ===================== デュエルリンクス風 ターンチェンジ演出 ===================== */
  function showTurnChange(type) {
    var overlay = $('turn-change-overlay');
    var label = $('turn-change-label');
    if (!overlay || !label) return Promise.resolve();

    var isOpp = (type === 'opp' || type === 'cpu' || type === '相手のターン' || type === '相手' || type === 'CPU');
    label.textContent = isOpp ? '相手のターン' : 'あなたのターン';

    overlay.classList.remove('show', 'is-opp', 'is-player');
    void overlay.offsetWidth; // 強制リフローでアニメーションをリセット

    overlay.classList.add('show', isOpp ? 'is-opp' : 'is-player');

    var sfx = (typeof SoundFX !== 'undefined' ? SoundFX : window.SoundFX);
    if (sfx) {
      if (typeof sfx.turnChange === 'function') {
        sfx.turnChange();
      } else if (typeof sfx.shimmer === 'function') {
        sfx.shimmer();
      }
    }

    return new Promise(function (resolve) {
      setTimeout(function () {
        overlay.classList.remove('show');
        setTimeout(resolve, 100);
      }, 2100);
    });
  }

  function showOpponentBubble(text, durationMs) {
    var b = $('opponent-bubble');
    if (!b) return Promise.resolve();
    b.textContent = text;
    b.classList.add('show');
    var ms = durationMs !== undefined ? durationMs : (text.indexOf('思考中') >= 0 ? 2500 : 1300);
    return sleep(ms).then(function () { b.classList.remove('show'); });
  }

  /* ===================== fly / move animation ===================== */
  function flyGhost(sourceEl, destRect, scaleOverride) {
    return new Promise(function (resolve) {
      if (!sourceEl) { resolve(); return; }
      var srcRect = sourceEl.getBoundingClientRect();
      var ghost = sourceEl.cloneNode(true);
      var isCpuCard = sourceEl.classList.contains('ghost-cpu-card') ||
        !!(sourceEl.closest && sourceEl.closest('#field-body-opp, #zone-opp-farm, #opp-farm-pile, .field-body-opp'));
      ghost.className = sourceEl.className + ' ghost';
      ghost.style.position = 'fixed';
      ghost.style.left = srcRect.left + 'px';
      ghost.style.top = srcRect.top + 'px';
      ghost.style.width = srcRect.width + 'px';
      ghost.style.height = srcRect.height + 'px';
      ghost.style.margin = '0';
      ghost.style.zIndex = '90';
      if (isCpuCard) ghost.style.transform = 'rotate(180deg)';
      ghost.style.transition = 'transform .48s cubic-bezier(.3,.7,.35,1), opacity .48s';
      document.body.appendChild(ghost);
      requestAnimationFrame(function () {
        var dx = (destRect.left + destRect.width / 2) - (srcRect.left + srcRect.width / 2);
        var dy = (destRect.top + destRect.height / 2) - (srcRect.top + srcRect.height / 2);
        var scale = scaleOverride || Math.max(0.45, Math.min(destRect.width / srcRect.width, 1));
        var rot = isCpuCard ? ' rotate(180deg)' : '';
        ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')' + rot;
        ghost.style.opacity = '0.7';
      });
      setTimeout(function () { ghost.remove(); resolve(); }, 480);
    });
  }

  function cardElById(id) {
    return document.querySelector('.card[data-id="' + id + '"]');
  }

  function makeDeckDummy(deckRect) {
    var dummy = document.createElement('div');
    dummy.className = 'deck-card';
    dummy.style.position = 'fixed';
    dummy.style.left = deckRect.left + 'px';
    dummy.style.top = deckRect.top + 'px';
    dummy.style.width = deckRect.width + 'px';
    dummy.style.height = deckRect.height + 'px';
    dummy.style.transform = 'none';
    document.body.appendChild(dummy);
    return dummy;
  }

  function makeCardDummy(card, startRect) {
    var dummy = document.createElement('div');
    dummy.className = 'farm-mini type-' + card.type;
    dummy.style.position = 'fixed';
    dummy.style.left = startRect.left + 'px';
    dummy.style.top = startRect.top + 'px';
    dummy.style.width = startRect.width + 'px';
    dummy.style.height = startRect.height + 'px';
    dummy.style.borderRadius = '6px';
    dummy.style.fontSize = '16px';
    dummy.style.zIndex = '1000';
    if (card.img) {
      dummy.classList.add('farm-mini-img');
      dummy.style.backgroundImage = 'url(' + card.img + ')';
    } else {
      dummy.textContent = card.icon;
    }
    document.body.appendChild(dummy);
    return dummy;
  }

  function makeSmallCardDummy(deckRect) {
    var dummy = document.createElement('div');
    dummy.className = 'deck-card';
    dummy.style.position = 'fixed';
    dummy.style.left = deckRect.left + 'px';
    dummy.style.top = deckRect.top + 'px';
    dummy.style.width = (deckRect.width * 0.7) + 'px';
    dummy.style.height = (deckRect.height * 0.7) + 'px';
    dummy.style.transform = 'none';
    document.body.appendChild(dummy);
    return dummy;
  }

  function makeCpuCardDummy(card, startRect) {
    var el = buildCardEl(card);
    el.classList.add('ghost-cpu-card');
    el.style.position = 'fixed';
    el.style.left = (startRect.left || 200) + 'px';
    el.style.top = (startRect.top || 40) + 'px';
    el.style.width = '64px';
    el.style.height = '90px';
    el.style.zIndex = '950';
    el.style.boxShadow = '0 6px 18px rgba(0, 0, 0, 0.55)';
    el.style.pointerEvents = 'none';
    el.style.transform = 'none';
    document.body.appendChild(el);
    return el;
  }

  function flyCpuCard(card, destRect, scale) {
    var handEl = $('opponent-hand-display') || $('zone-opponent');
    var startRect = handEl ? handEl.getBoundingClientRect() : { left: 200, top: 40, width: 80, height: 30 };
    var dummy = makeCpuCardDummy(card, startRect);
    var p = flyGhost(dummy, destRect, scale || 0.85);
    dummy.remove();
    return p;
  }

  /* ===================== モンスターカード解説（大きく表示＋部位ハイライト） ===================== */
  // ringId: 'ring-cost'（左上のコスト）／'ring-stats'（下部のバトル数・ブロック値）／null（枠なし）
  var cardExplainOpen = false;
  function cardExplainShow(card) {
    var layer = $('card-explain');
    var slot = $('card-explain-card');
    if (!layer || !slot) return;
    cardExplainRing(null);
    slot.innerHTML = '';
    var el = buildCardEl(card);
    slot.appendChild(el);
    // ナレーター吹き出しの上端までを使って、モンスターカードが被らない最大サイズにする
    var nar = $('narrator');
    var narTop = nar ? nar.getBoundingClientRect().top : window.innerHeight - 150;
    var padBottom = Math.max(90, window.innerHeight - narTop + 10);
    var avail = window.innerHeight - 56 - padBottom;
    var hMax = Math.min(avail, (window.innerWidth * 0.86) / 0.704, 560);
    layer.style.paddingBottom = padBottom + 'px';
    layer.style.setProperty('--ce-h', Math.max(220, Math.floor(hMax)) + 'px');
    layer.setAttribute('aria-hidden', 'false');
    layer.classList.add('show');
    cardExplainOpen = true;
  }
  function cardExplainRing(ringId) {
    ['ring-cost', 'ring-penalty', 'ring-stats', 'ring-run', 'ring-guard'].forEach(function (id) {
      var r = $(id);
      if (r) r.classList.toggle('on', id === ringId);
    });
  }
  function cardExplainHide() {
    var layer = $('card-explain');
    if (!layer) return;
    cardExplainRing(null);
    layer.classList.remove('show');
    layer.setAttribute('aria-hidden', 'true');
    cardExplainOpen = false;
  }

  /* ===================== explanation step ===================== */
  function explainStep(targetEl, zoneId, text) {
    if (zoneId) setZoneActive(zoneId, true);
    if (targetEl && targetEl.classList) targetEl.classList.add('highlighted');
    setNarrator(text);
    return waitNext().then(function () {
      if (targetEl && targetEl.classList) targetEl.classList.remove('highlighted');
      if (zoneId) setZoneActive(zoneId, false);
    });
  }

  /* ===================== interactive waits ===================== */
  function waitDrawTap(zoneId) {
    interactionMode = 'draw';
    setZoneActive(zoneId, true);
    $('zone-deck').classList.add('tappable');
    return new Promise(function (resolve) { actionResolve = resolve; });
  }

  function waitSelect(mode, count) {
    interactionMode = mode;
    selectionNeeded = count;
    selectionCount = 0;
    renderHand();
    return new Promise(function (resolve) { actionResolve = resolve; });
  }

  function shakeCard(id) {
    var el = cardElById(id);
    if (!el) return;
    el.classList.add('shake');
    Haptics.warn();
    setTimeout(function () { el.classList.remove('shake'); }, 400);
  }

  var toastTimer = null;
  function hideToast() {
    var toast = $('game-toast');
    if (toast) {
      toast.classList.remove('show');
      toast.style.display = 'none';
    }
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  function formatJapaneseToastText(msg) {
    if (!msg || typeof msg !== 'string') return '';
    // すでにspanタグ等を含む場合はそのまま
    if (/<[a-z][\s\S]*>/i.test(msg)) return msg;

    // 「あと X 枚」「エナジーカード」「を選んでください」などの語句を文節単位でインラインブロック保護
    return msg
      .replace(/(あと\s*\d+\s*枚)/g, '<span class="u-nowrap">$1</span>')
      .replace(/(エナジーカード|モンスターカード|アイテムカード|フィールドカード|エナジー)/g, '<span class="u-nowrap">$1</span>')
      .replace(/(を選んでください|を選ぼう|をタップしてね|を墓地に送ろう|をタップするのじゃぞ|を墓地に送るのじゃ)/g, '<span class="u-nowrap">$1</span>');
  }

  function showToast(msg, duration) {
    var toast = $('game-toast');
    if (!toast) return;
    toast.innerHTML = formatJapaneseToastText(msg);
    toast.style.display = '';
    toast.classList.remove('show');
    void toast.offsetWidth;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toast) {
        toast.classList.remove('show');
        setTimeout(function () {
          if (toast && !toast.classList.contains('show')) toast.style.display = 'none';
        }, 260);
      }
    }, duration || 2400);
  }

  /* ===================== コマンドバー制御 ===================== */
  function updateFabDisplay() {
    var fab = $('cmd-fab');
    if (!fab) return;
    var badge = $('cmd-fab-badge');
    var menu = $('cmd-menu');
    var isOpen = menu && menu.classList.contains('open');

    if (isOpen) {
      if (badge) badge.textContent = 'CLOSE';
      fab.classList.add('open');
      fab.classList.remove('cpu-turn');
    } else if (isCpuTurn) {
      if (badge) badge.textContent = 'OPPONENT';
      fab.classList.remove('open');
      fab.classList.add('cpu-turn');
    } else {
      if (badge) badge.textContent = 'COMMAND';
      fab.classList.remove('open');
      fab.classList.remove('cpu-turn');
    }
  }

  function updateCommandButtons() {
    var btns = document.querySelectorAll('.cmd-menu-btn');
    if (!btns.length) return;
    btns.forEach(function (btn) {
      var cmd = btn.dataset.cmd;
      btn.disabled = false;
      if (isCpuTurn) { btn.disabled = true; return; }
      if (cmd === 'run') {
        if (phase !== 'idle') btn.disabled = true;
        if (canDraw) btn.disabled = true;
        if (hasRunThisTurn && !ADVANCED) btn.disabled = true;
        if (ADVANCED && fieldSlots.some(Boolean) && !fieldSlots.some(canAttackThisTurn)) btn.disabled = true;
        // モンスターやエナジー不足時もクリック可能にし、cmdRun()側で「エナジーカードが不足しています」等の案内を出す
      }
      if (cmd === 'summon') {
        if (phase !== 'idle' || canDraw) btn.disabled = true;
        if (ADVANCED && placedThisTurn) btn.disabled = true;
      }
      if (cmd === 'situation') {
        if (phase !== 'idle' || canDraw || isCpuTurn) btn.disabled = true;
        var hasSituation = hand.some(function (c) { return c.type === 'situation'; });
        if (!hasSituation) btn.disabled = true;
      }
      if (cmd === 'item') {
        if (phase !== 'idle') btn.disabled = true;
        if (canDraw) btn.disabled = true;
        var hasUsableItem = hand.some(function (c) {
          return c.type === 'item' && c.effectType !== 'run_bonus' && c.effectType !== 'run_penalty';
        });
        if (!hasUsableItem) btn.disabled = true;
      }
      if (cmd === 'hand') {
        if (isCpuTurn) btn.disabled = true;
      }
      if (cmd === 'end') {
        if (canDraw) btn.disabled = true;
        if (phase === 'select_horse' || phase === 'select_force' || phase === 'discard_select' || phase === 'summon_cost') btn.disabled = true;
        if (isCpuTurn) btn.disabled = true;
      }
    });
    updateFabDisplay();
  }

  /* ===================== コマンドバーの初期位置（画面右下に固定） ===================== */
  function showCommandBar(show) {
    var bar = $('command-bar');
    if (!bar) return;
    bar.hidden = !show;
    bar.classList.toggle('hidden', !show);
    bar.style.display = show ? 'flex' : 'none';
    if (show) {
      updateCommandButtons();
      updateFabDisplay();
    }
  }

  /* ===================== コマンド実行 ===================== */
  function cmdDraw() {
    if (!canDraw || !currentLane() || isCpuTurn) return;
    canDraw = false;
    var drawCount = turnDrawCount(hand.length);
    drawFreeplayCard(drawCount);
    updateCommandButtons();
  }

  // アドバンスルール：コマンド「召喚」（手札のモンスターを場に出す。コストは出すときに一度だけ払う）
  var summonPicking = false;
  var summonCostLeft = 0;   // 召喚コストとして、あと何枚エナジーを捨てるか
  var summonCostMon = null; // 召喚中のモンスター
  function cmdSummon() {
    if (phase !== 'idle' || isCpuTurn || canDraw) return;
    if (ADVANCED && placedThisTurn) {
      showToast('モンスターを召喚できるのは1ターンに1体までです');
      setNarrator('モンスターを召喚できるのは<b>1ターンに1体</b>までじゃ。');
      Haptics.warn();
      return;
    }
    var forcesS = hand.filter(function (c) { return c.type === 'force'; });
    var horsesS = hand.filter(function (c) { return c.type === 'horse'; });
    if (!horsesS.length) {
      showToast('手札にモンスターカードがありません');
      setNarrator('手札にモンスターカードがありません。');
      Haptics.warn();
      return;
    }
    if (!horsesS.some(function (h) { return forcesS.length >= effectiveCost(h); })) {
      var reqS = Math.min.apply(null, horsesS.map(function (h) { return effectiveCost(h); }));
      showToast('エナジーカードが不足しています');
      setNarrator(iconImg('warning', 'img-icon-inline') + '召喚には、コストとなる<b>エナジーカード</b>が必要です。（必要: ' + reqS + '枚 / 手札: ' + forcesS.length + '枚）');
      Haptics.warn();
      return;
    }
    summonPicking = true;
    setNarrator('召喚する<b>モンスターカード</b>を手札から選んでタップしてください。<br><span style="color:var(--gold-2);font-size:12px;font-weight:700;">モンスターを召喚するときは、そのコスト分に応じて<b>エナジーを捨てて</b>ください。いちど召喚すれば、場にいる間はエナジーなしでバトルできます。</span>');
    showToast('召喚するモンスターを手札から選んでください');
  }

  function cmdRun() {
    if (phase !== 'idle' || isCpuTurn || (hasRunThisTurn && !ADVANCED) || canDraw) return;
    if (ADVANCED && fieldSlots.some(Boolean) && !fieldSlots.some(canAttackThisTurn)) {
      showToast('場のモンスターは、すべてバトル済みです');
      setNarrator('場のモンスターは、このターンすべて<b>バトル済み</b>です。');
      Haptics.warn();
      return;
    }
    var forces = hand.filter(function (c) { return c.type === 'force'; });
    var horses = hand.filter(function (c) { return c.type === 'horse'; });
    var hasFieldMon = fieldSlots.some(Boolean);
    var canRunField = ADVANCED ? hasFieldMon : fieldSlots.some(function (c) { return c && forces.length >= effectiveCost(c); });
    var canRunHand = !(ADVANCED && placedThisTurn) && pickPlaceSlot() >= 0 && horses.some(function (h) { return forces.length >= effectiveCost(h); });

    if (ADVANCED && !hasFieldMon) {
      showToast('フィールドにモンスターがいません');
      setNarrator('バトルするには、先にコマンドの「<b>召喚</b>」でモンスターをフィールドに出してください。');
      Haptics.warn();
      return;
    }
    if (!hasFieldMon && horses.length === 0) {
      showToast('手札にモンスターカードがありません');
      setNarrator('手札にモンスターカードがありません。');
      Haptics.warn();
      return;
    }
    if (!canRunField && !canRunHand) {
      showToast('エナジーカードが不足しています');
      var reqCost = Math.min.apply(null, horses.concat(fieldSlots.filter(Boolean)).map(function (h) { return effectiveCost(h); }));
      setNarrator(iconImg('warning', 'img-icon-inline') + 'コストとなる<b>エナジーカードが不足しています</b>。（必要: ' + reqCost + '枚 / 手札: ' + forces.length + '枚）');
      Haptics.warn();
      return;
    }

    var popup = $('run-select-horse-popup');
    var descEl = $('run-select-horse-desc');
    var okBtn = $('run-select-horse-ok');
    var cancelBtn = $('run-select-horse-cancel');
    var popupTitleEl = $('run-select-horse-title');
    if (popupTitleEl) popupTitleEl.textContent = 'バトル宣言';
    if (okBtn) okBtn.textContent = ADVANCED ? 'モンスターを選ぶ' : 'モンスターカードを選ぶ';
    if (cancelBtn) cancelBtn.textContent = 'キャンセル';

    if (descEl) {
      if (canRunField) {
        descEl.innerHTML = '<div class="popup-lead">バトルさせるモンスターカードを選んでください。</div><div class="popup-subtext">' + (ADVANCED ? '召喚済みの場のモンスターは<b>エナジーなし</b>で、<b>それぞれ1ターンに1回ずつ</b>バトルできます。バトルさせるモンスターを場からタップしてください。（手札のモンスターは、コマンドの「召喚」で出せます）' : '場にいるモンスター（コスト分のエナジーを払って続けてバトル）をタップするか、手札のモンスターを選んで空き枠に出します。') + '</div>';
      } else {
        descEl.innerHTML = '<div class="popup-lead">バトルさせる<b>モンスターカード</b>を手札から選んでください。</div><div class="popup-subtext">' + (ADVANCED ? '（モンスターを場に出すときに、そのコスト分のエナジーカードを払います。いちど出せば、場にいる間はエナジーなしでバトルできます）' : '（モンスターは、エナジーなしでも場に出せます。バトルするときだけ、そのモンスターのコスト分のエナジーカードを支払います）') + '</div>';
      }
    }

    if (popup && okBtn && cancelBtn) {
      popup.style.display = 'flex';

      var newOk = okBtn.cloneNode(true);
      var newCancel = cancelBtn.cloneNode(true);
      okBtn.parentNode.replaceChild(newOk, okBtn);
      cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);

      newOk.addEventListener('click', function () {
        popup.style.display = 'none';
        if (!ADVANCED) hasRunThisTurn = true;
        phase = 'select_horse';
        selectedHorse = null;
        selectedForces = [];
        runBonus = 0;
        if (fieldSlots.some(Boolean)) {
          setNarrator((ADVANCED ? '場にいるモンスターは<b>エナジーなし</b>でバトルできます。バトルさせるモンスターを場からタップしてください。' : '場にいるモンスターで続けてバトルするか（コスト分のエナジーを払います）、手札のモンスターを選んで空き枠に出してください。') + (ADVANCED ? '' : '<br><span style="color:var(--gold-2);font-size:12px;font-weight:700;">（場のモンスターをタップ、または手札のモンスターをタップ）</span>'));
        } else {
          setNarrator('バトルする<b>モンスターカード</b>を手札から選んでタップしてください。');
        }
        renderAll();
      });

      newCancel.addEventListener('click', function () {
        popup.style.display = 'none';
      });
    } else {
      if (!ADVANCED) hasRunThisTurn = true;
      phase = 'select_horse';
      selectedHorse = null;
      selectedForces = [];
      runBonus = 0;
      if (fieldSlots.some(Boolean)) {
        setNarrator((ADVANCED ? '場にいるモンスターは<b>エナジーなし</b>でバトルできます。バトルさせるモンスターを場からタップしてください。' : '場にいるモンスターで続けてバトルするか（コスト分のエナジーを払います）、手札のモンスターを選んで空き枠に出してください。') + (ADVANCED ? '' : '<br><span style="color:var(--gold-2);font-size:12px;font-weight:700;">（場のモンスターをタップ、または手札のモンスターをタップ）</span>'));
      } else {
        setNarrator('バトルする<b>モンスターカード</b>を手札から選んでタップしてください。');
      }
      renderAll();
    }
  }

  var pendingAfterField = null;

  /* ===================== モンスターを場に出す（出すときにエナジーを1度だけ払う） =====================
     モンスターを場に出すときに、コスト分のエナジーを払う。いちど出せば、場にいる間は
     エナジーなしで毎ターンバトルできる（出したターンからバトル可）。
     すでに場にいるモンスターがいれば、墓地へ送って入れ替える（入れ替えるときは新しいモンスターのコストを払う）。 */
  function placeMonsterOnField(card, slotIdx) {
    if (ADVANCED && placedThisTurn) {
      showToast('モンスターを場に出せるのは1ターンに1体までです');
      Haptics.warn();
      return;
    }
    var targetIdx = (typeof slotIdx === 'number') ? slotIdx : pickPlaceSlot();
    if (targetIdx < 0) {
      showToast('場がいっぱいです（モンスターは3体まで）');
      Haptics.warn();
      return;
    }
    // アドバンスルール：場に出すときにコストを一度だけ払う（以降、場にいる間はコストなしでバトル）
    var payCost = ADVANCED ? effectiveCost(card) : 0;
    if (payCost > 0) {
      var availForces = hand.filter(function (c) { return c.type === 'force'; });
      if (availForces.length < payCost) {
        showToast('エナジーカードが不足しています（必要: ' + payCost + '枚）');
        setNarrator(iconImg('warning', 'img-icon-inline') + 'モンスターを場に出すには<b>エナジーカードが' + payCost + '枚</b>必要です。（手札: ' + availForces.length + '枚）');
        Haptics.warn();
        return;
      }
    }
    var el = cardElById(card.id);
    var oldFieldHorse = fieldSlots[targetIdx] || null;
    var farmElP = $('zone-farm');
    var fieldElP = document.querySelector('#field-body .field-slot[data-slot="' + targetIdx + '"]') || $('zone-field');
    var farmRectP = farmElP ? farmElP.getBoundingClientRect() : null;
    var fieldRectP = fieldElP ? fieldElP.getBoundingClientRect() : null;

    if (oldFieldHorse) {
      var oldFieldEl = document.querySelector('#field-body .field-slot[data-slot="' + targetIdx + '"] .field-mini') || document.querySelector('#field-body .field-mini');
      if (oldFieldEl && farmRectP) flyGhost(oldFieldEl, farmRectP, 0.8);
      farm.push(oldFieldHorse);
    }
    hand = hand.filter(function (c) { return c.id !== card.id; });
    placeInSlot(card, targetIdx);
    placedThisTurn = true;
    fieldGuard = null;
    selectedHorse = null;
    // アドバンスルール：召喚コスト分のエナジーを、手札から選んで捨ててもらう
    if (payCost > 0) {
      phase = 'summon_cost';
      summonCostLeft = payCost;
      summonCostMon = card;
    }

    if (el && fieldRectP) {
      el.style.pointerEvents = 'none';
      el.classList.add('selected');
      flyGhost(el, fieldRectP);
    }
    renderAll();
    Haptics.place();
    if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
    var swapNoteP = oldFieldHorse ? ('（場にいた「<b>' + oldFieldHorse.name + '</b>」は墓地に送りました）<br>') : '';
    if (ADVANCED && payCost > 0) {
      showToast('召喚コスト：エナジーカードを' + payCost + '枚捨ててください');
    }
    setNarrator(ADVANCED
      ? (payCost > 0
        ? swapNoteP + '<b>' + (card.name || 'モンスター') + '</b>を召喚します！<br>モンスターを召喚するときは、そのコスト分に応じて<b>エナジーを捨てて</b>ください。手札から<b>エナジーカードを' + payCost + '枚</b>選んでタップしてください。（残り ' + payCost + ' 枚）'
        : swapNoteP + '<b>' + (card.name || 'モンスター') + '</b>を召喚しました！ 場にいる間は、エナジーなしでバトルできます。')
      : swapNoteP + '<b>' + (card.name || 'モンスター') + '</b>をフィールドに出しました！ バトルするときは、コスト分の<b>エナジーカード（' + effectiveCost(card) + '枚）</b>が必要じゃぞ。');
    updateCommandButtons();
  }

  // アイテム／英雄カードをタップしたとき：使うかどうか確認する
  function confirmUseItem(card, onUse) {
    var popup = $('run-select-horse-popup');
    var titleEl = $('run-select-horse-title');
    var descEl = $('run-select-horse-desc');
    var okBtn = $('run-select-horse-ok');
    var cancelBtn = $('run-select-horse-cancel');
    if (!popup || !okBtn || !cancelBtn || !descEl) { onUse(); return; }
    if (titleEl) titleEl.textContent = card.type === 'jockey' ? '英雄カードを使う' : 'アイテムを使う';
    descEl.innerHTML =
      '<div class="popup-lead"><b>' + (card.name || 'アイテム') + '</b>を使用しますか？</div>' +
      (card.stat ? '<div class="popup-subtext">効果：' + card.stat + '</div>' : '');
    okBtn.textContent = '使用する';
    okBtn.style.display = '';
    cancelBtn.textContent = 'やめる';
    var newOk = okBtn.cloneNode(true);
    var newCancel = cancelBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(newOk, okBtn);
    cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
    popup.style.display = 'flex';
    newOk.addEventListener('click', function () {
      popup.style.display = 'none';
      if (isCpuTurn || !hand.some(function (c) { return c.id === card.id; })) return;
      onUse();
    });
    newCancel.addEventListener('click', function () { popup.style.display = 'none'; });
  }

  // 手札のモンスターをタップしたとき：場に出すか確認する
  function offerPlaceMonster(card) {
    if (ADVANCED && placedThisTurn) {
      showToast('モンスターを場に出せるのは1ターンに1体までです');
      Haptics.warn();
      return;
    }
    var popup = $('run-select-horse-popup');
    var titleEl = $('run-select-horse-title');
    var descEl = $('run-select-horse-desc');
    var okBtn = $('run-select-horse-ok');
    var cancelBtn = $('run-select-horse-cancel');
    if (!popup || !okBtn || !cancelBtn || !descEl) { placeMonsterOnField(card); return; }

    var cardCost = effectiveCost(card);
    if (titleEl) titleEl.textContent = ADVANCED ? 'モンスター召喚' : 'モンスターを場に出す';
    descEl.innerHTML =
      '<div class="popup-lead"><b>' + (card.name || 'モンスター') + '</b>を' + (ADVANCED ? '召喚' : '場に出') + 'しますか？</div>' +
      (ADVANCED
        ? '<div class="popup-subtext">召喚するときは、そのコスト分に応じて<b>エナジーカード（' + cardCost + '枚）</b>を手札から選んで捨てます。いちど召喚すれば、場にいる間は<b>エナジーなし</b>でバトルできます。'
        : '<div class="popup-subtext">場に出すだけなら、エナジーは<b>不要</b>です。バトルするときに、コスト分のエナジーカード（<b>' + cardCost + '枚</b>）が必要になります。') +
      (firstFreeSlot(fieldSlots) < 0 ? (ADVANCED ? '<br>場がいっぱい（3体）です。このあと、入れ替えるモンスターを選びます。入れ替わったモンスターは墓地へ送られます。' : (field ? '<br>場にいる「<b>' + field.name + '</b>」は墓地に送られます。' : '')) : '') + '</div>';
    okBtn.textContent = ADVANCED ? '召喚する' : '場に出す';
    okBtn.style.display = '';
    cancelBtn.textContent = 'やめる';

    var newOk = okBtn.cloneNode(true);
    var newCancel = cancelBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(newOk, okBtn);
    cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
    popup.style.display = 'flex';
    newOk.addEventListener('click', function () {
      if (phase !== 'idle' || isCpuTurn) { popup.style.display = 'none'; return; }
      if (!hand.some(function (c) { return c.id === card.id; })) { popup.style.display = 'none'; return; }
      if (pickPlaceSlot() >= 0) {
        popup.style.display = 'none';
        placeMonsterOnField(card);
        return;
      }
      // 場がいっぱい：入れ替えるモンスターを選ぶ
      var pickHtml = '<div class="popup-lead">どのモンスターと入れ替えますか？</div><div class="slot-pick">';
      fieldSlots.forEach(function (c, i) {
        if (c) pickHtml += '<button type="button" class="slot-pick-btn" data-slot="' + i + '">' + c.name + '</button>';
      });
      descEl.innerHTML = pickHtml + '</div>';
      newOk.style.display = 'none';
      descEl.querySelectorAll('.slot-pick-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          popup.style.display = 'none';
          newOk.style.display = '';
          placeMonsterOnField(card, parseInt(b.dataset.slot, 10));
        });
      });
    });
    newCancel.addEventListener('click', function () {
      popup.style.display = 'none';
    });
  }

  function runSupportCards() {
    return hand.filter(function (c) {
      return (c.type === 'item' || c.type === 'jockey') &&
        (c.effectType === 'run_bonus' || c.effectType === 'run_penalty' || c.effectType === 'elite_jockey');
    });
  }

  // 自分がブロックする時にブロック値を強化・調整できるアイテムカード（疾風の女剣士など）
  function selfGuardBuffCards() {
    return hand.filter(function (c) {
      if (c.type !== 'item' && c.type !== 'jockey') return false;
      if (c.effectType === 'elite_jockey') return true;
      if (c.effectType === 'guard_bonus' && (c.effectValue || 0) > 0) return true;
      if (c.guardBonus && c.guardBonus > 0) return true;
      return false;
    });
  }

  // 相手のブロック値を減らすアイテムカード（魔導師の蒼晶杖など）
  function opponentGuardDebuffCards() {
    return hand.filter(function (c) {
      if (c.type !== 'item' && c.type !== 'jockey') return false;
      if (c.effectType === 'guard_bonus' && (c.effectValue || 0) < 0) return true;
      if (c.effectType === 'guard_penalty') return true;
      return false;
    });
  }

  // ブロック時にプレイヤーが使えるブロック関連アイテム全般
  function guardSupportCards() {
    return hand.filter(function (c) {
      if (c.type !== 'item' && c.type !== 'jockey') return false;
      return c.effectType === 'elite_jockey' || c.effectType === 'guard_bonus' || (c.guardBonus != null && c.guardBonus !== 0);
    });
  }

  var pendingGuardHorse = null;

  function offerGuardSupport(horseCard) {
    var supports = selfGuardBuffCards();
    if (!supports.length) {
      finalizePlayerGuard(horseCard);
      return;
    }
    pendingGuardHorse = horseCard;
    phase = 'guard_support_choice';
    renderAll();
    var currentVal = (horseCard.guard || 0) + itemGuardBonus;
    var supportNames = supports.map(function (c) { return '「' + c.name + '」'; }).join('・');
    $('guard-support-desc').innerHTML =
      '<b>' + horseCard.name + '</b>（現在のブロック値: <b>' + currentVal + '</b>）でブロックします。<br>' +
      'ブロック値を増やせるアイテムカード（' + supportNames + '）が ' + supports.length + '枚 あります。使いますか？';
    hideToast();
    $('guard-support-popup').style.display = 'flex';
  }

  function closeGuardSupportChoice(useCard) {
    $('guard-support-popup').style.display = 'none';
    if (useCard) {
      phase = 'guard_select';
      setNarrator('ブロック値を増やす<b>アイテム／英雄カード</b>を手札から選んでタップしてください。<br><span style="color:#64748b;font-size:12px;">（アイテムを使った後、もう一度モンスターカードをタップしてブロックを確定できます）</span>');
      renderAll();
    } else {
      var h = pendingGuardHorse;
      pendingGuardHorse = null;
      if (h) finalizePlayerGuard(h);
    }
  }

  function promptOpponentGuardDebuff(oppHorse, oppGuardVal, myRunVal, debuffCards) {
    return new Promise(function (resolve) {
      var popup = $('guard-support-popup');
      var descEl = $('guard-support-desc');
      var item = debuffCards[0];
      var penalty = Math.abs(item.effectValue || 1);
      descEl.innerHTML =
        '相手が<b>【' + oppHorse.name + '】</b>（ブロック値: <b>' + oppGuardVal + '</b>）でブロックしてきました！<br>' +
        'アイテム「<b>' + item.name + '</b>」を使って相手のブロック値を <b>-' + penalty + '</b> 減らしますか？';
      popup.style.display = 'flex';

      function onYes() {
        cleanup();
        hand = hand.filter(function (c) { return c.id !== item.id; });
        farm.push(item);
        applyItemEffect(item);

        var farmZone = $('zone-farm');
        var farmRect = farmZone ? farmZone.getBoundingClientRect() : null;
        var el = cardElById(item.id);
        if (el && farmRect) flyGhost(el, farmRect);
        renderAll();

        var newGuard = Math.max(0, oppGuardVal - penalty);
        setNarrator(iconImg('bolt', 'img-icon-inline') + 'アイテム「<b>' + item.name + '</b>」を発動！ 相手のブロック値を <b>-' + penalty + '</b> 減らしました！（' + oppGuardVal + ' → <b>' + newGuard + '</b>）');
        showToast('【' + item.name + '】発動！ 相手ブロック値 -' + penalty, 'info', 2200);
        sleep(600).then(function () {
          resolve(newGuard);
        });
      }

      function onNo() {
        cleanup();
        resolve(oppGuardVal);
      }

      function cleanup() {
        popup.style.display = 'none';
        guardSupportOverride = null;
      }

      guardSupportOverride = function (yes) { if (yes) onYes(); else onNo(); };
    });
  }

  // 現在のモーダルの見出しを一時的に差し替える（ブロックサポート／バトルサポート兼用）
  var guardSupportOverride = null;
  var pendingRunBoostResolve = null;
  var runGuardPrevPhase = 'idle'; // バトルサポート選択に入る前のフェーズ（アイテム使用後に戻す）

  function isRunBoostCard(c) {
    return !!c && (c.type === 'item' || c.type === 'jockey') &&
      (c.effectType === 'run_bonus' || c.effectType === 'run_penalty' || c.effectType === 'elite_jockey');
  }

  // 相手がブロックを宣言した時、手札にバトル数を増減できるアイテムがあれば使うか確認する。
  // 使用するとバトル数を再計算して、最終的なバトル数で resolve する（複数枚あれば続けて確認）。
  function promptRunBoostAfterGuard(horseInPlay, guardHorse, guardVal, currentRun) {
    return new Promise(function (resolve) {
      var popup = $('guard-support-popup');
      var titleEl = $('guard-support-title');
      var descEl = $('guard-support-desc');
      var runNow = currentRun;

      function finish() {
        guardSupportOverride = null;
        popup.style.display = 'none';
        if (titleEl) titleEl.textContent = 'ブロックサポート';
        resolve(runNow);
      }

      function ask() {
        var supports = hand.filter(isRunBoostCard);
        if (!supports.length) { finish(); return; }
        if (titleEl) titleEl.textContent = 'バトルサポート';
        descEl.innerHTML =
          '相手が<b>【' + guardHorse.name + '】</b>（ブロック値: <b>' + guardVal + '</b>）でブロックしてきました！<br>' +
          '<b>' + horseInPlay.name + '</b>のバトル数は現在 <b>' + runNow + '</b> です。<br>' +
          'バトル数を増減できるアイテムカードが ' + supports.length + ' 枚あります。使いますか？';
        popup.style.display = 'flex';
        guardSupportOverride = function (yes) {
          popup.style.display = 'none';
          guardSupportOverride = null;
          if (!yes) { finish(); return; }
          runGuardPrevPhase = phase;
          phase = 'select_item_run_guard';
          setNarrator('バトル数を変える<b>アイテム／英雄カード</b>を手札から選んでタップしてください。');
          renderAll();
          pendingRunBoostResolve = function () {
            runNow = effectiveRun(horseInPlay, runBonus);
            sleep(700).then(ask);
          };
        };
      }

      hideToast();
      ask();
    });
  }

  // コストが0枚のとき（魔力の泉）：エナジーを選ばずそのままバトルへ進む
  function proceedIfFreeCost(horse) {
    if (effectiveCost(horse) > 0) return false;
    phase = 'cost_paid';
    updateCommandButtons();
    showToast('コスト0！ ' + ((horse && horse.name) || 'モンスターカード') + 'でバトルします。', 1500);
    sleep(1500).then(function () { hideToast(); executeRun(); });
    return true;
  }

  function beginForceSelection() {
    if (proceedIfFreeCost(selectedHorse || field)) { renderAll(); return; }
    phase = 'select_force';
    prevPhase = null;
    selectedForces = [];
    var currentRunHorse = selectedHorse || field;
    var cost = currentRunHorse ? effectiveCost(currentRunHorse) : 2;
    var horseName = (currentRunHorse && currentRunHorse.name) ? currentRunHorse.name : 'モンスターカード';
    setNarrator('<b>' + horseName + '</b>のコスト分のエナジーカードを捨ててください。（残り ' + cost + ' 枚）');
    showToast('モンスターカードのコスト分のエナジーカードを捨ててください');
    renderAll();
  }

  function offerRunSupport() {
    var supports = runSupportCards();
    if (!supports.length) {
      if (pendingAfterField) {
        var fn = pendingAfterField;
        pendingAfterField = null;
        fn();
      } else {
        beginForceSelection();
      }
      return;
    }
    phase = 'support_choice';
    renderAll();
    var hName = (field && field.name) ? field.name : (selectedHorse ? selectedHorse.name : 'このモンスター');
    $('run-support-desc').innerHTML =
      '<b>' + hName + '</b> のバトル値を増減できるカードが ' + supports.length + ' 枚あります。使いますか？';
    hideToast();
    $('run-support-popup').style.display = 'flex';
  }

  function closeRunSupportChoice(useCard) {
    $('run-support-popup').style.display = 'none';
    if (useCard) {
      prevPhase = 'field_support';
      prevSelectedHorse = selectedHorse;
      prevSelectedForces = selectedForces.slice();
      phase = 'select_item';
      setNarrator('バトル値を変える<b>アイテム／英雄カード</b>を選んでタップしてください。');
      renderAll();
    } else {
      if (pendingAfterField) {
        var fn = pendingAfterField;
        pendingAfterField = null;
        fn();
      } else {
        beginForceSelection();
      }
    }
  }

  function cmdItem() {
    if (phase !== 'select_force' || isCpuTurn || canDraw) return;
    var items = hand.filter(function (c) { return c.type === 'item' || c.type === 'jockey'; });
    if (items.length === 0) { setNarrator('手札にアイテムがありません。'); return; }
    prevPhase = phase;
    prevSelectedHorse = selectedHorse;
    prevSelectedForces = selectedForces.slice();
    phase = 'select_item';
    setNarrator('モンスターを支援する<b>アイテム／英雄カード</b>を選んでタップしてください。使わない場合は、エナジーの選択を続けます。');
    renderAll();
  }

  var FIELD_WEATHER_ORDER = ['嵐', '曇天', '快晴']; // 左ほど悪い
  // フィールドカードの効果をフィールドステータスに反映し、ナレーター用の一文を返す
  function applySituationToField(card) {
    var note = '';
    if (card.fieldTerrain && card.fieldWeather) {
      fieldStatus = { terrain: card.fieldTerrain, weather: card.fieldWeather };
      race.trackCondition = card.fieldWeather;
      note = '<br>フィールドが「<b>' + card.fieldTerrain + '・' + card.fieldWeather + '</b>」に変わりました！ 得意が合うモンスターは、' + (ADVANCED ? '場に出す' : 'バトルの') + 'エナジーが' + FIELD_COST_DISCOUNT + '枚少なくなります。' + applyFieldBonus(card);
    } else {
      race.trackCondition = '快晴';
    }
    renderFieldStatus();
    return note;
  }

  // 手札から使って張り替えたときの特典。ナレーターに添える一文を返す
  function applyFieldBonus(card) {
    var b = card && card.fieldBonus;
    if (!b) return '';
    switch (b.type) {
      case 'heal':
        healPlayer(b.value);
        return '<br>ボーナス：自分のHPを<b>' + b.value + '</b>回復！';
      case 'damage':
        damageOpp(b.value);
        return '<br>ボーナス：相手に<b>' + b.value + '</b>ダメージ！';
      case 'draw':
        var drawn = 0;
        for (var i = 0; i < b.value; i++) {
          if (!currentLane()) break;
          hand.push(getNextPlayerDrawCard());
          drawOneFromDeck();
          drawn++;
        }
        return drawn > 0 ? '<br>ボーナス：カードを<b>' + drawn + '</b>枚引いた！' : '<br>ボーナス：山札が残っていなかった…';
      case 'recover_energy':
        for (var fi = 0; fi < farm.length; fi++) {
          if (farm[fi].type === 'force') {
            hand.push(farm.splice(fi, 1)[0]);
            return '<br>ボーナス：墓地のエナジーを<b>1</b>枚手札に戻した！';
          }
        }
        return '<br>ボーナス：墓地にエナジーがありませんでした。';
    }
    return '';
  }

  // 星辰の魔導書：天候を一段階良くする。ナレーターに添える一文を返す
  function improveFieldWeather() {
    if (!fieldStatus) return ' 天候を一段階良くした！';
    var from = fieldStatus.weather;
    var idx = FIELD_WEATHER_ORDER.indexOf(from);
    var to = FIELD_WEATHER_ORDER[Math.min(FIELD_WEATHER_ORDER.length - 1, Math.max(0, idx) + 1)];
    fieldStatus = { terrain: fieldStatus.terrain, weather: to };
    race.trackCondition = to;
    renderFieldStatus();
    return from === to ? ' 天候はすでに最良の「<b>' + to + '</b>」です。' : ' 天候が一段階良くなりました！（' + from + ' → <b>' + to + '</b>）';
  }

  function activateSituationCard(card) {
    if (!card || card.type !== 'situation') return;
    hand = hand.filter(function (c) { return c.id !== card.id; });
    var prevSituation = situation;
    if (prevSituation && prevSituation.id !== card.id) farm.push(prevSituation); // 前のフィールドカードは墓地へ
    situation = card;
    var fieldNote = applySituationToField(card);
    phase = 'idle';

    var el = cardElById(card.id);
    var dest = $('field-situation-bg') || $('field-image-wrap');
    var destRect = dest ? dest.getBoundingClientRect() : null;

    // 手札からの即座の除外と背景への反映
    renderSituation();
    renderHand();
    renderRaceInfo();
    renderAll();

    function finish() {
      SoundFX.shimmer();
      Haptics.place();
      var isFreeplay = (interactionMode === 'freeplay');
      var sitDetail = CardCloseup.formatCardDetail ? CardCloseup.formatCardDetail(card) : (card.name || '');
      var toastHtml = sitDetail + (isFreeplay ? '<div class="closeup-tap-wrap"><span class="banner-tap-hint">画面をタップ／クリックして次へ進む</span></div>' : '');
      CardCloseup.show(card, {
        label: iconImg('sun', 'img-icon-inline') + 'フィールドカード発動！',
        toast: toastHtml,
        autoHideMs: isFreeplay ? null : 1500
      });
      setNarrator('フィールドカード「<b>' + card.name + '</b>」を発動しました！' + (fieldNote || '（天候: <b>' + race.trackCondition + '</b>）'));
      showToast('フィールドカード「' + card.name + '」を発動！', 'info', 2400);
      checkHintsAvailable();
    }

    if (el && destRect) {
      flyGhost(el, destRect, 0.85).then(finish);
    } else {
      finish();
    }
  }

  function cmdSituation() {
    if (phase !== 'idle' || isCpuTurn || canDraw) return;
    var situations = hand.filter(function (c) { return c.type === 'situation'; });
    if (!situations.length) {
      showToast('手札にフィールドカードがありません');
      setNarrator('手札にフィールドカードがありません。');
      Haptics.warn();
      return;
    }
    if (situations.length === 1) {
      activateSituationCard(situations[0]);
    } else {
      prevPhase = phase;
      phase = 'select_situation';
      setNarrator('使う<b>フィールドカード</b>を選んでタップしてください。');
      renderAll();
    }
  }

  function cmdHand() {
    if (isCpuTurn) return;
    HandViewer.open();
  }

  function cmdEndTurn() {
    if (phase === 'select_horse' || phase === 'select_force' || phase === 'summon_cost' || isCpuTurn || canDraw) return;
    endTurn();
  }

  /* ===================== ターン終了 / CPUターン ===================== */
  function endTurn() {
    var over = hand.length - HAND_LIMIT;
    if (over > 0 && !isCpuTurn && phase !== 'discard_select') {
      showNoticePopup(
        iconImg('trash', 'img-icon-inline') + '手札の上限',
        '手札は <b>' + HAND_LIMIT + '枚</b> までです。<b>' + over + '枚</b> を墓地に捨ててから、ターンを終えます。',
        'カードを選ぶ'
      ).then(function () {
        phase = 'discard_select';
        selectionNeeded = over;
        selectionCount = 0;
        pendingFinishRun = function () { finishEndTurn(); };
        setNarrator('手札が上限（' + HAND_LIMIT + '枚）を超えています。墓地に送るカードを選んでください。（残り <b>' + over + '枚</b>）');
        renderAll();
      });
      return;
    }
    finishEndTurn();
  }

  function finishEndTurn() {
    phase = 'idle';
    selectedHorse = null;
    selectedForces = [];
    runBonus = 0;
    canDraw = true;
    isCpuTurn = true;
    showCommandBar(false);
    setNarrator(iconImg('brain', 'img-icon-inline') + '<b>CPUのターンです。</b>');
    renderAll();
    showTurnChange('相手のターン').then(function () {
      setNarrator(iconImg('brain', 'img-icon-inline') + 'CPU思考中…');
      showOpponentBubble('思考中…', 2500);
      sleep(2500).then(function () {
        cpuTurn();
      });
    });
  }

  // プレイヤーのターン開始処理（手札が5枚未満なら5枚になるまで、5枚以上なら1枚ドロー）
  function startPlayerTurn() {
    gameTurn++;
    cpuTrimHand();
    showCommandBar(true);
    isCpuTurn = false;
    canDraw = true;
    phase = 'idle';
    hasRunThisTurn = false; attackedIds = {};
    placedThisTurn = false;
    fieldGuard = null;
    selectedHorse = null;
    selectedForces = [];
    runBonus = 0;
    freeAttackTurn = false;
    renderFieldStatus();
    renderAll();
    checkVictory();
    if (!victoryShown) cmdDraw();
  }

  // CPU側の手札のうち、指定タイプの枚数を数える
  function cpuHandCountOfType(type) {
    return cpuHand.filter(function (c) { return c.type === type; }).length;
  }

  // CPU側が山札からカードを1枚引く（アニメーション付き）
  async function cpuDrawOneCardWithAnimation() {
    if (!cpuCurrentLane()) {
      showOpponentBubble('山札がありません');
      return null;
    }
    var deckRect = cpuDeckSourceRect();
    var oppHandEl = $('opponent-hand-display') || $('zone-opponent');
    var oppHandRect = oppHandEl ? oppHandEl.getBoundingClientRect() : { left: 200, top: 40, width: 80, height: 30 };

    var dummy = makeSmallCardDummy(deckRect);
    if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
    var p = flyGhost(dummy, oppHandRect, 0.6);
    dummy.remove();
    await p;

    var card = getNextCpuDrawCard();
    cpuHand.push(card);
    opponentHandCount = cpuHand.length;
    cpuDrawOneFromDeck();
    lastDrawer = 'cpu';

    renderOpponentDeck();
    updateOpponentHandDisplay();
    showOpponentBubble('ドロー！');
    if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
    return card;
  }

  function cpuDrawOneCard() {
    if (!cpuCurrentLane()) return null;
    var card = getNextCpuDrawCard();
    cpuHand.push(card);
    opponentHandCount = cpuHand.length;
    cpuDrawOneFromDeck();
    return card;
  }

  // CPU の手札の中から、コスト分のエナジーカードも揃っているモンスターカードを選ぶ（無ければ null）
  function cpuPickRunnableHorse() {
    var horses = cpuHand.filter(function (c) { return c.type === 'horse'; });
    if (!horses.length) return null;
    // バトル値が高いモンスター、または適性が合うモンスターを優先
    horses.sort(function (a, b) {
      var runA = effectiveRun(a, cpuRunBonus);
      var runB = effectiveRun(b, cpuRunBonus);
      return runB - runA;
    });
    for (var i = 0; i < horses.length; i++) {
      var h = horses[i];
      if (cpuHandCountOfType('force') >= effectiveCost(h)) return h;
    }
    return null;
  }

  // CPUが手札のアイテムカードを使用するロジック（アニメーション・消費付き）
  // mode:
  //   'recovery' … モンスターを出す前。バトルできるモンスターがいない時だけ、紅の秘薬ポーションで墓地からエナジー／モンスターを回収する
  //   'support'  … モンスターカードをフィールドに出した後。バトル・ブロックを高めるアイテム／ジョッキーを使う
  async function cpuPlayItemIfApplicable(mode) {
    var runnableHorse = cpuPickRunnableHorse();
    var cpuItem = null;

    if (mode === 'support') {
      // モンスターカードを出した後に、バトルボーナスを高める古代のルーン大剣や疾風の女剣士を使う
      cpuItem = cpuHand.find(function (c) {
        return (c.type === 'item' || c.type === 'jockey') && c.effectType !== 'farm_recovery';
      });
    } else if (runnableHorse) {
      // バトルできるモンスターがいる場合、アイテムはモンスターを出した後に使うので、ここでは何もしない
      cpuItem = null;
    } else {
      // バトルできるモンスターがいない場合、紅の秘薬ポーションがあれば墓地からエナジーやモンスターを回収してバトルを狙う
      cpuItem = cpuHand.find(function (c) {
        return c.effectType === 'farm_recovery' && oppFarm.some(function (fc) { return fc.type === 'force' || fc.type === 'horse'; });
      });
    }

    if (!cpuItem) return;

    // 手札から実際に消費
    var idx = cpuHand.findIndex(function (c) { return c.id === cpuItem.id; });
    if (idx >= 0) cpuHand.splice(idx, 1);
    opponentHandCount = cpuHand.length;
    updateOpponentHandDisplay();

    // 効果説明テキストの組み立て
    var effectDesc = cpuItem.stat || '';
    if (cpuItem.effectType === 'run_bonus') {
      effectDesc = 'バトル数 +' + cpuItem.effectValue;
    } else if (cpuItem.effectType === 'elite_jockey') {
      effectDesc = 'バトル数 +1 / ブロック +1';
    } else if (cpuItem.effectType === 'farm_recovery') {
      effectDesc = '墓地からエナジー／モンスターを手札に回収';
    } else if (cpuItem.effectType === 'guard_bonus') {
      effectDesc = 'ブロック +' + cpuItem.effectValue;
    }

    if (window.SoundFX && typeof SoundFX.shimmer === 'function') SoundFX.shimmer();
    showOpponentBubble('アイテム「' + cpuItem.name + '」発動！');
    setNarrator(iconImg('bolt', 'img-icon-inline') + '相手が手札からアイテム「<b>' + cpuItem.name + '</b>」を使用！（効果: <b>' + effectDesc + '</b>）');
    showToast('相手が「' + cpuItem.name + '」を発動！ (' + effectDesc + ')', 'info', 2400);

    // アイテムカードの強調バナー表示（何を使ったか全体に大きく表示）
    await showBanner('相手がアイテム発動！', 2200, cpuItem, '【' + cpuItem.name + '】 ' + effectDesc);

    // アイテムカードが墓地へ送られるアニメーション演出
    var farmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
    var farmRect = farmZone ? farmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
    if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
    await flyCpuCard(cpuItem, farmRect, 0.75);

    stashCpuItem(cpuItem);
    renderOppFarm();

    // アイテム効果の適用と結果の明示
    if (cpuItem.effectType === 'run_bonus') {
      cpuRunBonus += cpuItem.effectValue;
      showToast('相手のバトル数 +' + cpuItem.effectValue, 'info', 2200);
      setNarrator('相手のバトル数が <b>+' + cpuItem.effectValue + '</b> アップ！（実効バトルに加算）');
    } else if (cpuItem.effectType === 'elite_jockey') {
      cpuRunBonus += 1;
      cpuItemGuardBonus += 1;
      showToast('相手のバトル数+1、ブロック+1！', 'info', 2200);
      setNarrator('相手のバトル数とブロック値がそれぞれ <b>+1</b> アップ！');
    } else if (cpuItem.effectType === 'farm_recovery') {
      var recovered = null;
      var fIdx = oppFarm.findIndex(function (c) { return c.type === 'force' && c.id !== cpuItem.id; });
      if (fIdx >= 0) {
        recovered = oppFarm.splice(fIdx, 1)[0];
      } else {
        var hIdx = oppFarm.findIndex(function (c) { return c.type === 'horse' && c.id !== cpuItem.id; });
        if (hIdx >= 0) recovered = oppFarm.splice(hIdx, 1)[0];
      }
      if (recovered) {
        var oppHandEl = $('opponent-hand-display') || $('zone-opponent');
        var oppHandRect = oppHandEl ? oppHandEl.getBoundingClientRect() : { left: 200, top: 40, width: 80, height: 30 };
        var dummy = makeCpuCardDummy(recovered, farmRect);
        if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
        var pRec = flyGhost(dummy, oppHandRect, 0.65);
        dummy.remove();
        await pRec;
        cpuHand.push(recovered);
        opponentHandCount = cpuHand.length;
        renderAll();
        showOpponentBubble('「' + recovered.name + '」を手札に回収！');
        setNarrator('相手が「' + cpuItem.name + '」の効果で墓地から「<b>' + recovered.name + '</b>」を手札に回収しました。');
        showToast('相手が墓地から「' + recovered.name + '」を回収！', 'info', 2400);
      }
    } else if (cpuItem.effectType === 'guard_bonus') {
      cpuItemGuardBonus += cpuItem.effectValue;
      showToast('相手のブロックボーナス +' + cpuItem.effectValue, 'info', 2200);
    }

    renderAll();
    await sleep(500);
  }

  // CPUが手札からエナジーカードを支払ってモンスターカードをバトルさせるロジック（場のモンスターの続けてバトル・入れ替えに対応）
  async function cpuPlayHorseIfApplicable() {
    var farmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
    var farmRect = farmZone ? farmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
    var oppFieldEl = $('field-body-opp') || $('zone-field');
    var fieldRect = oppFieldEl ? oppFieldEl.getBoundingClientRect() : { left: 240, top: 140, width: 70, height: 100 };

    // 場にいるモンスターのうち、いちばん強いものをバトルに使う
    var bestSlotIdx = -1, bestSlotRun = -999;
    cpuSlots.forEach(function (c, i) {
      if (!c) return;
      var r = effectiveRun(c, cpuRunBonus);
      if (r > bestSlotRun) { bestSlotRun = r; bestSlotIdx = i; }
    });
    if (bestSlotIdx >= 0) { cpuActiveSlot = bestSlotIdx; cpuHorseCard = cpuSlots[bestSlotIdx]; } else { cpuHorseCard = null; }

    var cpuForceCount = cpuHandCountOfType('force');
    var handHorse = cpuPickRunnableHorse();
    var chosenHorse = null;
    var isReusingField = false;

    if (cpuHorseCard) {
      var canReuseField = ADVANCED ? true : (cpuForceCount >= effectiveCost(cpuHorseCard)); // アドバンス：場のモンスターはコストなし
      var fieldRun = effectiveRun(cpuHorseCard, cpuRunBonus);
      var handRun = handHorse ? effectiveRun(handHorse, cpuRunBonus) : -999;

      if (handHorse && handRun > fieldRun) {
        // 手札により強いモンスターがいるので入れ替える
        chosenHorse = handHorse;
        isReusingField = false;
      } else if (canReuseField) {
        // 場のモンスターでそのまま続けてバトル（コスト分のエナジーがある場合のみ）
        chosenHorse = cpuHorseCard;
        isReusingField = true;
      } else if (handHorse) {
        // 場のモンスターのコストは払えないが手札のモンスターが出せる場合
        chosenHorse = handHorse;
        isReusingField = false;
      }
    } else {
      if (handHorse) {
        chosenHorse = handHorse;
        isReusingField = false;
      }
    }

    if (!chosenHorse) {
      // エナジーが足りず攻撃できなくても、モンスターはエナジーなしで場に出せる（空き枠がある時だけ出す）
      var placeable = (!ADVANCED && firstFreeCpuSlot() >= 0) ? cpuHand.filter(function (c) { return c.type === 'horse'; }) : [];
      if (placeable.length) {
        placeable.sort(function (a, b) {
          var d = effectiveRun(b, cpuRunBonus) - effectiveRun(a, cpuRunBonus);
          return d !== 0 ? d : (effectiveCost(a) - effectiveCost(b));
        });
        var placed = placeable[0];
        var pIdx = cpuHand.findIndex(function (c) { return c.id === placed.id; });
        if (pIdx >= 0) cpuHand.splice(pIdx, 1);
        opponentHandCount = cpuHand.length;
        updateOpponentHandDisplay();
        if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
        await flyCpuCard(placed, fieldRect, 0.88);
        cpuPlaceInSlot(placed, firstFreeCpuSlot());
        renderField();
        renderAll();
        showOpponentBubble('「' + placed.name + '」を場に出した！');
        setNarrator(iconImg('brain', 'img-icon-inline') + '相手はエナジーが足りず攻撃できないため、「<b>' + placed.name + '</b>」を場に出してターンを終了しました。（コスト ' + effectiveCost(placed) + ' / 手札エナジー: ' + cpuForceCount + '枚）');
        await sleep(1200);
        showTurnChange('あなたのターン').then(function () {
          startPlayerTurn();
        });
        return;
      }
      setNarrator(iconImg('brain', 'img-icon-inline') + '相手はバトルできるモンスターカードとコスト分のエナジーカード（手札エナジー: ' + cpuForceCount + '枚）が揃っていないため、ターンを終了しました。（相手の手札: ' + cpuHand.length + '枚）');
      showOpponentBubble('ターンエンド');
      await sleep(1000);
      showTurnChange('あなたのターン').then(function () {
        startPlayerTurn();
      });
      return;
    }

    var cost = (ADVANCED && isReusingField) ? 0 : effectiveCost(chosenHorse);

    if (isReusingField) {
      showOpponentBubble('「' + chosenHorse.name + '」で続けてバトル！');
      if (ADVANCED) {
        setNarrator(iconImg('brain', 'img-icon-inline') + '相手が、場にいる「<b>' + chosenHorse.name + '</b>」で<b>エナジーなし</b>で再びバトルを宣言！');
        showToast('相手が【' + chosenHorse.name + '】で続けてバトル！', 'info', 2600);
      } else {
        setNarrator(iconImg('brain', 'img-icon-inline') + '相手が手札から<b>エナジーカード ' + cost + '枚</b> を支払い、場にいる「<b>' + chosenHorse.name + '</b>」で再びバトルを宣言！');
        showToast('相手がエナジー ' + cost + '枚を支払い【' + chosenHorse.name + '】で続けてバトル！', 'info', 2600);
      }

      // コスト分のエナジーカードを手札から消費し、1枚ずつ相手墓地へ送る演出
      for (var i = 0; i < cost; i++) {
        var fIdx = cpuHand.findIndex(function (c) { return c.type === 'force'; });
        if (fIdx >= 0) {
          var fc = cpuHand.splice(fIdx, 1)[0];
          opponentHandCount = cpuHand.length;
          updateOpponentHandDisplay();
          if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
          await flyCpuCard(fc, farmRect, 0.75);
          oppFarm.push(fc);
          renderOppFarm();
          if (farmZone) {
            farmZone.classList.add('deal-flash');
            setTimeout(function (el) { if (el) el.classList.remove('deal-flash'); }, 300, farmZone);
          }
          try { Haptics.place(); } catch (e) { }
          await sleep(220);
        }
      }
    } else {
      // 新しいモンスターを手札から出す（すでに場のモンスターがいれば墓地へ送る）
      var cpuFreeIdx = firstFreeCpuSlot();
      var oldHorse = (cpuFreeIdx < 0) ? cpuHorseCard : null; // 空き枠があれば場のモンスターはそのまま残す
      if (oldHorse) {
        var oldFieldEl = document.querySelector('#field-body-opp .field-mini') || $('field-body-opp');
        if (oldFieldEl) flyGhost(oldFieldEl, farmRect, 0.8);
        oppFarm.push(oldHorse);
        renderOppFarm();
      }

      showOpponentBubble('「' + chosenHorse.name + '」でバトル！');
      var oldMsg = oldHorse ? ('場の「<b>' + oldHorse.name + '</b>」を墓地に送り、') : '';
      setNarrator(iconImg('brain', 'img-icon-inline') + '相手が手札から<b>エナジーカード ' + cost + '枚</b> を支払い、' + oldMsg + '「<b>' + chosenHorse.name + '</b>」でバトルを宣言！');
      showToast('相手がエナジー ' + cost + '枚を支払い【' + chosenHorse.name + '】でバトル！', 'info', 2600);

      // コスト分のエナジーカードを手札から消費
      for (var j = 0; j < cost; j++) {
        var fIdx2 = cpuHand.findIndex(function (c) { return c.type === 'force'; });
        if (fIdx2 >= 0) {
          var fc2 = cpuHand.splice(fIdx2, 1)[0];
          opponentHandCount = cpuHand.length;
          updateOpponentHandDisplay();
          if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
          await flyCpuCard(fc2, farmRect, 0.75);
          oppFarm.push(fc2);
          renderOppFarm();
          if (farmZone) {
            farmZone.classList.add('deal-flash');
            setTimeout(function (el) { if (el) el.classList.remove('deal-flash'); }, 300, farmZone);
          }
          try { Haptics.place(); } catch (e) { }
          await sleep(220);
        }
      }

      // モンスターカードを手札から消費し、相手フィールドへ出す演出
      var hIdx = cpuHand.findIndex(function (c) { return c.id === chosenHorse.id; });
      if (hIdx >= 0) cpuHand.splice(hIdx, 1);
      opponentHandCount = cpuHand.length;
      updateOpponentHandDisplay();

      if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
      await flyCpuCard(chosenHorse, fieldRect, 0.88);

      cpuPlaceInSlot(chosenHorse, cpuFreeIdx >= 0 ? cpuFreeIdx : cpuActiveSlot);
    }

    renderField();

    // モンスターカードを出した後に、アイテムカード／ジョッキーを使う（バトル・ブロックの補正はここで加算）
    await sleep(500);
    await cpuPlayItemIfApplicable('support');

    cpuRunValue = effectiveRun(chosenHorse, cpuRunBonus);
    var trapNote = '';
    if (ADVANCED && trapPenalty > 0) {
      // 罠が発動：攻撃してきたモンスターを破壊（バトルは成立せず、相手モンスターは墓地へ）
      trapPenalty = 0;
      var trapCard = itemZone;
      if (trapCard) { farm.push(trapCard); itemZone = null; }
      renderAll();
      if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
      showToast('罠発動！【地雷】が「' + chosenHorse.name + '」を破壊！', 'info', 2600);
      setNarrator('<b>罠発動！</b> お助けカード置き場の<b>地雷</b>が爆発し、攻撃してきた相手の「<b>' + chosenHorse.name + '</b>」を<b>破壊</b>しました！ あなたの番です。');
      await showBanner('罠発動！ 地雷', 2400, trapCard || chosenHorse, '攻撃してきた「' + chosenHorse.name + '」を破壊！');
      oppFarm.push(cpuHorseCard);
      payGraveyardHp(cpuHorseCard, 'opp');
      cpuClearActive();
      renderAll();
      await sleep(600);
      showTurnChange('あなたのターン').then(function () {
        startPlayerTurn();
      });
      return;
    }
    if (trapPenalty > 0) {
      // 地雷が爆発：相手のバトル数を下げる（1回限り）
      var beforeTrap = cpuRunValue;
      cpuRunValue = Math.max(0, cpuRunValue - trapPenalty);
      trapNote = ' <b>【地雷が爆発！】</b> バトル ' + beforeTrap + ' → ' + cpuRunValue;
      trapPenalty = 0;
      renderFieldStatus();
      showToast('地雷が爆発！ 相手のバトル数 -' + (beforeTrap - cpuRunValue), 'info', 2400);
    }
    var cpuMods = runModifiers(chosenHorse).map(function (mod) { return mod.label; }).join(' / ') || '適性補正なし';
    setNarrator(iconImg('brain', 'img-icon-inline') + '相手の「<b>' + chosenHorse.name + '</b>」 基礎 ' + chosenHorse.run + (cpuRunBonus ? '、アイテム +' + cpuRunBonus : '') + '、' + cpuMods + ' → 実効バトル <b>' + cpuRunValue + '</b>' + trapNote);
    renderAll();

    if (cpuRunValue <= 0) {
      setNarrator(iconImg('brain', 'img-icon-inline') + '相手の実効バトル値が0以下のためバトル失敗。あなたの番です。');
      showOpponentBubble('バトル失敗…');
      oppFarm.push(cpuHorseCard);
      payGraveyardHp(cpuHorseCard, 'opp');
      cpuClearActive();
      renderAll();
      await sleep(800);
      showTurnChange('あなたのターン').then(function () {
        startPlayerTurn();
      });
      return;
    }

    // バナー表示後、プレイヤーのブロック選択ポップアップを表示
    await showBanner('相手がバトル宣言！', 2400, chosenHorse, '「' + chosenHorse.name + '」のバトル数 ' + cpuRunValue);
    showGuardPopup(cpuRunValue, chosenHorse);
  }

  async function cpuTurn() {
    itemGuardBonus = 0;
    cpuRunBonus = 0;
    cpuItemGuardBonus = 0;

    // 1. 相手のドロー演出（手札が5枚未満なら5枚になるまで、5枚以上なら1枚ドロー）
    await sleep(300);
    var cpuDrawCount = turnDrawCount(cpuHand.length);
    for (var i = 0; i < cpuDrawCount; i++) {
      if (cpuCurrentLane()) {
        await cpuDrawOneCardWithAnimation();
        if (i < cpuDrawCount - 1) await sleep(220);
      }
    }

    // ドロー完了後：手札を見て次の手を考える「思考中…」の吹き出しとナレーター
    await sleep(400);
    setNarrator(iconImg('brain', 'img-icon-inline') + '相手プレイヤーがドローした手札を確認して考え中…');
    await showOpponentBubble('思考中…', 2500);

    // 2. バトルできるモンスターがいない時だけ、紅の秘薬ポーションで回収してからバトルを狙う（モンスターを出す前に必要な唯一のアイテム）
    await cpuPlayItemIfApplicable('recovery');

    await sleep(600);

    // 3. エナジーカードを支払ってモンスターカードを出す → 出した後にアイテムカードを使う → バトル判定
    await cpuPlayHorseIfApplicable();
  }

  function showGuardPopup(runValue, horseCard) {
    hideToast();
    var popup = $('guard-popup');
    var slot = $('guard-horse-slot');
    if (slot) {
      slot.innerHTML = '';
      if (horseCard) {
        var cEl = buildCardEl(horseCard);
        slot.appendChild(cEl);
      }
    }
    var titleEl = $('guard-title');
    if (titleEl) {
      titleEl.innerHTML = horseCard ? ('相手が「<b>' + horseCard.name + '</b>」でバトル！') : '相手がバトルしてきました！';
    }

    // 内訳（基礎、アイテム上昇、適性補正）の組み立て
    var breakdownParts = [];
    if (horseCard) {
      breakdownParts.push('基礎 ' + horseCard.run);
      if (cpuRunBonus > 0) {
        breakdownParts.push('<span style="color:#047857;background:rgba(16,185,129,0.18);padding:1px 6px;border-radius:4px;font-weight:800;">アイテム +' + cpuRunBonus + '</span>');
      }
      var mods = runModifiers(horseCard);
      mods.forEach(function (m) {
        breakdownParts.push(m.label);
      });
    }
    var breakdownHtml = '';
    if (breakdownParts.length > 1 || cpuRunBonus > 0) {
      breakdownHtml = '<div class="popup-breakdown">' +
        breakdownParts.join(' ＋ ') + ' ＝ 実効バトル <b class="popup-highlight-value">' + runValue + '</b>' +
        '</div>';
    }

    var distKey = race ? raceDistanceKey(race.distance) : '';
    var canGuard = hand.concat(ADVANCED ? fieldSlots.filter(Boolean) : []).some(function (c) {
      return c.type === 'horse' && (!distKey || (c.dist || '').indexOf(distKey) >= 0);
    });
    var descEl = $('guard-desc');
    var btnsEl = $('guard-btns');
    popup.style.display = 'flex';

    if (canGuard) {
      descEl.innerHTML =
        '<div class="popup-lead">相手のバトルを手札／場のモンスターカードでブロックしますか？</div>' +
        '<div class="popup-subtext">（相手のバトル数以上のブロック値で守ると、相手のバトルモンスターを墓地送りにできます）</div>' +
        '<div class="popup-stat-row">相手の実効バトル値: <b class="popup-highlight-value">' + runValue + '</b></div>' +
        breakdownHtml;
      btnsEl.innerHTML =
        '<button class="btn-guard" id="guard-yes">ブロックする</button>' +
        '<button class="btn-skip" id="guard-no">ブロックしない</button>';

      $('guard-yes').addEventListener('click', function () {
        popup.style.display = 'none';
        phase = 'guard_select';
        setNarrator(iconImg('shield', 'img-icon-inline') + '<b>ブロックするモンスターカード</b>を選んでタップしてください。<br><span class="banner-tap-hint narrator-tap-hint">（カードの上に表示されている ' + iconImg('shield', 'img-icon-inline') + 'ブロック値 が相手のダメージを減らす数値です）</span>');
        renderAll();
      });
      $('guard-no').addEventListener('click', function () {
        popup.style.display = 'none';
        guardValue = 0;
        itemGuardBonus = 0;
        executeCpuDamage(cpuRunValue);
      });
    } else {
      descEl.innerHTML =
        '<div class="popup-stat-row">相手の実効バトル値: <b class="popup-highlight-value">' + runValue + '</b></div>' +
        breakdownHtml +
        '<div class="popup-subtext">（手札にブロック可能なモンスターカードがありません）</div>';
      btnsEl.innerHTML =
        '<button class="btn-guard" id="guard-ok">OK（ダメージを受ける）</button>';

      $('guard-ok').addEventListener('click', function () {
        popup.style.display = 'none';
        guardValue = 0;
        itemGuardBonus = 0;
        executeCpuDamage(cpuRunValue);
      });
    }
  }

  // ブロック支援アイテムを手札から直接発動
  function playGuardItemDirectly(card) {
    if (card.type !== 'item' && card.type !== 'jockey') return;
    hand = hand.filter(function (c) { return c.id !== card.id; });
    stashItem(card);
    applyItemEffect(card);

    var farmZone = $('zone-farm');
    var farmRect = farmZone ? farmZone.getBoundingClientRect() : null;
    var el = cardElById(card.id);
    if (el && farmRect) {
      flyGhost(el, farmRect);
    }
    renderAll();
    Haptics.place();
    if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();

    var bonusText = itemGuardBonus > 0 ? ('+' + itemGuardBonus) : itemGuardBonus;
    setNarrator(iconImg('shield', 'img-icon-inline') + 'アイテム「<b>' + card.name + '</b>」を使用しました！（現在のブロック補正: <b>' + bonusText + '</b>）<br>続けてブロックする<b>モンスターカード</b>を選んでタップしてください。');
    showToast('【' + card.name + '】発動！ ブロック補正 ' + bonusText, 'info', 2200);
  }

  function selectGuard(card) {
    selectGuardWithSupportCheck(card);
  }

  function selectGuardWithSupportCheck(card) {
    if (phase !== 'guard_select') return;
    if (card.type !== 'horse') { shakeCard(card.id); return; }
    if ((card.dist || '').indexOf(raceDistanceKey(race.distance)) < 0) {
      setNarrator('このモンスターは今回の<b>' + race.distance + '</b>をブロックできません。射程適性を確認してください。');
      shakeCard(card.id);
      return;
    }
    // 手札にブロック値を増やせるアイテムが残っていれば確認ポップアップを出す
    var supports = selfGuardBuffCards();
    if (supports.length > 0) {
      offerGuardSupport(card);
      return;
    }
    finalizePlayerGuard(card);
  }

  async function finalizePlayerGuard(card) {
    var el = cardElById(card.id);
    var farmRect = $('zone-farm').getBoundingClientRect();
    if (el) {
      el.style.pointerEvents = 'none';
      el.classList.add('selected');
      flyGhost(el, farmRect);
    }
    hand = hand.filter(function (c) { return c.id !== card.id; });
    removeFromSlots(card); // 場のモンスターでブロックした場合は、場から外れる
    farm.push(card);
    phase = 'idle';
    renderAll();

    var baseGuard = card.guard || 0;
    var myGuard = baseGuard + itemGuardBonus;
    var guardAbilityNote = '';
    if (card.ability === 'fortress') {
      myGuard += ABILITY_FORTRESS_BLOCK;
      guardAbilityNote = '堅牢：ブロック+' + ABILITY_FORTRESS_BLOCK;
    }
    var currentItemBonus = itemGuardBonus;
    itemGuardBonus = 0;

    // --- 相手（CPU）もブロックに対してアイテム（魔導師の蒼晶杖: 相手のブロック値-1）を持っていれば使用する！ ---
    var cpuDebuff = cpuHand.find(function (c) {
      return (c.type === 'item' || c.type === 'jockey') &&
        c.effectType === 'guard_bonus' && (c.effectValue || 0) < 0;
    });
    if (cpuDebuff) {
      var cdIdx = cpuHand.findIndex(function (c) { return c.id === cpuDebuff.id; });
      if (cdIdx >= 0) cpuHand.splice(cdIdx, 1);
      opponentHandCount = cpuHand.length;
      updateOpponentHandDisplay();

      showOpponentBubble('アイテム「' + cpuDebuff.name + '」発動！');
      setNarrator(iconImg('bolt', 'img-icon-inline') + '相手が手札からアイテム「<b>' + cpuDebuff.name + '</b>」を使用！（効果: あなたのモンスターのブロック値 ' + cpuDebuff.effectValue + '）');
      showToast('相手が【' + cpuDebuff.name + '】を発動！ あなたのブロック値 ' + cpuDebuff.effectValue, 'info', 2200);

      var oppFarmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
      var oppFarmRect = oppFarmZone ? oppFarmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
      await flyCpuCard(cpuDebuff, oppFarmRect, 0.75);
      stashCpuItem(cpuDebuff);
      renderOppFarm();

      myGuard = Math.max(0, myGuard + cpuDebuff.effectValue);
      await sleep(600);
    }

    if (cpuHorseCard && cpuHorseCard.ability === 'flight' && myGuard > 0) {
      myGuard = Math.max(0, myGuard - ABILITY_FLIGHT_PIERCE);
      guardAbilityNote += (guardAbilityNote ? ' / ' : '') + '相手の飛行：ブロック-' + ABILITY_FLIGHT_PIERCE;
      showToast('相手の【' + cpuHorseCard.name + '】の飛行！ あなたのブロック値 -' + ABILITY_FLIGHT_PIERCE, 'info', 2200);
    }
    guardValue = myGuard;
    var cpuRun = cpuRunValue;
    var actualDraw = Math.max(0, cpuRun - myGuard);
    var isFullyDefended = (actualDraw === 0);

    var calcSubHtml =
      '<div class="guard-calc-formula">' +
      '<span class="guard-calc-pill pill-run">相手のバトル数 <b>' + cpuRun + '</b></span>' +
      '<span class="guard-calc-op">−</span>' +
      '<span class="guard-calc-pill pill-guard">自分のブロック数 <b>' + myGuard + '</b>' +
      ((currentItemBonus || guardAbilityNote) ? ' (' + (guardAbilityNote || 'アイテム補正含む') + ')' : '') + '</span>' +
      '<span class="guard-calc-op">＝</span>' +
      (isFullyDefended ?
        '<span class="guard-calc-pill pill-result-win">完全防御 (0)</span>' :
        '<span class="guard-calc-pill pill-result-lose">受けるダメージ <b>' + actualDraw + '</b></span>'
      ) +
      '</div>';

    var guardTitle = isFullyDefended ?
      '自分がブロック！ バトルを完全に防いだ！' :
      ('自分がブロック！ ダメージを' + myGuard + '減らした！');

    setNarrator(iconImg('shield', 'img-icon-inline') + '<b>【' + card.name + '】でブロック！</b> 相手のバトル数 <b>' + cpuRun + '</b> − 自分のブロック数 <b>' + myGuard + '</b> ＝ ' + (isFullyDefended ? '相手のバトルを完全に阻止！' : '受けるダメージは <b>' + actualDraw + '</b> に減少。'));
    showBanner(guardTitle, 3200, card, calcSubHtml).then(function () {
      executeCpuDamage(cpuRunValue - myGuard);
    });
  }

  function executeCpuDamage(damage) {
    var dmg = Math.max(0, damage);
    if (dmg <= 0) {
      var horseName = cpuHorseCard ? cpuHorseCard.name : 'モンスター';
      setNarrator(iconImg('shield', 'img-icon-inline') + 'ブロック値 <b>' + guardValue + '</b> で相手のバトル（バトル値 <b>' + cpuRunValue + '</b>）を完全に防いだ！ 相手の「<b>' + horseName + '</b>」は墓地へ送られます。' + penaltyNote(cpuHorseCard, 'opp'));
      showOpponentBubble('防がれたか…！');
      var pHorse = Promise.resolve();
      if (cpuHorseCard) {
        var oppFieldEl = document.querySelector('#field-body-opp .field-mini') || $('field-body-opp');
        var farmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
        var farmRect = farmZone ? farmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
        if (oppFieldEl) {
          pHorse = flyGhost(oppFieldEl, farmRect, 0.9).then(function () {
            oppFarm.push(cpuHorseCard);
            payGraveyardHp(cpuHorseCard, 'opp');
            cpuClearActive();
            renderAll();
          });
        } else {
          oppFarm.push(cpuHorseCard);
          payGraveyardHp(cpuHorseCard, 'opp');
          cpuClearActive();
          renderAll();
        }
      }
      pHorse.then(function () {
        sleep(800).then(function () {
          showTurnChange('あなたのターン').then(function () {
            startPlayerTurn();
          });
        });
      });
      return;
    }

    var cpuReason = (guardValue > 0) ?
      ('バトル <b>' + cpuRunValue + '</b> − ブロック <b>' + guardValue + '</b> ＝ ダメージ <b>' + dmg + '</b>') :
      ('バトル数が <b>' + dmg + '</b>（ブロックなし）');
    setNarrator('相手（CPU）はバトルに成功しました。' + cpuReason + ' だから、あなたのHPが <b>' + dmg + '</b> 減ります。バトルしたモンスターはフィールドに残ります。');
    showOpponentBubble('バトル成功！');

    var horse = cpuHorseCard || griffon();
    var horseNm = (horse && horse.name) ? horse.name : 'モンスター';
    showBanner('バトル成功！', 2600, horse, '相手（CPU）はバトルに成功しました<br><b>' + horseNm + 'のダメージ ' + dmg + '</b>').then(function () {
      var cab = cpuHorseCard ? cpuHorseCard.ability : null;
      if (cab === 'breath') showToast('相手の【' + horseNm + '】のブレス！ 追加で' + ABILITY_BREATH_DAMAGE + 'ダメージ', 'info', 2400);
      damagePlayer(dmg + (cab === 'breath' ? ABILITY_BREATH_DAMAGE : 0));
      if (cab === 'heal') {
        showToast('相手の【' + horseNm + '】の癒やし！ 相手のHPを' + ABILITY_HEAL_AMOUNT + '回復', 'info', 2400);
        healOpp(ABILITY_HEAL_AMOUNT);
      }
      if (cab === 'scholar' && cpuCurrentLane()) {
        showToast('相手の【' + horseNm + '】の知略！ 相手がカードを1枚引いた', 'info', 2400);
        cpuDrawOneCard();
        updateOpponentHandDisplay();
        renderOpponentDeck();
      }
      return sleep(1300);
    }).then(function () {
      if (victoryShown) return;
      setNarrator(iconImg('brain', 'img-icon-inline') + '相手のターン終了！ あなたのHPは <b>' + playerHP + '</b> になりました。バトルした「<b>' + horseNm + '</b>」はフィールドに残ります。あなたの番です。');
      return sleep(700).then(function () {
        return showTurnChange('あなたのターン').then(function () {
          startPlayerTurn();
        });
      });
    });
  }

  /* ===================== バトル実行（相手ブロック付き） ===================== */
  function executeRun() {
    if (!selectedHorse && field) selectedHorse = field;
    if (!selectedHorse || isCpuTurn) return;
    var totalRun = effectiveRun(selectedHorse, runBonus);
    var horseInPlay = selectedHorse;
    var modifierText = runModifiers(selectedHorse).map(function (mod) { return mod.label; }).join(' / ') || '適性補正なし';

    setNarrator('<b>' + horseInPlay.name + '</b> でバトル！ 基礎バトル ' + horseInPlay.run + '、' + modifierText + (runBonus ? '、アイテム +' + runBonus : '') + ' → 実効バトル <b>' + totalRun + '</b>。<br><span class="banner-tap-hint narrator-tap-hint">画面をタップ／クリックして次へ進む</span>');

    /* STEP 3: 相手が考える → STEP 4: バトル成功/失敗の結果表示 */
    function afterField() {
      if (!isCpuTurn) {
        hideToast();
        var thinkingPopup = $('opponent-thinking-popup');
        if (thinkingPopup) {
          var titleEl = thinkingPopup.querySelector('.popup-title');
          var descEl = thinkingPopup.querySelector('.popup-desc');
          if (titleEl) titleEl.innerHTML = iconImg('shield', 'img-icon-inline') + 'ブロック確認';
          if (descEl) descEl.innerHTML = '相手プレイヤーがブロックをするか考えています…';
          thinkingPopup.style.display = 'flex';
        }
        setNarrator('相手プレイヤーがブロックをするか考えています…（1.5秒）');
        return sleep(1500).then(function () {
          if (thinkingPopup) thinkingPopup.style.display = 'none';

          // 相手の手札に、現在の射程適性に合うモンスターカードがあるか確認
          var distKey = raceDistanceKey(race.distance);
          var guardHorses = cpuHand.filter(function (c) {
            return c.type === 'horse' && (c.dist || '').indexOf(distKey) >= 0;
          }).concat((ADVANCED ? cpuSlots : []).filter(function (c) {
            return c && c.type === 'horse' && (c.dist || '').indexOf(distKey) >= 0;
          }));

          // 相手がブロックを2回連続でしたら、次はブロックを選択しない（3回連続ブロック防止）
          var canConsecutiveGuard = (cpuConsecutiveGuardCount < 2);
          var wasUnblockable = unblockableNext;
          unblockableNext = false; // 必中の矢は1回のバトルで消費
          // 相手のHPが12以下になったら、ガードできるモンスターが手札にあれば必ずガードする（連続ブロック制限も無視）
          var cpuLowHp = oppHP <= CPU_MUST_GUARD_HP;
          var shouldGuard = !wasUnblockable && guardHorses.length > 0 && (cpuLowHp || (canConsecutiveGuard && Math.random() < 0.33));
          if (wasUnblockable) renderFieldStatus();

          if (!shouldGuard) {
            cpuConsecutiveGuardCount = 0; // ブロックしなかった場合は連続カウントをリセット
            showOpponentBubble(wasUnblockable ? 'ブロックできない！' : 'ブロックしません', 2500);
            setNarrator(wasUnblockable ? '「必中の矢」の効果で、相手はブロックできません！' : '相手プレイヤーはブロックを選択しませんでした。');

            var noticePromise = Promise.resolve();
            if (thinkingPopup) {
              var titleEl = thinkingPopup.querySelector('.popup-title');
              var descEl = thinkingPopup.querySelector('.popup-desc');
              if (titleEl) titleEl.innerHTML = iconImg('shield', 'img-icon-inline') + 'ブロック確認';
              if (descEl) {
                descEl.innerHTML = '<b class="popup-highlight-title">' + (wasUnblockable ? '必中の矢！ 相手はブロックできません' : '相手プレイヤーはブロックを選択しませんでした') + '</b><span class="banner-tap-hint">画面をタップ／クリックして次へ進む</span>';
              }
              thinkingPopup.style.display = 'flex';
              noticePromise = new Promise(function (resolve) {
                var done = false;
                var timer = null;
                function finish() {
                  if (done) return;
                  done = true;
                  if (timer) clearTimeout(timer);
                  thinkingPopup.removeEventListener('click', finish);
                  thinkingPopup.style.display = 'none';
                  resolve();
                }
                thinkingPopup.addEventListener('click', finish);
                timer = setTimeout(finish, 2200);
              });
            }

            return noticePromise.then(function () {
              if (totalRun <= 0) {
                return showBanner('バトル失敗').then(function () {
                  setNarrator(iconImg('cross', 'img-icon-inline') + '実効バトル値 ' + totalRun + ' はブロック値 0 を上回れず、バトル失敗。');
                  return sendHorseToFarmAndReset();
                });
              }
              return showBanner('バトル成功！', 3200, horseInPlay, 'バトルに成功しました<br>' + horseInPlay.name + 'のバトル数 ' + totalRun).then(function () {
                setNarrator('相手はブロックをしませんでした。バトル成功です！');
                return continueRunLogic(totalRun, false, 0);
              });
            });
          } else {
            cpuConsecutiveGuardCount++; // ブロック成立で連続カウントを加算
            // ブロック値の高いモンスター、またはバトル値が控えめなモンスターを優先してブロックに使用
            guardHorses.sort(function (a, b) { return (b.guard || 0) - (a.guard || 0); });
            var guardHorse = guardHorses[0];

            // 相手の手札から実際に消費
            var ghIdx = cpuHand.findIndex(function (c) { return c.id === guardHorse.id; });
            if (ghIdx >= 0) cpuHand.splice(ghIdx, 1);
            var ghSlot = cpuSlots.findIndex(function (c) { return c && c.id === guardHorse.id; });
            if (ghSlot >= 0) { cpuSlots[ghSlot] = null; if (cpuHorseCard && cpuHorseCard.id === guardHorse.id) cpuHorseCard = null; }
            opponentHandCount = cpuHand.length;
            updateOpponentHandDisplay();

            // 相手（CPU）も手札にブロック強化アイテム（疾風の女剣士など）があれば使用する！
            var cpuGuardBuff = cpuHand.find(function (c) {
              return (c.type === 'item' || c.type === 'jockey') &&
                (c.effectType === 'elite_jockey' || (c.guardBonus && c.guardBonus > 0));
            });
            var cpuBuffPromise = Promise.resolve();
            if (cpuGuardBuff) {
              var cgbIdx = cpuHand.findIndex(function (c) { return c.id === cpuGuardBuff.id; });
              if (cgbIdx >= 0) cpuHand.splice(cgbIdx, 1);
              opponentHandCount = cpuHand.length;
              updateOpponentHandDisplay();

              var buffVal = cpuGuardBuff.guardBonus || 1;
              cpuItemGuardBonus += buffVal;

              showOpponentBubble('「' + cpuGuardBuff.name + '」でブロック強化！');
              setNarrator(iconImg('bolt', 'img-icon-inline') + '相手が手札からアイテム「<b>' + cpuGuardBuff.name + '</b>」を使用！ ブロック値 <b>+' + buffVal + '</b>！');
              showToast('相手が【' + cpuGuardBuff.name + '】でブロック値 +' + buffVal + '！', 'info', 2200);

              var farmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
              var farmRect = farmZone ? farmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
              cpuBuffPromise = flyCpuCard(cpuGuardBuff, farmRect, 0.75).then(function () {
                stashCpuItem(cpuGuardBuff);
                renderOppFarm();
                return sleep(500);
              });
            }

            return cpuBuffPromise.then(function () {
              showOpponentBubble('「' + guardHorse.name + '」でブロック！');

              // 相手手札からフィールドへブロックモンスターが飛ぶ演出
              var oppFieldEl = $('field-body-opp') || $('zone-field');
              var fieldRect = oppFieldEl ? oppFieldEl.getBoundingClientRect() : { left: 240, top: 140, width: 70, height: 100 };
              return flyCpuCard(guardHorse, fieldRect, 0.85).then(function () {
                fieldGuard = guardHorse;
                renderField();
                var currentGuardVal = (guardHorse.guard || 0) + cpuItemGuardBonus + (guardHorse.ability === 'fortress' ? ABILITY_FORTRESS_BLOCK : 0);
                if (guardHorse.ability === 'fortress') showToast('相手の【' + guardHorse.name + '】の堅牢！ ブロック値 +' + ABILITY_FORTRESS_BLOCK, 'info', 2200);
                cpuItemGuardBonus = 0;

                // 相手のブロックに対し、プレイヤーが相手のブロック値を減らすアイテム（魔導師の蒼晶杖など）を使えるようにする
                var debuffCards = opponentGuardDebuffCards();
                var debuffPromise = debuffCards.length > 0 ?
                  promptOpponentGuardDebuff(guardHorse, currentGuardVal, totalRun, debuffCards) :
                  Promise.resolve(currentGuardVal);

                return debuffPromise.then(function (afterDebuffGuardVal) {
                  // 相手のブロック宣言を受けて、手札にバトル数を増減できるアイテムがあれば使えるようにする
                  return promptRunBoostAfterGuard(horseInPlay, guardHorse, afterDebuffGuardVal, totalRun).then(function (boostedRun) {
                    totalRun = boostedRun;
                    return afterDebuffGuardVal;
                  });
                }).then(function (finalGuardVal) {
                  var guardVal = finalGuardVal;
                  if (horseInPlay && horseInPlay.ability === 'flight' && guardVal > 0) {
                    guardVal = Math.max(0, guardVal - ABILITY_FLIGHT_PIERCE);
                    showToast('【' + horseInPlay.name + '】の飛行！ 相手のブロック値 -' + ABILITY_FLIGHT_PIERCE, 'info', 2200);
                  }
                  var isBreached = (totalRun > guardVal);
                  var runDistance = isBreached ? (totalRun - guardVal) : 0;

                  // 「自分のバトル数 − 相手のブロック数」を視覚的に明示する計算式パネル
                  var calcSubHtml =
                    '<div class="guard-calc-formula">' +
                    '<span class="guard-calc-pill pill-run">自分のバトル数 <b>' + totalRun + '</b></span>' +
                    '<span class="guard-calc-op">−</span>' +
                    '<span class="guard-calc-pill pill-guard">相手のブロック数 <b>' + guardVal + '</b></span>' +
                    '<span class="guard-calc-op">＝</span>' +
                    (isBreached ?
                      '<span class="guard-calc-pill pill-result-win">バトル <b>' + runDistance + '</b></span>' :
                      '<span class="guard-calc-pill pill-result-lose">防がれた (0)</span>'
                    ) +
                    '</div>';

                  var bannerTitle = (isBreached ? '相手のブロックを突破！' : '相手がブロック！') +
                    '<br><span style="white-space:nowrap;">' + guardHorse.name + ' / ブロック ' + guardVal + '</span>';

                  return showBanner(bannerTitle, 3500, guardHorse, calcSubHtml).then(function () {
                    if (!isBreached) {
                      setNarrator(iconImg('cross', 'img-icon-inline') + '<b>バトル失敗。</b> 自分のバトル数 <b>' + totalRun + '</b> − 相手のブロック数 <b>' + guardVal + '</b> ≦ 0 のため防がれました。バトルした<b>【' + horseInPlay.name + '】</b>は墓地へ送られます。' + penaltyNote(horseInPlay, 'player'));
                      return sendHorseToFarmAndReset();
                    } else {
                      setNarrator(iconImg('shield', 'img-icon-inline') + '<b>ブロック突破！</b> 自分のバトル数 <b>' + totalRun + '</b> − 相手のブロック数 <b>' + guardVal + '</b> ＝ <b>実効バトル ' + runDistance + '</b>。ブロックを突破しました！');
                      return sleep(900).then(function () { return continueRunLogic(runDistance, true, guardVal); });
                    }
                  });
                });
              });
            });
          }
        });
      }
      return continueRunLogic(totalRun, false, 0);
    }

    /* STEP 5: 成功時：バトル数ぶん相手プレイヤーのHPを減らす */
    function continueRunLogic(finalRun, usedGuard, usedGuardVal) {
      var damage = finalRun;
      var winAb = horseInPlay ? horseInPlay.ability : null;
      var bonusDamage = (winAb === 'breath') ? ABILITY_BREATH_DAMAGE : 0;
      var healAmount = (winAb === 'heal') ? ABILITY_HEAL_AMOUNT : 0;
      var venomCount = (winAb === 'venom') ? ABILITY_VENOM_DISCARD : 0;
      var scholarDraw = (winAb === 'scholar') ? 1 : 0;
      var abilityHtml = scholarDraw ? ('<br><b>知略！</b> カードを <b>' + scholarDraw + '</b> 枚引きます。') : venomCount ? ('<br><b>猛毒！</b> さらに相手の手札を <b>' + venomCount + '</b> 枚、ランダムに墓地へ捨てさせます。') : bonusDamage ? ('<br><b>ブレス！</b> さらに相手のHPを <b>' + bonusDamage + '</b> 減らします。') : (healAmount ? ('<br><b>癒やし！</b> あなたのHPを <b>' + healAmount + '</b> 回復します。') : '');
      if (damage <= 0) {
        setNarrator('バトル値が0になったため、相手にダメージを与えられませんでした。');
        return sendHorseToFarmAndReset();
      }

      var reason = usedGuard ?
        ('実効バトル <b>' + totalRun + '</b> − ブロック <b>' + usedGuardVal + '</b> ＝ ダメージ <b>' + finalRun + '</b>') :
        ('<b>' + (horseInPlay ? horseInPlay.name : 'モンスター') + '</b>のバトル数が <b>' + finalRun + '</b>（基礎 ' + (horseInPlay ? horseInPlay.run : '') + (modifierText ? '、' + modifierText : '') + (runBonus ? '、アイテム +' + runBonus : '') + '）');

      setNarrator(reason + ' だから、相手プレイヤーのHPを <b>' + damage + '</b> 減らします。バトルしたモンスターはフィールドに残ります。');
      showToast('バトル成功！ 相手に ' + damage + ' ダメージ', 'info', 3000);

      var noticeTitle = usedGuard ? 'ダメージ（ブロック突破）' : 'ダメージ';
      var noticeDesc = '';
      if (usedGuard) {
        noticeDesc =
          '<div class="popup-guard-calc-box">' +
          '<div class="calc-explain-lead">相手のブロック（<b>' + usedGuardVal + '</b>）を突破しました！</div>' +
          '<div class="guard-calc-formula">' +
          '<span class="guard-calc-pill pill-run">自分のバトル数 <b>' + totalRun + '</b></span>' +
          '<span class="guard-calc-op">−</span>' +
          '<span class="guard-calc-pill pill-guard">相手のブロック数 <b>' + usedGuardVal + '</b></span>' +
          '<span class="guard-calc-op">＝</span>' +
          '<span class="guard-calc-pill pill-result-win">ダメージ <b>' + damage + '</b></span>' +
          '</div>' +
          '</div>' +
          'バトル数からブロック数を引いた差分（<b>' + damage + '</b>）だけ、相手プレイヤーのHPを減らします。';
      } else {
        noticeDesc = 'バトル数分（<b>' + damage + '</b>）、相手プレイヤーのHPを減らします。';
      }
      noticeDesc += abilityHtml;

      return showNoticePopup(
        noticeTitle,
        noticeDesc,
        '相手にダメージ（' + damage + '）'
      ).then(function () {
        damageOpp(damage + bonusDamage);
        if (healAmount) healPlayer(healAmount);
        if (scholarDraw && currentLane()) {
          hand.push(getNextPlayerDrawCard());
          drawOneFromDeck();
          if (window.SoundFX && typeof SoundFX.cardSlide === 'function') SoundFX.cardSlide();
        }
        if (venomCount) cpuDiscardRandom(venomCount, horseInPlay ? horseInPlay.name : 'モンスター');
        return sleep(900).then(function () {
          finishRun(finalRun, usedGuard, usedGuardVal);
        });
      });
    }

    function finishRun(finalRun, usedGuard, usedGuardVal) {
      var horseName = (field && field.name) ? field.name : ((horseInPlay && horseInPlay.name) ? horseInPlay.name : 'モンスター');
      var msg = '<b>バトル成功！</b> 相手に ' + finalRun + ' ダメージ（相手のHP: ' + oppHP + '）。バトルした<b>【' + horseName + '】</b>はフィールドに残ります。';
      var fab = horseInPlay ? horseInPlay.ability : null;
      if (fab === 'breath') msg += ' ブレスで追加' + ABILITY_BREATH_DAMAGE + 'ダメージ！';
      if (fab === 'venom') msg += ' 猛毒で相手の手札を捨てさせた！';
      if (fab === 'heal') msg += ' 癒やしでHPを' + ABILITY_HEAL_AMOUNT + '回復！';
      if (fab === 'scholar') msg += ' 知略でカードを1枚引いた！';
      if (usedGuard) msg += ' <span style="font-size:12px;color:var(--rail-dim)">（相手ブロック' + usedGuardVal + 'を突破）</span>';
      setNarrator(msg);
      keepHorseOnFieldAndReset();
    }

    /* バトル成功時：バトルしたモンスターはフィールドに残し、相手のブロックモンスターのみ相手墓地へ送る */
    function keepHorseOnFieldAndReset() {
      var pG = Promise.resolve();
      if (fieldGuard) {
        var oppFarmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
        var oppFarmRect = oppFarmZone ? oppFarmZone.getBoundingClientRect() : { left: 350, top: 200, width: 80, height: 110 };
        var guardEl = document.querySelector('#field-guard-stage .field-mini') || document.querySelector('#field-body-opp .field-mini') || document.querySelector('.field-guard-card');
        pG = (guardEl) ? flyGhost(guardEl, oppFarmRect) : Promise.resolve();
      }
      return pG.then(function () {
        if (fieldGuard) { oppFarm.push(fieldGuard); fieldGuard = null; }
        phase = 'idle'; selectedHorse = null; selectedForces = []; runBonus = 0; canDraw = false;
        renderAll();
        checkVictory();
        if (!victoryShown) {
          if (interactionMode === 'freeplay') {
            return sleep(1200).then(function () {
              if (!victoryShown && !isCpuTurn) {
                endTurn();
              }
            });
          } else {
            checkHintsAvailable();
          }
        }
      });
    }

    /* ブロック等でバトル失敗時：バトルしたモンスターを墓地へ送る */
    function sendHorseToFarmAndReset() {
      var farmRect = $('zone-farm').getBoundingClientRect();
      var fieldEl = document.querySelector('#field-body .field-slot[data-slot="' + activeSlot + '"] .field-mini') || document.querySelector('#field-body .field-mini');
      var p = (field && fieldEl) ? flyGhost(fieldEl, farmRect) : Promise.resolve();
      if (fieldGuard) {
        var oppFarmZone = $('opp-farm-pile') || $('zone-opp-farm') || $('zone-farm');
        var oppFarmRect = oppFarmZone ? oppFarmZone.getBoundingClientRect() : farmRect;
        var guardEl = document.querySelector('#field-guard-stage .field-mini') || document.querySelector('#field-body-opp .field-mini') || document.querySelector('.field-guard-card');
        var pG = (guardEl) ? flyGhost(guardEl, oppFarmRect) : Promise.resolve();
        p = Promise.all([p, pG]);
      }
      return p.then(function () {
        if (field) { farm.push(field); payGraveyardHp(field, 'player'); clearActiveSlot(); }
        if (fieldGuard) { oppFarm.push(fieldGuard); fieldGuard = null; }
        phase = 'idle'; selectedHorse = null; selectedForces = []; runBonus = 0; canDraw = false;
        renderAll();
        checkVictory();
        if (!victoryShown) {
          if (interactionMode === 'freeplay') {
            // バトルが完了したら結果メッセージの表示後に自動で相手のターンへ移行
            return sleep(1200).then(function () {
              if (!victoryShown && !isCpuTurn) {
                endTurn();
              }
            });
          } else {
            checkHintsAvailable();
          }
        }
      });
    }

    function proceedToRunSequence() {
      if (!isCpuTurn && runSupportCards().length > 0) {
        pendingAfterField = function () {
          totalRun = effectiveRun(horseInPlay, runBonus);
          afterField();
        };
        offerRunSupport();
      } else {
        afterField();
      }
    }

    // モンスターカードを拡大表示し、ユーザーが画面をタップまたはクリックするまで待機
    var horseDetailText = CardCloseup.formatCardDetail ? CardCloseup.formatCardDetail(horseInPlay) : '';
    CardCloseup.show(horseInPlay, {
      label: 'バトルカード確認',
      toast: horseDetailText + '<div class="closeup-tap-wrap"><span class="banner-tap-hint">画面をタップ／クリックして次へ進む</span></div>'
    }).then(function () {
      proceedToRunSequence();
    });
  }

  /* ===================== アイテム効果の適用 ===================== */
  // カードごとの effectType に応じて処理を分岐する。
  // 新しい効果タイプを追加する場合はここに case を増やすだけでよい。
  function applyItemEffect(card) {
    var isFreeplay = (interactionMode === 'freeplay');
    var itemDetail = CardCloseup.formatCardDetail ? CardCloseup.formatCardDetail(card) : (card.name || '');
    var toastHtml = itemDetail + (isFreeplay ? '<div class="closeup-tap-wrap"><span class="banner-tap-hint">画面をタップ／クリックして次へ進む</span></div>' : '');
    CardCloseup.show(card, {
      label: (card.type === 'jockey' ? '英雄' : 'アイテム') + '発動！',
      toast: toastHtml,
      autoHideMs: isFreeplay ? null : 1200
    });
    var msg = 'アイテム「' + card.name + '」を使った！';
    switch (card.effectType) {
      case 'run_bonus':
        runBonus += card.effectValue;
        msg += ' 自分のモンスターのバトル数 +' + card.effectValue;
        break;
      case 'guard_bonus':
        itemGuardBonus += card.effectValue;
        msg += ' ブロック +' + card.effectValue + '（次にブロックする時に加算されます）';
        break;
      case 'elite_jockey':
        runBonus += 1;
        itemGuardBonus += 1;
        msg += ' 自分のモンスターのバトル数 +1、ブロック +1！';
        break;
      case 'weather_up':
        msg += improveFieldWeather();
        break;
      case 'direct_damage':
        damageOpp(card.effectValue);
        msg += ' 相手に' + card.effectValue + 'ダメージ！（相手のHP: ' + oppHP + '）';
        break;
      case 'heal_self':
        healPlayer(card.effectValue);
        msg += ' 自分のHPを' + card.effectValue + '回復！（HP: ' + playerHP + '）';
        break;
      case 'unblockable':
        unblockableNext = true;
        renderFieldStatus();
        msg += ' 次の自分のバトルは、相手にブロックされません！';
        break;
      case 'free_attack':
        freeAttackTurn = true;
        renderFieldStatus();
        msg += ADVANCED ? ' このターン中、モンスターを場に出すのに必要なエナジーが0枚になります！' : ' このターン中、バトルに必要なエナジーが0枚になります！';
        break;
      case 'trap_battle':
        trapPenalty = Math.max(trapPenalty, card.effectValue);
        renderFieldStatus();
        msg += ADVANCED
          ? ' お助けカード置き場に<b>地雷</b>をセットしました！ 次に相手のモンスターがバトルしてきたとき、攻撃してきたモンスターを<b>破壊</b>します。'
          : ' 地雷をしかけた！ 次に相手がバトルしたとき、相手のバトル数が-' + card.effectValue + 'されます。';
        break;
      case 'farm_recovery':
        var recoveredForce = null;
        var recoveredHorse = null;
        for (var fi = 0; fi < farm.length; fi++) {
          if (!recoveredForce && farm[fi].type === 'force') {
            recoveredForce = farm.splice(fi, 1)[0];
            fi--;
            continue;
          }
          if (!recoveredHorse && farm[fi].type === 'horse') {
            recoveredHorse = farm.splice(fi, 1)[0];
            fi--;
            continue;
          }
        }
        var recNames = [];
        if (recoveredForce) { hand.push(recoveredForce); recNames.push(recoveredForce.name); }
        if (recoveredHorse) { hand.push(recoveredHorse); recNames.push(recoveredHorse.name); }
        if (recNames.length > 0) {
          msg += ' 墓地から【' + recNames.join('・') + '】を手札に戻した！';
        } else {
          msg += ' 墓地に対象のカードがありませんでした。';
        }
        break;
      case 'draw':
        var drawn = 0;
        for (var i = 0; i < card.effectValue; i++) {
          if (!currentLane()) break;
          hand.push(getNextPlayerDrawCard());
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
    setNarrator(msg);
  }

  function onHandCardClick(id) {
    var card = hand.filter(function (c) { return c.id === id; })[0];
    if (!card) return;
    var el = cardElById(id);
    Haptics.select();

    // チュートリアル中等の waitSelect モード処理（interactionModeが明示的に 'select-force' / 'select-horse' / 'select-any' の場合）
    if (interactionMode && interactionMode !== 'freeplay' && interactionMode !== 'draw') {
      if (interactionMode === 'select-force' && card.type !== 'force') { shakeCard(id); return; }
      if (interactionMode === 'select-horse' && card.type !== 'horse') { shakeCard(id); return; }

      var toField2 = (interactionMode === 'select-horse');
      var destId2 = toField2 ? 'zone-field' : 'zone-farm';
      var destEl2 = $(destId2);
      var destRect2 = destEl2 ? destEl2.getBoundingClientRect() : null;

      hand = hand.filter(function (c) { return c.id !== id; });
      if (toField2) {
        var tIdx2 = firstFreeSlot(fieldSlots);
        if (tIdx2 < 0) { tIdx2 = activeSlot; if (fieldSlots[tIdx2]) farm.push(fieldSlots[tIdx2]); }
        placeInSlot(card, tIdx2);
      } else {
        farm.push(card);
      }
      selectionCount++;

      if (el && destRect2) {
        el.style.pointerEvents = 'none';
        el.classList.add('selected');
        flyGhost(el, destRect2);
      }

      renderAll();
      Haptics.place();

      if (selectionCount >= selectionNeeded) {
        var resolve = actionResolve;
        interactionMode = null;
        actionResolve = null;
        setTimeout(function () { if (resolve) resolve(); }, 150);
      }
      return;
    }

    if (interactionMode === 'draw') return;

    if (phase === 'guard_select') {
      if (card.type === 'horse') {
        selectGuard(card);
      } else if ((card.type === 'item' || card.type === 'jockey') &&
        (card.effectType === 'guard_bonus' || card.effectType === 'elite_jockey' || (card.guardBonus != null && card.guardBonus !== 0))) {
        playGuardItemDirectly(card);
      } else {
        shakeCard(id);
        setNarrator(iconImg('shield', 'img-icon-inline') + 'ブロックには<b>モンスターカード</b>、または<b>ブロック値を増減できるアイテム</b>を選んでください。');
      }
      return;
    }

    if (isCpuTurn) return;

    // --- プレイヤー通常操作フェーズ（phase基準で確実に判定） ---
    if (phase === 'discard_select') {
      var farmElD = $('zone-farm');
      var farmRectD = farmElD ? farmElD.getBoundingClientRect() : null;
      if (el && farmRectD) {
        el.style.pointerEvents = 'none';
        el.classList.add('selected');
        flyGhost(el, farmRectD);
      }
      hand = hand.filter(function (c) { return c.id !== id; });
      farm.push(card);
      renderAll();
      selectionCount++;
      var remaining = selectionNeeded - selectionCount;
      if (remaining > 0) {
        setNarrator('手札が上限（' + HAND_LIMIT + '枚）を超えています。墓地に送るカードを選んでください。（残り <b>' + remaining + '枚</b>）');
      } else {
        phase = 'idle';
        var fn = pendingFinishRun;
        pendingFinishRun = null;
        if (fn) fn();
      }
      return;
    }

    if (phase === 'summon_cost') {
      if (card.type !== 'force') {
        shakeCard(id);
        showToast('捨てるエナジーカードを選んでください');
        return;
      }
      hand = hand.filter(function (c) { return c.id !== card.id; });
      farm.push(card);
      summonCostLeft--;
      var farmElS = $('zone-farm');
      var farmRectS = farmElS ? farmElS.getBoundingClientRect() : null;
      if (el && farmRectS) {
        el.style.pointerEvents = 'none';
        el.classList.add('selected');
        flyGhost(el, farmRectS);
      }
      var monNameS = (summonCostMon && summonCostMon.name) ? summonCostMon.name : 'モンスター';
      if (summonCostLeft <= 0) {
        phase = 'idle';
        summonCostMon = null;
        renderAll();
        Haptics.place();
        if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
        showToast('【' + monNameS + '】を召喚しました！', 1500);
        setNarrator('エナジーを捨てて、<b>' + monNameS + '</b>を召喚しました！ 場にいる間は、エナジーなしでバトルできます。');
      } else {
        renderAll();
        Haptics.place();
        if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
        showToast('あと ' + summonCostLeft + ' 枚エナジーカードを捨ててください');
        setNarrator('<b>' + monNameS + '</b>の召喚コストとして、エナジーカードを捨ててください。（残り <b>' + summonCostLeft + '</b> 枚）');
      }
      updateCommandButtons();
      return;
    }

    if (phase === 'select_horse') {
      if (card.type !== 'horse') { shakeCard(id); return; }
      if (ADVANCED) {
        showToast('モンスターの召喚は、コマンドの「召喚」から行います。場のモンスターをタップしてバトルしてください');
        Haptics.warn();
        shakeCard(id);
        return;
      }
      if (ADVANCED && placedThisTurn) {
        showToast('モンスターを場に出せるのは1ターンに1体までです。場のモンスターをタップしてバトルしてください');
        Haptics.warn();
        shakeCard(id);
        return;
      }
      if (pickPlaceSlot() < 0) {
        showToast('場がいっぱいです。場のモンスターをタップしてバトルするか、先に「場に出す」で入れ替えてください');
        Haptics.warn();
        shakeCard(id);
        return;
      }
      var cost = effectiveCost(card);
      var forces = hand.filter(function (c) { return c.type === 'force'; });
      if (forces.length < cost) {
        showToast('エナジーカードが不足しています（必要: ' + cost + '枚）');
        setNarrator(iconImg('warning', 'img-icon-inline') + 'コストとなる<b>エナジーカードが不足しています</b>（必要: ' + cost + '枚 / 手札: ' + forces.length + '枚）');
        Haptics.warn();
        shakeCard(id);
        return;
      }

      selectedHorse = card;
      selectedForces = [];

      var targetSlotH = pickPlaceSlot();
      var oldFieldHorse = fieldSlots[targetSlotH] || null; // 通常ルール（1枠）：いまの場のモンスターは墓地へ。アドバンスは空き枠に出す
      var farmElH = $('zone-farm');
      var fieldElH = document.querySelector('#field-body .field-slot[data-slot="' + targetSlotH + '"]') || $('zone-field');
      var farmRect = farmElH ? farmElH.getBoundingClientRect() : null;
      var fieldRect = fieldElH ? fieldElH.getBoundingClientRect() : null;

      // もしすでに場にモンスターがいた場合、前のモンスターを墓地へ送る
      if (oldFieldHorse) {
        var oldFieldEl = document.querySelector('#field-body .field-mini');
        if (oldFieldEl && farmRect) flyGhost(oldFieldEl, farmRect, 0.8);
        farm.push(oldFieldHorse);
      }

      // モンスターカードを手札からフィールドへ即座に移動
      hand = hand.filter(function (c) { return c.id !== card.id; });
      placeInSlot(card, targetSlotH);
      placedThisTurn = true;
      fieldGuard = null;
      phase = 'select_force';

      if (el && fieldRect) {
        el.style.pointerEvents = 'none';
        el.classList.add('selected');
        flyGhost(el, fieldRect);
      }

      renderAll();
      Haptics.place();
      if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();
      if (proceedIfFreeCost(card)) return;
      var horseName = card.name || 'モンスターカード';
      var swapNote = oldFieldHorse ? ('（場にいた「<b>' + oldFieldHorse.name + '</b>」を墓地に送りました）<br>') : '';
      setNarrator(swapNote + '<b>' + horseName + '</b>をフィールドに出しました！ バトルのコストとして手札から<b>エナジーカードを' + cost + '枚</b>選んで墓地に送ってください。（残り ' + cost + ' 枚）');
      showToast('【' + horseName + '】を出しました！ エナジーカードを' + cost + '枚選んでください');
      return;
    }

    if (phase === 'select_force') {
      if (card.type !== 'force') {
        shakeCard(id);
        showToast('エナジーカードを選んでください');
        return;
      }
      if (selectedForces.some(function (c) { return c.id === card.id; })) return;

      var currentRunHorse = selectedHorse || field;
      var cost = currentRunHorse ? effectiveCost(currentRunHorse) : 2;

      selectedForces.push(card);
      // 手札から同期的に即座に除外して、素早い連続タップによる競合や2重処理を完全に防ぐ
      hand = hand.filter(function (c) { return c.id !== card.id; });
      farm.push(card);

      var farmElF = $('zone-farm');
      var farmRectF = farmElF ? farmElF.getBoundingClientRect() : null;
      if (el && farmRectF) {
        el.style.pointerEvents = 'none';
        el.classList.add('selected');
        flyGhost(el, farmRectF);
      }

      renderAll();
      Haptics.place();
      if (window.SoundFX && typeof SoundFX.deal === 'function') SoundFX.deal();

      if (selectedForces.length >= cost) {
        // コストを支払いました。：まずトーストをしっかり表示し、消去完了後にバトルポップアップ（サポート確認等）へ進む
        phase = 'cost_paid';
        updateCommandButtons();
        var horseName = (currentRunHorse && currentRunHorse.name) ? currentRunHorse.name : 'モンスターカード';
        showToast('コストを支払いました。' + horseName + 'でバトルします。', 1500);
        sleep(1500).then(function () {
          hideToast();
          executeRun();
        });
      } else {
        var remaining = cost - selectedForces.length;
        var horseName = (currentRunHorse && currentRunHorse.name) ? currentRunHorse.name : 'モンスターカード';
        setNarrator('<b>' + horseName + '</b>のコスト分のエナジーカードを捨ててください。（残り <b>' + remaining + '</b> 枚）');
        showToast('あと ' + remaining + ' 枚エナジーカードを選んでください');
        updateCommandButtons();
      }
      return;
    }

    // 相手のブロック宣言後に、バトル数を変えるアイテムを選ぶフェーズ
    if (phase === 'select_item_run_guard') {
      if (!isRunBoostCard(card)) { shakeCard(id); return; }
      confirmUseItem(card, function () {
        if (phase !== 'select_item_run_guard') return;
        hand = hand.filter(function (c) { return c.id !== card.id; });
        stashItem(card);
        applyItemEffect(card);
        phase = runGuardPrevPhase;
        renderAll();
        var resumeRunBoost = pendingRunBoostResolve;
        pendingRunBoostResolve = null;
        if (resumeRunBoost) resumeRunBoost();
      });
      return;
    }

    if (phase === 'select_item') {
      if (card.type !== 'item' && card.type !== 'jockey') { shakeCard(id); return; }
      if ((prevPhase === 'support_choice' || prevPhase === 'field_support') &&
        card.effectType !== 'run_bonus' && card.effectType !== 'run_penalty' && card.effectType !== 'elite_jockey') {
        shakeCard(id); return;
      }
      confirmUseItem(card, function () {
        if (phase !== 'select_item') return;
        hand = hand.filter(function (c) { return c.id !== card.id; });
        stashItem(card);
        applyItemEffect(card);
        phase = prevPhase;
        selectedHorse = prevSelectedHorse;
        selectedForces = prevSelectedForces.slice();
        renderAll();
        if (phase === 'support_choice' || phase === 'field_support') {
          if (runSupportCards().length > 0) {
            offerRunSupport();
          } else if (pendingAfterField) {
            var fnPost = pendingAfterField;
            pendingAfterField = null;
            fnPost();
          }
        } else if (phase === 'select_force') {
          var need = (selectedHorse ? effectiveCost(selectedHorse) : 2) - selectedForces.length;
          if (need > 0) setNarrator('あと ' + need + ' 枚のエナジーを選んでください。');
          else executeRun();
        } else if (phase === 'idle') {
          setNarrator($('narrator-text').innerHTML + '<br>続けてどうぞ。');
        }
      });
      return;
    }

    if (phase === 'select_item_idle') {
      var isEligibleIdle = card.type === 'item' &&
        card.effectType !== 'run_bonus' && card.effectType !== 'run_penalty';
      if (!isEligibleIdle) { shakeCard(id); return; }
      confirmUseItem(card, function () {
        if (phase !== 'select_item_idle') return;
        hand = hand.filter(function (c) { return c.id !== card.id; });
        stashItem(card);
        applyItemEffect(card);
        phase = 'idle';
        renderAll();
      });
      return;
    }

    if (phase === 'select_situation') {
      if (card.type !== 'situation') { shakeCard(id); return; }
      activateSituationCard(card);
      return;
    }

    if (phase === 'idle') {
      if (card.type === 'situation') {
        activateSituationCard(card);
        return;
      }
      if (ADVANCED && summonPicking) {
        if (card.type === 'horse') { summonPicking = false; offerPlaceMonster(card); }
        else { shakeCard(id); showToast('召喚するモンスターカードを選んでください'); }
        return;
      }
      if (card.type === 'horse' && !canDraw && interactionMode === 'freeplay') {
        // タップでカードの内容を確認でき、そこから「場に出す（アドバンスは召喚）」へ進める
        CardCloseup.show(card, {
          label: 'カード詳細',
          actionLabel: ADVANCED ? 'このモンスターを召喚する' : 'このモンスターを場に出す',
          onAction: function () { offerPlaceMonster(card); }
        });
        return;
      }
      if (card.type === 'item' && !canDraw && interactionMode === 'freeplay' &&
        card.effectType !== 'run_bonus' && card.effectType !== 'run_penalty') {
        CardCloseup.show(card, {
          label: 'カード詳細',
          actionLabel: 'このアイテムを使う',
          onAction: function () {
            confirmUseItem(card, function () {
              if (phase !== 'idle') return;
              hand = hand.filter(function (c) { return c.id !== card.id; });
              stashItem(card);
              applyItemEffect(card);
              renderAll();
            });
          }
        });
        return;
      }
      CardCloseup.show(card, { label: 'カード詳細' });
      return;
    }
  }

  function onDeckClick() {
    if (interactionMode === 'draw') {
      var resolve = actionResolve;
      interactionMode = null;
      actionResolve = null;
      $('zone-deck').classList.remove('tappable');
      setZoneActive('zone-deck', false);
      resolve && resolve();
      return;
    }
    if (interactionMode === 'freeplay') {
      cmdDraw();
    }
  }

  function drawFreeplayCard(count) {
    var totalToDraw = typeof count === 'number' ? count : 1;
    if (!currentLane() || isCpuTurn) return;

    var actualCount = Math.min(totalToDraw, totalDeck());
    if (actualCount <= 0) return;

    // 通常ルールの自由対戦のみ：手札にエナジーカードが1枚もないときは、このドローで必ずエナジーを引く（進行がスムーズになるように）
    //   エナジーを 1枚引く確率 50% / 2枚 40% / 3枚以上 10%（引く枚数が足りないときはその枚数まで）
    var energyPlan = [];
    if (!ADVANCED && interactionMode === 'freeplay' && !hand.some(function (c) { return c.type === 'force'; })) {
      var roll = Math.random();
      var wantEnergy = roll < 0.5 ? 1 : (roll < 0.9 ? 2 : 3);
      wantEnergy = Math.min(wantEnergy, actualCount);
      var slots = [];
      for (var si = 0; si < actualCount; si++) slots.push(si);
      for (var ei = 0; ei < wantEnergy; ei++) {
        var pick = Math.floor(Math.random() * slots.length);
        energyPlan[slots.splice(pick, 1)[0]] = true;
      }
    }

    var chain = Promise.resolve();
    for (var i = 0; i < actualCount; i++) {
      (function (idx) {
        chain = chain.then(function () {
          if (!currentLane()) return Promise.resolve();
          var drawnLaneKey = currentLane().key;
          var deckRect = deckSourceRect();
          var handRect = $('hand-row').getBoundingClientRect();
          var dummy = makeDeckDummy(deckRect);
          return flyGhost(dummy, handRect).then(function () {
            dummy.remove();
            var drawnCard = getNextPlayerDrawCard(!!energyPlan[idx]);
            hand.push(drawnCard);
            drawOneFromDeck();
            lastDrawer = 'player';
            renderAll();
            SoundFX.deal();
            var stackEl = document.querySelector('.lane[data-lane="' + drawnLaneKey + '"] .lane-stack');
            if (stackEl) {
              stackEl.classList.add('pulse');
              setTimeout(function () { stackEl.classList.remove('pulse'); }, 340);
            }
            if (idx < actualCount - 1) {
              return sleep(220);
            }
          });
        });
      })(i);
    }

    chain.then(function () {
      checkVictory();
      setNarrator(actualCount + '枚引いたぞい！');
      if (!victoryShown) checkHintsAvailable();
    });
  }

  var victoryShown = false;
  function showVictoryScreen(youWin, reason) {
    var overlay = $('victory-overlay');
    if (!overlay) return;
    overlay.classList.toggle('lose', !youWin);
    $('victory-icon').innerHTML = youWin ? iconImg('crown', 'img-icon-lg') : iconImg('defeat', 'img-icon-lg');
    $('victory-title').textContent = youWin ? 'VICTORY' : 'DEFEAT';
    $('victory-subtitle').textContent = youWin ? 'あなたの勝ち' : '相手の勝ち';
    var msg;
    if (reason === 'deck') {
      msg = youWin ? '相手の山札が尽きた！ あなたの勝利！' : '山札が尽きてしまった…また挑戦しよう。';
    } else {
      msg = youWin ? '相手のHPを0にした！ あなたの勝利！' : 'あなたのHPが0になった…また挑戦しよう。';
    }
    $('victory-message').textContent = msg;
    // 紙吹雪（勝利時のみ）
    var confettiWrap = $('victory-confetti');
    confettiWrap.innerHTML = '';
    if (youWin) {
      var colors = ['#e3b23c', '#f4e6b8', '#7fd396', '#7ea3d9', '#e08fa0'];
      for (var i = 0; i < 60; i++) {
        var piece = document.createElement('span');
        piece.style.left = (Math.random() * 100) + '%';
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDuration = (2.2 + Math.random() * 1.8) + 's';
        piece.style.animationDelay = (Math.random() * 0.8) + 's';
        confettiWrap.appendChild(piece);
      }
    }
    overlay.classList.add('show');
    $('free-hint').hidden = true;
    showCommandBar(false);
  }
  $('victory-restart').addEventListener('click', function () { location.reload(); });

  function checkVictory() {
    if (victoryShown || !gameReady) return;
    // HP：先に0になったほうが負け
    if (oppHP <= 0) { victoryShown = true; showVictoryScreen(true, 'hp'); return; }
    if (playerHP <= 0) { victoryShown = true; showVictoryScreen(false, 'hp'); return; }
    // 山札切れ：引けなくなった側の負け
    if (totalDeck() <= 0) { victoryShown = true; showVictoryScreen(false, 'deck'); return; }
    if (cpuTotalDeck() <= 0) { victoryShown = true; showVictoryScreen(true, 'deck'); return; }
  }

  /* ===================== フィールドカードの使用可能ヒント ===================== */
  // アイテムカードは「使いますか？」の自動ポップアップを廃止し、プレイヤーが
  // 自分の意志でコマンドメニューのアイテムから使うかどうかを判断する形にした
  function checkHintsAvailable() {
    return checkSituationAvailableHint();
  }

  function checkSituationAvailableHint() {
    if (isCpuTurn || phase !== 'idle') return false;
    var hasSituation = hand.some(function (c) { return c.type === 'situation'; });
    if (hasSituation) {
      showSituationHintPopup();
      return true;
    }
    return false;
  }

  function showSituationHintPopup() {
    hideToast();
    var popup = $('situation-hint-popup');
    if (!popup) return;
    popup.style.display = 'flex';

    var yesBtn = $('situation-hint-yes');
    var noBtn = $('situation-hint-no');
    var newYes = yesBtn.cloneNode(true);
    var newNo = noBtn.cloneNode(true);
    yesBtn.parentNode.replaceChild(newYes, yesBtn);
    noBtn.parentNode.replaceChild(newNo, noBtn);

    newYes.addEventListener('click', function () {
      popup.style.display = 'none';
      cmdSituation();
    });
    newNo.addEventListener('click', function () {
      popup.style.display = 'none';
    });
  }

  // プレイヤーが自分の意志でアイテムカードを使う（コマンドメニューのアイテムから呼ばれる）
  function cmdItemIdle() {
    if (isCpuTurn || phase !== 'idle' || canDraw) return;
    var hasItem = hand.some(function (c) {
      return c.type === 'item' && c.effectType !== 'run_bonus' && c.effectType !== 'run_penalty';
    });
    if (!hasItem) { setNarrator('今使えるアイテムカードが手札にありません。'); return; }
    prevPhase = phase;
    phase = 'select_item_idle';
    setNarrator('使う<b>アイテムカード</b>を選んでタップしてください。');
    renderAll();
  }

  /* ===================== 効果音（Web Audio SE） ===================== */
  var SoundFX = (function () {
    var ctx = null;
    function getCtx() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    // HPが減るときの効果音：低い衝撃音 + ノイズのヒット + 下がっていく音
    function playDamage() {
      var c = getCtx();
      if (!c) return;
      try {
        var t0 = c.currentTime;

        // ① 低いドスン（サイン波を急降下させる）
        var osc = c.createOscillator();
        var og = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190, t0);
        osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.28);
        og.gain.setValueAtTime(0.0001, t0);
        og.gain.exponentialRampToValueAtTime(0.5, t0 + 0.012);
        og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
        osc.connect(og); og.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.36);

        // ② ノイズのヒット（ローパスで丸めた打撃音）
        var len = Math.floor(c.sampleRate * 0.22);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
        }
        var noise = c.createBufferSource();
        noise.buffer = buf;
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600, t0);
        lp.frequency.exponentialRampToValueAtTime(380, t0 + 0.2);
        var ng = c.createGain();
        ng.gain.setValueAtTime(0.55, t0);
        ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        noise.connect(lp); lp.connect(ng); ng.connect(c.destination);
        noise.start(t0);

        // ③ 鋭い「ガッ」というヒット音（少し高めの三角波が一瞬だけ）
        var tri = c.createOscillator();
        var tg = c.createGain();
        tri.type = 'sawtooth';
        tri.frequency.setValueAtTime(520, t0);
        tri.frequency.exponentialRampToValueAtTime(140, t0 + 0.09);
        tg.gain.setValueAtTime(0.0001, t0);
        tg.gain.exponentialRampToValueAtTime(0.16, t0 + 0.006);
        tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
        tri.connect(tg); tg.connect(c.destination);
        tri.start(t0);
        tri.stop(t0 + 0.12);
      } catch (e) { }
    }
    function playCardDeal() {
      var c = getCtx();
      if (!c) return;
      try {
        var t0 = c.currentTime;
        var jitter = (Math.random() - 0.5);

        // ① フリック音：指ではじくような鋭いスナップ（アタックを急峻に）
        var n1 = Math.floor(c.sampleRate * 0.03);
        var buf1 = c.createBuffer(1, n1, c.sampleRate);
        var d1 = buf1.getChannelData(0);
        for (var i = 0; i < n1; i++) {
          d1[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n1, 3);
        }
        var src1 = c.createBufferSource();
        src1.buffer = buf1;
        var bp1 = c.createBiquadFilter();
        bp1.type = 'bandpass';
        bp1.frequency.value = 2800 + jitter * 700;
        bp1.Q.value = 3.4;
        var g1 = c.createGain();
        g1.gain.setValueAtTime(0.26, t0);
        g1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.028);
        src1.connect(bp1); bp1.connect(g1); g1.connect(c.destination);
        src1.start(t0);

        // ② エア音：カードが空を切って滑るシュッという音（周波数を下向きにスイープ）
        var dur2 = 0.085 + Math.random() * 0.02;
        var n2 = Math.floor(c.sampleRate * dur2);
        var buf2 = c.createBuffer(1, n2, c.sampleRate);
        var d2 = buf2.getChannelData(0);
        for (var j = 0; j < n2; j++) { d2[j] = Math.random() * 2 - 1; }
        var src2 = c.createBufferSource();
        src2.buffer = buf2;
        var bp2 = c.createBiquadFilter();
        bp2.type = 'bandpass';
        bp2.frequency.setValueAtTime(5200 + jitter * 400, t0);
        bp2.frequency.exponentialRampToValueAtTime(1300, t0 + dur2);
        bp2.Q.value = 1.1;
        var g2 = c.createGain();
        g2.gain.setValueAtTime(0.001, t0);
        g2.gain.exponentialRampToValueAtTime(0.09, t0 + 0.012);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur2);
        src2.connect(bp2); bp2.connect(g2); g2.connect(c.destination);
        src2.start(t0);

        // ③ 着地の一瞬の重み（低音のコツンという響き）
        var osc = c.createOscillator();
        var g3 = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115 + jitter * 12, t0 + 0.018);
        g3.gain.setValueAtTime(0.0001, t0 + 0.018);
        g3.gain.exponentialRampToValueAtTime(0.055, t0 + 0.026);
        g3.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
        osc.connect(g3); g3.connect(c.destination);
        osc.start(t0 + 0.018); osc.stop(t0 + 0.1);
      } catch (e) { }
    }
    function playShimmer() {
      var c = getCtx();
      if (!c) return;
      try {
        var freqs = [1046.5, 1318.5, 1567.98];
        freqs.forEach(function (f, idx) {
          var osc = c.createOscillator();
          var g = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, c.currentTime + idx * 0.04);
          g.gain.setValueAtTime(0.001, c.currentTime + idx * 0.04);
          g.gain.exponentialRampToValueAtTime(0.07, c.currentTime + idx * 0.04 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + idx * 0.04 + 0.16);
          osc.connect(g); g.connect(c.destination);
          osc.start(c.currentTime + idx * 0.04);
          osc.stop(c.currentTime + idx * 0.04 + 0.18);
        });
      } catch (e) { }
    }
    function playFanfareJingle() {
      var c = getCtx();
      if (!c) return;
      try {
        var chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach(function (f, idx) {
          var osc = c.createOscillator();
          var g = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, c.currentTime + idx * 0.035);
          g.gain.setValueAtTime(0.001, c.currentTime + idx * 0.035);
          g.gain.exponentialRampToValueAtTime(0.1, c.currentTime + idx * 0.035 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + idx * 0.035 + 0.28);
          osc.connect(g); g.connect(c.destination);
          osc.start(c.currentTime + idx * 0.035);
          osc.stop(c.currentTime + idx * 0.035 + 0.3);
        });
      } catch (e) { }
    }
    function playTurnChange() {
      var c = getCtx();
      if (!c) return;
      try {
        var t0 = c.currentTime;
        // 低音の重厚なインパクト
        var osc = c.createOscillator();
        var g = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, t0);
        osc.frequency.exponentialRampToValueAtTime(45, t0 + 0.32);
        g.gain.setValueAtTime(0.22, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
        osc.connect(g); g.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.4);

        // 高音の光るシマー・スウィープ
        var freqs = [880, 1174.66, 1760];
        freqs.forEach(function (f, idx) {
          var sOsc = c.createOscillator();
          var sG = c.createGain();
          sOsc.type = 'sine';
          sOsc.frequency.setValueAtTime(f, t0 + idx * 0.03);
          sG.gain.setValueAtTime(0.001, t0 + idx * 0.03);
          sG.gain.exponentialRampToValueAtTime(0.08, t0 + idx * 0.03 + 0.01);
          sG.gain.exponentialRampToValueAtTime(0.0001, t0 + idx * 0.03 + 0.22);
          sOsc.connect(sG); sG.connect(c.destination);
          sOsc.start(t0 + idx * 0.03);
          sOsc.stop(t0 + idx * 0.03 + 0.25);
        });
      } catch (e) { }
    }
    return {
      deal: playCardDeal,
      damage: playDamage,
      shimmer: playShimmer,
      fanfare: playFanfareJingle,
      turnChange: playTurnChange
    };
  })();
  window.SoundFX = SoundFX;

  /* ===================== 初期カード配布演出 ===================== */
  // 山札（39枚）は最初から場に置いてある。そこから7枚を引いて手札にする（山札は残り32枚）。
  async function dealInitialCards(isManual, runId) {
    var deckObj = LANES[0];
    var handZone = $('hand-row');
    var handRect = handZone.getBoundingClientRect();
    var starterFieldMk = starterFieldMaker || FIELD_CARD_MAKERS[Math.floor(Math.random() * FIELD_CARD_MAKERS.length)];
    var starterHand = [
      forceCard(),
      forceCard(),
      forceCard(),
      starterFieldMk(), // エナジー3枚に加えて、フィールドカード（4種からランダム）1枚
      griffon(),
      stoneGolem(),
      runeSword()
    ];

    function deckRectNow() {
      var el = document.querySelector('.lane[data-lane="deck"]');
      return (el || $('lanes')).getBoundingClientRect();
    }

    function flyDealGhost(destRect, srcRect, speedMs, card) {
      var duration = speedMs || 240;
      var cRect = srcRect;
      var ghost = document.createElement('div');
      ghost.className = 'deal-ghost-fast';
      ghost.style.left = cRect.left + 'px';
      ghost.style.top = cRect.top + 'px';
      ghost.style.width = cRect.width + 'px';
      ghost.style.height = cRect.height + 'px';
      if (card) {
        // 手札に来るカードは、裏面ではなく実際のカード面を飛ばす
        ghost.classList.add('deal-ghost-face');
        if (card.img) {
          ghost.classList.add('has-img');
          ghost.style.backgroundImage = 'url(' + card.img + ')';
        } else {
          ghost.style.backgroundImage = 'none';
          ghost.textContent = card.icon || '';
        }
      }
      document.body.appendChild(ghost);

      return new Promise(function (resolve) {
        requestAnimationFrame(function () {
          var dx = (destRect.left + destRect.width / 2) - (cRect.left + cRect.width / 2);
          var dy = (destRect.top + destRect.height / 2) - (cRect.top + cRect.height / 2);
          var scale = Math.max(0.4, Math.min(destRect.width / cRect.width, 1));
          ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')';
          ghost.style.opacity = '0.85';
        });
        setTimeout(function () {
          ghost.remove();
          resolve();
        }, duration);
      });
    }

    await sleep(isManual ? 200 : 400);
    if (runId && runId !== tutorialRunId) return;

    if (!isManual) {
      setNarrator('では、山札から<b>7枚</b>を引いて、<b>手札</b>にするのじゃ。');
    }

    for (var hi = 0; hi < starterHand.length; hi++) {
      if (runId && runId !== tutorialRunId) return;
      await flyDealGhost(handRect, deckRectNow(), 220, starterHand[hi]);
      hand.push(starterHand[hi]);
      deckObj.count = Math.max(0, deckObj.count - 1);
      renderDeckLanes();
      renderHand();
      Haptics.place();
      await sleep(isManual ? 80 : 120);
    }

    if (handZone) {
      handZone.classList.add('deal-flash');
      setTimeout(function (el) { if (el) el.classList.remove('deal-flash'); }, 400, handZone);
    }
    await sleep(350);
  }

  function rewardDraw(n) {
    var chain = Promise.resolve();
    for (var i = 0; i < n; i++) {
      (function (i) {
        chain = chain.then(function () {
          var deckRect = deckSourceRect();
          var handRect = $('hand-row').getBoundingClientRect();
          var dummy = makeDeckDummy(deckRect);
          return flyGhost(dummy, handRect).then(function () {
            dummy.remove();
            hand.push(getNextPlayerDrawCard());
            drawOneFromDeck();
            renderAll();
            SoundFX.deal();
            return sleep(160);
          });
        });
      })(i);
    }
    return chain;
  }


  function findHandCardClosestToCenter(matcher) {
    var matches = [];
    var centerIdx = (hand.length - 1) / 2;
    for (var i = 0; i < hand.length; i++) {
      var c = hand[i];
      var ok = typeof matcher === 'function' ? matcher(c) : (c.type === matcher);
      if (ok) {
        matches.push({ card: c, dist: Math.abs(i - centerIdx) });
      }
    }
    if (!matches.length) return null;
    matches.sort(function (a, b) { return a.dist - b.dist; });
    return matches[0].card;
  }

  function scrollHandCardToCenter(el) {
    var row = $('hand-row');
    if (!row || !el) return;
    var rowRect = row.getBoundingClientRect();
    var elRect = el.getBoundingClientRect();
    var offset = (elRect.left + elRect.width / 2) - (rowRect.left + rowRect.width / 2);
    row.scrollBy({ left: offset, behavior: 'smooth' });
  }

  /* ===================== main tutorial flow ===================== */
  var tutorialRunId = 0;

  async function runTutorial() {
    var myRunId = ++tutorialRunId;
    cardExplainHide();
    document.body.classList.remove('manual-mode');
    var modeOpts = document.querySelectorAll('#mode-switch .mode-opt');
    modeOpts.forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.mode === 'tutorial');
    });
    showCommandBar(false); // チュートリアル中は循環矢印（コマンドバー）を非表示
    $('narrator').style.display = '';

    // 初期状態をクリア
    gameReady = false;
    victoryShown = false;
    initialDeckTotal = 40; // チュートリアルも通常対戦と同じ40枚
    LANES.forEach(function (l) { l.count = initialDeckTotal; }); // 山札は最初から場に置いてある
    CPU_LANES.forEach(function (l) { l.count = cpuStartDeck(); }); // 相手は最初から自分の山札を持っている
    farm = [];
    oppFarm = [];
    hand = [];
    cpuHand = [];
    opponentHandCount = 0;
    field = null;
    fieldGuard = null;
    cpuHorseCard = null;
    resetSlots();
    situation = null;
    clearFieldStatus();
    gameTurn = 1;
    cpuConsecutiveGuardCount = 0;
    resetHP();
    resetPlayerDeck(true);
    renderAll();

    setNarrator('おお、よく来たのう。<b>ドラゴン アンド ウィザーズ</b>の世界へようこそ！');
    setProgress(0);
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    setNarrator('40枚のカードデッキを使って対戦するのじゃ。山札は最初から場に置いてあるぞい。まずは山札から7枚を引いて、対戦の準備をするとしようかの。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 0: 39枚デッキからの初期カード配布
    setProgress(1);
    showNextButton(false);
    await dealInitialCards(false, myRunId);
    if (myRunId !== tutorialRunId) return;
    gameReady = true;
    setNarrator('7枚を引いて、手札（7枚）と山札（33枚）が揃ったのう。それぞれのカードの役割を見ていくとしようか。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 1: エナジーカード（中央に近いカードを紹介して見やすくする）
    setProgress(2);
    var targetForce = findHandCardClosestToCenter('force');
    var forceEl = targetForce ? cardElById(targetForce.id) : null;
    if (forceEl) scrollHandCardToCenter(forceEl);
    if (targetForce) cardExplainShow(targetForce);
    await explainStep(forceEl, null, 'これが<b>エナジーカード</b>じゃ。お気に入りのモンスターをバトルさせるとき、コストとして使うんじゃよ。');
    cardExplainHide();
    if (myRunId !== tutorialRunId) return;

    // STEP 2: モンスターカード（中央に近いカードを紹介）
    setProgress(3);
    var targetHorse = findHandCardClosestToCenter('horse');
    var horseEl = targetHorse ? cardElById(targetHorse.id) : null;
    if (horseEl) scrollHandCardToCenter(horseEl);
    // モンスターカードを画面に大きく出して、各部の見方を順番に解説する
    if (targetHorse) cardExplainShow(targetHorse);
    await explainStep(horseEl, null, 'これが<b>モンスターカード</b>じゃ。このカードを使って相手と勝負するのじゃぞ。');
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    cardExplainRing('ring-cost');
    await explainStep(null, null, 'モンスターの左上に書かれておるのが<b>カードのコスト</b>じゃ。<br>モンスターをバトルさせるには、この数値分の<b>エナジーカード</b>が必要なのじゃよ。<br>ただし、モンスターを<b>場に出すだけなら、エナジーはいらぬ</b>ぞい。');
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    await explainStep(null, null, 'カードの下の枠にある<b>「得意」</b>には、そのモンスターが力を出せる<b>地形と天候</b>が書かれておる。<br>本番の対戦では、始まるときに<b>フィールドの地形と天候がランダムで決まる</b>のじゃ。得意と<b>どちらか一方でも一致</b>したら、バトルに必要なエナジーが<b>1枚少なく</b>て済むぞい。（最低1枚は必要じゃ）');
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    cardExplainRing('ring-penalty');
    await explainStep(null, null, '右上の宝石に書かれておるのが<b>ペナルティコスト</b>じゃ。<br>そのモンスターが<b>相手にやられて墓地へ送られるとき</b>、持ち主が支払う<b>HP</b>の数なのじゃよ。<br>自分で入れ替えるときは払わなくてよい。強いモンスターほど数字が大きい。安易に強いモンスターを使うと、痛い目に遭うぞい。');
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    cardExplainRing('ring-stats');
    await explainStep(null, null, 'そして下に書かれておる<b>バトル数</b>と<b>ブロック値</b>を使って対戦するのじゃ。');
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }
    await explainStep(null, null, 'カードの下の枠に<b>能力</b>が書かれたモンスターもおる。勝ったときに追加のダメージを与えたり、HPを回復したりするのじゃ。');
    cardExplainHide();
    if (myRunId !== tutorialRunId) return;

    // STEP 3: アイテムカード（中央に近いカードを紹介）
    setProgress(4);
    var targetItem = findHandCardClosestToCenter(function (c) { return c.type === 'item' || c.type === 'jockey'; });
    var itemEl = targetItem ? cardElById(targetItem.id) : null;
    if (itemEl) scrollHandCardToCenter(itemEl);
    if (targetItem) cardExplainShow(targetItem);
    await explainStep(itemEl, null, '次はアイテムカードを紹介しようかの。<b>アイテムカード</b>はバトルのタイミングで、自分と相手が交互に好きな枚数だけ使える、モンスターを助けるカードなのじゃ。');
    cardExplainHide();
    if (myRunId !== tutorialRunId) return;

    // STEP 4: 墓地
    setProgress(5);
    await explainStep($('zone-farm'), 'zone-farm', 'ここが<b>墓地</b>じゃ。使い終わったカードを置く場所なのじゃよ。');
    if (myRunId !== tutorialRunId) return;

    // STEP 5: 相手の墓地
    setProgress(6);
    await explainStep($('zone-opp-farm'), 'zone-opp-farm', 'ここが<b>相手の墓地</b>じゃ。相手が使い終わったカードや捨て札が置かれる場所なのじゃ。');
    if (myRunId !== tutorialRunId) return;

    // STEP 6: 山札 / 勝利条件（メッセージを2つに分割）
    setProgress(7);
    await explainStep($('zone-deck'), 'zone-deck', 'ここが<b>山札</b>じゃ。山札は1つだけで、最初の40枚から7枚を引いたので、いまは33枚が置かれておるぞ。');
    if (myRunId !== tutorialRunId) return;

    setNarrator('この世界では、プレイヤーに<b>HP</b>があるのじゃ。最初のHPは<b>' + HP_MAX + '</b>。バトルに勝って、<b>相手のHPを先に0にしたほうの勝ち</b>じゃぞ！');
    showNextButton(true);
    await waitNext();
    hideArrow();
    if (myRunId !== tutorialRunId) return;

    await explainStep($('hp-opp'), null, 'ここが<b>相手のHP</b>じゃ。バトルに勝つと、ここが減っていくのじゃ。');
    if (myRunId !== tutorialRunId) return;
    await explainStep($('hp-me'), null, 'こちらが<b>あなたのHP</b>じゃ。相手のバトルを防げなかったときは、ここが減るから気をつけるのじゃぞ。');
    if (myRunId !== tutorialRunId) return;

    // STEP 7: モンスターを置く場所（フィールド）
    setProgress(8);
    await explainStep($('field-body'), 'field-body', 'ここが<b>フィールド</b>じゃ。パートナーとなるモンスターを置く場所なのじゃよ。置くだけならエナジーはいらぬが、バトルさせるときはコスト分のエナジーが必要じゃぞ。');
    if (myRunId !== tutorialRunId) return;

    // STEP 8: 実際にバトルしてみよう（ポップアップは削除し、自然に進行）
    setProgress(9);
    setNarrator('では、<b>実際にバトルしてみようかの！</b>');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 9: バトルさせたいモンスターカードを選んでフィールドに出す
    setProgress(10);
    setNarrator('まずは<b>パートナーにしたいモンスターカード</b>を選んでタップするがよい。<b>エナジーなし</b>で、そのまま対戦フィールドに出せるのじゃ。');
    setZoneActive('field-body', true);
    showNextButton(false);
    await waitSelect('select-horse', 1);
    setZoneActive('field-body', false);
    if (myRunId !== tutorialRunId) return;

    // STEP 10: 選んだモンスターに必要なエナジーカードを墓地へ送る（モンスターカードを大きく表示＋コスト数をハイライト）
    setProgress(11);
    var targetFieldCard = field || targetHorse || griffon();
    var runHorseCost = targetFieldCard ? effectiveCost(targetFieldCard) : 2;
    var horseName = targetFieldCard ? targetFieldCard.name : 'このモンスター';

    // モンスターカードを大きく表示し、左上のコスト数をハイライト
    cardExplainShow(targetFieldCard);
    cardExplainRing('ring-cost');
    setNarrator('モンスターを場に出せたのう。では<b>' + horseName + '</b>に<b>バトル</b>をさせるぞい。バトルするには、コストとして<b>エナジーカードを' + runHorseCost + '枚</b>、手札から墓地に送る必要があるのじゃ。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    // カード解説を閉じて手札を選択させる
    cardExplainHide();
    setNarrator('手札から<b>エナジーカードを' + runHorseCost + '枚</b>選んで、墓地に送るがよい。カードをタップするのじゃぞ。');
    setZoneActive('zone-farm', true);
    showNextButton(false);
    await waitSelect('select-force', runHorseCost);
    setZoneActive('zone-farm', false);
    if (myRunId !== tutorialRunId) return;

    // STEP 11: 相手のブロック確認
    setProgress(12);
    setNarrator('<b>エナジーカードをコストとして支払った</b>ので、モンスターを<b>バトルさせられる</b>のじゃ。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;
    setNarrator('ここで相手に、このモンスターの<b>バトル</b>を<b>ブロック</b>するか確認するのじゃ。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;
    setNarrator('相手：「<b>ブロックしません</b>」');
    await showOpponentBubble('ブロックしません', 2500);
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 12: バトル成功 → 相手のHPを減らす（モンスターカードを大きく表示＋バトル数をハイライト）
    setProgress(13);
    var runCard = field || targetHorse || griffon();
    var runCount = runCard ? (runCard.run || 3) : 3;
    setNarrator('おお、<b>バトル成功じゃ！</b> バトルに勝ったら、モンスターカードのバトル数ぶん、相手のHPを減らせるのじゃ。');
    await showBanner('バトル成功！', 2600, runCard, 'バトルに成功しました<br>' + (runCard && runCard.name ? runCard.name : 'モンスター') + 'のバトル数 ' + runCount);
    if (myRunId !== tutorialRunId) return;

    // モンスターカードを大きく表示し、バトル数部分をハイライト
    cardExplainShow(runCard);
    cardExplainRing('ring-run');

    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) { cardExplainHide(); return; }

    setNarrator('バトル数は <b>' + runCount + '</b>。相手のHPを <b>' + runCount + '</b> 減らすぞい！');
    cardExplainHide();
    hideArrow();
    await sleep(500);
    damageOpp(runCount);
    await sleep(1400);
    if (myRunId !== tutorialRunId) return;
    setNarrator('ほれ、相手のHPが <b>' + oppHP + '</b> になったじゃろう。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 13: バトル後のモンスターのルール
    setProgress(14);
    setNarrator('バトルに成功したモンスターカードは、そのまま<b>フィールドに残る</b>のじゃ！ 次のターンもエナジーを払えば、同じモンスターでバトルできるぞい。手札の別のモンスターを<b>エナジーなし</b>で場に出して入れ替えることもできるが、場にいたモンスターは墓地へ行くから気をつけるのじゃ。（自分で入れ替えるときは、HPは払わなくてよいぞ）');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    setNarrator('ただし、相手に<b>バトル数と同じかそれ以上のブロック値</b>で守られると、バトルしたモンスターが墓地に送られてしまうのじゃ。そのときは、カード右上の<b>ペナルティコスト</b>の分だけ、自分のHPを払わねばならぬ。（この練習では払わぬが、本番の対戦では払うのじゃぞ）ようく覚えておくがよい！');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 14: 繰り返しメッセージ
    setProgress(15);
    setNarrator('それと、手札は<b>' + HAND_LIMIT + '枚</b>までじゃ。ターンの終わりに' + HAND_LIMIT + '枚より多いときは、' + HAND_LIMIT + '枚になるまで墓地に捨てるのじゃぞ。');
    showNextButton(true);
    await waitNext();
    if (myRunId !== tutorialRunId) return;
    setNarrator('これを交互に繰り返して、相手のHPを先に0にしたほうが勝ちなのじゃ。');
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    // STEP 15: 自由プレイへ
    setProgress(16);
    setNarrator('次は実際に自分でカードを使ってみるがよい。ここから先は自由に操作してよいぞ。');
    await waitNext();
    if (myRunId !== tutorialRunId) return;

    startFreePlay();
  }

  function startFreePlay() {
    interactionMode = 'freeplay';
    hideArrow();
    clearZoneActive();
    $('zone-deck').classList.add('tappable');
    $('narrator').style.display = 'none';
    // 自分で操作モードと同様に、コマンドバーを傾き(rotateX)の外（body直下）へ移動して固定表示にする
    var cmdBarEl = $('command-bar');
    if (cmdBarEl && cmdBarEl.parentNode !== document.body) document.body.appendChild(cmdBarEl);
    document.body.classList.add('manual-mode');
    var modeOpts = document.querySelectorAll('#mode-switch .mode-opt');
    modeOpts.forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.mode === 'manual');
    });
    if (typeof window._setTilt === 'function') {
      window._setTilt(10);
    }
    phase = 'idle';
    selectedHorse = null;
    selectedForces = [];
    runBonus = 0;
    itemGuardBonus = 0;
    cpuRunBonus = 0;
    cpuItemGuardBonus = 0;
    trapPenalty = 0;
    unblockableNext = false;
    freeAttackTurn = false;
    cpuConsecutiveGuardCount = 0;
    canDraw = true;
    isCpuTurn = false;
    hasRunThisTurn = false; attackedIds = {};
    placedThisTurn = false;
    gameTurn = 1; // 先攻1ターン目
    // 相手（CPU）の初期手札とデッキを既存カード画像から初期化
    initCpuHandAndDeck();
    cpuHorseCard = null;
    // チュートリアル中に自分が場に出したモンスター（とお助けカード置き場のカード）は、自由対戦でもそのまま残す
    var keepSlots = fieldSlots, keepActive = activeSlot, keepField = field, keepItem = itemZone;
    resetSlots();
    fieldSlots = keepSlots; activeSlot = keepActive; field = keepField; itemZone = keepItem;
    if (cpuTotalDeck() <= 0) CPU_LANES.forEach(function (l) { l.count = cpuStartDeck(); });
    rollFieldStatus();
    renderRaceInfo();
    showNextButton(false);
    $('free-hint').hidden = true;
    showCommandBar(true); // 自分で操作する段階になったらコマンドバーを表示
    renderAll();
    resetPlayerDeck(false);
    cmdDraw(); // 先攻1ターン目：1枚ドロー
  }

  /* ===================== 自分で操作（ナレーターなし・完全手動プレイモード） ===================== */
  async function startManualMode() {
    cardExplainHide();
    var myRunId = ++tutorialRunId; // 進行中の処理を中断し新しいIDを発行
    interactionMode = 'freeplay';
    if (typeof window._setTilt === 'function') {
      window._setTilt(10);
    }
    hideArrow();
    clearZoneActive();
    $('zone-deck').classList.remove('tappable');
    $('narrator').style.display = 'none';
    document.body.classList.add('manual-mode');
    var modeOpts = document.querySelectorAll('#mode-switch .mode-opt');
    modeOpts.forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.mode === 'manual');
    });
    showCommandBar(false); // 配布中はコマンドバーを一旦隠す

    // 盤面を一旦初期化（カードを空にしてから配り始める）
    gameReady = false;
    victoryShown = false;
    initialDeckTotal = 50; // 自由対戦は50枚（お互い）
    LANES.forEach(function (l) { l.count = initialDeckTotal; }); // 山札は最初から場に置いてある
    CPU_LANES.forEach(function (l) { l.count = cpuStartDeck(); });
    farm = [];
    oppFarm = [];
    hand = [];
    initCpuHandAndDeck(true);
    field = null;
    fieldGuard = null;
    cpuHorseCard = null;
    resetSlots();
    situation = null;

    phase = 'idle';
    selectedHorse = null;
    selectedForces = [];
    runBonus = 0;
    itemGuardBonus = 0;
    cpuRunBonus = 0;
    cpuItemGuardBonus = 0;
    trapPenalty = 0;
    unblockableNext = false;
    freeAttackTurn = false;
    canDraw = false;
    isCpuTurn = false;
    hasRunThisTurn = false; attackedIds = {};
    placedThisTurn = false;
    gameTurn = 1; // 先攻1ターン目
    resetHP();
    rollFieldStatus();

    setProgress(16);
    renderRaceInfo();
    renderAll();

    // 39枚デッキ配布演出を実行（テンポよく山札・手札へ配布）
    await dealInitialCards(true, myRunId);
    if (myRunId !== tutorialRunId) return;
    gameReady = true;

    // 配布完了後に手動プレイ開始
    $('zone-deck').classList.add('tappable');
    canDraw = true;
    showCommandBar(true);
    renderAll();
    resetPlayerDeck(false);
    cmdDraw(); // 先攻1ターン目：1枚ドロー
  }

  function startTutorialMode() {
    tutorialRunId++;
    document.body.classList.remove('manual-mode');
    if (typeof window._setTilt === 'function') {
      window._setTilt(10);
    }
    var modeOpts = document.querySelectorAll('#mode-switch .mode-opt');
    modeOpts.forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.mode === 'tutorial');
    });
    $('narrator').style.display = '';
    showCommandBar(false);
    runTutorial();
  }

  /* ===================== BGM（音源ファイル再生 / シームレスループ / トラック選択） ===================== */
  var BGM_TRACKS = {
    'system_overdrive': { name: 'System Overdrive 2', src: 'System_Overdrive-2.mp3?v=1' }
  };

  var currentBgmTrackKey = 'system_overdrive';
  try {
    localStorage.setItem('dw_bgm_track', 'system_overdrive');
  } catch (e) { }

  var BGM = (function () {
    var TARGET_VOLUME = 0.40;
    var FADE_IN_MS = 1000;
    var FADE_OUT_MS = 500;

    var audioCtx = null;
    var gainNode = null;
    var sourceNode = null;
    var buffers = {}; // trackKey -> audioBuffer cache
    var isPlaying = false;
    var fallbackAudio = null;

    function getAudioContext() {
      if (!audioCtx) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          gainNode = audioCtx.createGain();
          gainNode.gain.value = 0;
          gainNode.connect(audioCtx.destination);
          // 画面ロック・アプリ切替・他アプリの音声割り込みなどで止まった時に、復帰処理へ知らせる
          audioCtx.onstatechange = function () { try { onBgmStateChange(); } catch (e) { } };
        }
      }
      return audioCtx;
    }

    function loadBuffer(trackKey) {
      trackKey = trackKey || currentBgmTrackKey;
      if (buffers[trackKey]) return Promise.resolve(buffers[trackKey]);
      var trackInfo = BGM_TRACKS[trackKey] || BGM_TRACKS['system_overdrive'];
      var ctx = getAudioContext();
      if (!ctx) return Promise.resolve(null);
      return fetch(trackInfo.src)
        .then(function (res) { return res.arrayBuffer(); })
        .then(function (arrBuf) { return ctx.decodeAudioData(arrBuf); })
        .then(function (decoded) {
          buffers[trackKey] = decoded;
          return decoded;
        })
        .catch(function () { return null; });
    }

    // Preload current track buffer
    try { loadBuffer(currentBgmTrackKey); } catch (e) { }

    function start(trackKey) {
      if (trackKey) currentBgmTrackKey = trackKey;
      isPlaying = true;
      var ctx = getAudioContext();
      var activeTrack = currentBgmTrackKey;
      if (ctx) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(function () { });
        }
        loadBuffer(activeTrack).then(function (buf) {
          if (!isPlaying || currentBgmTrackKey !== activeTrack) return;
          if (buf) {
            if (sourceNode) {
              try { sourceNode.stop(); sourceNode.disconnect(); } catch (e) { }
            }
            sourceNode = ctx.createBufferSource();
            sourceNode.buffer = buf;
            sourceNode.loop = true; // Web Audio API による完全シームレス（隙間ゼロ）ループ
            sourceNode.connect(gainNode);
            sourceNode.start(0);

            var now = ctx.currentTime;
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(gainNode.gain.value, now);
            gainNode.gain.linearRampToValueAtTime(TARGET_VOLUME, now + FADE_IN_MS / 1000);
          } else {
            startFallback(activeTrack);
          }
        });
      } else {
        startFallback(activeTrack);
      }
    }

    function startFallback(trackKey) {
      var trackInfo = BGM_TRACKS[trackKey] || BGM_TRACKS['system_overdrive'];
      if (fallbackAudio) {
        fallbackAudio.pause();
        fallbackAudio = null;
      }
      fallbackAudio = new Audio(trackInfo.src);
      fallbackAudio.loop = true;
      fallbackAudio.preload = 'auto';
      fallbackAudio.volume = TARGET_VOLUME;
      var p = fallbackAudio.play();
      if (p && p.catch) p.catch(function () { });
    }

    function stop() {
      isPlaying = false;
      var ctx = getAudioContext();
      if (ctx && gainNode && sourceNode) {
        var now = ctx.currentTime;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(gainNode.gain.value, now);
        gainNode.gain.linearRampToValueAtTime(0, now + FADE_OUT_MS / 1000);
        setTimeout(function () {
          if (!isPlaying && sourceNode) {
            try { sourceNode.stop(); sourceNode.disconnect(); sourceNode = null; } catch (e) { }
          }
        }, FADE_OUT_MS + 60);
      }
      if (fallbackAudio) {
        fallbackAudio.pause();
      }
    }

    // 再生中のはずなのに止まっていたら、曲を頭から鳴らし直さずに再開する（何度呼んでも安全）
    function ensurePlaying() {
      if (!isPlaying) { start(); return; }
      var ctx = audioCtx;
      if (ctx && ctx.state !== 'running') {
        try { ctx.resume().catch(function () { }); } catch (e) { }
      }
      if (fallbackAudio && fallbackAudio.paused) {
        var p = fallbackAudio.play();
        if (p && p.catch) p.catch(function () { });
      }
      if (ctx && !sourceNode) start();
    }

    // 実際に音が出ている状態か
    function isRunning() {
      if (fallbackAudio && !fallbackAudio.paused) return true;
      return !!(audioCtx && audioCtx.state === 'running' && sourceNode);
    }

    function setTrack(trackKey) {
      if (!BGM_TRACKS[trackKey]) return;
      currentBgmTrackKey = trackKey;
      try { localStorage.setItem('dw_bgm_track', trackKey); } catch (e) { }
      updateBgmTrackButtons();
      if (isPlaying && bgmEnabled) {
        start(trackKey);
      }
    }

    return {
      start: start,
      stop: stop,
      ensurePlaying: ensurePlaying,
      isRunning: isRunning,
      setTrack: setTrack,
      getCurrentTrack: function () { return currentBgmTrackKey; }
    };
  })();

  var bgmEnabled = true;
  try {
    // 既定はON。オフにした場合だけ、このタブを閉じるまで（sessionStorage）覚える
    var savedBgm = sessionStorage.getItem('dw_bgm_enabled');
    if (savedBgm !== null) bgmEnabled = savedBgm === '1';
  } catch (e) { }

  function updateBgmButton() {
    var btn = $('bgm-toggle');
    if (!btn) return;
    btn.innerHTML = bgmEnabled
      ? (iconImg('sound-on', 'img-icon-inline') + 'BGM (ON)')
      : (iconImg('sound-off', 'img-icon-inline') + 'BGM (OFF)');
    btn.classList.toggle('is-off', !bgmEnabled);
  }
  updateBgmButton();

  function updateBgmTrackButtons() {
    var opts = document.querySelectorAll('#bgm-track-select .bgm-track-opt');
    opts.forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.track === currentBgmTrackKey);
    });
  }
  updateBgmTrackButtons();

  if ($('bgm-toggle')) {
    $('bgm-toggle').addEventListener('click', function () {
      Haptics.tap();
      bgmEnabled = !bgmEnabled;
      try { sessionStorage.setItem('dw_bgm_enabled', bgmEnabled ? '1' : '0'); } catch (e) { }
      updateBgmButton();
      if (bgmEnabled) BGM.start(); else BGM.stop();
    });
  }

  // BGM 楽曲選択ボタン
  var trackOpts = document.querySelectorAll('#bgm-track-select .bgm-track-opt');
  trackOpts.forEach(function (btn) {
    btn.addEventListener('click', function () {
      Haptics.tap();
      var tKey = this.dataset.track;
      if (tKey) {
        BGM.setTrack(tKey);
        if (!bgmEnabled) {
          bgmEnabled = true;
          try { sessionStorage.setItem('dw_bgm_enabled', '1'); } catch (e) { }
          updateBgmButton();
          BGM.start(tKey);
        }
        var info = BGM_TRACKS[tKey];
        showToast('BGM変更: ' + (info ? info.name : tKey), 'info', 2200);
      }
    });
  });

  // ブラウザの自動再生制限のため、再生に成功するまで、操作のたびに再生を試す。
  // （スマホでは touchstart では許可されず touchend / click が必要なため、最初の1回で諦めない）
  var bgmGestureEvents = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown', 'click'];
  var bgmGestureArmed = false;
  function armBgmGestures() {
    if (bgmGestureArmed) return;
    bgmGestureArmed = true;
    bgmGestureEvents.forEach(function (ev) { document.addEventListener(ev, onBgmGesture, true); });
  }
  function disarmBgmGestures() {
    if (!bgmGestureArmed) return;
    bgmGestureArmed = false;
    bgmGestureEvents.forEach(function (ev) { document.removeEventListener(ev, onBgmGesture, true); });
  }
  function onBgmGesture() {
    if (!bgmEnabled) return;
    BGM.ensurePlaying();
    setTimeout(function () { if (BGM.isRunning()) disarmBgmGestures(); }, 300);
  }
  // 画面ロック・アプリ切替などで止まった場合：ONのままなら自動で再開を試み、無理なら次の操作で再開する
  function onBgmStateChange() {
    if (!bgmEnabled || BGM.isRunning()) return;
    BGM.ensurePlaying();
    armBgmGestures();
  }
  function recoverBgm() {
    if (!bgmEnabled || document.hidden) return;
    BGM.ensurePlaying();
    setTimeout(function () { if (bgmEnabled && !BGM.isRunning()) armBgmGestures(); }, 400);
  }
  document.addEventListener('visibilitychange', recoverBgm);
  window.addEventListener('pageshow', recoverBgm);
  window.addEventListener('focus', recoverBgm);
  // ページを開いたらすぐ再生を試す。ブラウザが自動再生を止めた場合は、最初の操作で再生する
  if (bgmEnabled) {
    BGM.start();
    armBgmGestures();
  }

  /* ===================== events ===================== */
  var suppressNextHandClick = false;
  var lastHandCardTapTime = 0;
  var handTouchTapId = null;
  var handTouchStartX = 0;
  var handTouchStartY = 0;
  var handTouchStartTime = 0;

  var handRowEl = $('hand-row');
  if (handRowEl) {
    // スマホでの1回タップを最速・確実に拾うタッチリスナー（ブラウザの合成click遅延・微小ブレによるclick消失を完全回避）
    handRowEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { handTouchTapId = null; return; }
      var touch = e.touches[0];
      var cardEl = touch.target && touch.target.closest ? touch.target.closest('.card') : null;
      if (!cardEl) { handTouchTapId = null; return; }
      handTouchTapId = cardEl.dataset.id;
      handTouchStartX = touch.clientX;
      handTouchStartY = touch.clientY;
      handTouchStartTime = Date.now();
    }, { passive: true });

    handRowEl.addEventListener('touchend', function (e) {
      if (!handTouchTapId) return;
      var touch = e.changedTouches && e.changedTouches[0];
      if (!touch) { handTouchTapId = null; return; }
      var dx = Math.abs(touch.clientX - handTouchStartX);
      var dy = Math.abs(touch.clientY - handTouchStartY);
      var dt = Date.now() - handTouchStartTime;
      var targetId = handTouchTapId;
      handTouchTapId = null;

      // 短時間の指離し（300ms以内）かつ指の移動が14px以内で、長押し拡大が発動していない場合のみシングルタップとして実行
      if (dx < 14 && dy < 14 && dt < 320 && !suppressNextHandClick) {
        lastHandCardTapTime = Date.now();
        onHandCardClick(targetId);
      }
    }, { passive: true });

    handRowEl.addEventListener('touchcancel', function () {
      handTouchTapId = null;
    }, { passive: true });

    handRowEl.addEventListener('click', function (e) {
      // 直前のtouchstart/touchendで処理済みの場合は重複呼び出しをスキップ
      if (Date.now() - lastHandCardTapTime < 500) {
        suppressNextHandClick = false;
        return;
      }
      var el = e.target.closest ? e.target.closest('.card') : null;
      if (!el) return;
      if (suppressNextHandClick) { suppressNextHandClick = false; return; }
      onHandCardClick(el.dataset.id);
    });
  }

  // カード詳細拡大表示（スマホ長押し＆PC右クリック）
  (function setupCardInspection() {
    var pressTimer = null;
    var pressedTarget = null;
    var touchStartX = 0, touchStartY = 0;
    var LONG_PRESS_MS = 320; // スマホでの快適な長押し判定時間（約0.32秒）

    function getCardFromEvent(target) {
      if (!target || !target.closest) return null;
      // 1. 手札カード
      var handCardEl = target.closest('#hand-row .card, .hand-fan-container .card, #zone-hand .card');
      if (handCardEl) {
        var hCard = hand.find(function (c) { return c.id === handCardEl.dataset.id; });
        return hCard ? { card: hCard, label: '手札カード詳細' } : null;
      }
      // 2. 対戦フィールドのモンスターカード
      if (!BOARD3) {
        if (target.closest('#zone-field, #field-body') && field) return { card: field, label: '対戦フィールド' };
        if (target.closest('#field-body-opp, #zone-opponent')) {
          var legacyOpp = fieldGuard || cpuHorseCard;
          if (legacyOpp) return { card: legacyOpp, label: fieldGuard ? '相手ブロックモンスター' : '相手フィールドのモンスター' };
        }
      }
      var mySlotEl = target.closest('#field-body .field-slot');
      if (mySlotEl && fieldSlots[parseInt(mySlotEl.dataset.slot, 10)]) {
        return { card: fieldSlots[parseInt(mySlotEl.dataset.slot, 10)], label: '対戦フィールド' };
      }
      // 2-2. 相手フィールドのモンスター／ブロックモンスターカード
      var oppSlotEl = target.closest('#field-body-opp .field-slot');
      if (oppSlotEl && cpuSlots[parseInt(oppSlotEl.dataset.slot, 10)]) {
        return { card: cpuSlots[parseInt(oppSlotEl.dataset.slot, 10)], label: '相手フィールドのモンスター' };
      }
      if (target.closest('#field-guard-stage') && fieldGuard) {
        return { card: fieldGuard, label: '相手ブロックモンスター' };
      }
      var itemZoneEl = target.closest('#zone-item');
      if (itemZoneEl && itemZone) return { card: itemZone, label: '自分のお助けカード置き場' };
      var oppItemZoneEl = target.closest('#zone-opp-item');
      if (oppItemZoneEl && cpuItemZone) return { card: cpuItemZone, label: '相手のお助けカード置き場' };
      // 3. 自分の墓地のカード
      var farmEl = target.closest('#zone-farm');
      if (farmEl && farm.length > 0) {
        return { card: farm[farm.length - 1], label: '自分の墓地（最新カード）' };
      }
      // 3-2. 相手の墓地のカード
      var oppFarmEl = target.closest('#zone-opp-farm');
      if (oppFarmEl && oppFarm.length > 0) {
        return { card: oppFarm[oppFarm.length - 1], label: '相手の墓地（最新カード）' };
      }
      // 4. フィールドカード（確認ボタンまたは枠全体）
      var sitEl = target.closest('#zone-situation, .field-situation-box, .field-situation-check-btn');
      if (sitEl && situation) {
        return { card: situation, label: 'フィールドカード' };
      }
      // 5. モーダル内カード（墓地確認、手札確認）
      var modalItemEl = target.closest('.farm-card-item');
      if (modalItemEl && modalItemEl.dataset.id) {
        var cardId = modalItemEl.dataset.id;
        var foundM = hand.find(function (c) { return c.id === cardId; }) ||
          farm.find(function (c) { return c.id === cardId; }) ||
          oppFarm.find(function (c) { return c.id === cardId; });
        if (foundM) return { card: foundM, label: 'カード詳細' };
      }
      // 6. 一般の .card 要素（データ属性 data-id を持つもの）
      var genCardEl = target.closest('.card');
      if (genCardEl && genCardEl.dataset.id) {
        var gId = genCardEl.dataset.id;
        var foundG = hand.find(function (c) { return c.id === gId; }) ||
          (field && field.id === gId ? field : null) ||
          (fieldGuard && fieldGuard.id === gId ? fieldGuard : null) ||
          (cpuHorseCard && cpuHorseCard.id === gId ? cpuHorseCard : null) ||
          (situation && situation.id === gId ? situation : null) ||
          farm.find(function (c) { return c.id === gId; }) ||
          oppFarm.find(function (c) { return c.id === gId; });
        if (foundG) return { card: foundG, label: 'カード詳細' };
      }
      return null;
    }

    // --- PC用：右クリック（contextmenu）による即時拡大プレビュー ---
    document.addEventListener('contextmenu', function (e) {
      // closeup-layerが開いている時は右クリックでも閉じる
      var layer = $('closeup-layer');
      if (layer && layer.classList.contains('show')) {
        e.preventDefault();
        CardCloseup.hide();
        return;
      }
      var info = getCardFromEvent(e.target);
      if (info && info.card) {
        e.preventDefault();
        Haptics.tap();
        CardCloseup.show(info.card, { label: info.label });
      }
    });

    // --- スマホ用：長押し（touchstart / touchend / touchmove） ---
    function onTouchStart(e) {
      if (e.touches && e.touches.length !== 1) return;
      var touch = e.touches ? e.touches[0] : null;
      if (!touch) return;
      var info = getCardFromEvent(e.target);
      if (!info || !info.card) return;

      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      pressedTarget = info;

      if (pressTimer) clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (pressedTarget && pressedTarget.card) {
          suppressNextHandClick = true;
          try { Haptics.tap(); } catch (err) { }
          CardCloseup.show(pressedTarget.card, { label: pressedTarget.label });
        }
        pressTimer = null;
      }, LONG_PRESS_MS);
    }

    function onTouchMove(e) {
      if (!pressTimer) return;
      var touch = e.touches ? e.touches[0] : null;
      if (!touch) return;
      var dx = Math.abs(touch.clientX - touchStartX);
      var dy = Math.abs(touch.clientY - touchStartY);
      if (dx > 12 || dy > 12) {
        clearTimeout(pressTimer);
        pressTimer = null;
        pressedTarget = null;
      }
    }

    function onTouchEnd() {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
      pressedTarget = null;
    }

    // --- PC用：マウス左ボタン長押し（mousedown / mousemove / mouseup） ---
    var mouseTimer = null;
    var mouseTarget = null;
    var mouseStartX = 0, mouseStartY = 0;

    document.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return; // 左クリックのみ
      var info = getCardFromEvent(e.target);
      if (!info || !info.card) return;
      mouseStartX = e.clientX;
      mouseStartY = e.clientY;
      mouseTarget = info;

      if (mouseTimer) clearTimeout(mouseTimer);
      mouseTimer = setTimeout(function () {
        if (mouseTarget && mouseTarget.card) {
          Haptics.tap();
          CardCloseup.show(mouseTarget.card, { label: mouseTarget.label });
        }
        mouseTimer = null;
        mouseTarget = null;
      }, LONG_PRESS_MS);
    });

    document.addEventListener('mousemove', function (e) {
      if (!mouseTimer) return;
      var dx = Math.abs(e.clientX - mouseStartX);
      var dy = Math.abs(e.clientY - mouseStartY);
      if (dx > 10 || dy > 10) {
        clearTimeout(mouseTimer);
        mouseTimer = null;
        mouseTarget = null;
      }
    });

    document.addEventListener('mouseup', function () {
      if (mouseTimer) {
        clearTimeout(mouseTimer);
        mouseTimer = null;
      }
      mouseTarget = null;
    });

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { passive: true });
  })();

  $('zone-deck').addEventListener('click', onDeckClick);
  if ($('restart-btn')) $('restart-btn').addEventListener('click', function () { location.reload(); });
  $('run-support-yes').addEventListener('click', function () {
    Haptics.tap();
    closeRunSupportChoice(true);
  });
  $('run-support-no').addEventListener('click', function () {
    Haptics.tap();
    closeRunSupportChoice(false);
  });
  if ($('guard-support-yes')) {
    $('guard-support-yes').addEventListener('click', function () {
      Haptics.tap();
      if (guardSupportOverride) { guardSupportOverride(true); return; }
      closeGuardSupportChoice(true);
    });
  }
  if ($('guard-support-no')) {
    $('guard-support-no').addEventListener('click', function () {
      Haptics.tap();
      if (guardSupportOverride) { guardSupportOverride(false); return; }
      closeGuardSupportChoice(false);
    });
  }

  var handPrevBtn = $('hand-prev');
  var handNextBtn = $('hand-next');
  var handRowEl = $('hand-row');
  if (handPrevBtn) {
    handPrevBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      Haptics.tap();
      if (handRowEl) {
        handRowEl.scrollBy({ left: -180, behavior: 'smooth' });
        setTimeout(updateHandNavState, 220);
      }
    });
  }
  if (handNextBtn) {
    handNextBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      Haptics.tap();
      if (handRowEl) {
        handRowEl.scrollBy({ left: 180, behavior: 'smooth' });
        setTimeout(updateHandNavState, 220);
      }
    });
  }
  if (handRowEl) {
    handRowEl.addEventListener('scroll', function () {
      updateHandNavState();
    }, { passive: true });
    handRowEl.addEventListener('wheel', function (e) {
      if (hand.length >= 8 || window.innerWidth < 860) {
        var delta = e.deltaX !== 0 ? e.deltaX : e.deltaY;
        if (delta !== 0) {
          e.preventDefault();
          handRowEl.scrollLeft += delta;
          updateHandNavState();
        }
      }
    }, { passive: false });
  }

  $('cmd-fab').addEventListener('click', function (e) {
    e.stopPropagation();
    Haptics.tap();
    var menu = $('cmd-menu');
    var willOpen = !menu.classList.contains('open');
    menu.classList.toggle('open', willOpen);
    updateFabDisplay();
  });
  $('command-bar').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.cmd-menu-btn') : null;
    if (!btn || btn.disabled) return;
    Haptics.tap();
    var cmd = btn.dataset.cmd;
    summonPicking = false;
    if (cmd === 'summon') cmdSummon();
    else if (cmd === 'run') cmdRun();
    else if (cmd === 'situation') cmdSituation();
    else if (cmd === 'item') cmdItemIdle();
    else if (cmd === 'hand') cmdHand();
    else if (cmd === 'end') cmdEndTurn();
    $('cmd-menu').classList.remove('open');
    updateFabDisplay();
  });
  // メニューの外側をタップしたら閉じる
  document.addEventListener('click', function (e) {
    var menu = $('cmd-menu');
    if (!menu || !menu.classList.contains('open')) return;
    if (e.target.closest && e.target.closest('#command-bar')) return;
    menu.classList.remove('open');
    updateFabDisplay();
  });

  // フィールドのモンスターをタップしたときの処理（続けてバトル選択や詳細表示）
  var fieldBodyEl = $('field-body');
  if (fieldBodyEl) {
    fieldBodyEl.addEventListener('click', function (e) {
      if (suppressNextHandClick) { suppressNextHandClick = false; return; }
      if (isCpuTurn) return;
      var slotEl = e.target.closest ? e.target.closest('.field-slot') : null;
      var idx;
      if (slotEl) idx = parseInt(slotEl.dataset.slot, 10);
      else if (!BOARD3) idx = activeSlot; // 通常ルール（1枠）
      else return;
      var mon = fieldSlots[idx];
      if (!mon) return;
      if (phase === 'select_horse') {
        if (ADVANCED) {
          // アドバンスルール：場に出すときにコストを払っているので、場のモンスターはエナジーなしでバトルできる
          if (!canAttackThisTurn(mon)) {
            showToast('【' + mon.name + '】はこのターンすでにバトルしました');
            Haptics.warn();
            return;
          }
          attackedIds[mon.id] = true;
          selectSlot(idx);
          selectedHorse = mon;
          selectedForces = [];
          phase = 'cost_paid';
          renderAll();
          Haptics.place();
          setNarrator('場にいる<b>【' + mon.name + '】</b>でバトルします！ エナジーは不要です。');
          showToast('【' + mon.name + '】でバトル！', 1500);
          updateCommandButtons();
          sleep(1200).then(function () { hideToast(); executeRun(); });
          return;
        }
        var cost = effectiveCost(mon);
        var forces = hand.filter(function (c) { return c.type === 'force'; });
        if (forces.length < cost) {
          showToast('エナジーカードが不足しています（必要: ' + cost + '枚）');
          setNarrator(iconImg('warning', 'img-icon-inline') + '【' + mon.name + '】のバトルに必要な<b>エナジーカードが不足しています</b>（必要: ' + cost + '枚 / 手札: ' + forces.length + '枚）');
          Haptics.warn();
          return;
        }
        selectSlot(idx);
        selectedHorse = mon;
        selectedForces = [];
        phase = 'select_force';
        renderAll();
        Haptics.place();
        if (proceedIfFreeCost(mon)) return;
        setNarrator('場にいる<b>【' + mon.name + '】</b>でバトルします！ コストとして手札から<b>エナジーカードを' + cost + '枚</b>選んで墓地に送ってください。（残り ' + cost + ' 枚）');
        showToast('【' + mon.name + '】でバトル！ エナジーカードを' + cost + '枚選んでください');
      } else if (phase === 'guard_select' && ADVANCED) {
        selectGuard(mon);
      } else if (phase === 'idle') {
        CardCloseup.show(mon, { label: 'フィールドのモンスター' });
      }
    });
  }

  /* ===================== 墓地カード一覧モーダル ===================== */
  var FarmViewer = (function () {
    var overlayEl = null;

    function getOrCreateModal() {
      if (overlayEl) return overlayEl;
      overlayEl = document.createElement('div');
      overlayEl.id = 'farm-viewer-modal';
      overlayEl.className = 'farm-viewer-overlay';
      overlayEl.setAttribute('role', 'dialog');
      overlayEl.setAttribute('aria-modal', 'true');
      overlayEl.setAttribute('aria-hidden', 'true');
      overlayEl.innerHTML =
        '<div class="farm-viewer-panel">' +
        '  <div class="farm-viewer-head">' +
        '    <div class="farm-viewer-title-wrap">' +
        '      <div class="farm-viewer-title" id="farm-viewer-title">墓地一覧</div>' +
        '    </div>' +
        '    <button class="farm-viewer-close" id="farm-viewer-close" type="button" aria-label="閉じる">' + iconImg('close') + '</button>' +
        '  </div>' +
        '  <div class="farm-viewer-stats" id="farm-viewer-stats"></div>' +
        '  <div class="farm-viewer-body" id="farm-viewer-cards"></div>' +
        '  <div class="farm-viewer-foot">' +
        '    <div class="farm-viewer-hint">※ カードをタップすると詳細を確認できます</div>' +
        '    <button class="farm-viewer-btn" id="farm-viewer-ok-btn" type="button">閉じる</button>' +
        '  </div>' +
        '</div>';

      document.body.appendChild(overlayEl);

      function closeModal() {
        overlayEl.classList.remove('show');
        overlayEl.setAttribute('aria-hidden', 'true');
      }

      overlayEl.addEventListener('click', function (e) {
        if (e.target === overlayEl) closeModal();
      });

      var closeBtn = overlayEl.querySelector('#farm-viewer-close');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);

      var okBtn = overlayEl.querySelector('#farm-viewer-ok-btn');
      if (okBtn) okBtn.addEventListener('click', closeModal);

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlayEl.classList.contains('show')) {
          closeModal();
        }
      });

      return overlayEl;
    }

    function open(type) {
      var isPlayer = (type !== 'opp');
      var cardList = isPlayer ? farm.slice() : oppFarm.slice();
      var modal = getOrCreateModal();
      var titleEl = modal.querySelector('#farm-viewer-title');
      var statsEl = modal.querySelector('#farm-viewer-stats');
      var cardsEl = modal.querySelector('#farm-viewer-cards');

      if (titleEl) titleEl.textContent = (isPlayer ? '自分の墓地' : '相手の墓地') + '（全 ' + cardList.length + ' 枚）';

      // 種類別カウントのサマリーバッジ
      var horseCount = cardList.filter(function (c) { return c.type === 'horse'; }).length;
      var forceCount = cardList.filter(function (c) { return c.type === 'force'; }).length;
      var itemCount = cardList.filter(function (c) { return c.type === 'item' || c.type === 'jockey'; }).length;
      var sitCount = cardList.filter(function (c) { return c.type === 'situation'; }).length;

      var statsHtml =
        '<span class="fv-stat-chip type-horse">モンスター ' + horseCount + '</span>' +
        '<span class="fv-stat-chip type-force">エナジー ' + forceCount + '</span>' +
        '<span class="fv-stat-chip type-item">アイテム ' + itemCount + '</span>' +
        (sitCount > 0 ? '<span class="fv-stat-chip type-situation">フィールド ' + sitCount + '</span>' : '');
      if (statsEl) statsEl.innerHTML = statsHtml;

      // カード一覧の描画
      if (!cardList.length) {
        cardsEl.innerHTML = '<div class="farm-viewer-empty">現在墓地にカードはありません</div>';
      } else {
        cardsEl.innerHTML = '';
        // 直近に置かれたカード（配列の末尾）から順に表示（新しい順）
        var reversed = cardList.slice().reverse();
        reversed.forEach(function (card, index) {
          var itemEl = document.createElement('div');
          itemEl.className = 'farm-viewer-card-item type-' + card.type;
          itemEl.setAttribute('role', 'button');
          itemEl.setAttribute('tabindex', '0');
          itemEl.title = card.name + '（タップして詳細表示）';

          var artHtml = '';
          if (card.img) {
            artHtml = '<div class="fv-card-thumb has-img" style="background-image:url(' + card.img + ');"></div>';
          } else {
            artHtml = '<div class="fv-card-thumb">' + (card.icon || iconImg('card')) + '</div>';
          }

          var statHtml = '';
          if (card.type === 'horse') {
            statHtml = '<div class="fv-card-stat"><span class="fv-stat-cost">コスト ' + (card.cost || 2) + '</span><span class="fv-stat-run">バトル数 ' + (card.run || 0) + '</span><span class="fv-stat-guard">ブロック ' + (card.guard || 0) + '</span></div>';
          } else if (card.type === 'item' || card.type === 'jockey') {
            statHtml = '<div class="fv-card-stat fv-stat-text">' + (card.stat || '効果あり') + '</div>';
          } else if (card.type === 'force') {
            statHtml = '<div class="fv-card-stat fv-stat-text">バトルコスト用</div>';
          } else if (card.type === 'situation') {
            statHtml = '<div class="fv-card-stat fv-stat-text">' + (card.stat || 'フィールド効果') + '</div>';
          }

          var orderNum = cardList.length - index;
          itemEl.innerHTML =
            artHtml +
            '<div class="fv-card-info">' +
            '  <div class="fv-card-name-row">' +
            '    <span class="fv-card-order">#' + orderNum + '</span>' +
            '    <span class="fv-card-name">' + (card.name || 'カード') + '</span>' +
            '  </div>' +
            statHtml +
            '</div>';

          itemEl.addEventListener('click', function (e) {
            e.stopPropagation();
            try { Haptics.tap(); } catch (err) { }
            CardCloseup.show(card, { label: (isPlayer ? '自分の墓地' : '相手の墓地') + ' #' + orderNum });
          });

          cardsEl.appendChild(itemEl);
        });
      }

      modal.classList.add('show');
      modal.setAttribute('aria-hidden', 'false');
      try { Haptics.tap(); } catch (err) { }
    }

    return {
      open: open
    };
  })();

  /* ===================== 手札カード一覧モーダル ===================== */
  var HandViewer = (function () {
    var overlayEl = null;

    function getOrCreateModal() {
      if (overlayEl) return overlayEl;
      overlayEl = document.createElement('div');
      overlayEl.id = 'hand-viewer-modal';
      overlayEl.className = 'farm-viewer-overlay';
      overlayEl.setAttribute('role', 'dialog');
      overlayEl.setAttribute('aria-modal', 'true');
      overlayEl.setAttribute('aria-hidden', 'true');
      overlayEl.innerHTML =
        '<div class="farm-viewer-panel">' +
        '  <div class="farm-viewer-head">' +
        '    <div class="farm-viewer-title-wrap">' +
        '      <div class="farm-viewer-title" id="hand-viewer-title">自分の手札</div>' +
        '    </div>' +
        '    <button class="farm-viewer-close" id="hand-viewer-close" type="button" aria-label="閉じる">' + iconImg('close') + '</button>' +
        '  </div>' +
        '  <div class="farm-viewer-stats" id="hand-viewer-stats"></div>' +
        '  <div class="farm-viewer-body" id="hand-viewer-cards"></div>' +
        '  <div class="farm-viewer-foot">' +
        '    <div class="farm-viewer-hint">※ カードをタップすると詳細を確認できます</div>' +
        '    <button class="farm-viewer-btn" id="hand-viewer-ok-btn" type="button">閉じる</button>' +
        '  </div>' +
        '</div>';

      document.body.appendChild(overlayEl);

      function closeModal() {
        overlayEl.classList.remove('show');
        overlayEl.setAttribute('aria-hidden', 'true');
      }

      overlayEl.addEventListener('click', function (e) {
        if (e.target === overlayEl) closeModal();
      });

      var closeBtn = overlayEl.querySelector('#hand-viewer-close');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);

      var okBtn = overlayEl.querySelector('#hand-viewer-ok-btn');
      if (okBtn) okBtn.addEventListener('click', closeModal);

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && overlayEl.classList.contains('show')) {
          closeModal();
        }
      });

      return overlayEl;
    }

    function open() {
      var cardList = hand.slice();
      var modal = getOrCreateModal();
      var titleEl = modal.querySelector('#hand-viewer-title');
      var statsEl = modal.querySelector('#hand-viewer-stats');
      var cardsEl = modal.querySelector('#hand-viewer-cards');

      if (titleEl) titleEl.textContent = '自分の手札（全 ' + cardList.length + ' 枚）';

      // 種類別カウントのサマリーバッジ
      var horseCount = cardList.filter(function (c) { return c.type === 'horse'; }).length;
      var forceCount = cardList.filter(function (c) { return c.type === 'force'; }).length;
      var itemCount = cardList.filter(function (c) { return c.type === 'item' || c.type === 'jockey'; }).length;
      var sitCount = cardList.filter(function (c) { return c.type === 'situation'; }).length;

      var statsHtml =
        '<span class="fv-stat-chip type-horse">モンスター ' + horseCount + '</span>' +
        '<span class="fv-stat-chip type-force">エナジー ' + forceCount + '</span>' +
        '<span class="fv-stat-chip type-item">アイテム ' + itemCount + '</span>' +
        (sitCount > 0 ? '<span class="fv-stat-chip type-situation">フィールド ' + sitCount + '</span>' : '');
      if (statsEl) statsEl.innerHTML = statsHtml;

      // カード一覧の描画
      if (!cardList.length) {
        cardsEl.innerHTML = '<div class="farm-viewer-empty">現在手札にカードはありません</div>';
      } else {
        cardsEl.innerHTML = '';
        cardList.forEach(function (card, index) {
          var itemEl = document.createElement('div');
          itemEl.className = 'farm-viewer-card-item type-' + card.type;
          itemEl.setAttribute('role', 'button');
          itemEl.setAttribute('tabindex', '0');
          itemEl.title = card.name + '（タップして詳細表示）';

          var artHtml = '';
          if (card.img) {
            artHtml = '<div class="fv-card-thumb has-img" style="background-image:url(' + card.img + ');"></div>';
          } else {
            artHtml = '<div class="fv-card-thumb">' + (card.icon || iconImg('card')) + '</div>';
          }

          var statHtml = '';
          if (card.type === 'horse') {
            statHtml = '<div class="fv-card-stat"><span class="fv-stat-cost">コスト ' + (card.cost || 2) + '</span><span class="fv-stat-run">バトル数 ' + (card.run || 0) + '</span><span class="fv-stat-guard">ブロック ' + (card.guard || 0) + '</span></div>';
          } else if (card.type === 'item' || card.type === 'jockey') {
            statHtml = '<div class="fv-card-stat fv-stat-text">' + (card.stat || '効果あり') + '</div>';
          } else if (card.type === 'force') {
            statHtml = '<div class="fv-card-stat fv-stat-text">バトルコスト用</div>';
          } else if (card.type === 'situation') {
            statHtml = '<div class="fv-card-stat fv-stat-text">' + (card.stat || 'フィールド効果') + '</div>';
          }

          var orderNum = index + 1;
          itemEl.innerHTML =
            artHtml +
            '<div class="fv-card-info">' +
            '  <div class="fv-card-name-row">' +
            '    <span class="fv-card-order">#' + orderNum + '</span>' +
            '    <span class="fv-card-name">' + (card.name || 'カード') + '</span>' +
            '  </div>' +
            statHtml +
            '</div>';

          itemEl.addEventListener('click', function (e) {
            e.stopPropagation();
            try { Haptics.tap(); } catch (err) { }
            CardCloseup.show(card, { label: '手札カード詳細 #' + orderNum });
          });

          cardsEl.appendChild(itemEl);
        });
      }

      modal.classList.add('show');
      modal.setAttribute('aria-hidden', 'false');
      try { Haptics.tap(); } catch (err) { }
    }

    return {
      open: open
    };
  })();

  function showFarmConfirmPopup(type) {
    hideToast();
    var popup = $('farm-confirm-popup');
    if (!popup) {
      FarmViewer.open(type);
      return;
    }
    var isPlayer = (type !== 'opp');
    var titleEl = $('farm-confirm-title');
    var descEl = $('farm-confirm-desc');
    if (titleEl) titleEl.textContent = isPlayer ? '自分の墓地' : '相手の墓地';
    if (descEl) descEl.textContent = '墓地を確認しますか？';

    popup.style.display = 'flex';

    var yesBtn = $('farm-confirm-yes');
    var noBtn = $('farm-confirm-no');
    var newYes = yesBtn.cloneNode(true);
    var newNo = noBtn.cloneNode(true);
    yesBtn.parentNode.replaceChild(newYes, yesBtn);
    noBtn.parentNode.replaceChild(newNo, noBtn);

    function closePopup() {
      popup.style.display = 'none';
    }

    newYes.addEventListener('click', function (e) {
      e.stopPropagation();
      closePopup();
      FarmViewer.open(type);
    });

    newNo.addEventListener('click', function (e) {
      e.stopPropagation();
      closePopup();
    });

    popup.onclick = function (e) {
      if (e.target === popup) {
        closePopup();
      }
    };
  }

  // 自分の墓地をクリックしたときの処理
  var farmZoneEl = $('zone-farm');
  if (farmZoneEl) {
    farmZoneEl.addEventListener('click', function (e) {
      if (suppressNextHandClick) { suppressNextHandClick = false; return; }
      if (phase === 'select_force' || phase === 'discard_select' || phase === 'summon_cost') return; // 手札から送るフェーズ中は干渉しない
      showFarmConfirmPopup('player');
    });
  }

  // 相手の墓地をクリックしたときの処理
  var oppFarmZoneEl = $('zone-opp-farm');
  if (oppFarmZoneEl) {
    oppFarmZoneEl.addEventListener('click', function (e) {
      if (suppressNextHandClick) { suppressNextHandClick = false; return; }
      showFarmConfirmPopup('opp');
    });
  }

  var oppFieldBodyEl = $('field-body-opp');
  if (oppFieldBodyEl) {
    oppFieldBodyEl.addEventListener('click', function (e) {
      var slotEl = e.target.closest ? e.target.closest('.field-slot') : null;
      var target = slotEl ? cpuSlots[parseInt(slotEl.dataset.slot, 10)] : (!BOARD3 ? (fieldGuard || cpuHorseCard) : null);
      if (target) {
        CardCloseup.show(target, { label: '相手フィールドのモンスター' });
      }
    });
  }
  var guardStageEl = $('field-guard-stage');
  if (guardStageEl) {
    guardStageEl.style.pointerEvents = 'auto';
    guardStageEl.addEventListener('click', function () {
      if (fieldGuard) CardCloseup.show(fieldGuard, { label: '相手のブロックモンスター' });
    });
  }
  (function setupHoloShine() {
    var MAX_TILT = 8; // degrees
    function updateFromPoint(el, clientX, clientY) {
      var r = el.getBoundingClientRect();
      var px = (clientX - r.left) / r.width;   // 0..1
      var py = (clientY - r.top) / r.height;   // 0..1
      px = Math.max(0, Math.min(1, px));
      py = Math.max(0, Math.min(1, py));
      var rx = (0.5 - py) * MAX_TILT * 2; // tilt up/down
      var ry = (px - 0.5) * MAX_TILT * 2; // tilt left/right
      el.style.setProperty('--holo-x', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--holo-y', (py * 100).toFixed(1) + '%');
      el.style.setProperty('--holo-rx', rx.toFixed(2) + 'deg');
      el.style.setProperty('--holo-ry', ry.toFixed(2) + 'deg');
      el.style.setProperty('--holo-op', '1');
    }
    function reset(el) {
      el.style.setProperty('--holo-op', '0');
      el.style.setProperty('--holo-rx', '0deg');
      el.style.setProperty('--holo-ry', '0deg');
      el.classList.remove('holo-active');
    }
    function findCard(target) { return target && target.closest ? target.closest('.hand-row .card') : null; }
    var activeEl = null;
    $('hand-row').addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      var el = document.elementFromPoint(t.clientX, t.clientY);
      var card = findCard(el);
      if (activeEl && activeEl !== card) { reset(activeEl); }
      if (card) { card.classList.add('holo-active'); updateFromPoint(card, t.clientX, t.clientY); activeEl = card; }
    }, { passive: true });
    $('hand-row').addEventListener('touchend', function () { if (activeEl) { reset(activeEl); activeEl = null; } }, { passive: true });
    $('hand-row').addEventListener('mousemove', function (e) {
      var card = findCard(e.target);
      if (activeEl && activeEl !== card) { reset(activeEl); }
      if (card) { card.classList.add('holo-active'); updateFromPoint(card, e.clientX, e.clientY); activeEl = card; }
    });
    $('hand-row').addEventListener('mouseleave', function () { if (activeEl) { reset(activeEl); activeEl = null; } });
  })();

  /* ===================== haptic feedback ===================== */
  var Haptics = (function () {
    var supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    function fire(pattern) { if (supported) { try { navigator.vibrate(pattern); } catch (e) { } } }
    return {
      tap: function () { fire(8); },        // light UI tap (buttons)
      select: function () { fire(12); },    // card selected / lifted
      place: function () { fire([10, 30, 16]); }, // card lands on the field
      warn: function () { fire([16, 40, 16, 40, 16]); }, // invalid action / shake
      hit: function () { fire([30, 20, 50]); } // 自分がダメージを受けた
    };
  })();

  /* ===================== perspective toggle ===================== */
  (function setupPerspectiveToggle() {
    var btn = $('perspective-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      Haptics.tap();
      var on = document.body.classList.toggle('field-3d');
      btn.classList.toggle('is-on', on);
    });
  })();

  /* ===================== mobile settings panel (angle / depth / zoom) ===================== */
  (function setupSettingsPanel() {
    var gear = $('settings-gear');
    var overlay = $('settings-overlay');
    if (!gear || !overlay) return;
    var closeBtn = $('settings-close');
    var tiltRange = $('tilt-range');
    var tiltValue = $('tilt-value');
    var depthRange = $('depth-range');
    var depthValue = $('depth-value');
    var zoomRange = $('zoom-range');
    var zoomValue = $('zoom-value');
    var bgOpacityRange = $('bg-opacity-range');
    var bgOpacityValue = $('bg-opacity-value');
    var touchToggle = $('touch-tilt-toggle');

    var resetBtn = $('settings-reset');
    var presetBtns = overlay.querySelectorAll('.preset-btn[data-angle]');
    var legacyChips = document.querySelectorAll('#tilt-select .tilt-opt[data-angle]');

    function computeDefaultZoom() {
      return ADVANCED ? 113 : 118; // 通常ルールは118%、アドバンスは113%
    }
    var userAdjustedZoom = false;
    var userAdjustedDepth = false;
    var DEFAULTS = { tilt: 10, depth: 1300, zoom: computeDefaultZoom() };
    var baseTilt = DEFAULTS.tilt;

    // ---- 傾き角度に連動した自動パースペクティブ計算 ----------------------
    // rotateX(θ) + perspective(P) で下端(50% 100%)を軸に傾けると、軸から
    // 距離 d だけ離れた要素は d * sin(θ) だけ奥（-Z方向）へ押し出され、
    // 画面上では P / (P + d*sinθ) 倍に縮んで見える（遠近圧縮）。
    // P を固定したまま θ だけ大きくすると sinθ が急増し、軸から遠い1行目
    // （相手のモンスターカード列）ほど強く圧縮されて枠が重なってしまう。
    // そこで「10°・1300px」を基準に sinθ/P の比が常に一定になるよう P を
    // 角度に応じて自動的に引き伸ばし、どの角度でも10°時と同じ縮み具合＝
    // 同じレイアウト比率を保つようにする。
    var TILT_REF_DEG = 25; // 基準(25°で1300px)は据え置き。初期角度を変えても各角度の見え方は変わらない
    var TILT_REF_PERSPECTIVE = DEFAULTS.depth;
    var TILT_REF_SIN = Math.sin(TILT_REF_DEG * Math.PI / 180);
    var DEPTH_MIN = 500;
    var DEPTH_MAX = 3000;

    function autoPerspectiveForTilt(deg) {
      var d = Math.max(0, Number(deg) || 0);
      if (d <= 0) return TILT_REF_PERSPECTIVE;
      var ratio = Math.sin(d * Math.PI / 180) / TILT_REF_SIN;
      var px = TILT_REF_PERSPECTIVE * ratio;
      return Math.round(Math.max(DEPTH_MIN, Math.min(DEPTH_MAX, px)) / 10) * 10;
    }

    function applyTiltVar(deg) {
      var d = Math.max(0, Math.min(60, Number(deg) === 0 ? 0 : (Number(deg) || 0)));
      document.body.style.setProperty('--tilt-angle', d + 'deg');
      var isDesktop = typeof window !== 'undefined' && window.innerWidth >= 860;

      // 傾き角度（0°〜60°）に応じて余白・隙間ができないよう、
      // 3D遠近短縮（rotateX）に合わせてフィールド・ナレーター・手札を連続的・動的に引き上げる
      var shiftY;
      var nTop, nBottom;
      var hTop, hShift, hScale;

      if (isDesktop) {
        // デスクトップ計算:
        // 0°: shiftY=0, nTop=-10, nBottom=14, hTop=6, hShift=0 (gap ~22px)
        // 10° (Flat): shiftY=-180, nTop=-20, nBottom=10, hTop=0, hShift=-10 (gap ~30px)
        // 25° (Perspective): shiftY=-285, nTop=-30, nBottom=6, hTop=-8, hShift=-20 (gap ~32px)
        // 60° (High Tilt): shiftY=-470, nTop=-48, nBottom=0, hTop=-24, hShift=-45 (gap ~38px)
        if (d <= 0) {
          shiftY = 0;
          nTop = -10;
          nBottom = 14;
          hTop = 6;
          hShift = 0;
        } else if (d <= 10) {
          var r0 = d / 10;
          shiftY = -r0 * 180;
          nTop = -10 - r0 * 10;
          nBottom = 14 - r0 * 4;
          hTop = 6 - r0 * 6;
          hShift = -r0 * 10;
        } else if (d <= 25) {
          var r1 = (d - 10) / 15;
          shiftY = -180 - r1 * 105;
          nTop = -20 - r1 * 10;
          nBottom = 10 - r1 * 4;
          hTop = 0 - r1 * 8;
          hShift = -10 - r1 * 10;
        } else {
          var r2 = (d - 25) / 35;
          shiftY = -285 - r2 * 185;
          nTop = -30 - r2 * 18;
          nBottom = 6 - r2 * 6;
          hTop = -8 - r2 * 16;
          hShift = -20 - r2 * 25;
        }
        hScale = 1.0 + Math.min(0.08, (d / 25) * 0.04);
      } else {
        // モバイル計算:
        // 0°: shiftY=0, nTop=0, nBottom=10, hShift=0 (gap ~14px)
        // 10° (Flat): shiftY=-45, nTop=-3, nBottom=8, hShift=-10 (gap ~30px)
        // 25° (Perspective): shiftY=-75, nTop=-6, nBottom=6, hShift=-22 (gap ~32px)
        // 60° (High Tilt): shiftY=-195, nTop=-18, nBottom=0, hShift=-60 (gap ~35px)
        if (d <= 0) {
          shiftY = 0;
          nTop = 0;
          nBottom = 10;
          hShift = 0;
        } else if (d <= 10) {
          var rm0 = d / 10;
          shiftY = -rm0 * 45;
          nTop = -rm0 * 3;
          nBottom = 10 - rm0 * 2;
          hShift = -rm0 * 10;
        } else if (d <= 25) {
          var rm1 = (d - 10) / 15;
          shiftY = -45 - rm1 * 30;
          nTop = -3 - rm1 * 3;
          nBottom = 8 - rm1 * 2;
          hShift = -10 - rm1 * 12;
        } else {
          var rm2 = (d - 25) / 35;
          shiftY = -75 - rm2 * 120;
          nTop = -6 - rm2 * 12;
          nBottom = 6 - rm2 * 6;
          hShift = -22 - rm2 * 38;
        }
        hTop = 0;
        hScale = 1.0 + Math.min(0.12, (d / 25) * 0.08);
      }

      document.body.style.setProperty('--field-tilt-shift-y', shiftY.toFixed(1) + 'px');
      document.body.style.setProperty('--field-tilt-margin-bottom', '0px');
      document.body.style.setProperty('--narrator-margin-top', nTop.toFixed(1) + 'px');
      document.body.style.setProperty('--narrator-margin-bottom', nBottom.toFixed(1) + 'px');
      document.body.style.setProperty('--hand-margin-top', hTop.toFixed(1) + 'px');
      document.body.style.setProperty('--hand-shift-y', hShift.toFixed(1) + 'px');
      document.body.style.setProperty('--hand-tilt-scale', hScale.toFixed(2));

      // ユーザーが「奥行き」スライダーを手動操作していない限り、傾き角度に
      // 連動してパースペクティブ距離を自動調整し、10°時と同じ見た目比率を維持する
      if (!userAdjustedDepth) {
        var autoPx = autoPerspectiveForTilt(d);
        document.body.style.setProperty('--field-perspective', autoPx + 'px');
        if (depthRange) depthRange.value = autoPx;
        if (depthValue) depthValue.textContent = autoPx + 'px';
      }
      var rounded = Math.round(d);
      document.body.dataset.tilt = String(rounded);
      document.body.classList.toggle('tilt-20-plus', d >= 18);
      if (typeof adjustFieldDiagonalLayout === 'function') {
        // スライダードラッグ中は input イベントが高頻度で飛ぶため、
        // getBoundingClientRect を伴う重なり補正は rAF で1フレーム1回に間引く
        if (!applyTiltVar._adjRaf) {
          applyTiltVar._adjRaf = requestAnimationFrame(function () {
            applyTiltVar._adjRaf = null;
            adjustFieldDiagonalLayout();
          });
        }
      }
      // 角度を変えたら、相手の山札・墓地が隠れないよう倍率と位置（ナレーター含む）も合わせて調整する
      // （傾きのアニメーション .45s が終わってから正しい位置を測り直す）
      if (typeof FieldCamera !== 'undefined' && FieldCamera && FieldCamera.refit) {
        clearTimeout(applyTiltVar._refitTimer);
        applyTiltVar._refitTimer = setTimeout(FieldCamera.refit, 560);
      }
    }

    function setTilt(deg) {
      deg = Math.max(0, Math.min(60, Number(deg) === 0 ? 0 : (Number(deg) || 0)));
      baseTilt = deg;
      applyTiltVar(deg);
      if (tiltRange) tiltRange.value = deg;
      if (tiltValue) tiltValue.textContent = deg + '°';
      presetBtns.forEach(function (b) { b.classList.toggle('active', Number(b.dataset.angle) === deg); });
      legacyChips.forEach(function (o) { o.classList.toggle('active', o.dataset.angle === String(deg)); });
    }
    window._setTilt = setTilt;
    function setDepth(px) {
      px = Math.max(DEPTH_MIN, Math.min(DEPTH_MAX, Number(px) || DEFAULTS.depth));
      document.body.style.setProperty('--field-perspective', px + 'px');
      if (depthRange) depthRange.value = px;
      if (depthValue) depthValue.textContent = px + 'px';
    }
    function setZoom(pct, animate) {
      var minPct = 100;
      pct = Math.max(minPct, Math.min(200, Number(pct) || DEFAULTS.zoom));
      if (zoomRange) {
        zoomRange.min = String(minPct);
        zoomRange.value = pct;
      }
      if (zoomValue) zoomValue.textContent = pct + '%';
      if (FieldCamera && typeof FieldCamera.setBaseScale === 'function') {
        // ドラッグ中（input）はアニメーション無しで即時反映し、
        // 離した時（change）だけ滑らかに吸い付かせる
        FieldCamera.setBaseScale(pct / 100, animate !== false);
      }
    }

    function setBgOpacity(pct) {
      pct = Math.max(10, Math.min(100, Number(pct) || 80));
      document.body.style.setProperty('--bg-field-opacity', (pct / 100).toFixed(2));
      if (bgOpacityRange) bgOpacityRange.value = pct;
      if (bgOpacityValue) bgOpacityValue.textContent = pct + '%';
      try {
        localStorage.setItem('dw_bg_opacity', pct);
      } catch (e) { }
    }

    setTilt(DEFAULTS.tilt);
    setDepth(DEFAULTS.depth);
    setZoom(DEFAULTS.zoom);

    var initialBgOpacity = 80;
    try {
      var savedOp = localStorage.getItem('dw_bg_opacity');
      if (savedOp !== null && savedOp !== undefined) {
        var n = Number(savedOp);
        if (!isNaN(n) && n >= 10 && n <= 100) initialBgOpacity = n;
      }
    } catch (e) { }
    setBgOpacity(initialBgOpacity);

    window.addEventListener('resize', function () {
      applyTiltVar(baseTilt);
      if (!userAdjustedZoom) {
        DEFAULTS.zoom = computeDefaultZoom();
        setZoom(DEFAULTS.zoom);
      }
    });

    gear.addEventListener('click', function () {
      Haptics.tap();
      overlay.classList.add('show');
    });
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        Haptics.tap();
        overlay.classList.remove('show');
      });
    }
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.classList.remove('show');
    });

    // タブ切替 (ゲーム設定 / 視点・カメラ)
    var tabBtns = overlay.querySelectorAll('.settings-tab-btn');
    var tabContents = overlay.querySelectorAll('.settings-tab-content');
    tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        Haptics.tap();
        var target = btn.dataset.tab;
        tabBtns.forEach(function (b) {
          var isCurrent = (b === btn);
          b.classList.toggle('active', isCurrent);
          b.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
        });
        tabContents.forEach(function (c) {
          c.classList.toggle('active', c.dataset.tab === target);
        });
      });
    });

    presetBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        Haptics.tap();
        setTilt(b.dataset.angle);
      });
    });
    legacyChips.forEach(function (b) {
      b.addEventListener('click', function () {
        Haptics.tap();
        setTilt(b.dataset.angle);
      });
    });
    if (tiltRange) {
      tiltRange.addEventListener('input', function () {
        // ドラッグ中は遷移を短くしてスライダーへ追従（かくつき防止）
        document.body.classList.add('tilt-scrubbing');
        setTilt(tiltRange.value);
      });
      tiltRange.addEventListener('change', function () {
        document.body.classList.remove('tilt-scrubbing');
      });
    }
    if (depthRange) {
      depthRange.addEventListener('input', function () {
        userAdjustedDepth = true;
        // 傾きと同様、ドラッグ中は遷移を短くして追従性を上げる
        document.body.classList.add('tilt-scrubbing');
        setDepth(depthRange.value);
      });
      depthRange.addEventListener('change', function () {
        document.body.classList.remove('tilt-scrubbing');
      });
    }
    if (zoomRange) {
      zoomRange.addEventListener('input', function () {
        userAdjustedZoom = true;
        setZoom(zoomRange.value, false);
      });
      zoomRange.addEventListener('change', function () {
        setZoom(zoomRange.value, true);
      });
    }
    if (bgOpacityRange) {
      bgOpacityRange.addEventListener('input', function () {
        setBgOpacity(bgOpacityRange.value);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        Haptics.tap();
        userAdjustedZoom = false;
        userAdjustedDepth = false;
        DEFAULTS.zoom = computeDefaultZoom();
        setTilt(DEFAULTS.tilt);
        setDepth(DEFAULTS.depth);
        setZoom(DEFAULTS.zoom);
        setBgOpacity(80);
        if (touchToggle) touchToggle.checked = true;
        pointerTiltEnabled = true;
      });
    }

    var returnStartBtn = $('btn-return-start');
    if (returnStartBtn) {
      returnStartBtn.addEventListener('click', function () {
        try { if (typeof Haptics !== 'undefined' && Haptics.tap) Haptics.tap(); } catch (err) { }
        if (window.confirm('スタート画面（タイトル画面）に戻りますか？\n※現在の対戦内容はリセットされます。')) {
          overlay.classList.remove('show');
          window.location.href = 'index.html';
        }
      });
    }

  })();

  /* ===================== popup / banner style switch (White / Dark) ===================== */
  (function setupPopupStyleSwitch() {
    var wrap = $('popup-style-switch');
    if (!wrap) return;
    var opts = wrap.querySelectorAll('[data-popup-style]');

    function applyPopupStyle(style) {
      var dark = (style === 'dark');
      document.body.classList.toggle('popup-dark', dark);
      opts.forEach(function (opt) {
        opt.classList.toggle('active', opt.dataset.popupStyle === (dark ? 'dark' : 'white'));
      });
      try { localStorage.setItem('dw_popup_style', dark ? 'dark' : 'white'); } catch (e) { }
    }

    var saved = 'white';
    try { saved = localStorage.getItem('dw_popup_style') || 'white'; } catch (e) { }
    applyPopupStyle(saved);

    opts.forEach(function (opt) {
      opt.addEventListener('click', function () {
        Haptics.tap();
        applyPopupStyle(opt.dataset.popupStyle);
      });
    });
  })();

  /* ===================== field theme switch (Cyber / Dark / Nature) ===================== */
  (function setupThemeSwitch() {
    var switchWrap = $('theme-switch');
    if (!switchWrap) return;
    var opts = switchWrap.querySelectorAll('.theme-opt');

    function applyTheme(theme) {
      document.body.classList.remove('field-cyber', 'field-white', 'field-nature', 'theme-cyber', 'field-racetrack');

      if (theme === 'racetrack') {
        document.body.classList.add('field-racetrack');
        document.body.dataset.theme = 'racetrack';
      // 「Nature」背景は廃止：保存済みの設定が nature / classic でも、下のフォールバック（Cyber）になる
      } else if (theme === 'cyber') {
        document.body.classList.add('theme-cyber');
        document.body.dataset.theme = 'cyber';
      } else if (theme === 'dark') {
        // dark theme (standard)
        document.body.classList.add('field-cyber');
        document.body.dataset.theme = 'dark';
      } else {
        // fallback (e.g. legacy 'white' saved in localStorage)
        theme = 'cyber';
        document.body.classList.add('theme-cyber');
        document.body.dataset.theme = 'cyber';
      }

      opts.forEach(function (opt) {
        var optTheme = opt.dataset.theme;
        var match = (optTheme === theme) ||
          (theme === 'nature' && optTheme === 'classic') ||
          (theme === 'classic' && optTheme === 'nature');
        opt.classList.toggle('active', match);
      });

      try {
        localStorage.setItem('dw_theme', theme);
      } catch (e) { }

      try {
        window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
      } catch (e) { }
    }

    var initialTheme = 'cyber';
    try {
      var saved = localStorage.getItem('dw_theme');
      if (saved && saved !== 'white') initialTheme = saved;
    } catch (e) { }
    applyTheme(initialTheme);

    opts.forEach(function (opt) {
      opt.addEventListener('click', function () {
        Haptics.tap();
        applyTheme(opt.dataset.theme);
      });
    });
  })();

  /* ===================== mode switch (スライドスイッチ: チュートリアル / 自分で操作) ===================== */
  var applyModeGlobal = null;
  (function setupModeSwitch() {
    var switchWrap = $('mode-switch');
    if (!switchWrap) return;
    var opts = switchWrap.querySelectorAll('.mode-opt');

    // 自分で操作モードのコマンドバーは、3D傾き(rotateX)・ズーム(scale)がかかる
    // .field-image-wrap の外（<body>直下）へ出して、位置・大きさを画面に固定する。
    // （transform を持つ祖先の中に置くと position:fixed も変形に巻き込まれるため）
    function placeCommandBar(manual) {
      var bar = $('command-bar');
      var wrap = $('field-image-wrap');
      if (!bar || !wrap) return;
      if (manual) {
        if (bar.parentNode !== document.body) document.body.appendChild(bar);
      } else if (bar.parentNode !== wrap) {
        var deck = $('zone-deck');
        if (deck && deck.parentNode === wrap) wrap.insertBefore(bar, deck);
        else wrap.appendChild(bar);
      }
    }

    function applyMode(mode) {
      placeCommandBar(mode === 'manual');
      document.body.classList.toggle('manual-mode', mode === 'manual');
      opts.forEach(function (opt) {
        opt.classList.toggle('active', opt.dataset.mode === mode);
      });
      if (mode === 'manual') {
        startManualMode();
      } else {
        startTutorialMode();
      }
    }
    applyModeGlobal = applyMode;

    opts.forEach(function (opt) {
      opt.addEventListener('click', function () {
        Haptics.tap();
        applyMode(opt.dataset.mode);
      });
    });
  })();

  /* ===================== pinch-to-zoom (field mat) ===================== */
  var FieldCamera = (function () {
    var el = $('field-image-wrap');
    if (!el) return { pulseTo: function () { }, focusRect: function () { }, reset: function () { }, setBaseScale: function () { }, isBusy: function () { return false; } };
    var isMobile = function () { return typeof window !== 'undefined' && window.innerWidth < 860; };
    var baseScale = ADVANCED ? 1.13 : 1.18; // デフォルトのカメラズーム：通常ルール118%／アドバンス113%
    function getMinScale() {
      // 最小倍率を1.0（100%）に固定
      return 1.0;
    }
    var MAX_SCALE = 2.6;
    var state = { scale: baseScale, tx: 0, ty: 0 };
    var busy = false; // true while a scripted camera animation is running

    // デスクトップで相手の山札・墓地置き場が上部バーの裏に隠れないよう、
    // 初期状態（ユーザーがズーム／パンしていない時）に限り、倍率を少し下げて位置を下げる
    function isBaseState() {
      return Math.abs(state.scale - baseScale) < 0.001 && state.tx === 0 && state.ty === 0;
    }
    function fitView() {
      var board = $('board'), a = $('zone-opp-deck'), b = $('zone-opp-farm');
      if (!board || !a || !b) return null;
      var limit = board.getBoundingClientRect().top + 30; // 山札・墓地のラベル分の余白を含む
      // 相手の情報パネル（あいて／HP）が山札・墓地と横に重なる画面（スマホ・タブレット）では、パネルの下に収める
      var strip = document.querySelector('.opponent-strip');
      if (strip) {
        var sr = strip.getBoundingClientRect();
        [a, b].forEach(function (z) {
          var zr = z.getBoundingClientRect();
          if (zr.right > sr.left && zr.left < sr.right) limit = Math.max(limit, sr.bottom + 8);
        });
      }
      var cap = Math.round(window.innerHeight * 0.10);   // 画面上で下げてよい最大量(px)
      var topOf = function () { return Math.min(a.getBoundingClientRect().top, b.getBoundingClientRect().top); };
      var put = function (dy, sc) { el.style.transform = 'translate(0px,' + dy + 'px) scale(' + sc + ')'; };
      var myDeck = $('zone-deck');
      var bottomOf = function () { return myDeck ? myDeck.getBoundingClientRect().bottom : 0; };
      el.style.transition = 'none';
      put(0, state.scale);
      var deckBottom0 = bottomOf(); // 調整前の自分の山札の下端（ナレーターを同じだけ動かすための基準）
      var sc = state.scale, needed = 0, top0 = 0;
      for (var n = 0; n < 16; n++) {
        put(0, sc);
        top0 = topOf();
        needed = limit - top0;
        if (needed <= cap || sc <= 0.85) break;
        sc = Math.max(0.85, sc - 0.02);
      }
      var shift = Math.max(0, Math.min(cap, Math.round(needed)));
      if (shift === 0) {
        put(0, sc);
        return { scale: sc, dy: 0, shift: myDeck ? Math.round(bottomOf() - deckBottom0) : 0 };
      }
      // フィールドは傾いた面の上にあるため、translateY の量と画面上の移動量は一致しない。実測して換算する
      put(40, sc);
      var k = (topOf() - top0) / 40;
      var dy = k > 0.05 ? Math.round(shift / k) : shift;
      put(dy, sc);
      // ナレーターは、自分の山札・墓地が下がった量だけ下げて、山札・墓地と手札の間に保つ
      return { scale: sc, dy: dy, shift: (myDeck ? Math.round(bottomOf() - deckBottom0) : shift) + 10 };
    }

    function apply(withTransition) {
      var fit = (isBaseState() && !isMobile()) ? fitView() : null; // 自動調整はデスクトップ（860px以上）のみ
      el.style.transition = withTransition ? 'transform .22s ease' : 'none';
      el.style.transformOrigin = '50% 100%';
      document.body.style.setProperty('--field-fit-dy', (fit ? fit.shift : 0) + 'px'); // ナレーターも同じだけ下げる
      el.style.transform = fit
        ? 'translate(0px,' + fit.dy + 'px) scale(' + fit.scale + ')'
        : 'translate(' + state.tx + 'px,' + state.ty + 'px) scale(' + state.scale + ')';
      el.style.zIndex = state.scale > 1.01 ? '30' : '';

      // 倍率（scale）に応じてフィールド底面の差分を動的に詰めて余白を解消
      var h = el.offsetHeight || 600;
      var scaleShiftY = (state.scale < 1.0) ? (state.scale - 1.0) * h * 0.88 : 0;
      document.body.style.setProperty('--field-scale-shift-y', scaleShiftY.toFixed(1) + 'px');
    }
    function clamp() {
      var maxPanX = Math.max(0, (el.offsetWidth * (state.scale - 1)) / 2);
      var maxPanY = Math.max(0, (el.offsetHeight * (state.scale - 1)) / 2);
      state.tx = Math.max(-maxPanX, Math.min(maxPanX, state.tx));
      state.ty = Math.max(-maxPanY, Math.min(maxPanY, state.ty));
    }
    function reset(withTransition) {
      state.scale = baseScale; state.tx = 0; state.ty = 0;
      apply(withTransition !== false);
    }
    // pulseTo / focusRect: カード着地時やカード連打・ダブルタップ時の自動ズームインは
    // スマホでの画面巨大化・見切れバグを引き起こすため完全に無効化
    function pulseTo(rect, opts) { /* no-op */ }
    function focusRect(rect, scale) { /* no-op */ }

    el.style.transformOrigin = '50% 100%';
    el.style.touchAction = 'manipulation';

    // 画面サイズが変わった時・読み込み直後にも、上記の自動調整をかけ直す
    var fitTimer = null;
    function refit() { if (isBaseState()) apply(false); } // モバイル・タブレット幅では apply 側で調整なし（元の表示）に戻る
    window.addEventListener('resize', function () { clearTimeout(fitTimer); fitTimer = setTimeout(refit, 150); });
    window.addEventListener('load', function () { setTimeout(refit, 400); });
    setTimeout(refit, 800);

    // 設定画面のスライダー（CAMERA ZOOM）からのみ倍率変更を許可
    // animate=false のときはトランジション無しで即時反映（スライダードラッグ用）
    function setBaseScale(scale, animate) {
      var minScale = getMinScale();
      scale = Math.max(minScale, Math.min(MAX_SCALE, scale));
      baseScale = scale;
      state.scale = scale; state.tx = 0; state.ty = 0;
      clamp();
      apply(animate !== false);
    }

    return {
      pulseTo: pulseTo,
      focusRect: focusRect,
      reset: reset,
      setBaseScale: setBaseScale,
      refit: refit,
      isBusy: function () { return busy; }
    };
  })();

  // iOS Safari等でのページ全体の二本指ピンチズーム縮小を完全防止
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturechange', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gestureend', function (e) { e.preventDefault(); }, { passive: false });

  /* ===================== card closeup layer ===================== */
  var CardCloseup = (function () {
    var layer = $('closeup-layer');
    var slot = $('closeup-card');
    var labelEl = $('closeup-label');
    var toastEl = $('closeup-toast');
    var hideTimer = null;
    var onCloseResolver = null;
    var onCloseCallback = null;

    function formatCardDetail(card) {
      if (!card) return '';
      if (card.type === 'horse') {
        var html = '<div class="closeup-name-row"><span class="closeup-card-name">' + card.name + '</span>' +
          (card.en ? ' <span class="closeup-card-en">' + card.en + '</span>' : '') + '</div>';
        html += '<div class="closeup-stats-box">' +
          '<span class="closeup-stat-chip"><span class="chip-k">コスト</span> <b class="chip-v cost-v">' + (card.cost || 2) + '</b></span>' +
          '<span class="closeup-stat-chip"><span class="chip-k">バトル数</span> <b class="chip-v run-v">' + card.run + '</b></span>' +
          '<span class="closeup-stat-chip"><span class="chip-k">' + iconImg('shield', 'img-icon-inline') + 'ブロック値</span> <b class="chip-v guard-v">' + (card.guard || 0) + '</b></span>' +
          '</div>';
        var traits = [];
        if (card.dist) traits.push('射程: <b>' + card.dist + '</b>');
        if (card.fav) traits.push('得意: <b>' + card.fav + '</b>');
        if (traits.length) {
          html += '<div class="closeup-trait-row">' + traits.join(' ｜ ') + '</div>';
        }
        var abilityText = ABILITY_TEXT[card.ability];
        if (abilityText) html += '<div class="closeup-effect-text"><b>' + abilityText.split('：')[0] + '</b>：' + abilityText.split('：')[1] + '</div>';
        if (card.hpCost) html += '<div class="closeup-timing-hint">相手にやられて墓地へ行くとき、HPを' + card.hpCost + '払う（自由対戦）</div>';
        return html;
      }
      if (card.type === 'force') {
        return '<div class="closeup-name-row"><span class="closeup-card-name">エナジーカード</span></div>' +
          '<div class="closeup-effect-text">モンスターカードをバトルさせるときのコストとして使用する基本カード。</div>';
      }
      if (card.type === 'item' || card.type === 'jockey') {
        var supportLabel = card.type === 'jockey' ? '英雄' : 'アイテム';
        return '<div class="closeup-name-row"><span class="closeup-card-name">' + card.name + '</span>' +
          '<span class="closeup-type-badge">' + supportLabel + '</span></div>' +
          '<div class="closeup-effect-text">' + (card.stat || '') + '</div>' +
          '<div class="closeup-timing-hint">バトル宣言のタイミングで使用可能</div>';
      }
      if (card.type === 'situation') {
        return '<div class="closeup-name-row"><span class="closeup-card-name">' + card.name + '</span>' +
          '<span class="closeup-type-badge type-situation">フィールドカード</span></div>' +
          '<div class="closeup-effect-text">' + (card.stat || '') + '</div>';
      }
      return card.name || '';
    }

    function show(card, opts) {
      if (!card) return Promise.resolve();
      opts = opts || {};
      slot.innerHTML = '';
      slot.appendChild(buildCardEl(card));
      labelEl.innerHTML = opts.label || 'カード詳細';

      var detailHtml = opts.toast || formatCardDetail(card);
      toastEl.innerHTML = detailHtml;
      toastEl.style.display = detailHtml ? '' : 'none';

      // 既存の発動ボタンがあれば除去
      var oldBtn = layer.querySelector('.closeup-action-btn');
      if (oldBtn) oldBtn.remove();

      // 手札のフィールドカードで詳細表示中なら、ここから直接発動できるボタンを表示
      if (card.type === 'situation' && !opts.autoHideMs && !isCpuTurn && hand.some(function (c) { return c.id === card.id; })) {
        var actBtn = document.createElement('button');
        actBtn.className = 'closeup-action-btn btn-guard';
        actBtn.style.cssText = 'margin-top:14px;padding:9px 24px;font-size:13.5px;font-weight:700;border-radius:8px;cursor:pointer;pointer-events:auto;box-shadow:0 4px 12px rgba(227,178,60,0.4);border:1.5px solid var(--gold);';
        actBtn.innerHTML = iconImg('sun', 'img-icon-inline') + 'このフィールドカードを発動する';
        actBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          hide();
          activateSituationCard(card);
        });
        layer.appendChild(actBtn);
      }

      if (opts.actionLabel && opts.onAction && !isCpuTurn) {
        var genBtn = document.createElement('button');
        genBtn.className = 'closeup-action-btn btn-guard';
        genBtn.style.cssText = 'margin-top:14px;padding:9px 24px;font-size:13.5px;font-weight:700;border-radius:8px;cursor:pointer;pointer-events:auto;box-shadow:0 4px 12px rgba(227,178,60,0.4);border:1.5px solid var(--gold);';
        genBtn.textContent = opts.actionLabel;
        genBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          hide();
          opts.onAction();
        });
        layer.appendChild(genBtn);
      }

      layer.classList.add('show');
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      if (opts.autoHideMs) {
        hideTimer = setTimeout(hide, opts.autoHideMs);
      }

      onCloseCallback = opts.onClose || null;
      return new Promise(function (resolve) {
        onCloseResolver = resolve;
      });
    }

    function hide() {
      layer.classList.remove('show');
      var oldBtn = layer.querySelector('.closeup-action-btn');
      if (oldBtn) oldBtn.remove();
      suppressNextHandClick = false;
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      if (onCloseResolver) {
        var r = onCloseResolver;
        onCloseResolver = null;
        r();
      }
      if (onCloseCallback) {
        var cb = onCloseCallback;
        onCloseCallback = null;
        cb();
      }
    }

    layer.addEventListener('click', function (e) {
      hide();
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        hide();
      }
    });

    return { show: show, hide: hide, formatCardDetail: formatCardDetail };
  })();



  /* ===================== フィールド背景の放射状サイバー飛沫・スピードストリーム ===================== */
  var FieldSplash = (function () {
    var canvas = $('field-splash-canvas');
    if (!canvas) return { init: function () { }, setMode: function () { } };
    var ctx = canvas.getContext('2d');
    if (!ctx) return { init: function () { }, setMode: function () { } };

    var width = 0, height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var particles = [];
    var SPLASH_COUNT = 80;
    var WIND_COUNT = 46;
    var mode = 'off'; // 'off' | 'splash' | 'wind'

    function resize() {
      var rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (width === 0 || height === 0) return;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* ---------- 飛沫（下から上へ駆け上がるスピードライン） ---------- */
    function createSplashParticle(randomProgress) {
      // 放射角度: 上向き (-Math.PI / 2) を中心に、上・奥へ扇状に広がる (約 -155°〜 -25°)
      var angleSpread = Math.PI * 0.72;
      var angle = (-Math.PI / 2) + (Math.random() - 0.5) * angleSpread;

      // サイバーカラーのバリエーション: 白 60%、サイバーシアン 25%、ネオンミント 15%
      var rnd = Math.random();
      var colorType = rnd < 0.60 ? 'white' : (rnd < 0.85 ? 'cyan' : 'mint');

      return {
        angle: angle,
        progress: randomProgress !== undefined ? randomProgress : 0,
        speed: 0.007 + Math.random() * 0.009,
        baseW: 3.0 + Math.random() * 4.0,
        baseH: 14 + Math.random() * 20,
        colorType: colorType,
        originOffsetX: (Math.random() - 0.5) * 60,
        originOffsetY: (Math.random() - 0.5) * 16,
        alphaOffset: 0.45 + Math.random() * 0.18 // 薄く上品な透明度（最大約0.5）
      };
    }

    function drawSplashFrame() {
      // 起点: 画面下部中央よりさらに下（重なりが目立つ発生源は画面外に出す）
      var originX = width * 0.5;
      var originY = height * 1.22;
      var maxDist = Math.hypot(width * 0.65, height * 1.25);

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.progress += p.speed;

        if (p.progress >= 1.0) {
          particles[i] = createSplashParticle(0);
          continue;
        }

        // 下（手前）から上（奥）へ駆け上がる移動
        var t = Math.pow(p.progress, 1.55);
        var dist = maxDist * t;
        var x = originX + p.originOffsetX * (1 - t * 0.6) + Math.cos(p.angle) * dist;
        var y = originY + p.originOffsetY * (1 - t * 0.6) + Math.sin(p.angle) * dist;

        // 手前でしっかり、奥へ行くにつれてスピードラインのようにスッと伸びる
        var scale = 0.95 - t * 0.45;
        var rx = p.baseW * scale;
        var ry = p.baseH * (scale * 0.8 + t * 1.3);

        // 透明度（下部でふんわり湧き上がり、中間で適度に光り、上部奥でスッと消滅）
        var alpha = Math.min(1, p.progress / 0.1) * Math.max(0, 1 - Math.pow(p.progress, 2.6)) * p.alphaOffset;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle - Math.PI / 2);

        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, rx), Math.max(2, ry), 0, 0, Math.PI * 2);

        if (p.colorType === 'cyan') {
          ctx.fillStyle = 'rgba(62, 224, 255, ' + (alpha * 0.95).toFixed(3) + ')';
        } else if (p.colorType === 'mint') {
          ctx.fillStyle = 'rgba(0, 255, 190, ' + (alpha * 0.85).toFixed(3) + ')';
        } else {
          ctx.fillStyle = 'rgba(230, 248, 255, ' + (alpha * 0.9).toFixed(3) + ')';
        }
        ctx.fill();

        // 粒の中心にほんのりコアハイライト
        if (scale > 0.65) {
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.45, ry * 0.6, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, ' + (alpha * 0.65).toFixed(3) + ')';
          ctx.fill();
        }

        ctx.restore();
      }
    }

    /* ---------- 風（左から右へ流れる、暗い緑を混ぜた風のライン） ---------- */
    function createWindParticle(randomProgress) {
      var rnd = Math.random();
      // 白 45%、暗い緑 40%、サイバーシアン 15%
      var colorType = rnd < 0.45 ? 'white' : (rnd < 0.85 ? 'green' : 'cyan');
      return {
        progress: randomProgress !== undefined ? randomProgress : 0,
        speed: 0.0035 + Math.random() * 0.0055,
        laneY: Math.random(), // 0〜1（画面高さに対する通過位置）
        tilt: (-6 + Math.random() * 14) * Math.PI / 180, // わずかに右下がり〜右上がり
        length: 26 + Math.random() * 46,
        thickness: 1.6 + Math.random() * 2.6,
        wobbleAmp: 5 + Math.random() * 16,
        wobbleFreq: 0.8 + Math.random() * 1.4,
        wobblePhase: Math.random() * Math.PI * 2,
        colorType: colorType,
        alphaOffset: 0.22 + Math.random() * 0.22
      };
    }

    function drawWindFrame(elapsed) {
      var travel = width * 1.35;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.progress += p.speed;
        if (p.progress >= 1.0) {
          particles[i] = createWindParticle(0);
          continue;
        }
        var t = p.progress;
        var x = -width * 0.18 + t * travel;
        var y = p.laneY * height + Math.sin(t * Math.PI * 2 * p.wobbleFreq + p.wobblePhase) * p.wobbleAmp;

        // 左右の端でふわっと現れ、ふわっと消える（吹き抜ける風のイメージ）
        var alpha = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * p.alphaOffset;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.tilt);

        ctx.beginPath();
        ctx.ellipse(0, 0, p.length / 2, p.thickness / 2, 0, 0, Math.PI * 2);

        if (p.colorType === 'green') {
          ctx.fillStyle = 'rgba(40, 92, 58, ' + (alpha * 0.9).toFixed(3) + ')';
        } else if (p.colorType === 'cyan') {
          ctx.fillStyle = 'rgba(62, 224, 255, ' + (alpha * 0.85).toFixed(3) + ')';
        } else {
          ctx.fillStyle = 'rgba(226, 238, 228, ' + (alpha * 0.8).toFixed(3) + ')';
        }
        ctx.fill();

        ctx.restore();
      }
    }

    function seedParticles() {
      particles = [];
      if (mode === 'splash') {
        for (var i = 0; i < SPLASH_COUNT; i++) particles.push(createSplashParticle(Math.random()));
      } else if (mode === 'wind') {
        for (var j = 0; j < WIND_COUNT; j++) particles.push(createWindParticle(Math.random()));
      }
    }

    function init() {
      resize();
      requestAnimationFrame(loop);
    }

    function loop() {
      if (mode === 'off') {
        requestAnimationFrame(loop);
        return;
      }
      if (width === 0 || height === 0) {
        resize();
        requestAnimationFrame(loop);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      if (mode === 'splash') drawSplashFrame();
      else if (mode === 'wind') drawWindFrame();

      requestAnimationFrame(loop);
    }

    function setMode(m) {
      mode = (m === 'splash' || m === 'wind') ? m : 'off';
      canvas.style.display = (mode === 'off') ? 'none' : '';
      seedParticles();
      if (width && height) ctx.clearRect(0, 0, width, height);
    }

    window.addEventListener('resize', resize);

    return { init: init, setMode: setMode };
  })();

  /* ===================== boot ===================== */
  // スマホ表示時の安全な初期スクロール（初回1回のみ、手札とナレーターが見える位置へ自動スクロール）
  var initialMobileScrolled = false;
  function safeInitialMobileScroll() {
    if (initialMobileScrolled) return;
    if (window.innerWidth > 859) return; // モバイル（859px以下）のみ対象。PC・大画面時はスクロールなし
    var board = $('board');
    if (!board) return;
    initialMobileScrolled = true;

    function doScroll() {
      if (board.scrollHeight > board.clientHeight) {
        var maxScroll = board.scrollHeight - board.clientHeight;
        // 一番下までスクロールせず、ナレーターと手札の間のスペースを詰めるため少し上（50px手前）で止める
        board.scrollTop = Math.max(0, maxScroll - 50);
      }
    }

    requestAnimationFrame(doScroll);
    setTimeout(doScroll, 60);
    setTimeout(doScroll, 250);
  }

  window._showBanner = showBanner;
  window._griffon = griffon;
  window._showToast = showToast;
  window._hideToast = hideToast;
  window._showGuardPopup = showGuardPopup;
  window._redDragon = redDragon;
  window._chimera = chimera;
  window._unicorn = unicorn;
  window._skeletonKnight = skeletonKnight;
  window._HandViewer = HandViewer;
  window._FarmViewer = FarmViewer;
  window._getHand = function () { return hand; };
  window._setHand = function (h) { hand = h; };
  window._situationCard = situationCard;
  window._activateSituationCard = activateSituationCard;
  window._getSituation = function () { return situation; };
  window._getPhase = function () { return phase; };
  window._getInteractionMode = function () { return interactionMode; };
  window._renderAll = renderAll;
  window._FieldCamera = FieldCamera;

  renderAll();

  // ルール表示（通常／アドバンス）
  document.body.classList.add(ADVANCED ? 'adv-rule' : 'basic-rule');
  document.querySelectorAll('.hp-num').forEach(function (n) {
    var last = n.lastChild;
    if (last && last.nodeType === 3) last.textContent = '/' + HP_MAX;
    var b = n.querySelector('b');
    if (b && /^\d+$/.test(b.textContent.trim())) b.textContent = String(HP_MAX);
  });

  // URLパラメータ（?mode=manual）またはsessionStorageを判定して初期モードを起動
  var initialMode = '';
  try {
    var searchParams = new URLSearchParams(window.location.search);
    initialMode = searchParams.get('mode') || '';
    if (!initialMode) {
      initialMode = sessionStorage.getItem('dw_mode') || '';
      sessionStorage.removeItem('dw_mode');
    }
  } catch (e) { }

  if (initialMode === 'manual' && typeof applyModeGlobal === 'function') {
    applyModeGlobal('manual');
  } else {
    runTutorial();
  }

  safeInitialMobileScroll();

})();
