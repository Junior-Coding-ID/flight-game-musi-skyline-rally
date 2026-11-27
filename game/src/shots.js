var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // shots.js — screenshot deterministik ?shot=1..4 (MUSI SKYLINE RALLY)
  // Tiap shot: bekukan SATU frame (tanpa input, tanpa animasi lanjutan).
  // Modul ini hanya MENYETEL pose MSR.state + menandai frame beku; render
  // satu frame dilakukan main.js (worldRenderer + aircraftModel + hudRenderer).
  // Pose mengikuti kontrak ARCHITECTURE.md + geometri final Gate-0.
  // LARANGAN: pesawat TIDAK PERNAH di bawah dek (shot 3 = crest pass di ATAS
  // bentang tengah, Z≈120, dek di Z=55).
  // ---------------------------------------------------------------------------

  var frozenShot = 0; // 0 = tidak ada shot (mode normal)

  function cfg() {
    return (typeof MSR !== 'undefined' && MSR.config) ? MSR.config : null;
  }

  function num(v, fallback) {
    return (typeof v === 'number' && isFinite(v)) ? v : fallback;
  }

  // -- Baca ?shot=1..4 dari URL ---------------------------------------------------
  function getShotFromURL() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var n = parseInt(params.get('shot'), 10);
      if (n >= 1 && n <= 4) return n;
    } catch (e) { /* URLSearchParams tidak ada: anggap tanpa shot */ }
    return 0;
  }

  // -- Kamera chase dari pose pesawat (rumus kontrak) ------------------------------
  // camX = x - 260 ; camY = y * 0.55 ; camZ = z * 0.55 + 18
  function chaseCam(x, y, z) {
    var c = cfg();
    var ahead = (c && c.camAheadDist) || 260;
    var yl = (c && c.camYLerp) || 0.55;
    var zl = (c && c.camZLerp) || 0.55;
    var zo = (c && c.camZOffset) || 18;
    return { x: x - ahead, y: y * yl, z: z * zl + zo };
  }

  // -- Set pose pesawat + kamera + mode ke state --------------------------------------
  function setPose(state, pose) {
    if (!state) return;
    state.mode = 'flying';
    state.aircraft = state.aircraft || {};
    var ac = state.aircraft;
    ac.x = pose.x;
    ac.y = pose.y;
    ac.z = pose.z;
    ac.speedKt = num(pose.speedKt, 140);
    ac.rollDeg = num(pose.rollDeg, 0);
    ac.pitchDeg = num(pose.pitchDeg, 0);
    ac.headingDeg = num(pose.headingDeg, 90);
    ac.vsFpm = num(pose.vsFpm, 0);
    state.cam = chaseCam(pose.x, pose.y, pose.z);
    // Offset layar vertikal pesawat (px): default 0 = posisi chase normal.
    // Hanya pose yang menyetel aircraftScreenDY (shot 3) yang mengubahnya;
    // semua pose lain (1/2/4) + gameplay normal selalu 0 — override TIDAK
    // bocor ke mana pun. Dibaca aircraftModel.draw via state.aircraftScreenDY.
    state.aircraftScreenDY = (typeof pose.aircraftScreenDY === 'number')
      ? pose.aircraftScreenDY : 0;
    if (typeof pose.nextGate === 'number') state.nextGate = pose.nextGate;
    if (pose.nextGateLabel) state.nextGateLabel = pose.nextGateLabel;
    if (typeof pose.nextGateDist === 'number') state.nextGateDist = pose.nextGateDist;
    // Fork yang dihadapi (1..3): worldRenderer menggambar KEDUA opsi penuh.
    if (typeof pose.nextGateFork === 'number') state.nextGateFork = pose.nextGateFork;
    // timeSec pose dipakai DULU supaya pesan beku tidak kedaluwarsa
    // (dulu hudMessage.at = 0 lalu timeSec = pose -> umur > 2.5 dtk -> hilang).
    var frozenTime = (typeof pose.timeSec === 'number') ? pose.timeSec : num(state.timeSec, 0);
    if (pose.hudMessage) {
      // Pesan tengah dibekukan: 'at' = timeSec pose supaya tidak kedaluwarsa.
      state.hudMessage = {
        text: pose.hudMessage,
        sub: pose.hudSub || '',
        at: frozenTime,
        kind: pose.hudKind || 'gate'
      };
    }
    if (pose.survey) state.survey = pose.survey;
    if (pose.route) state.route = pose.route;
    if (typeof pose.score === 'number') state.score = pose.score;
    if (typeof pose.timeSec === 'number') state.timeSec = pose.timeSec;
  }

  // -- Definisi 4 pose deterministik -----------------------------------------------------
  // nextGate memakai indeks daftar config.gates (12 entri):
  // 0 G1, 1 G2, 2 G3, 3 F1-O, 4 F1-T, 5 G4, 6 G5, 7 CP07, 8 F2-O, 9 F2-T,
  // 10 F3-O, 11 F3-T; 12 = lewat gate terakhir -> runway.
  var POSES = {
    // 1 — Ampera Skyline Cover: pose Gate-0. Pesawat ~400 m sebelum jembatan
    // (X=5500) sehingga dek penuh (44% lebar frame) + dua menara merah masuk
    // frame; pesawat tetap di layar (640,540) via chase camera.
    1: {
      x: 5100, y: 0, z: 95, speedKt: 148, headingDeg: 90, vsFpm: 0,
      nextGate: 7, // CP07 — Ampera Survey
      score: 620, timeSec: 96,
      route: []
    },
    // 2 — Fork Decision: pesawat 200 m di depan FORK 01 (X=3100); dari sini
    // kedua ring terlihat: gate Open cyan 44x44 (Y=0, Z=120) vs Technical
    // amber 26x32 (Y=-60, Z=70).
    2: {
      x: 2900, y: 0, z: 110, speedKt: 140, headingDeg: 90, vsFpm: 0,
      nextGate: 3, // F1-O (label fork ditampilkan worldRenderer dari kedua opsi)
      nextGateLabel: 'FORK 01 — PILIH RUTE',
      nextGateDist: 200,
      nextGateFork: 1, // kedua ring fork (cyan + amber) digambar penuh
      score: 300, timeSec: 52,
      route: []
    }
  };

  // Pose 3 & 4 (lanjutan POSES) — ditulis terpisah supaya tiap pose mudah dibaca.
  POSES[3] = {
    // 3 — Twin-Tower Crest Survey Pass: pesawat DI ATAS bentang tengah
    // Jembatan Ampera (X=5400, Y=0, Z=120) — 100 m sebelum bidang X jembatan
    // (X=5500) supaya garis dek TIDAK menabrak pesawat di layar (dulu pose
    // X=5500 membuat dek tepat memotong pesawat — terbaca menabrak dek).
    // Z=120 = pusat ring CP07, di antara dua menara (Y=±95), DI ATAS dek
    // (dek Z=55). JANGAN bawah dek. Survey CP07 sudah tercatat (P 1.00
    // di pusat ring, F 0.95 dari kamera chase, A 0.99 — sesuai uji B3).
    // aircraftScreenDY -120: pesawat digambar di y≈420 (bukan 540) supaya
    // tampil DI ATAS garis dek (y≈505 di frame ini) dan di dalam/dekat
    // ring CP07 (pusat ring ≈ y 400). Geometri 3D TIDAK berubah — hanya
    // posisi layar pesawat (visual anti fly-through bawah dek).
    x: 5400, y: 0, z: 120, speedKt: 145, headingDeg: 90, vsFpm: 0,
    aircraftScreenDY: -120,
    nextGate: 8, // F2-O — sesudah CP07
    score: 1020, timeSec: 118,
    route: ['O'],
    survey: { cp07: { P: 1.00, F: 0.95, A: 0.99 }, fork03: null },
    hudMessage: 'SURVEY CP07 — A 0.99',
    hudSub: 'Ampera crest pass — presisi 1.00',
    hudKind: 'survey'
  };

  POSES[4] = {
    // 4 — Precision Landing: final approach tepat sebelum runway (X 8700–9100),
    // pesawat rendah (Z=8) — X=8650 supaya strip runway terlihat UTUH di
    // depan pesawat, bukan tertutup pesawat (dulu X=8800 membuat runway
    // tersembunyi di balik pesawat). Centerline + lampu glide (PAPI) terlihat,
    // heading 090, roll 0, sink -150 FPM (dalam batas 300 FPM).
    x: 8650, y: 0, z: 8, speedKt: 110, headingDeg: 90, rollDeg: 0, vsFpm: -150,
    nextGate: 12, // lewat gate terakhir -> runway
    nextGateLabel: 'RUNWAY — PRECISION LANDING',
    nextGateDist: 50,
    score: 1580, timeSec: 178,
    route: ['O', 'T', 'O'],
    survey: {
      cp07: { P: 1.00, F: 0.95, A: 0.99 },
      fork03: { P: 0.88, F: 0.91, A: 0.89 }
    }
  };

  // -- Terapkan satu shot ke state; kembalikan nomor shot (0 = tidak ada) -----------
  function applyShot(state, n) {
    var shot = (typeof n === 'number') ? n : getShotFromURL();
    if (shot < 1 || shot > 4) {
      frozenShot = 0;
      // Bukan shot: pastikan override layar pesawat mati (gameplay normal).
      if (state) state.aircraftScreenDY = 0;
      return 0;
    }
    var pose = POSES[shot];
    if (!pose || !state) {
      frozenShot = 0;
      return 0;
    }
    // Bekukan waktu & pesan supaya frame deterministik.
    if (typeof state.timeSec !== 'number') state.timeSec = 0;
    if (typeof state.gatesPassed === 'undefined') state.gatesPassed = [];
    if (typeof state.score !== 'number') state.score = 0;
    setPose(state, pose);
    frozenShot = shot;
    if (typeof MSR !== 'undefined') MSR.shotFrozen = true;
    return shot;
  }

  // -- Dipanggil main.js sekali saat boot ----------------------------------------------
  // main.js: var shot = MSR.shots.init(MSR.state); bila shot > 0, render SATU
  // frame lalu jangan jalankan loop animasi / input.
  function init(state) {
    return applyShot(state, getShotFromURL());
  }

  function isFrozen() {
    return frozenShot > 0;
  }

  function getCurrentShot() {
    return frozenShot;
  }

  MSR.shots = {
    getShotFromURL: getShotFromURL,
    applyShot: applyShot,
    init: init,
    isFrozen: isFrozen,
    getCurrentShot: getCurrentShot,
    poses: POSES
  };
})();
