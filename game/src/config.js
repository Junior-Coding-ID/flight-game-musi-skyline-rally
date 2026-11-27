var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // MUSI SKYLINE RALLY — Ampera Precision Run
  // Semua konstanta game. Satu-satunya sumber kebenaran untuk angka-angka
  // di kontrak ARCHITECTURE.md + geometri final Gate-0.
  // ---------------------------------------------------------------------------

  var config = {

    // -- Identitas ------------------------------------------------------------
    title: 'MUSI SKYLINE RALLY',
    subtitle: 'Ampera Precision Run',
    version: '4.0.0',

    // -- Canvas / layar -------------------------------------------------------
    canvasWidth: 1280,
    canvasHeight: 720,
    centerX: 640,

    // -- Proyeksi pseudo-3D ---------------------------------------------------
    // scale = F / d ; screenX = 640 + (objY - camY) * scale
    // screenY = horizonY - (objZ - camZ) * scale
    focal: 900,            // F
    horizonY: 430,         // garis horizon di layar (px)
    minDrawDist: 5,        // objek d <= 5 m di depan kamera tidak digambar

    // -- Kamera chase ---------------------------------------------------------
    // camX = pesawat.x - 260 ; camY = pesawat.y * 0.55
    // camZ = pesawat.z * 0.55 + 18
    camAheadDist: 260,
    camYLerp: 0.55,
    camZLerp: 0.55,
    camZOffset: 18,

    // -- Pesawat di layar (chase, posisi TETAP) -------------------------------
    aircraftScreenX: 640,
    aircraftScreenY: 540,
    aircraftWidthPx: 150,  // JANGAN lebih kecil — pelajaran Gate-0 R1

    // -- Dunia ----------------------------------------------------------------
    // X = jarak sepanjang Sungai Musi (0..9000, terbang +X)
    // Y = lateral (- kiri, + kanan, 0 = tengah sungai)
    // Z = ketinggian (0 = permukaan air)
    worldLength: 9000,
    riverHalfWidth: 320,   // sungai Y -320..+320

    // -- Fisika penerbangan ---------------------------------------------------
    speedMinKt: 90,
    speedMaxKt: 180,
    speedDefaultKt: 140,
    throttleStepKt: 12,    // perubahan speed per detik saat throttle ditekan
    climbMaxFpm: 900,      // naik/turun visual maks
    descendMaxFpm: 900,
    lateralSpeed: 55,      // m/s geser lateral penuh
    rollMaxDeg: 25,        // roll visual maks dari input lateral
    rollRateDegPerSec: 90,
    pitchMaxDeg: 12,
    headingBaseDeg: 90,    // HDG 090° (terbang +X, ke timur)
    headingLateralFactor: 0.02, // derajat per meter Y
    stallSpeedKt: 90,      // di bawah ini pesawat turun pelan
    stallSinkFpm: 180,
    zMin: 0,
    zMax: 260,
    yMin: -300,
    yMax: 300,

    // -- Lintasan: 12 gate (6 tetap + 3 fork x 2), 9 diterbangkan per run -----
    // Urutan X (meter): G1 700, G2 1500, G3 2300, FORK 01 3100, G4 3900,
    // G5 4700, CP07 SURVEY 5500 (Ampera, ring Z=120 crest pass di atas dek),
    // FORK 02 6300, FORK 03 7500 (Twin Tower Alignment), RUNWAY 8700-9100.
    // CP07 adalah salah satu dari 6 gate tetap (event survey ke-7).
    // G6 (X=8300) DIHAPUS di integrasi (keputusan koordinator 27 Nov 23:52 WIB).
    gates: [
      { id: 'G1',     x: 700,  y: 0,   z: 95,  kind: 'fixed', ring: 'open',      radius: 44, label: 'GATE 01' },
      { id: 'G2',     x: 1500, y: 0,   z: 110, kind: 'fixed', ring: 'open',      radius: 44, label: 'GATE 02' },
      { id: 'G3',     x: 2300, y: 0,   z: 90,  kind: 'fixed', ring: 'open',      radius: 44, label: 'GATE 03' },
      { id: 'F1-O',   x: 3100, y: 0,   z: 120, kind: 'fork',  fork: 1, ring: 'open',      radius: 44, label: 'FORK 01 — OPEN' },
      { id: 'F1-T',   x: 3100, y: -60, z: 70,  kind: 'fork',  fork: 1, ring: 'technical', rx: 26, ry: 32, label: 'FORK 01 — TECHNICAL' },
      { id: 'G4',     x: 3900, y: 0,   z: 100, kind: 'fixed', ring: 'open',      radius: 44, label: 'GATE 04' },
      { id: 'G5',     x: 4700, y: 0,   z: 105, kind: 'fixed', ring: 'open',      radius: 44, label: 'GATE 05' },
      { id: 'CP07',   x: 5500, y: 0,   z: 120, kind: 'survey', ring: 'open',     radius: 44, label: 'CP07 — AMPERA SURVEY', survey: 'cp07' },
      { id: 'F2-O',   x: 6300, y: 0,   z: 120, kind: 'fork',  fork: 2, ring: 'open',      radius: 44, label: 'FORK 02 — OPEN' },
      { id: 'F2-T',   x: 6300, y: 60,  z: 70,  kind: 'fork',  fork: 2, ring: 'technical', rx: 26, ry: 32, label: 'FORK 02 — TECHNICAL' },
      { id: 'F3-O',   x: 7500, y: 0,   z: 100, kind: 'fork',  fork: 3, ring: 'open',      radius: 44, label: 'FORK 03 — OPEN' },
      { id: 'F3-T',   x: 7500, y: -60, z: 70,  kind: 'fork',  fork: 3, ring: 'technical', rx: 26, ry: 32, label: 'FORK 03 — TECHNICAL' }
    ],
    forkCount: 3,

    // -- Jembatan Ampera (geometri Gate-0, WAJIB) ------------------------------
    ampera: {
      x: 5500,             // jembatan melintang sungai (sepanjang sumbu Y)
      deckYMin: -190,
      deckYMax: 190,
      deckZ: 55,           // Z dek
      towerY: [-95, 95],   // dua menara di Y=-95 dan Y=+95
      towerZMin: 55,
      towerZMax: 210,
      towerWidth: 8,       // lebar menara (m)
      towerColor: '#d92038',
      towerOutline: '#5c0a18',
      towerHighlight: '#f0506a',
      towerCap: '#ffe9a8',
      cableCount: 4,       // kabel suspensi per menara
      deckLightSpacing: 20, // lampu kuning di dek tiap ~20 m
      pierY: [-170, 170],  // pier turun ke air
      surveyTarget: { x: 5500, y: 0, z: 90 } // titik tengah bentang (CP07)
    },

    // -- FORK 03 — Twin Tower Alignment (survey ke-2) --------------------------
    fork03Towers: {
      x: 7500,
      towerY: [-95, 95],
      towerZMin: 55,
      towerZMax: 150,      // tanpa dek penuh
      towerWidth: 8,
      surveyTarget: { x: 7500, y: 0, z: 100 } // titik tengah antar menara
    },

    // -- Runway (precision landing) -------------------------------------------
    runway: {
      xMin: 8700,
      xMax: 9100,
      y: 0,
      width: 40,           // lebar 40 m
      touchdownX: 8800
    },

    // -- Batas landing sukses -------------------------------------------------
    landing: {
      headingMaxErrDeg: 10,
      rollMaxDeg: 10,
      sinkMaxFpm: 300
    },

    // -- Survey (amperaSurveyEvaluator) ---------------------------------------
    survey: {
      framingMaxErrorDeg: 25, // F = 0 saat menyimpang >= 25 derajat
      precisionWeight: 0.8,   // A = 0.8P + 0.2F
      framingWeight: 0.2
    },

    // -- Warna golden hour ----------------------------------------------------
    colors: {
      skyTop: '#2a1145',      // ungu tua
      skyMid: '#7a2d63',      // magenta
      skyLow: '#e2603a',      // oranye
      skyHorizon: '#f5b545',  // emas
      sun: '#ffd97a',
      sunCore: '#fff3c4',
      riverTop: '#57284e',
      riverBottom: '#141b38',
      riverStreak: '#ff9a3c',
      towerRed: '#d92038',
      gateOpen: '#29e6ff',    // ring cyan
      gateTechnical: '#ffb02e',// ring amber
      hudPanel: 'rgba(8, 12, 28, 0.72)',
      hudText: '#eaf6ff',
      hudAccent: '#29e6ff',
      hudWarn: '#ffb02e',
      aircraftBody: '#f2f5f7',
      aircraftRim: '#ffb35c'
    },

    // -- Skor -----------------------------------------------------------------
    scoring: {
      gateOpenPoints: 100
    }
  };

  // ---------------------------------------------------------------------------
  // Turunan (dihitung sekali dari tabel di atas — bukan konstanta baru)
  // ---------------------------------------------------------------------------

  // Gate tetap + fork dalam urutan terbang (tanpa duplikat fork).
  // 9 slot terbang: G1, G2, G3, F1, G4, G5, CP07, F2, F3 — lalu runway.
  config.flightOrder = [
    'G1', 'G2', 'G3', 'F1', 'G4', 'G5', 'CP07', 'F2', 'F3'
  ];

  // Cari definisi gate berdasarkan id.
  config.gateById = function (id) {
    for (var i = 0; i < config.gates.length; i++) {
      if (config.gates[i].id === id) return config.gates[i];
    }
    return null;
  };

  // Dua opsi satu fork (forkNo 1..3) -> [open, technical].
  config.forkOptions = function (forkNo) {
    var out = [];
    for (var i = 0; i < config.gates.length; i++) {
      if (config.gates[i].fork === forkNo) out.push(config.gates[i]);
    }
    return out;
  };

  // Target survey: CP07 (Ampera) dan FORK 03 (Twin Tower).
  config.surveyTargets = {
    cp07: config.ampera.surveyTarget,
    fork03: config.fork03Towers.surveyTarget
  };

  // Tengah runway (untuk glide indicator & touchdown).
  config.runwayCenterX = (config.runway.xMin + config.runway.xMax) / 2;

  // Kunci konfigurasi supaya tidak berubah saat run.
  Object.freeze(config.ampera);
  Object.freeze(config.fork03Towers);
  Object.freeze(config.runway);
  Object.freeze(config.landing);
  Object.freeze(config.survey);
  Object.freeze(config.colors);
  Object.freeze(config.scoring);

  MSR.config = config;
})();