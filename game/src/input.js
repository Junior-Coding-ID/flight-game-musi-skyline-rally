var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // input.js — keyboard MUSI SKYLINE RALLY
  //   ArrowUp / W  : naik          ArrowDown / S : turun
  //   ArrowLeft / A: geser kiri    ArrowRight / D: geser kanan
  //   Shift        : throttle +    Ctrl / Alt    : throttle -
  //   P : pause (edge)  R : restart (edge)  M : mute (edge)
  // Edge-trigger: P/R/M hanya aktif sekali per penekanan (bukan auto-repeat).
  // preventDefault untuk tombol game supaya halaman tidak scroll.
  // ---------------------------------------------------------------------------

  var GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    ' ', 'Shift', 'Control', 'Alt'
  ];

  var state = {
    up: false,
    down: false,
    left: false,
    right: false,
    throttleUp: false,   // Shift
    throttleDown: false, // Ctrl / Alt
    // Edge-trigger (dibaca sekali lalu dihabiskan oleh pemanggil):
    pausePressed: false,   // P
    restartPressed: false, // R
    mutePressed: false     // M
  };

  var attached = false;

  function isGameKey(code) {
    return GAME_KEYS.indexOf(code) !== -1;
  }

  function keyToAction(code) {
    switch (code) {
      case 'ArrowUp': case 'KeyW': return 'up';
      case 'ArrowDown': case 'KeyS': return 'down';
      case 'ArrowLeft': case 'KeyA': return 'left';
      case 'ArrowRight': case 'KeyD': return 'right';
      case 'ShiftLeft': case 'ShiftRight': return 'throttleUp';
      case 'ControlLeft': case 'ControlRight':
      case 'AltLeft': case 'AltRight': return 'throttleDown';
      default: return null;
    }
  }

  function onKeyDown(e) {
    var action = keyToAction(e.code);
    if (action) {
      state[action] = true;
      e.preventDefault();
      return;
    }
    // Edge-trigger: abaikan auto-repeat (e.repeat) supaya P/R/M sekali tekan.
    if (e.repeat) return;
    if (e.code === 'KeyP') {
      state.pausePressed = true;
      e.preventDefault();
    } else if (e.code === 'KeyR') {
      state.restartPressed = true;
      e.preventDefault();
    } else if (e.code === 'KeyM') {
      state.mutePressed = true;
      e.preventDefault();
    } else if (isGameKey(e.code)) {
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    var action = keyToAction(e.code);
    if (action) {
      state[action] = false;
      e.preventDefault();
    }
  }

  // Pasang listener sekali (idempotent — aman dipanggil ulang).
  function attach() {
    if (attached) return;
    window.addEventListener('keydown', onKeyDown, false);
    window.addEventListener('keyup', onKeyUp, false);
    // Bila jendela kehilangan fokus, lepas semua tombol (anti tombol nyangkut).
    window.addEventListener('blur', resetAll, false);
    attached = true;
  }

  function detach() {
    if (!attached) return;
    window.removeEventListener('keydown', onKeyDown, false);
    window.removeEventListener('keyup', onKeyUp, false);
    window.removeEventListener('blur', resetAll, false);
    attached = false;
  }

  function resetAll() {
    state.up = false;
    state.down = false;
    state.left = false;
    state.right = false;
    state.throttleUp = false;
    state.throttleDown = false;
  }

  // Ambil + habiskan edge P (true sekali per penekanan).
  function consumePause() {
    var v = state.pausePressed;
    state.pausePressed = false;
    return v;
  }

  function consumeRestart() {
    var v = state.restartPressed;
    state.restartPressed = false;
    return v;
  }

  function consumeMute() {
    var v = state.mutePressed;
    state.mutePressed = false;
    return v;
  }

  // Snapshot baca-saja untuk fisika (tanpa edge flags).
  function snapshot() {
    return {
      up: state.up,
      down: state.down,
      left: state.left,
      right: state.right,
      throttleUp: state.throttleUp,
      throttleDown: state.throttleDown
    };
  }

  MSR.input = {
    state: state,
    attach: attach,
    detach: detach,
    resetAll: resetAll,
    consumePause: consumePause,
    consumeRestart: consumeRestart,
    consumeMute: consumeMute,
    snapshot: snapshot
  };
})();
