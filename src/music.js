/* 背景音乐：Web Audio 实时合成的一段轻音乐，8 小节循环，不带音频文件。
   铺底和弦 + 八音盒式的旋律，66 拍每分钟，音量压得比较低。 */
(function () {
  'use strict';

  var BPM = 66, BEAT = 60 / BPM, BAR = BEAT * 4, VOL = 0.7;

  // 每小节一个和弦：C - Am - F - G - C - Em - F - G
  var CHORDS = [
    [261.63, 329.63, 392.00, 587.33],
    [220.00, 261.63, 329.63, 392.00],
    [174.61, 261.63, 349.23, 440.00],
    [196.00, 246.94, 293.66, 392.00],
    [261.63, 329.63, 392.00, 523.25],
    [164.81, 246.94, 329.63, 392.00],
    [174.61, 261.63, 349.23, 440.00],
    [196.00, 293.66, 392.00, 493.88]
  ];

  // 旋律：每小节若干个音 [拍位, 频率, 时值(拍)]
  var MELODY = [
    [[0, 659.25, 2], [2, 783.99, 2]],
    [[0, 880.00, 1.5], [1.5, 783.99, 1], [3, 659.25, 1]],
    [[0, 880.00, 2], [2, 698.46, 2]],
    [[0, 587.33, 2], [2, 659.25, 2]],
    [[0, 783.99, 1.5], [1.5, 659.25, 1], [3, 587.33, 1]],
    [[0, 659.25, 2], [2, 783.99, 2]],
    [[0, 880.00, 1.5], [1.5, 1046.50, 1.5], [3, 880.00, 1]],
    [[0, 783.99, 2], [2, 587.33, 2]]
  ];

  var ctx = null, master = null, bell = null, padBus = null, timer = null;
  var muted = false, nextBarAt = 0, bar = 0;

  function build() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // 旋律：干声加一路延时，听起来更空灵
    bell = ctx.createGain();
    var delay = ctx.createDelay(1);
    delay.delayTime.value = BEAT * 0.75;
    var feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    var wet = ctx.createGain();
    wet.gain.value = 0.28;
    bell.connect(master);
    bell.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    // 铺底和弦：低通滤掉毛刺
    padBus = ctx.createBiquadFilter();
    padBus.type = 'lowpass';
    padBus.frequency.value = 900;
    padBus.connect(master);
    return true;
  }

  function tone(dest, freq, t, attack, peak, decay) {
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
  }

  function padTone(freq, t, dur, peak, detune) {
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 1.2);
    gain.gain.setValueAtTime(peak, t + dur);
    gain.gain.linearRampToValueAtTime(0.0001, t + dur + 1.6);
    osc.connect(gain);
    gain.connect(padBus);
    osc.start(t);
    osc.stop(t + dur + 1.7);
  }

  function playBar(index, t) {
    var i = index % CHORDS.length;
    CHORDS[i].forEach(function (f) {
      padTone(f, t, BAR, 0.035, -5);
      padTone(f, t, BAR, 0.035, 5);
    });
    MELODY[i].forEach(function (n) {
      var at = t + n[0] * BEAT;
      tone(bell, n[1], at, 0.015, 0.13, n[2] * BEAT + 1.2);
      tone(bell, n[1] * 2, at, 0.01, 0.035, 0.9);
    });
  }

  function tick() {
    if (!ctx) return;
    // 页面切到后台再回来时，别把落下的进度一口气补播
    if (nextBarAt < ctx.currentTime - BAR) nextBarAt = ctx.currentTime + 0.05;
    while (nextBarAt < ctx.currentTime + 0.8) {
      playBar(bar, nextBarAt);
      nextBarAt += BAR;
      bar += 1;
    }
  }

  function start() {
    if (!ctx && !build()) return;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.4);
    if (!timer) {
      nextBarAt = ctx.currentTime + 0.15;
      bar = 0;
      timer = setInterval(tick, 200);
    }
  }

  function stop() {
    if (!ctx) return;
    clearInterval(timer);
    timer = null;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  }

  function toggle() {
    muted = !muted;
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.1);
    }
    return muted;
  }

  window.GameMusic = {
    start: start,
    stop: stop,
    toggle: toggle,
    isMuted: function () { return muted; },
    isPlaying: function () { return !!timer; },
    output: function () { return master; },
    context: function () { return ctx; }
  };
})();
