// world.js — MUSI SKYLINE RALLY: static world data (FRESH, from ARCHITECTURE.md + Gate-0).
// World units: metres. X = distance along Sungai Musi (0..9000, flight direction +X),
// Y = lateral (-320..+320 river, 0 = river centre), Z = height (0 = water surface).
// Ampera bridge at X=5500; twin marker towers FORK 03 at X=7500; runway X 8700..9100.
// No network, no randomness here — plain data tables the renderer reads.

var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  // Tabel fallback — ISINYA PERSIS config.gates (dipakai hanya bila
  // MSR.config belum ada saat file ini dimuat).
  var FALLBACK_GATES = [
    { id: 'G1',   x: 700,  y: 0,   z: 95,  ring: 'open',      radius: 44 },
    { id: 'G2',   x: 1500, y: 0,   z: 110, ring: 'open',      radius: 44 },
    { id: 'G3',   x: 2300, y: 0,   z: 90,  ring: 'open',      radius: 44 },
    { id: 'F1-O', x: 3100, y: 0,   z: 120, ring: 'open',      radius: 44, fork: 1 },
    { id: 'F1-T', x: 3100, y: -60, z: 70,  ring: 'technical', rx: 26, ry: 32, fork: 1 },
    { id: 'G4',   x: 3900, y: 0,   z: 100, ring: 'open',      radius: 44 },
    { id: 'G5',   x: 4700, y: 0,   z: 105, ring: 'open',      radius: 44 },
    { id: 'CP07', x: 5500, y: 0,   z: 120, ring: 'open',      radius: 44 },
    { id: 'F2-O', x: 6300, y: 0,   z: 120, ring: 'open',      radius: 44, fork: 2 },
    { id: 'F2-T', x: 6300, y: 60,  z: 70,  ring: 'technical', rx: 26, ry: 32, fork: 2 },
    { id: 'F3-O', x: 7500, y: 0,   z: 100, ring: 'open',      radius: 44, fork: 3 },
    { id: 'F3-T', x: 7500, y: -60, z: 70,  ring: 'technical', rx: 26, ry: 32, fork: 3 }
  ];

  var WORLD = {

    // ---- Sungai Musi: water plane, Z = 0, banks at Y = +/-320 ----
    river: { yMin: -320, yMax: 320, z: 0 },

    // ---- Palembang skyline: dark screen-space silhouettes behind the bridge ----
    // Each entry: [screenX, topY, width, height]; bottom edge sits on the horizon (y=430).
    // Kept sparse on purpose: the bridge is the star, the skyline is only a backdrop.
    skyline: [
      [0, 396, 90, 34], [90, 410, 60, 20], [150, 388, 46, 42], [196, 408, 80, 22],
      [276, 400, 54, 30], [330, 414, 70, 16], [930, 402, 66, 28], [996, 390, 44, 40],
      [1040, 410, 90, 20], [1130, 398, 58, 32], [1188, 414, 92, 16]
    ],
    // A few lit windows in the skyline (tiny warm dots, [screenX, screenY]).
    skylineWindows: [[20, 404], [48, 414], [162, 398], [1010, 400], [1148, 410]],
    // Continuous dark riverbank band behind the bridge (Gate-0 fix: stops the
    // golden horizon reading as an orange slab under the deck).
    riverbank: { y0: 400, y1: 432, color: '#33204a' },

    // ---- Small boats on the river (world positions, drawn via projection) ----
    boats: [
      { x: 5200, y: -140, len: 14, color: '#1c2438' },
      { x: 5900, y: 180, len: 10, color: '#241a30' },
      { x: 4650, y: 120, len: 12, color: '#1c2438' },
      { x: 6900, y: -90, len: 11, color: '#241a30' }
    ],

    // ---- Jembatan Ampera (Gate-0 geometry, WAJIB) ----
    // Deck spans the river along Y, two red towers at Y = +/-95.
    ampera: {
      x: 5500,
      deck: { yMin: -190, yMax: 190, zTop: 55, zBot: 51 },
      tower: { zBot: 55, zTop: 210, width: 8, color: '#d92038' },
      towers: [{ y: -95 }, { y: 95 }],
      lampsEvery: 20,               // deck lamps, one every ~20 m
      piers: [{ y: -170 }, { y: 170 }], // pier feet down into the water
      cableColor: 'rgba(120, 16, 34, 0.9)'
    },

    // ---- FORK 03 twin marker towers (no full deck) ----
    fork03: {
      x: 7500,
      towers: [{ y: -95 }, { y: 95 }],
      zBot: 55, zTop: 150, width: 8, color: '#d92038'
    },

    // ---- Runway: precision landing strip ----
    runway: { x0: 8700, x1: 9100, y: 0, halfWidth: 20, z: 0 },

    // ---- Gates (12 total: 6 tetap + 3 fork x 2 opsi) ----
    // SATU SUMBER KEBENARAN: MSR.config.gates. WORLD.gates dipetakan dari
    // config saat load (fallback = tabel yang isinya persis sama, bila
    // config belum termuat). kind 'open': cyan ring, rx=ry=44.
    // kind 'technical': amber ellipse 26x32.
    // CP07 = Ampera survey ring, centre (5500, 0, 120) — crest pass DI ATAS
    // bentang tengah (dek Z=55). FORK 03 = twin-tower survey ring,
    // centre (7500, 0, 100) + opsi Technical (7500, -60, 70).
    // G6 (X=8300) DIHAPUS di integrasi.
    gates: buildWorldGates()
  };

  // Petakan config.gates ke format renderer ({id,x,y,z,rx,ry,kind,fork}).
  function buildWorldGates() {
    var src = (typeof MSR !== 'undefined' && MSR.config &&
      Array.isArray(MSR.config.gates) && MSR.config.gates.length === 12)
      ? MSR.config.gates : FALLBACK_GATES;
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var g = src[i];
      var isTech = g.ring === 'technical';
      out.push({
        id: g.id, x: g.x, y: g.y, z: g.z,
        rx: isTech ? (g.rx || 26) : (g.radius || 44),
        ry: isTech ? (g.ry || 32) : (g.radius || 44),
        kind: isTech ? 'technical' : 'open',
        fork: (typeof g.fork === 'number') ? g.fork : 0
      });
    }
    return out;
  }


  // Lookup helper: gate by id (used by the renderer + survey logic).
  WORLD.gateById = function (id) {
    for (var i = 0; i < WORLD.gates.length; i++) {
      if (WORLD.gates[i].id === id) return WORLD.gates[i];
    }
    return null;
  };

  MSR.world = WORLD;
})();
