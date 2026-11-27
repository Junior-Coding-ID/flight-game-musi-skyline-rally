var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // main.js — boot & game loop MUSI SKYLINE RALLY
  // Urutan per frame (kontrak): input -> physics -> camera -> mission ->
  // render -> HUD. Mode: menu | briefing | flying | paused | landed | results.
  // Canvas fixed 1280x720 backing store (bukan CSS-scaled).
  //
  // Wiring (diperbaiki integrasi — semua modul dipanggil sesuai mode):
  //   flying : flightPhysics + chaseCamera + missionController.update,
  //            lalu worldRenderer.draw + hudRenderer.draw.
  //   paused : dunia + HUD + presentationSystem (overlay pause).
  //   landed : dunia + HUD.
  //   menu / briefing : dunia (latar) + presentationSystem.
  //   results: dunia (latar) + runResults.
  //   ?shot=1..4 : shots.init -> SATU frame beku, tanpa loop animasi.
  // ---------------------------------------------------------------------------

  var canvas = null;
  var ctx = null;
  var lastTime = 0;
  var rafId = 0;
  var running = false;

  // -- State global (bentuk PERSIS kontrak ARCHITECTURE.md) --------------------
  function createState() {
    return {
      mode: 'menu', // 'menu'|'briefing'|'flying'|'paused'|'landed'|'results'
      aircraft: {
        x: 0, y: 0, z: 100,
        speedKt: 140, rollDeg: 0, pitchDeg: 0, headingDeg: 90, vsFpm: 0
      },
      cam: { x: -260, y: 0, z: 73 },
      // Offset layar vertikal pesawat (px) — 0 = posisi chase normal
      // (640,540). Hanya shot 3 yang menyetel -120 via shots.js; createState
      // baru / resetRun selalu mengembalikannya ke 0 (tidak bocor ke gameplay).
      aircraftScreenDY: 0,
      nextGate: 0, // INDEKS MSR.config.gates (0..11; 12 = runway) — selaras HUD
      nextGateLabel: null,
      nextGateDist: null,
      nextGateFork: null,
      gatesPassed: [],
      route: [], // 'O'/'T' per fork (3 fork -> 3 huruf)
      survey: { cp07: null, fork03: null }, // {P, F, A} per survey
      score: 0,
      scoreBreakdown: { gates: 0, surveys: 0, landing: 0, routeBonus: 0 },
      timeSec: 0,
      landed: null // {headingErr, roll, sinkFpm, ok}
    };
  }

  function resetRun() {
    MSR.state = createState();
    if (MSR.flightPhysics) {
      MSR.flightPhysics.resetAircraft(MSR.state.aircraft);
    }
    if (MSR.input) MSR.input.resetAll();
    // Bangun course misi (gate + fork + survey) + sinkronkan nextGate.
    // WAJIB: tanpa ini missionController.update tidak punya course.
    if (MSR.missionController && MSR.missionController.resetRun) {
      MSR.missionController.resetRun();
    }
    snapCamera();
  }

  // -- Kamera -------------------------------------------------------------------
  // chaseCamera.update(state, dt) — signature benar: objek state, bukan
  // (aircraft, cam). Dulu main.js memanggilnya salah sehingga kamera beku.
  function updateCamera(dt) {
    if (MSR.chaseCamera && MSR.chaseCamera.update) {
      MSR.chaseCamera.update(MSR.state, dt);
      return;
    }
    // Fallback rumus kontrak: camX = x - 260, camY = y*0.55, camZ = z*0.55+18
    var c = MSR.config || {};
    var a = MSR.state.aircraft;
    MSR.state.cam.x = a.x - (c.camAheadDist || 260);
    MSR.state.cam.y = a.y * (c.camYLerp || 0.55);
    MSR.state.cam.z = a.z * (c.camZLerp || 0.55) + (c.camZOffset || 18);
  }

  // Kamera langsung ke posisi kontrak (restart / shot / boot).
  function snapCamera() {
    if (MSR.chaseCamera && MSR.chaseCamera.snap) {
      MSR.chaseCamera.snap(MSR.state);
      return;
    }
    updateCamera();
  }

  // -- Satu frame ---------------------------------------------------------------
  function frame(now) {
    if (!running) return;
    rafId = window.requestAnimationFrame(frame);

    var dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05; // clamp: tab lambat tidak melompat jauh

    var st = MSR.state;
    var input = MSR.input;

    // Edge-trigger global (berlaku di semua mode).
    if (input) {
      if (input.consumeRestart()) {
        resetRun(); // mengganti objek MSR.state -> baca ulang referensi st
        st = MSR.state;
        st.mode = 'flying';
        startEngineSound();
      }
      if (input.consumeMute() && MSR.audio && MSR.audio.toggleMute) {
        MSR.audio.toggleMute();
      }
    }

    if (st.mode === 'flying') {
      if (input && input.consumePause()) {
        st.mode = 'paused';
      } else {
        // 1) input -> 2) physics -> 3) camera -> 4) mission
        var snap = input ? input.snapshot() : {};
        if (MSR.flightPhysics) {
          MSR.flightPhysics.update(dt, snap, st.aircraft);
        }
        updateCamera(dt);
        if (MSR.missionController && MSR.missionController.update) {
          MSR.missionController.update(dt, st);
        }
        // timeSec dimajukan DI SINI saja (missionController tidak menambah
        // lagi — dulu ganda, waktu berjalan 2x).
        st.timeSec += dt;
        if (MSR.audio && MSR.audio.setEngine) {
          try { MSR.audio.setEngine(st.aircraft.speedKt); } catch (e) { /* diam */ }
        }
        // Baru mendarat di frame ini -> matikan dengung mesin.
        if (st.mode === 'landed' && MSR.audio && MSR.audio.engineOn &&
            MSR.audio.stopEngine) {
          try { MSR.audio.stopEngine(); } catch (e) { /* diam */ }
        }
      }
    } else if (st.mode === 'paused') {
      if (input && input.consumePause()) {
        st.mode = 'flying';
      }
    } else if (st.mode === 'landed') {
      // Enter di layar landed -> layar hasil (ditangani onMenuKey juga).
    }

    // 5) render -> 6) HUD / layar mode (selalu, di semua mode).
    render();
  }

  // -- Render & HUD (dispatch per mode) -----------------------------------------
  function render() {
    if (!ctx) return;
    var st = MSR.state;

    // Dunia selalu jadi latar (menu pun punya latar sungai + Ampera).
    // Modul mengekspor .draw (+ alias .render); main.js memakai keduanya.
    var wr = MSR.worldRenderer;
    var drawWorld = wr && (wr.render || wr.draw);
    if (drawWorld) {
      drawWorld(ctx, st);
    } else {
      // Fallback minimal: langit + air supaya canvas tidak hitam saat
      // worldRenderer belum dimuat.
      var g = ctx.createLinearGradient(0, 0, 0, 720);
      g.addColorStop(0, '#2a1145');
      g.addColorStop(0.5, '#e2603a');
      g.addColorStop(0.6, '#f5b545');
      g.addColorStop(0.61, '#57284e');
      g.addColorStop(1, '#141b38');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MUSI SKYLINE RALLY', 640, 340);
      ctx.font = '18px sans-serif';
      ctx.fillText('Ampera Precision Run — worldRenderer belum dimuat', 640, 380);
    }

    // HUD hanya saat terbang / jeda / mendarat.
    if (st.mode === 'flying' || st.mode === 'paused' || st.mode === 'landed') {
      if (MSR.hudRenderer && MSR.hudRenderer.render) {
        MSR.hudRenderer.render(ctx, st);
      }
    }

    // Layar menu / briefing / pause / help.
    if (MSR.presentationSystem && MSR.presentationSystem.render) {
      MSR.presentationSystem.render(ctx, st);
    }

    // Layar hasil akhir.
    if (st.mode === 'results' && MSR.runResults && MSR.runResults.render) {
      MSR.runResults.render(ctx, st);
    }
  }

  function startEngineSound() {
    if (!MSR.audio) return;
    try {
      if (MSR.audio.unlock) MSR.audio.unlock();
      if (MSR.audio.startEngine) MSR.audio.startEngine();
    } catch (e) { /* diam */ }
  }

  // -- Mode ---------------------------------------------------------------------
  function setMode(mode) {
    var valid = ['menu', 'briefing', 'flying', 'paused', 'landed', 'results'];
    if (valid.indexOf(mode) === -1) return;
    MSR.state.mode = mode;
  }

  function startRun() {
    resetRun();
    setMode('flying');
    startEngineSound();
  }

  // -- Boot ---------------------------------------------------------------------
  function boot() {
    canvas = document.getElementById('game');
    if (!canvas) {
      throw new Error('MUSI SKYLINE RALLY: canvas #game tidak ditemukan');
    }
    // Backing store fixed 1280x720 (bukan CSS-scaled).
    canvas.width = (MSR.config && MSR.config.canvasWidth) || 1280;
    canvas.height = (MSR.config && MSR.config.canvasHeight) || 720;
    ctx = canvas.getContext('2d');

    MSR.state = createState();
    if (MSR.flightPhysics) {
      MSR.flightPhysics.resetAircraft(MSR.state.aircraft);
    }
    snapCamera();

    if (MSR.input) MSR.input.attach();

    // Klik / Enter di menu mulai briefing; spasi/Enter di briefing mulai terbang.
    canvas.addEventListener('click', onCanvasActivate, false);
    window.addEventListener('keydown', onMenuKey, false);

    // Mode shot deterministik (?shot=1..4) — shots.init, BUKAN applyFromQuery
    // (fungsi itu tidak ada di shots.js; dulu shot tidak pernah diterapkan).
    var shot = 0;
    if (MSR.shots && MSR.shots.init) {
      shot = MSR.shots.init(MSR.state);
    }
    if (shot > 0) {
      // Bekukan SATU frame, tanpa loop animasi / input.
      snapCamera();
      render();
      return;
    }

    running = true;
    lastTime = window.performance.now();
    rafId = window.requestAnimationFrame(frame);
  }

  function onCanvasActivate() {
    var st = MSR.state;
    if (st.mode === 'menu') setMode('briefing');
    else if (st.mode === 'briefing') startRun();
    else if (st.mode === 'landed' &&
      MSR.missionController && MSR.missionController.finishRun) {
      MSR.missionController.finishRun();
    } else if (st.mode === 'results') setMode('menu');
  }

  function onMenuKey(e) {
    var st = MSR.state;
    if (e.code === 'KeyH') {
      st.showHelp = !st.showHelp;
      e.preventDefault();
      return;
    }
    if (e.code === 'Escape' && st.showHelp) {
      st.showHelp = false;
      e.preventDefault();
      return;
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      if (st.mode === 'menu') { setMode('briefing'); e.preventDefault(); }
      else if (st.mode === 'briefing') { startRun(); e.preventDefault(); }
      else if (st.mode === 'landed' &&
        MSR.missionController && MSR.missionController.finishRun) {
        MSR.missionController.finishRun(); e.preventDefault();
      }
      else if (st.mode === 'results') { setMode('menu'); e.preventDefault(); }
    }
  }

  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }

  MSR.main = {
    boot: boot,
    stop: stop,
    setMode: setMode,
    startRun: startRun,
    resetRun: resetRun,
    createState: createState,
    render: render
  };

  // Auto-boot saat DOM siap (script dimuat di akhir body, jadi biasanya
  // DOM sudah siap; tetap aman bila belum).
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, false);
  } else {
    boot();
  }
})();
