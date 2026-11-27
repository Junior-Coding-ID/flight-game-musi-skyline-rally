// landingEvaluator.js — MUSI SKYLINE RALLY: precision landing.
// Runway X 8700-9100, Y=0, lebar 40 m, heading runway 090.
// Landing sukses bila ketiganya terpenuhi saat touchdown:
//   heading error <= 10 derajat (selisih heading vs 090),
//   roll <= 10 derajat,
//   sink rate <= 300 FPM.
// Skor landing 0..100: mulai 100, dikurangi heading, roll, dan sink;
// pesan menjelaskan apa yang kurang.
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var RUNWAY_HEADING_DEG = 90;
  var MAX_HEADING_ERR_DEG = 10;
  var MAX_ROLL_DEG = 10;
  var MAX_SINK_FPM = 300;

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  // Selisih heading terkecil (0..180) terhadap heading runway 090.
  function headingErrorDeg(headingDeg) {
    var diff = Math.abs(headingDeg - RUNWAY_HEADING_DEG) % 360;
    if (diff > 180) diff = 360 - diff;
    return diff;
  }

  // Nilai touchdown dari state: { headingErr, roll, sinkFpm }.
  // sinkFpm = laju turun saat touchdown (positif = turun); bila pesawat
  // masih naik (vsFpm negatif) sink dihitung 0.
  function touchdownValues(state) {
    var ac = state.aircraft || state;
    var headingDeg = (typeof ac.headingDeg === 'number') ? ac.headingDeg : 90;
    var roll = Math.abs((typeof ac.rollDeg === 'number') ? ac.rollDeg : 0);
    var vs = (typeof ac.vsFpm === 'number') ? ac.vsFpm : 0;
    var sinkFpm = vs > 0 ? vs : 0;
    return {
      headingErr: headingErrorDeg(headingDeg),
      roll: roll,
      sinkFpm: sinkFpm
    };
  }

  // Skor 0..100 dari nilai touchdown: penalti 2.5 poin per derajat heading
  // dan roll, 0.1 poin per FPM sink. Skor 100 = touchdown sempurna.
  function landingScore(values) {
    var score = 100
      - values.headingErr * 2.5
      - values.roll * 2.5
      - values.sinkFpm * 0.1;
    return clamp(score, 0, 100);
  }

  // Pesan hasil landing (Indonesia).
  function landingMessage(result) {
    if (result.ok) {
      if (result.score >= 95) return 'Touchdown sempurna — presisi penuh!';
      if (result.score >= 80) return 'Landing mulus — presisi bagus.';
      return 'Landing sukses — masih dalam batas aman.';
    }
    var problems = [];
    if (result.headingErr > MAX_HEADING_ERR_DEG) {
      problems.push('heading meleset ' + result.headingErr.toFixed(1) + '° (maks 10°)');
    }
    if (result.roll > MAX_ROLL_DEG) {
      problems.push('sayap miring ' + result.roll.toFixed(1) + '° (maks 10°)');
    }
    if (result.sinkFpm > MAX_SINK_FPM) {
      problems.push('turun terlalu keras ' + Math.round(result.sinkFpm) + ' FPM (maks 300)');
    }
    return 'Landing gagal: ' + problems.join(', ') + '.';
  }

  // Evaluasi lengkap: { headingErr, roll, sinkFpm, ok, score, message }.
  function evaluateLanding(state) {
    var values = touchdownValues(state);
    var ok = values.headingErr <= MAX_HEADING_ERR_DEG &&
      values.roll <= MAX_ROLL_DEG &&
      values.sinkFpm <= MAX_SINK_FPM;
    var score = landingScore(values);
    var result = {
      headingErr: values.headingErr,
      roll: values.roll,
      sinkFpm: values.sinkFpm,
      ok: ok,
      score: score,
      message: ''
    };
    result.message = landingMessage(result);
    return result;
  }

  // Apakah pesawat sudah di zona touchdown: X 8700-9100 dan Z rendah
  // (<= 12 m, nyaris menyentuh permukaan runway). Dipakai missionController
  // untuk memicu evaluasi landing, bukan menilai landing itu sendiri.
  function inTouchdownZone(state) {
    var ac = state.aircraft || state;
    return ac.x >= 8700 && ac.x <= 9100 && ac.z <= 12;
  }

  MSR.landingEvaluator = {
    RUNWAY_HEADING_DEG: RUNWAY_HEADING_DEG,
    MAX_HEADING_ERR_DEG: MAX_HEADING_ERR_DEG,
    MAX_ROLL_DEG: MAX_ROLL_DEG,
    MAX_SINK_FPM: MAX_SINK_FPM,
    headingErrorDeg: headingErrorDeg,
    touchdownValues: touchdownValues,
    landingScore: landingScore,
    landingMessage: landingMessage,
    evaluateLanding: evaluateLanding,
    inTouchdownZone: inTouchdownZone
  };
})();
