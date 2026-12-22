/* 界面层：页面切换、渲染、输入、打卡图。规则都在 logic.js。 */
(function () {
  'use strict';

  var C = window.GAME_CONFIG, L = window.GameLogic;
  var FONT = '"ZCOOL KuaiLe", "STXingkai", "华文行楷", "KaiTi", "楷体", sans-serif';
  var INK = '#23424e', BLUE = '#2f9fc0', MUTED = '#5b7c88', PAPER = '#fdfbf2';

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* 图片先从 jsDelivr 拿，拿不到或超过 4 秒没回来就退回本地文件 */
  var CDN_TIMEOUT = 4000;
  var probes = [];   // 探测用的图片要留住引用，否则浏览器可能把加载中的对象回收掉

  function cdnUrl(name) { return C.cdn + 'assets/' + name + '.webp'; }
  function localUrl(name) { return 'assets/' + name + '.webp'; }

  function setImg(img, name) {
    var settled = false, timer = null;
    var settle = function () {
      settled = true;
      clearTimeout(timer);
    };
    var fallback = function () {
      if (settled) return;
      settle();
      img.onerror = null;
      img.src = localUrl(name);
    };
    img.onload = settle;
    img.onerror = fallback;
    timer = setTimeout(fallback, CDN_TIMEOUT);
    img.src = cdnUrl(name);
  }

  function loadBg(prop, name) {
    var probe = new Image();
    var settled = false;
    // 自定义属性里的相对地址会按 CSS 文件所在目录解析，这里要换成绝对地址
    var fallback = new URL(localUrl(name), document.baseURI).href;
    var apply = function (url) {
      if (settled) return;
      settled = true;
      document.documentElement.style.setProperty(prop, 'url(' + url + ')');
    };
    probes.push(probe);
    probe.onload = function () { apply(probe.src); };
    probe.onerror = function () { apply(fallback); };
    setTimeout(function () { apply(fallback); }, CDN_TIMEOUT);
    probe.src = cdnUrl(name);
  }

  function loadStatic() {
    Array.prototype.forEach.call(document.querySelectorAll('img[data-asset]'), function (img) {
      setImg(img, img.getAttribute('data-asset'));
    });
    loadBg('--bg-game', 'bg_stream');
    loadBg('--bg-blur', 'bg_blur');
  }

  var stage = $('stage');
  var world = $('world');
  var screens = {
    home: $('screen-home'), rules: $('screen-rules'), game: $('screen-game'),
    result: $('screen-result'), shop: $('screen-shop')
  };
  var run = null, raf = 0, lastTs = 0, H = 1, aspect = 9 / 16;
  var els = new Map();
  var IMG = {};

  /* ---------- 文案与页面 ---------- */

  function fillText() {
    var t = C.text;
    $('brand').textContent = t.brand;
    $('home-title').textContent = t.title;
    $('btn-start').textContent = t.start;
    $('rules-title').textContent = t.rulesTitle;
    $('btn-go').textContent = t.go;
    $('tap-hint').textContent = t.tapHint;
    $('result-score-label').textContent = t.resultScoreLabel;
    $('result-slogan').textContent = t.slogan;
    $('btn-card').textContent = t.saveCard;
    $('btn-coupon').textContent = t.coupon;
    $('btn-again').textContent = t.again;
    $('shop-title').textContent = t.shopTitle;
    $('shop-coupon').textContent = t.shopCoupon;
    $('shop-coupon-note').textContent = t.shopCouponNote;
    $('btn-look').textContent = t.shopGo;
    $('btn-home').textContent = t.shopBack;
    $('card-download').textContent = t.cardSave;
    $('card-tip').textContent = t.cardTip;
    $('card-close').textContent = t.cardClose;
    $('demo-title').textContent = t.demoTitle;
    $('demo-body').textContent = t.demoBody;
    $('demo-ok').textContent = t.demoOk;

    var ul = $('rules');
    t.rules.forEach(function (r) {
      var li = document.createElement('li');
      var img = document.createElement('img');
      img.alt = '';
      setImg(img, r.icon);
      var span = document.createElement('span');
      span.textContent = r.text;
      li.appendChild(img);
      li.appendChild(span);
      ul.appendChild(li);
    });

    var box = $('hud-chances');
    for (var i = 0; i < C.chance; i++) {
      var im = document.createElement('img');
      im.alt = '';
      setImg(im, 'drop_player');
      box.appendChild(im);
    }
  }

  function show(name) {
    Object.keys(screens).forEach(function (k) {
      screens[k].classList.toggle('is-active', k === name);
    });
  }

  function measure() {
    H = stage.clientHeight || 1;
    aspect = (stage.clientWidth || 1) / H;
    if (run) run.aspect = aspect;
  }

  /* ---------- 游戏 ---------- */

  function tf(x, y) {
    return 'translate3d(' + (x * H).toFixed(1) + 'px,' + (y * H).toFixed(1) + 'px,0) translate(-50%,-50%)';
  }

  function startRun() {
    cancelAnimationFrame(raf);
    measure();
    GameMusic.start();
    run = L.createRun(C, aspect);
    els.forEach(function (el) { el.remove(); });
    els.clear();

    var player = $('player'), bottle = $('bottle');
    player.className = 'item';
    player.style.transition = '';
    player.style.height = (C.sprites.drop_player.h * 100) + '%';
    bottle.className = 'item';
    bottle.style.height = (C.sprites.bottle.h * 100) + '%';
    $('tap-hint').classList.remove('is-hidden');

    updateHud();
    show('game');
    lastTs = 0;
    raf = requestAnimationFrame(frame);
  }

  function frame(ts) {
    if (!run) return;
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;

    L.step(run, C, dt, Math.random);
    consumeEvents();
    render();

    if (run.status === 'playing') raf = requestAnimationFrame(frame);
    else finish();
  }

  function createItem(it) {
    var el = document.createElement('div');
    el.className = 'item';
    el.style.height = (C.sprites[it.sprite].h * 100) + '%';
    var img = document.createElement('img');
    img.alt = '';
    setImg(img, it.sprite);
    el.appendChild(img);
    world.appendChild(el);
    return el;
  }

  function render() {
    var px = C.player.x;
    var player = $('player');
    var tilt = clamp(run.vy * 30, -14, 14).toFixed(1);
    player.style.transform = tf(px, run.y) + ' rotate(' + tilt + 'deg)';
    player.classList.toggle('is-blink', run.invuln > 0);

    for (var i = 0; i < run.items.length; i++) {
      var it = run.items[i];
      if (it.dead) continue;
      var el = els.get(it);
      if (!el) { el = createItem(it); els.set(it, el); }
      el.style.transform = tf(px + (it.x - run.dist), it.y);
    }

    els.forEach(function (el, it) {
      if (run.items.indexOf(it) === -1) { el.remove(); els.delete(it); }
    });

    var bottle = $('bottle');
    var bx = px + (run.bottleAt - run.dist);
    bottle.style.transform = tf(bx, C.sprites.bottle.y);
    bottle.style.visibility = bx > aspect + 0.3 ? 'hidden' : 'visible';

    var pr = clamp(run.dist / run.bottleAt, 0, 1);
    $('progress-fill').style.width = (pr * 100).toFixed(1) + '%';
    $('progress-mark').style.left = (pr * 100).toFixed(1) + '%';
  }

  function consumeEvents() {
    while (run.events.length) {
      var ev = run.events.shift();
      if (ev.type === 'collect' || ev.type === 'hit') {
        var el = els.get(ev.item);
        if (el) {
          els.delete(ev.item);
          el.classList.add(ev.type === 'collect' ? 'is-collected' : 'is-hit');
          setTimeout(function () { el.remove(); }, 300);
        }
        if (ev.type === 'hit') {
          var player = $('player');
          player.classList.remove('is-hurt');
          void player.offsetWidth;
          player.classList.add('is-hurt');
          stage.classList.remove('is-shake');
          void stage.offsetWidth;
          stage.classList.add('is-shake');
        }
        updateHud();
      }
    }
  }

  function updateHud() {
    $('hud-score').textContent = run.score;
    var imgs = $('hud-chances').children;
    for (var i = 0; i < imgs.length; i++) imgs[i].classList.toggle('is-lost', i >= run.chances);
  }

  function finish() {
    var won = run.status === 'won';
    var player = $('player');
    if (won) {
      // 水滴流进瓶子里
      player.style.transition = 'transform .7s ease-in';
      player.style.transform = tf(C.player.x + (run.bottleAt - run.dist), C.sprites.bottle.y) + ' scale(.45)';
      $('bottle').classList.add('is-gulp');
    } else {
      player.classList.add('is-sunk');
    }
    setTimeout(function () {
      $('result-status').textContent = won ? C.text.resultWin : C.text.resultLose;
      $('result-status').classList.toggle('is-lose', !won);
      $('result-score').textContent = run.score;
      show('result');
    }, won ? 950 : 850);
  }

  /* ---------- 打卡图 ---------- */

  function roundPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function sketch(g, x, y, w, h, r, color) {
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.lineJoin = 'round';
    for (var i = 0; i < 2; i++) {
      g.save();
      g.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      roundPath(g, x, y, w, h, r);
      g.stroke();
      g.restore();
    }
  }

  function drawCover(g, im, x, y, w, h) {
    if (!im || !im.complete || !im.naturalWidth) return;
    var s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  function drawByHeight(g, im, cx, bottom, h) {
    if (!im || !im.complete || !im.naturalWidth) return;
    var w = im.naturalWidth / im.naturalHeight * h;
    g.drawImage(im, cx - w / 2, bottom - h, w, h);
  }

  function drawCard(won) {
    var cv = document.createElement('canvas');
    cv.width = 900;
    cv.height = 1120;
    var g = cv.getContext('2d');
    var t = C.text;

    g.fillStyle = PAPER;
    g.fillRect(0, 0, 900, 1120);

    // 插画窗
    var bx = 70, by = 70, bw = 760, bh = 470;
    g.save();
    roundPath(g, bx, by, bw, bh, 40);
    g.clip();
    drawCover(g, IMG.bg, bx, by, bw, bh);
    g.restore();
    drawByHeight(g, IMG.bottle_home, 650, 500, 400);
    drawByHeight(g, IMG.drop, 250, 480, 190);
    sketch(g, bx, by, bw, bh, 40, INK);

    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = INK;
    g.font = '46px ' + FONT;
    g.fillText(t.brand + ' · ' + t.cardTitle, 450, 630);

    g.fillStyle = MUTED;
    g.font = '40px ' + FONT;
    g.fillText(t.resultScoreLabel, 450, 705);

    g.fillStyle = BLUE;
    g.font = '170px ' + FONT;
    var score = String(run.score);
    g.fillText(score, 450, 880);
    var sw = g.measureText(score).width;
    drawByHeight(g, IMG.collect, 450 + sw / 2 + 60, 875, 120);

    g.fillStyle = INK;
    g.font = '64px ' + FONT;
    g.fillText(t.slogan, 450, 1000);

    g.fillStyle = MUTED;
    g.font = '34px ' + FONT;
    g.fillText(won ? t.resultWin : t.resultLose, 450, 1065);

    if (won) {
      g.save();
      g.translate(735, 700);
      g.rotate(-0.24);
      g.globalAlpha = 0.85;
      g.strokeStyle = BLUE;
      g.lineWidth = 6;
      g.beginPath();
      g.arc(0, 0, 78, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = BLUE;
      g.font = '54px ' + FONT;
      g.fillText(t.cardStamp, 0, 20);
      g.restore();
    }

    return cv;
  }

  var cardUrl = null;

  function openCard() {
    var done = function () {
      var cv = drawCard(run.status === 'won');
      // 图片用 data URL，手机长按就能存；下载按钮用 blob，链接不会太长
      $('card-img').src = cv.toDataURL('image/png');
      cv.toBlob(function (blob) {
        if (cardUrl) URL.revokeObjectURL(cardUrl);
        cardUrl = URL.createObjectURL(blob);
        $('card-download').href = cardUrl;
      }, 'image/png');
      $('modal-card').hidden = false;
    };
    if (document.fonts && document.fonts.load) document.fonts.load('40px "ZCOOL KuaiLe"').then(done, done);
    else done();
  }

  /* ---------- 事件绑定 ---------- */

  function bind() {
    $('btn-start').addEventListener('click', function () { show('rules'); });
    $('btn-go').addEventListener('click', startRun);
    $('btn-again').addEventListener('click', startRun);
    $('btn-card').addEventListener('click', openCard);
    $('btn-coupon').addEventListener('click', function () { show('shop'); });
    $('btn-home').addEventListener('click', function () { GameMusic.stop(); show('home'); });
    $('btn-music').addEventListener('click', function () {
      $('btn-music').classList.toggle('is-off', GameMusic.toggle());
    });
    $('btn-look').addEventListener('click', function () { $('modal-demo').hidden = false; });
    $('demo-ok').addEventListener('click', function () { $('modal-demo').hidden = true; });
    $('card-close').addEventListener('click', function () { $('modal-card').hidden = true; });

    screens.game.addEventListener('pointerdown', function (e) {
      if (e.target.closest('#btn-music')) return;
      e.preventDefault();
      if (!run) return;
      L.tap(run, C);
      $('tap-hint').classList.add('is-hidden');
    });

    window.addEventListener('keydown', function (e) {
      if (!screens.game.classList.contains('is-active') || !run) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        L.tap(run, C);
        $('tap-hint').classList.add('is-hidden');
      }
    });

    window.addEventListener('resize', function () {
      measure();
      if (run && screens.game.classList.contains('is-active')) render();
    });
  }

  function preload() {
    var src = window.CARD_ASSETS;
    Object.keys(src).forEach(function (k) {
      var im = new Image();
      im.src = src[k];
      IMG[k] = im;
    });
    if (document.fonts && document.fonts.load) document.fonts.load('40px "ZCOOL KuaiLe"');
  }

  fillText();
  bind();
  preload();
  loadStatic();
  measure();
})();
