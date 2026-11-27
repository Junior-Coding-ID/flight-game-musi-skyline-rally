// routeGraph.js — MUSI SKYLINE RALLY: 3 fork, 8 rute OOO-TTT.
// Tiap fork punya 2 opsi: O = Open (ring cyan besar, Y=0, Z tinggi),
// T = Technical (ring amber kecil, Y=+/-60, Z rendah). Pilihan tercatat
// ke state.route ('O'/'T' per fork, indeks 0..2) dan membentuk label rute.
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var FORKS = [
    { index: 0, id: 'F1', x: 3100, label: 'Fork 01' },
    { index: 1, id: 'F2', x: 6300, label: 'Fork 02' },
    { index: 2, id: 'F3', x: 7500, label: 'Fork 03 — Twin Tower Alignment' }
  ];

  var CHOICES = ['O', 'T'];

  // Semua 8 rute valid: OOO, OOT, OTO, OTT, TOO, TOT, TTO, TTT.
  var VALID_ROUTES = [];
  (function buildValidRoutes() {
    for (var a = 0; a < 2; a++) {
      for (var b = 0; b < 2; b++) {
        for (var c = 0; c < 2; c++) {
          VALID_ROUTES.push(CHOICES[a] + CHOICES[b] + CHOICES[c]);
        }
      }
    }
  })();

  function isValidChoice(choice) {
    return choice === 'O' || choice === 'T';
  }

  function isValidRoute(route) {
    if (!route) return false;
    var label = routeLabel(route);
    for (var i = 0; i < VALID_ROUTES.length; i++) {
      if (VALID_ROUTES[i] === label) return true;
    }
    return false;
  }

  // Catat pilihan fork ke route (array 'O'/'T', indeks = nomor fork 0..2).
  // Mengembalikan route yang sama (dimutasi) agar bisa dipakai langsung
  // sebagai state.route. Pilihan di fork yang sama boleh ditimpa sebelum
  // run berikutnya, tapi tidak dalam satu run yang sama.
  function recordForkChoice(route, forkIndex, choice) {
    if (!route || typeof route !== 'object') {
      throw new Error('routeGraph.recordForkChoice: route harus array');
    }
    if (forkIndex < 0 || forkIndex > 2 || Math.floor(forkIndex) !== forkIndex) {
      throw new Error('routeGraph.recordForkChoice: forkIndex harus 0..2');
    }
    if (!isValidChoice(choice)) {
      throw new Error('routeGraph.recordForkChoice: choice harus "O" atau "T"');
    }
    route[forkIndex] = choice;
    return route;
  }

  // Label rute, mis. ['O','T','O'] -> 'OTO'. Route belum lengkap
  // (fork belum dipilih) ditandai '-': ['O'] -> 'O--'.
  function routeLabel(route) {
    var out = '';
    for (var i = 0; i < 3; i++) {
      var c = route && route[i];
      out += isValidChoice(c) ? c : '-';
    }
    return out;
  }

  // Jumlah pilihan Technical dalam rute (untuk bonus skor +50 per 'T').
  function technicalCount(route) {
    var n = 0;
    if (!route) return 0;
    for (var i = 0; i < 3; i++) {
      if (route[i] === 'T') n++;
    }
    return n;
  }

  // Deskripsi manusiawi rute, mis. 'OTO — Open, Technical, Open'.
  function routeDescription(route) {
    var names = { O: 'Open', T: 'Technical' };
    var parts = [];
    for (var i = 0; i < 3; i++) {
      var c = route && route[i];
      parts.push(isValidChoice(c) ? names[c] : 'belum dipilih');
    }
    return routeLabel(route) + ' — ' + parts.join(', ');
  }

  // Fork berikutnya yang belum dipilih dalam route, atau -1 bila lengkap.
  function nextUndecidedFork(route) {
    for (var i = 0; i < 3; i++) {
      if (!route || !isValidChoice(route[i])) return i;
    }
    return -1;
  }

  MSR.routeGraph = {
    FORKS: FORKS,
    CHOICES: CHOICES,
    VALID_ROUTES: VALID_ROUTES,
    isValidChoice: isValidChoice,
    isValidRoute: isValidRoute,
    recordForkChoice: recordForkChoice,
    routeLabel: routeLabel,
    technicalCount: technicalCount,
    routeDescription: routeDescription,
    nextUndecidedFork: nextUndecidedFork
  };
})();
