// amperaSurveyEvaluator.js — MUSI SKYLINE RALLY: survey geometris NYATA.
// Dua survey per run, keduanya dihitung dari posisi 3D nyata pesawat
// saat melewati bidang X ring (crossing), BUKAN dari koordinat yang diganti:
//   P (pass precision, 0..1): 1 - clamp(jarak pusat pesawat ke pusat ring
//      / radius ring). 1 = tepat tengah.
//   F (framingAccuracy, 0..1): 1 saat target tepat di tengah pandangan,
//      0 saat menyimpang >= 25 derajat. Linear di antaranya. Sudut diukur
//      dari kamera chase (260 m di belakang pesawat) ke target, dengan
//      arah pandang = +X dikoreksi heading/pitch pesawat.
//   A = 0.8P + 0.2F — presisi empat kali lebih berat dari framing, jadi
//      pass rapi tapi framing jelek tetap kalah dari pass bersih.
// Target:
//   CP07   = titik tengah bentang Jembatan Ampera (5500, 0, 90) — ring
//            survey di ATAS bentang tengah antar menara (crest pass, Z~120).
//   FORK 03 = titik tengah antar dua menara penanda (7500, 0, 100).
var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var FRAMING_MAX_ERROR_DEG = 25;
  var PRECISION_WEIGHT = 0.8;
  var FRAMING_WEIGHT = 0.2;

  // Target survey (X, Y, Z meter).
  var SURVEY_TARGETS = {
    CP07:   { x: 5500, y: 0, z: 90 },
    FORK03: { x: 7500, y: 0, z: 100 }
  };

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function degToRad(deg) {
    return deg * Math.PI / 180;
  }

  function radToDeg(rad) {
    return rad * 180 / Math.PI;
  }

  // A = 0.8P + 0.2F.
  function surveyAccuracy(precision, framing) {
    var p = clamp(precision, 0, 1);
    var f = clamp(framing, 0, 1);
    return PRECISION_WEIGHT * p + FRAMING_WEIGHT * f;
  }

  // Arah pandang pesawat: vektor +X (maju sepanjang sungai) dikoreksi
  // lateral/vertikal dari heading & pitch pesawat. Heading 090 = lurus +X;
  // heading menyimpang (variasi kecil dari posisi lateral) dan pitch
  // memiringkan arah pandang ke atas/bawah. Bila state tidak membawa
  // heading/pitch, arah pandang = +X murni.
  function viewDirection(state) {
    var ac = state.aircraft || state;
    var headingDeg = (typeof ac.headingDeg === 'number') ? ac.headingDeg : 90;
    var pitchDeg = (typeof ac.pitchDeg === 'number') ? ac.pitchDeg : 0;
    // Sudut dari sumbu +X: heading 090 -> 0, heading lebih besar -> belok
    // ke +Y (kanan), lebih kecil -> ke -Y (kiri).
    var yaw = degToRad(90 - headingDeg);
    var pitch = degToRad(pitchDeg);
    var cx = Math.cos(pitch) * Math.cos(yaw);
    var cy = Math.cos(pitch) * Math.sin(yaw);
    var cz = Math.sin(pitch);
    var len = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
    return { x: cx / len, y: cy / len, z: cz / len };
  }

  // Posisi kamera chase dari posisi pesawat (kontrak): camX = x - 260,
  // camY = y*0.55, camZ = z*0.55 + 18. Framing diukur dari kamera ini,
  // BUKAN dari hidung pesawat: saat crossing, pesawat sudah di bidang X
  // target (vektor pesawat->target menunjuk ke bawah, 90 derajat), tapi
  // kamera masih 260 m di belakang sehingga target tetap di depan dan
  // hampir di tengah pandangan bila pass-nya bersih. Inilah yang membuat
  // pass tepat tengah mendapat F ~1, bukan F = 0.
  function cameraPosition(state) {
    var ac = state.aircraft || state;
    return { x: ac.x - 260, y: ac.y * 0.55, z: ac.z * 0.55 + 18 };
  }

  // Sudut (derajat) antara arah pandang dan vektor kamera -> target.
  function angleToTargetDeg(state, target) {
    var cam = cameraPosition(state);
    var view = viewDirection(state);
    var tx = target.x - cam.x;
    var ty = target.y - cam.y;
    var tz = target.z - cam.z;
    var len = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (len <= 0) return 0; // kamera tepat di target: framing sempurna
    var dot = (view.x * tx + view.y * ty + view.z * tz) / len;
    return radToDeg(Math.acos(clamp(dot, -1, 1)));
  }

  // F = clamp(1 - sudutDeg/25, 0, 1).
  function framingAccuracy(state, target) {
    var angleDeg = angleToTargetDeg(state, target);
    return clamp(1 - angleDeg / FRAMING_MAX_ERROR_DEG, 0, 1);
  }

  // Presisi lewati ring dari posisi 3D nyata saat crossing bidang X ring.
  // Pakai gateGeometry.passPrecision bila tersedia (mendukung ring elips),
  // kalau tidak hitung lingkaran: 1 - clamp(jarak3D / radius).
  function passPrecisionAt(state, gate) {
    var ac = state.aircraft || state;
    if (MSR.gateGeometry && typeof MSR.gateGeometry.passPrecision === 'function') {
      return MSR.gateGeometry.passPrecision(ac, gate);
    }
    var dx = ac.x - gate.x;
    var dy = ac.y - gate.y;
    var dz = ac.z - gate.z;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return clamp(1 - dist / gate.radius, 0, 1);
  }

  // Evaluasi satu survey pass lengkap: { P, F, A, angleDeg, distanceM }.
  // state = MSR.state (atau { aircraft: {...} }), gate = gate ring yang
  // dilewati (CP07 atau F3O/F3T), target = titik bidik (default sesuai gate).
  function evaluateSurveyPass(state, gate, target) {
    var t = target || defaultTargetForGate(gate);
    var precision = passPrecisionAt(state, gate);
    var framing = framingAccuracy(state, t);
    var accuracy = surveyAccuracy(precision, framing);
    var ac = state.aircraft || state;
    var dx = ac.x - gate.x;
    var dy = ac.y - gate.y;
    var dz = ac.z - gate.z;
    return {
      P: precision,
      F: framing,
      A: accuracy,
      angleDeg: angleToTargetDeg(state, t),
      distanceM: Math.sqrt(dx * dx + dy * dy + dz * dz)
    };
  }

  function defaultTargetForGate(gate) {
    if (!gate) return SURVEY_TARGETS.CP07;
    if (gate.id === 'CP07') return SURVEY_TARGETS.CP07;
    if (gate.id === 'F3-O' || gate.id === 'F3-T') return SURVEY_TARGETS.FORK03;
    return SURVEY_TARGETS.CP07;
  }

  // Label singkat hasil survey untuk HUD, mis. 'A 0.92 (P 0.95, F 0.80)'.
  function surveyLabel(result) {
    if (!result) return '—';
    return 'A ' + result.A.toFixed(2) +
      ' (P ' + result.P.toFixed(2) + ', F ' + result.F.toFixed(2) + ')';
  }

  MSR.amperaSurveyEvaluator = {
    FRAMING_MAX_ERROR_DEG: FRAMING_MAX_ERROR_DEG,
    SURVEY_TARGETS: SURVEY_TARGETS,
    surveyAccuracy: surveyAccuracy,
    viewDirection: viewDirection,
    cameraPosition: cameraPosition,
    angleToTargetDeg: angleToTargetDeg,
    framingAccuracy: framingAccuracy,
    passPrecisionAt: passPrecisionAt,
    evaluateSurveyPass: evaluateSurveyPass,
    defaultTargetForGate: defaultTargetForGate,
    surveyLabel: surveyLabel
  };
})();
