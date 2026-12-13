/* Emberfall Tactics — audio.js
   Fully synthesized WebAudio: sword, bow, fire, healing chimes, UI clicks and
   a low ember-wind ambience. No audio files, created lazily on first input. */
'use strict';
EF.audio = (() => {
  let ctx = null, master = null, ambienceOn = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      startAmbience();
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || EF.G.muted) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (!ctx || EF.G.muted) return;
    const t = ctx.currentTime + (delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass';
    filter.frequency.value = freq || 900; filter.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(master); src.start(t);
  }
  function startAmbience() {
    if (!ctx || ambienceOn) return; ambienceOn = true;
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) {                       // brown-ish wind
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = EF.G.muted ? 0 : 0.05;
    src.connect(filter); filter.connect(g); g.connect(master); src.start();
    EF.audio._ambGain = g;
  }
  const SOUNDS = {
    click:   () => tone(660, 0.07, 'triangle', 0.10),
    select:  () => { tone(520, 0.09, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.10, null, 0.05); },
    move:    () => noise(0.12, 0.07, 500),
    slash:   () => { noise(0.16, 0.22, 2400); tone(220, 0.14, 'sawtooth', 0.07, 90); },
    shoot:   () => { noise(0.1, 0.14, 3200); tone(900, 0.16, 'sine', 0.08, 300); },
    crit:    () => { tone(1180, 0.22, 'square', 0.10, 240); noise(0.25, 0.24, 1600); },
    nova:    () => { noise(0.5, 0.3, 300); tone(90, 0.5, 'sine', 0.28, 38); },
    heal:    () => [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.11, null, i * 0.09)),
    buff:    () => [392, 587].forEach((f, i) => tone(f, 0.24, 'triangle', 0.12, null, i * 0.08)),
    foeDown: () => { tone(330, 0.3, 'sawtooth', 0.10, 70); noise(0.3, 0.12, 700); },
    heroDown:() => { tone(262, 0.6, 'triangle', 0.16, 98); tone(131, 0.7, 'sine', 0.14, 65, 0.12); },
    levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, null, i * 0.1)),
    turn:    () => tone(440, 0.12, 'triangle', 0.09),
    victory: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.14, null, i * 0.13)),
    defeat:  () => [330, 294, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.13, null, i * 0.2)),
    coin:    () => { tone(988, 0.1, 'square', 0.06); tone(1319, 0.18, 'square', 0.06, null, 0.07); },
    error:   () => tone(160, 0.16, 'square', 0.08, 120),
  };
  return {
    ensure,
    play(name) { if (ctx && !EF.G.muted && SOUNDS[name]) SOUNDS[name](); },
    setMuted(m) { if (EF.audio._ambGain) EF.audio._ambGain.gain.value = m ? 0 : 0.05; },
  };
})();
