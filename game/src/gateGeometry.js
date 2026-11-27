// gateGeometry.js — MUSI SKYLINE RALLY: definisi 12 gate lintasan.
// SATU SUMBER KEBENARAN: MSR.config.gates (12 entri: 6 tetap + 3 fork x 2,
// 9 diterbangkan per run). Modul ini TIDAK punya tabel gate sendiri lagi —
// GATES + CP07_RING dipetakan dari config saat load (dengan tabel fallback
// yang isinya persis sama, bila config belum termuat).
// X meter sepanjang Sungai Musi (0..9000, terbang +X), Y lateral (- kiri,
// + kanan, 0 tengah sungai), Z ketinggian meter (0 = permukaan air).
// Gate tetap: ring cyan radius 44. Gate Technical: ring amber elips 26x32.
// Ring CP07 di ATAS bentang tengah antar menara (crest pass, Z=120),
// BUKAN bawah dek (dek Z=55).
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var CYAN = '#22d3ee';
  var AMBER = '#f59e0b';

  // Tabel fallback — ISINYA PERSIS config.gates (dipakai hanya bila
  // MSR.config belum ada saat file ini dimuat; urutan load normal: config
  // dulu, jadi yang dipakai adalah config).
  // Urutan lintasan (X meter): G1 700, G2 1500, G3 2300, FORK 01 3100,
  // G4 3900, G5 4700, CP07 SURVEY 5500, FORK 02 6300, FORK 03 7500
  // (survey ke-2), lalu RUNWAY 8700-9100. G6 (X=8300) DIHAPUS di integrasi.
  var FALLBACK_GATES = [
    { id: 'G1',  kind: 'fixed', fork: 0, x: 700,  y: 0,   z: 95,  ring: 'open',      radius: 44, label: 'GATE 01' },
    { id: 'G2',  kind: 'fixed', fork: 0, x: 1500, y: 0,   z: 110, ring: 'open',      radius: 44, label: 'GATE 02' },
    { id: 'G3',  kind: 'fixed', fork: 0, x: 2300, y: 0,   z: 90,  ring: 'open',      radius: 44, label: 'GATE 03' },
    { id: 'F1-O', kind: 'fork', fork: 1, x: 3100, y: 0,   z: 120, ring: 'open',      radius: 44, label: 'FORK 01 — OPEN' },
    { id: 'F1-T', kind: 'fork', fork: 1, x: 3100, y: -60, z: 70,  ring: 'technical', rx: 26, ry: 32, label: 'FORK 01 — TECHNICAL' },
    { id: 'G4',  kind: 'fixed', fork: 0, x: 3900, y: 0,   z: 100, ring: 'open',      radius: 44, label: 'GATE 04' },
    { id: 'G5',  kind: 'fixed', fork: 0, x: 4700, y: 0,   z: 105, ring: 'open',      radius: 44, label: 'GATE 05' },
    { id: 'CP07', kind: 'survey', fork: 0, x: 5500, y: 0, z: 120, ring: 'open',      radius: 44, label: 'CP07 — AMPERA SURVEY' },
    { id: 'F2-O', kind: 'fork', fork: 2, x: 6300, y: 0,   z: 120, ring: 'open',      radius: 44, label: 'FORK 02 — OPEN' },
    { id: 'F2-T', kind: 'fork', fork: 2, x: 6300, y: 60,  z: 70,  ring: 'technical', rx: 26, ry: 32, label: 'FORK 02 — TECHNICAL' },
    { id: 'F3-O', kind: 'fork', fork: 3, x: 7500, y: 0,   z: 100, ring: 'open',      radius: 44, label: 'FORK 03 — OPEN' },
    { id: 'F3-T', kind: 'fork', fork: 3, x: 7500, y: -60, z: 70,  ring: 'technical', rx: 26, ry: 32, label: 'FORK 03 — TECHNICAL' }
  ];

  // Petakan satu entri config.gates ke format modul ini.
  // config: fork 1..3, ring 'open'/'technical', id 'F1-O'/'F1-T'.
  // Modul ini: fork 0..2 (dipakai missionController/routeGraph),
  // choice 'O'/'T', rx/ry + color.
  function mapGate(cg) {
    var isTech = cg.ring === 'technical';
    return {
      id: cg.id,
      kind: cg.kind,
      fork: (typeof cg.fork === 'number') ? cg.fork - 1 : -1, // 1..3 -> 0..2
      choice: (cg.id.slice(-1) === 'T') ? 'T' : 'O',
      x: cg.x, y: cg.y, z: cg.z,
      radius: cg.radius || 44,
      rx: isTech ? (cg.rx || 26) : (cg.radius || 44),
      ry: isTech ? (cg.ry || 32) : (cg.radius || 44),
      color: isTech ? AMBER : CYAN,
      label: cg.label
    };
  }

  // Bangun GATES dari config (atau fallback bila config belum ada).
  function buildGates() {
    var src = (MSR.config && Array.isArray(MSR.config.gates) &&
      MSR.config.gates.length === 12) ? MSR.config.gates : FALLBACK_GATES;
    var out = [];
    for (var i = 0; i < src.length; i++) out.push(mapGate(src[i]));
    return out;
  }

  var GATES = buildGates();

  // CP07 SURVEY — Full Bridge Profile Pass: ring di atas bentang tengah
  // Jembatan Ampera, di antara dua menara (Y=-95 / +95), crest pass Z=120.
  // CP07 ADALAH salah satu dari 6 gate tetap (satu dari 12 entri config),
  // tapi di missionController ia ditangani sebagai event survey ke-7
  // (bukan entri gatesPassed) — jadi referensi yang sama dipakai di sini.
  var CP07_RING = gateById('CP07');

  var RUNWAY = { x0: 8700, x1: 9100, y: 0, width: 40, headingDeg: 90 };

  function gateById(id) {
    if (id === 'CP07') {
      for (var j = 0; j < GATES.length; j++) {
        if (GATES[j].id === 'CP07') return GATES[j];
      }
    }
    for (var i = 0; i < GATES.length; i++) {
      if (GATES[i].id === id) return GATES[i];
    }
    return null;
  }

  function forkOptions(forkIndex) {
    var out = [];
    for (var i = 0; i < GATES.length; i++) {
      if (GATES[i].kind === 'fork' && GATES[i].fork === forkIndex) out.push(GATES[i]);
    }
    return out;
  }

  // Posisi gate di layar (proyeksi pseudo-3D chase). Pakai MSR.math3d bila
  // tersedia — signature-nya project(x, y, z, cam) -> { sx, sy, scale, d,
  // visible }; kalau tidak, fallback rumus kontrak: scale = 900/d, F = 900,
  // screenX = 640 + (y - camY) * scale,
  // screenY = 430 - (z - camZ) * scale. Objek di belakang kamera (d<=5)
  // tidak digambar -> null.
  function gateScreenPos(gate, cam) {
    if (MSR.math3d && typeof MSR.math3d.project === 'function') {
      var p = MSR.math3d.project(gate.x, gate.y, gate.z, cam);
      if (!p || !p.visible) return null;
      return { x: p.sx, y: p.sy, scale: p.scale, d: p.d };
    }
    var d = gate.x - cam.x;
    if (d <= 5) return null;
    var scale = 900 / d;
    return {
      x: 640 + (gate.y - cam.y) * scale,
      y: 430 - (gate.z - cam.z) * scale,
      scale: scale,
      d: d
    };
  }

  // true bila pesawat melewati bidang X ring di antara dua langkah.
  function checkCrossing(prevX, newX, gateX) {
    return prevX < gateX && newX >= gateX;
  }

  // Jarak 3D pusat pesawat ke pusat ring (meter).
  function distanceToRingCenter(aircraft, gate) {
    var dx = aircraft.x - gate.x;
    var dy = aircraft.y - gate.y;
    var dz = aircraft.z - gate.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // Presisi lewati ring, 0..1 (1 = tepat tengah). Ring lingkaran: jarak 3D /
  // radius. Ring elips (Technical): jarak ternormalisasi terhadap rx/ry
  // pada bidang Y-Z (pesawat sudah di bidang X ring saat crossing).
  function passPrecision(aircraft, gate) {
    var norm;
    if (gate.rx !== gate.ry) {
      var dy = (aircraft.y - gate.y) / gate.rx;
      var dz = (aircraft.z - gate.z) / gate.ry;
      norm = Math.sqrt(dy * dy + dz * dz);
    } else {
      norm = distanceToRingCenter(aircraft, gate) / gate.radius;
    }
    if (norm < 0) norm = 0;
    if (norm > 1) norm = 1;
    return 1 - norm;
  }

  // Urutan gate tetap yang diterbangkan per run (tanpa fork — fork disisipkan
  // missionController saat pilihan dibuat): G1,G2,G3,G4,G5,CP07.
  function fixedCourse() {
    var out = [];
    for (var i = 0; i < GATES.length; i++) {
      if (GATES[i].kind !== 'fork') out.push(GATES[i]);
    }
    return out;
  }

  MSR.gateGeometry = {
    GATES: GATES,
    CP07_RING: CP07_RING,
    RUNWAY: RUNWAY,
    gateById: gateById,
    forkOptions: forkOptions,
    fixedCourse: fixedCourse,
    gateScreenPos: gateScreenPos,
    checkCrossing: checkCrossing,
    distanceToRingCenter: distanceToRingCenter,
    passPrecision: passPrecision
  };
})();
