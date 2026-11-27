// missionController.js — MUSI SKYLINE RALLY: pengendali misi per run.
// Urutan terbang (9 slot: 8 gate ring + 1 event survey): G1, G2, G3,
// FORK 01, G4, G5, CP07 SURVEY, FORK 02, FORK 03 (survey ke-2),
// lalu RUNWAY 8700-9100. G6 (X=8300) DIHAPUS di integrasi —
// CP07 adalah gate tetap ke-6 (event survey ke-7).
// SATU SUMBER KEBENARAN gate: MSR.config.gates (12 entri) via gateGeometry.
// state.nextGate = INDEKS config.gates (0..11; 12 = runway), SELARAS dengan
// hudRenderer.resolveNextGate. Pointer slot course internal = _slot.
// update(dt) dipanggil tiap frame saat mode 'flying': mendeteksi crossing
// bidang X ring berikutnya, mencatat gatesPassed + pilihan fork ke
// state.route, memanggil survey evaluator di CP07 & FORK 03, dan mendeteksi
// sampai runway (x >= 8700 & z rendah) -> landingEvaluator -> mode
// 'landed', lalu finishRun() -> 'results'.
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var START = { x: 0, y: 0, z: 100, speedKt: 140, rollDeg: 0, pitchDeg: 0, headingDeg: 90, vsFpm: 0 };

  var _prevX = 0;
  var _slot = 0; // pointer slot course internal (0..8); BUKAN state.nextGate
  var _course = []; // urutan gate run ini (fork = penanda, opsi dipilih saat crossing)
  var _routeBonusAdded = false;

  // Indeks config.gates untuk tiap slot course (9 slot):
  // slot 0 G1(0), 1 G2(1), 2 G3(2), 3 F1-O(3), 4 G4(5), 5 G5(6),
  // 6 CP07(7), 7 F2-O(8), 8 F3-O(10). Slot di luar course -> 12 (runway).
  var SLOT_CONFIG_INDEX = [0, 1, 2, 3, 5, 6, 7, 8, 10];

  // Bangun course: gate tetap + survey dalam urutan X, fork sebagai penanda.
  function buildCourse() {
    var gg = MSR.gateGeometry;
    var course = [];
    var order = ['G1', 'G2', 'G3'];
    for (var i = 0; i < order.length; i++) course.push(gg.gateById(order[i]));
    course.push({ kind: 'fork', fork: 0, x: 3100, label: 'Fork 01', configIndex: 3 });
    course.push(gg.gateById('G4'));
    course.push(gg.gateById('G5'));
    // CP07 = event survey ke-7 (salah satu dari 6 gate tetap): ring survey
    // di atas bentang tengah Ampera, X=5500. Tidak dihitung dalam
    // gatesPassed (skornya survey, bukan skor gate).
    course.push({ kind: 'survey', surveyId: 'cp07', gate: gg.CP07_RING, x: 5500, label: 'CP07 — Ampera Survey' });
    course.push({ kind: 'fork', fork: 1, x: 6300, label: 'Fork 02', configIndex: 8 });
    course.push({ kind: 'fork', fork: 2, x: 7500, label: 'Fork 03', configIndex: 10 });
    return course;
  }

  // Sinkronkan state.nextGate (+ label/jarak fork) ke slot course saat ini,
  // supaya HUD (indeks config.gates) + renderer ring selalu selaras.
  function syncNextGate(state) {
    var slot = _course[_slot];
    if (!slot) {
      state.nextGate = 12; // lewat slot terakhir -> runway
      state.nextGateLabel = null;
      state.nextGateDist = null;
      state.nextGateFork = null;
      return;
    }
    if (slot.kind === 'fork') {
      state.nextGate = slot.configIndex;
      state.nextGateLabel = 'FORK 0' + (slot.fork + 1) + ' — PILIH RUTE';
      state.nextGateDist = Math.max(0, Math.round(slot.x - state.aircraft.x));
      state.nextGateFork = slot.fork + 1; // 1..3 (dipakai worldRenderer)
    } else {
      var idx = SLOT_CONFIG_INDEX[_slot];
      state.nextGate = (typeof idx === 'number') ? idx : 12;
      state.nextGateLabel = null;
      state.nextGateDist = null;
      state.nextGateFork = null;
    }
  }

  // Gate berikutnya yang harus dilewati (atau penanda fork / survey).
  function getNextGate(state) {
    var slot = _course[_slot];
    if (!slot) return null;
    if (slot.kind === 'fork') {
      return { kind: 'fork', fork: slot.fork, x: slot.x, label: slot.label,
        options: MSR.gateGeometry.forkOptions(slot.fork) };
    }
    if (slot.kind === 'survey') {
      return { kind: 'survey', surveyId: slot.surveyId, x: slot.x,
        label: slot.label, gate: slot.gate };
    }
    return slot;
  }

  // Pilih opsi fork yang dilewati: ring yang pusatnya paling dekat dengan
  // pesawat saat crossing bidang X fork.
  function chooseForkOption(state, forkIndex) {
    var options = MSR.gateGeometry.forkOptions(forkIndex);
    var ac = state.aircraft;
    var best = options[0];
    var bestDist = MSR.gateGeometry.distanceToRingCenter(ac, options[0]);
    for (var i = 1; i < options.length; i++) {
      var d = MSR.gateGeometry.distanceToRingCenter(ac, options[i]);
      if (d < bestDist) { bestDist = d; best = options[i]; }
    }
    return best;
  }

  function flash(state, text, sub, kind) {
    if (MSR.hudRenderer && typeof MSR.hudRenderer.flashMessage === 'function') {
      MSR.hudRenderer.flashMessage(state, text, sub, kind);
    }
  }

  // Proses satu gate yang baru dilewati: skor + catat + survey bila perlu
  // (survey FORK 03 melekat pada gate fork F3-O/F3-T yang dipilih).
  function onGatePassed(state, gate) {
    var precision = MSR.gateGeometry.passPrecision(state.aircraft, gate);
    var points = MSR.scoringSystem.addGateScore(state, precision, gate.id);
    state.gatesPassed.push({ id: gate.id, precision: precision, points: points });
    flash(state, 'GATE CLEAR  +' + Math.round(points), gate.label || gate.id, 'gate');
    if (MSR.audio && typeof MSR.audio.beepGate === 'function') {
      try { MSR.audio.beepGate(); } catch (e) { /* diam */ }
    }

    if (gate.id === 'F3-O' || gate.id === 'F3-T') {
      var f3 = MSR.amperaSurveyEvaluator.evaluateSurveyPass(state, gate);
      state.survey.fork03 = { P: f3.P, F: f3.F, A: f3.A };
      MSR.scoringSystem.addSurveyScore(state, f3.A, 'fork03');
      flash(state, 'SURVEY FORK 03 — A ' + f3.A.toFixed(2),
        'Twin Tower Alignment — P ' + f3.P.toFixed(2) + '  F ' + f3.F.toFixed(2), 'survey');
      if (MSR.audio && typeof MSR.audio.surveySound === 'function') {
        try { MSR.audio.surveySound(f3.A); } catch (e) { /* diam */ }
      }
    }
    return precision;
  }

  // Proses event survey CP07 (X=5500): hanya survey, tanpa skor gate
  // dan tanpa entri gatesPassed — CP07 bukan gate ring.
  function onSurveyPassed(state, slot) {
    var result = MSR.amperaSurveyEvaluator.evaluateSurveyPass(state, slot.gate);
    state.survey[slot.surveyId] = { P: result.P, F: result.F, A: result.A };
    MSR.scoringSystem.addSurveyScore(state, result.A, slot.surveyId);
    flash(state, 'SURVEY CP07 — A ' + result.A.toFixed(2),
      'Ampera crest pass — P ' + result.P.toFixed(2) + '  F ' + result.F.toFixed(2), 'survey');
    if (MSR.audio && typeof MSR.audio.surveySound === 'function') {
      try { MSR.audio.surveySound(result.A); } catch (e) { /* diam */ }
    }
    return result;
  }

  // Proses satu fork yang baru dilewati: tentukan pilihan, catat ke route.
  function onForkPassed(state, forkIndex) {
    var gate = chooseForkOption(state, forkIndex);
    MSR.routeGraph.recordForkChoice(state.route, forkIndex, gate.choice);
    onGatePassed(state, gate);
    return gate;
  }

  // Touchdown: evaluasi landing, tambah skor landing + bonus rute sekali,
  // mode -> 'landed'.
  function onTouchdown(state, forcedFailMessage) {
    var result = MSR.landingEvaluator.evaluateLanding(state);
    if (forcedFailMessage) {
      result.ok = false;
      result.score = 0;
      result.message = forcedFailMessage;
    }
    state.landed = result;
    MSR.scoringSystem.addLandingScore(state, result.score);
    if (!_routeBonusAdded) {
      MSR.scoringSystem.addRouteBonus(state);
      _routeBonusAdded = true;
    }
    state.mode = 'landed';
    flash(state, result.ok ? 'LANDING SUKSES' : 'LANDING GAGAL',
      result.message, result.ok ? 'gate' : 'warn');
    if (MSR.audio && typeof MSR.audio.landingSound === 'function') {
      try { MSR.audio.landingSound(result.ok); } catch (e) { /* diam */ }
    }
    return result;
  }

  function update(dt) {
    var state = MSR.state;
    if (!state || state.mode !== 'flying') return;
    // timeSec dimajukan main.js saja (di sini dulu ganda — diperbaiki integrasi).

    var ac = state.aircraft;
    var newX = ac.x;
    var slot = _course[_slot];

    if (slot) {
      if (slot.kind === 'fork') {
        if (MSR.gateGeometry.checkCrossing(_prevX, newX, slot.x)) {
          onForkPassed(state, slot.fork);
          _slot++;
          syncNextGate(state);
        }
      } else if (slot.kind === 'survey') {
        if (MSR.gateGeometry.checkCrossing(_prevX, newX, slot.x)) {
          onSurveyPassed(state, slot);
          _slot++;
          syncNextGate(state);
        }
      } else if (MSR.gateGeometry.checkCrossing(_prevX, newX, slot.x)) {
        onGatePassed(state, slot);
        _slot++;
        syncNextGate(state);
      }
    }

    // Deteksi sampai runway: x >= 8700 & z rendah -> touchdown.
    if (state.mode === 'flying') {
      if (MSR.landingEvaluator.inTouchdownZone(state)) {
        onTouchdown(state, null);
      } else if (ac.x > 9100) {
        // Terbang melewati ujung runway tanpa touchdown.
        onTouchdown(state, 'Melewati ujung runway (X > 9100 m) tanpa touchdown.');
      }
    }

    _prevX = newX;
  }

  // Lanjut dari layar 'landed' ke layar hasil akhir.
  function finishRun() {
    var state = MSR.state;
    if (state && state.mode === 'landed') state.mode = 'results';
    return state ? state.mode : null;
  }

  // Reset semua state run ke awal (dipakai tombol R / restart).
  function resetRun() {
    var state = MSR.state;
    if (!state) return null;
    state.mode = 'flying';
    state.aircraft = { x: START.x, y: START.y, z: START.z,
      speedKt: START.speedKt, rollDeg: START.rollDeg,
      pitchDeg: START.pitchDeg, headingDeg: START.headingDeg,
      vsFpm: START.vsFpm };
    state.cam = { x: START.x - 260, y: 0, z: START.z * 0.55 + 18 };
    state.gatesPassed = [];
    state.route = [];
    state.survey = { cp07: null, fork03: null };
    state.score = 0;
    state.scoreBreakdown = { gates: 0, surveys: 0, landing: 0, routeBonus: 0 };
    state.timeSec = 0;
    state.landed = null;
    state.hudMessage = null;
    state.nextGateLabel = null;
    state.nextGateDist = null;
    state.nextGateFork = null;
    _course = buildCourse();
    _slot = 0;
    _routeBonusAdded = false;
    _prevX = START.x;
    syncNextGate(state);
    return state;
  }

  // Course run ini (untuk HUD: gate berikutnya + jarak).
  function getCourse() {
    return _course.slice();
  }

  MSR.missionController = {
    update: update,
    finishRun: finishRun,
    resetRun: resetRun,
    getNextGate: getNextGate,
    getCourse: getCourse,
    buildCourse: buildCourse
  };
})();
