/* 规则层：不碰 DOM，只管水滴怎么动、杂物怎么来、撞没撞上。
   所有长度以「舞台高度」为单位，水平方向按舞台的实际宽高比换算。 */
(function () {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function createRun(cfg, aspect) {
    return {
      aspect: aspect,               // 舞台宽高比，杂物从右边缘进来
      time: 0,
      dist: 0,                       // 已经走过的路程
      speed: cfg.world.speed,
      score: 0,
      chances: cfg.chance,
      y: (cfg.play.top + cfg.play.bottom) / 2,
      vy: 0,
      invuln: 0,
      tapped: false,
      status: 'playing',             // playing | won | lost
      nextWave: cfg.spawn.first,
      waves: 0,
      items: [],
      events: [],
      bottleAt: cfg.world.length
    };
  }

  function tap(run, cfg) {
    if (run.status !== 'playing') return;
    run.vy = -cfg.player.jump;
    run.tapped = true;
  }

  function push(run, cfg, sprite, x, y) {
    run.items.push({ sprite: sprite, x: x, y: y, kind: sprite === 'drop_collect' ? 'drop' : 'obstacle', dead: false });
  }

  function addWave(run, cfg, rnd) {
    var s = cfg.spawn, top = cfg.play.top, bottom = cfg.play.bottom;
    var mid = (top + bottom) / 2;
    var progress = clamp(run.nextWave / cfg.world.length, 0, 1);
    var x = run.nextWave;
    run.waves += 1;

    if (run.waves % s.rewardEvery === 0) {
      // 奖励波：没有杂物，只有一小串水滴
      var ry = top + 0.08 + rnd() * (bottom - top - 0.16);
      for (var i = 0; i < 3; i++) push(run, cfg, 'drop_collect', x + i * s.dropStep, ry + Math.sin(i * 1.2) * 0.03);
    } else {
      // 杂物只落在上半或下半，中间留出通道
      var upper = rnd() < 0.5;
      var lo = upper ? top + s.margin : mid + s.midGap;
      var hi = upper ? mid - s.midGap : bottom - s.margin;
      var y = lo + rnd() * (hi - lo);
      var sprite = cfg.obstacles[Math.floor(rnd() * cfg.obstacles.length)];
      push(run, cfg, sprite, x, y);

      // 收集的水滴放在杂物的另一侧
      var n = 1 + Math.floor(rnd() * s.maxDrops);
      var cy = clamp(y + (upper ? s.dropOffset : -s.dropOffset), top + 0.06, bottom - 0.06);
      for (var j = 0; j < n; j++) push(run, cfg, 'drop_collect', x + s.dropStart + j * s.dropStep, cy);
    }

    run.nextWave = x + s.gapStart + (s.gapEnd - s.gapStart) * progress;
  }

  function step(run, cfg, dt, rnd) {
    if (run.status !== 'playing') return;
    var p = cfg.player, s = cfg.spawn;

    run.time += dt;
    var progress = clamp(run.dist / cfg.world.length, 0, 1);
    run.speed = cfg.world.speed * (1 + cfg.world.ramp * progress);
    run.dist += run.speed * dt;

    // 点一下上浮，不点就往下沉
    run.vy = Math.min(run.vy + p.gravity * dt, p.maxFall);
    run.y += run.vy * dt;
    var top = cfg.play.top + p.half, bottom = cfg.play.bottom - p.half;
    if (run.y < top) { run.y = top; if (run.vy < 0) run.vy = 0; }
    if (run.y > bottom) { run.y = bottom; if (run.vy > 0) run.vy = 0; }
    if (run.invuln > 0) run.invuln = Math.max(0, run.invuln - dt);

    // 杂物和水滴从右边来
    while (run.nextWave < run.bottleAt - s.clear && run.nextWave <= run.dist + (run.aspect - p.x) + 0.25) {
      addWave(run, cfg, rnd);
    }

    for (var i = 0; i < run.items.length; i++) {
      var it = run.items[i];
      if (it.dead) continue;
      var dx = it.x - run.dist;
      if (dx > 0.25 || dx < -0.25) continue;
      var m = cfg.sprites[it.sprite];
      var nx = dx / (m.halfW + p.hit), ny = (it.y - run.y) / (m.halfH + p.hit);
      if (nx * nx + ny * ny >= 1) continue;

      if (it.kind === 'drop') {
        it.dead = true;
        run.score += 1;
        run.events.push({ type: 'collect', item: it });
      } else if (run.invuln <= 0) {
        it.dead = true;
        run.chances -= 1;
        run.invuln = p.invuln;
        run.events.push({ type: 'hit', item: it });
        if (run.chances <= 0) {
          run.status = 'lost';
          run.events.push({ type: 'lost' });
        }
      }
    }

    // 走过屏幕左边的物件不再需要
    if (run.items.length && run.items[0].x < run.dist - 0.5) {
      run.items = run.items.filter(function (it) { return it.x >= run.dist - 0.5; });
    }

    if (run.status === 'playing' && run.dist >= run.bottleAt - 0.05) {
      run.status = 'won';
      run.events.push({ type: 'won' });
    }
  }

  window.GameLogic = { createRun: createRun, tap: tap, step: step };
})();
