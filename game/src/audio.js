var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // audio.js — WebAudio minimal untuk MUSI SKYLINE RALLY
  // Beep gate-clear, bunyi survey, dengung mesin pelan via oscillator.
  // M = mute. SEMUA dibungkus try/catch: bila AudioContext tidak ada
  // (headless, browser lama, autoplay diblokir) modul diam total dan tidak
  // pernah crash — game tetap jalan tanpa suara.
  // ---------------------------------------------------------------------------

  var ctx = null;        // AudioContext (dibuat malas, saat interaksi pertama)
  var masterGain = null; // gain utama (0 saat mute)
  var engineOsc = null;  // oscillator dengung mesin
  var engineOsc2 = null; // oscillator kedua (detune, suara lebih penuh)
  var engineGain = null; // gain mesin (pelan)
  var engineOn = false;
  var muted = false;
  var unlocked = false; // true sesudah gesture pengguna / resume berhasil

  // -- Buat / kembalikan AudioContext, atau null bila tidak tersedia --------------
  function ensureContext() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.9;
      masterGain.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      masterGain = null;
    }
    return ctx;
  }

  // -- Buka kunci audio (dipanggil dari gesture: keydown / klik / start) -----------
  // Autoplay policy: context baru sering berstatus 'suspended' sampai ada gesture.
  function unlock() {
    try {
      var ac = ensureContext();
      if (!ac) return false;
      if (ac.state === 'suspended' && typeof ac.resume === 'function') {
        ac.resume();
      }
      unlocked = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  // -- Satu nada pendek (beep) ---------------------------------------------------------
  function tone(freq, durSec, type, vol, whenSec) {
    try {
      var ac = ensureContext();
      if (!ac || !masterGain || muted) return;
      if (ac.state === 'suspended') return; // belum di-unlock: diam, jangan antre
      var t0 = ac.currentTime + (whenSec || 0);
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol || 0.15), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + durSec + 0.05);
    } catch (e) { /* diam */ }
  }

  // -- Beep gate-clear: dua nada naik (880 -> 1320 Hz) ----------------------------------
  function beepGate() {
    try {
      tone(880, 0.12, 'sine', 0.18, 0);
      tone(1318, 0.22, 'sine', 0.18, 0.11);
    } catch (e) { /* diam */ }
  }

  // -- Bunyi survey: arpeggio tiga nada (tanda hasil survey tercatat) ----------------------
  function surveySound(accuracy) {
    try {
      var good = (typeof accuracy === 'number') ? accuracy : 0.8;
      // Makin tinggi A, makin cerah nada terakhir.
      tone(660, 0.14, 'triangle', 0.16, 0);
      tone(880, 0.14, 'triangle', 0.16, 0.12);
      tone(good >= 0.9 ? 1568 : 1108, 0.3, 'triangle', 0.18, 0.24);
    } catch (e) { /* diam */ }
  }

  // -- Bunyi landing sukses: nada rendah mantap ----------------------------------------------
  function landingSound(ok) {
    try {
      if (ok) {
        tone(523, 0.18, 'sine', 0.16, 0);
        tone(784, 0.3, 'sine', 0.16, 0.16);
      } else {
        tone(220, 0.35, 'sawtooth', 0.08, 0);
      }
    } catch (e) { /* diam */ }
  }

  // -- Dengung mesin pelan (dua oscillator, gain rendah) --------------------------------------
  function startEngine() {
    try {
      var ac = ensureContext();
      if (!ac || !masterGain || engineOn) return;
      engineGain = ac.createGain();
      engineGain.gain.value = 0.0;
      engineGain.connect(masterGain);
      engineOsc = ac.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ac.createOscillator();
      engineOsc2.type = 'sawtooth';
      engineOsc2.frequency.value = 55 * 1.5;
      // Filter lowpass supaya dengung tidak menusuk
      var filt = ac.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      engineOsc.connect(filt);
      engineOsc2.connect(filt);
      filt.connect(engineGain);
      engineOsc.start();
      engineOsc2.start();
      engineGain.gain.linearRampToValueAtTime(0.045, ac.currentTime + 0.8);
      engineOn = true;
    } catch (e) {
      engineOn = false;
    }
  }

  function stopEngine() {
    try {
      if (!engineOn) return;
      var ac = ctx;
      if (ac && engineGain) {
        engineGain.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.3);
      }
      var o1 = engineOsc;
      var o2 = engineOsc2;
      window.setTimeout(function () {
        try { if (o1) o1.stop(); } catch (e) {}
        try { if (o2) o2.stop(); } catch (e) {}
      }, 400);
      engineOsc = null;
      engineOsc2 = null;
      engineGain = null;
      engineOn = false;
    } catch (e) {
      engineOn = false;
    }
  }

  // -- Sesuaikan dengung dengan kecepatan (dipanggil tiap frame saat flying) -------------------
  // speedKt 90..180 -> frekuensi 48..72 Hz, gain tetap pelan.
  function setEngine(speedKt) {
    try {
      if (!engineOn || !engineOsc || !ctx) return;
      var s = (typeof speedKt === 'number' && isFinite(speedKt)) ? speedKt : 140;
      var f = 48 + ((s - 90) / 90) * 24;
      if (f < 40) f = 40;
      if (f > 80) f = 80;
      engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.2);
      if (engineOsc2) engineOsc2.frequency.setTargetAtTime(f * 1.5, ctx.currentTime, 0.2);
    } catch (e) { /* diam */ }
  }

  // -- Mute / unmute (tombol M) ------------------------------------------------------------------
  function toggleMute() {
    muted = !muted;
    try {
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
      }
    } catch (e) { /* diam */ }
    return muted;
  }

  function setMuted(m) {
    muted = !!m;
    try {
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
      }
    } catch (e) { /* diam */ }
    return muted;
  }

  MSR.audio = {
    unlock: unlock,
    beepGate: beepGate,
    surveySound: surveySound,
    landingSound: landingSound,
    startEngine: startEngine,
    stopEngine: stopEngine,
    setEngine: setEngine,
    toggleMute: toggleMute,
    setMuted: setMuted,
    get muted() { return muted; },
    get engineOn() { return engineOn; },
    get unlocked() { return unlocked; }
  };
})();
