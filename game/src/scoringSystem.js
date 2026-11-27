// scoringSystem.js — MUSI SKYLINE RALLY: skor total.
//   Tiap gate ring : 100 x precision (0..100 per gate, 8 gate ring per run:
//                    G1,G2,G3,F1,G4,G5,F2,F3 — CP07 survey, bukan poin gate).
//   Tiap survey    : A x 200 (CP07 dan FORK 03, maks 200 per survey).
//   Landing        : skor landing 0..100 x 3 (0..300).
//   Bonus rute     : +50 per pilihan Technical ('T') dalam state.route.
// Skor maksimum teori: 8x100 + 2x200 + 300 + 3x50 = 1650 (rute TTT).
// Semua fungsi menulis ke state.score dan merinci ke state.scoreBreakdown
// agar HUD dan layar hasil bisa menampilkan sumber skor.
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var GATE_POINTS = 100;
  var SURVEY_POINTS = 200;
  var LANDING_POINTS = 300;
  var TECHNICAL_BONUS = 50;

  function ensureBreakdown(state) {
    if (!state.scoreBreakdown) {
      state.scoreBreakdown = { gates: 0, surveys: 0, landing: 0, routeBonus: 0 };
    }
    if (typeof state.score !== 'number') state.score = 0;
    return state.scoreBreakdown;
  }

  // Skor satu gate dari presisinya (0..1) -> 0..100. Dipakai juga langsung
  // sebagai fungsi murni tanpa state.
  function gatePoints(precision) {
    var p = precision;
    if (p < 0) p = 0;
    if (p > 1) p = 1;
    return GATE_POINTS * p;
  }

  // Tambah skor gate ke state. isTechnical menandai ring Technical
  // (bonus rute dihitung terpisah di addRouteBonus, sekali per run).
  function addGateScore(state, precision, gateId) {
    var bd = ensureBreakdown(state);
    var pts = gatePoints(precision);
    bd.gates += pts;
    state.score += pts;
    if (!bd.gateDetails) bd.gateDetails = [];
    bd.gateDetails.push({ gate: gateId || '?', precision: precision, points: pts });
    return pts;
  }

  // Skor satu survey dari A (0..1) -> 0..200.
  function surveyPoints(accuracy) {
    var a = accuracy;
    if (a < 0) a = 0;
    if (a > 1) a = 1;
    return SURVEY_POINTS * a;
  }

  // Tambah skor survey ke state (surveyId: 'cp07' atau 'fork03').
  function addSurveyScore(state, accuracy, surveyId) {
    var bd = ensureBreakdown(state);
    var pts = surveyPoints(accuracy);
    bd.surveys += pts;
    state.score += pts;
    if (!bd.surveyDetails) bd.surveyDetails = [];
    bd.surveyDetails.push({ survey: surveyId || '?', accuracy: accuracy, points: pts });
    return pts;
  }

  // Skor landing: skor evaluator 0..100 -> 0..300.
  function landingPoints(landingScore) {
    var s = landingScore;
    if (s < 0) s = 0;
    if (s > 100) s = 100;
    return LANDING_POINTS * (s / 100);
  }

  // Tambah skor landing ke state (sekali per run, saat touchdown).
  function addLandingScore(state, landingScore) {
    var bd = ensureBreakdown(state);
    var pts = landingPoints(landingScore);
    bd.landing += pts;
    state.score += pts;
    return pts;
  }

  // Bonus rute: +50 per pilihan Technical dalam route (maks 3 x 50).
  // Dihitung sekali di akhir run dari state.route final.
  function routeBonus(route) {
    var n = 0;
    if (route) {
      for (var i = 0; i < route.length; i++) {
        if (route[i] === 'T') n++;
      }
    }
    return TECHNICAL_BONUS * n;
  }

  function addRouteBonus(state) {
    var bd = ensureBreakdown(state);
    var pts = routeBonus(state.route);
    bd.routeBonus += pts;
    state.score += pts;
    return pts;
  }

  // Total skor saat ini (sama dengan state.score bila state terawat).
  function totalScore(state) {
    var bd = state.scoreBreakdown;
    if (!bd) return (typeof state.score === 'number') ? state.score : 0;
    return bd.gates + bd.surveys + bd.landing + bd.routeBonus;
  }

  // Skor maksimum teori untuk run ini (8 gate ring + 2 survey + landing + bonus).
  function maxScore(route) {
    return 8 * GATE_POINTS + 2 * SURVEY_POINTS + LANDING_POINTS + routeBonus(route);
  }

  // Reset skor state (dipakai resetRun).
  function resetScore(state) {
    state.score = 0;
    state.scoreBreakdown = { gates: 0, surveys: 0, landing: 0, routeBonus: 0 };
    return state.score;
  }

  // Ringkasan skor untuk HUD / layar hasil.
  function scoreSummary(state) {
    var bd = ensureBreakdown(state);
    return {
      total: totalScore(state),
      gates: bd.gates,
      surveys: bd.surveys,
      landing: bd.landing,
      routeBonus: bd.routeBonus,
      max: maxScore(state.route)
    };
  }

  MSR.scoringSystem = {
    GATE_POINTS: GATE_POINTS,
    SURVEY_POINTS: SURVEY_POINTS,
    LANDING_POINTS: LANDING_POINTS,
    TECHNICAL_BONUS: TECHNICAL_BONUS,
    gatePoints: gatePoints,
    addGateScore: addGateScore,
    surveyPoints: surveyPoints,
    addSurveyScore: addSurveyScore,
    landingPoints: landingPoints,
    addLandingScore: addLandingScore,
    routeBonus: routeBonus,
    addRouteBonus: addRouteBonus,
    totalScore: totalScore,
    maxScore: maxScore,
    resetScore: resetScore,
    scoreSummary: scoreSummary
  };
})();
