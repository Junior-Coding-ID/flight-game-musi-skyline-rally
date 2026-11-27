var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // flightPhysics.js — fisika penerbangan MUSI SKYLINE RALLY
  // Pesawat terbang +X sepanjang Sungai Musi. Kecepatan 90-180 kt (default
  // 140). Naik/turun maks +-900 fpm visual. Geser lateral, roll visual
  // maks +-25 derajat, pitch, heading 090 + variasi lateral kecil.
  // vsFpm dihitung dari perubahan Z nyata (dipakai landing evaluator).
  // Batas: Z 0..260 m, Y -300..+300 m. Stall di bawah 90 kt -> turun pelan.
  //
  // Konversi: 1 kt = 0.514444 m/s. 1 fpm = 0.00508 m/s (vertikal).
  // X maju: speedKt * 0.514444 m/s (pesawat selalu bergerak maju).
  // ---------------------------------------------------------------------------

  var KT_TO_MS = 0.514444;
  var FPM_TO_MS = 0.00508;

  function cfg() {
    return MSR.config || {};
  }

  function clamp(v, min, max) {
    if (v < min) return min;
    if (v > max) return max;
    return v;
  }

  // Reset pesawat ke kondisi awal run (di X=0, tengah sungai, Z=100).
  function resetAircraft(aircraft) {
    var c = cfg();
    aircraft.x = 0;
    aircraft.y = 0;
    aircraft.z = 100;
    aircraft.speedKt = c.speedDefaultKt || 140;
    aircraft.rollDeg = 0;
    aircraft.pitchDeg = 0;
    aircraft.headingDeg = c.headingBaseDeg || 90;
    aircraft.vsFpm = 0;
    return aircraft;
  }

  // Update satu langkah simulasi.
  // dt    : detik sejak frame sebelumnya (sudah di-clamp pemanggil).
  // input : state tombol dari MSR.input (up/down/left/right/throttleUp/Down).
  // aircraft : objek state pesawat (dimutasi in-place, dikembalikan juga).
  function update(dt, input, aircraft) {
    var c = cfg();
    if (dt <= 0) return aircraft;
    if (dt > 0.05) dt = 0.05; // keamanan ekstra bila pemanggil lupa clamp

    var speedMin = c.speedMinKt || 90;
    var speedMax = c.speedMaxKt || 180;
    var climbMax = c.climbMaxFpm || 900;
    var zMin = (c.zMin !== undefined) ? c.zMin : 0;
    var zMax = c.zMax || 260;
    var yMin = (c.yMin !== undefined) ? c.yMin : -300;
    var yMax = c.yMax || 300;

    // -- Throttle: Shift naik, Ctrl/Alt turun -------------------------------
    if (input.throttleUp) {
      aircraft.speedKt += (c.throttleStepKt || 12) * dt;
    }
    if (input.throttleDown) {
      aircraft.speedKt -= (c.throttleStepKt || 12) * dt;
    }
    aircraft.speedKt = clamp(aircraft.speedKt, speedMin, speedMax);

    // -- Maju sepanjang +X ----------------------------------------------------
    var speedMs = aircraft.speedKt * KT_TO_MS;
    aircraft.x += speedMs * dt;

    // -- Naik / turun (ArrowUp/W naik, ArrowDown/S turun) --------------------
    var climbFpm = 0;
    if (input.up) climbFpm += climbMax;
    if (input.down) climbFpm -= climbMax;

    // Stall: di bawah 90 kt pesawat kehilangan daya angkat -> turun pelan.
    var stalled = aircraft.speedKt <= (c.stallSpeedKt || 90) + 0.001
      && !input.up;
    if (stalled) {
      climbFpm -= (c.stallSinkFpm || 180);
    }

    var zBefore = aircraft.z;
    aircraft.z += climbFpm * FPM_TO_MS * dt;
    aircraft.z = clamp(aircraft.z, zMin, zMax);

    // vsFpm nyata dari perubahan Z (dipakai landing evaluator saat touchdown).
    var dz = aircraft.z - zBefore;
    aircraft.vsFpm = (dt > 0) ? (dz / dt) / FPM_TO_MS : 0;

    // -- Geser lateral (ArrowLeft/A kiri = Y negatif, ArrowRight/D kanan) ----
    var latSpeed = c.lateralSpeed || 55;
    var latInput = 0;
    if (input.left) latInput -= 1;
    if (input.right) latInput += 1;
    aircraft.y += latInput * latSpeed * dt;
    aircraft.y = clamp(aircraft.y, yMin, yMax);

    // -- Roll visual dari input lateral (maks +-25 derajat) ------------------
    var rollTarget = latInput * (c.rollMaxDeg || 25);
    var rollRate = c.rollRateDegPerSec || 90;
    var dRoll = rollTarget - aircraft.rollDeg;
    var step = rollRate * dt;
    if (dRoll > step) aircraft.rollDeg += step;
    else if (dRoll < -step) aircraft.rollDeg -= step;
    else aircraft.rollDeg = rollTarget;

    // -- Pitch visual dari input vertikal -------------------------------------
    var pitchTarget = 0;
    if (input.up) pitchTarget = -(c.pitchMaxDeg || 12);
    if (input.down) pitchTarget = (c.pitchMaxDeg || 12);
    var dPitch = pitchTarget - aircraft.pitchDeg;
    var pitchStep = (c.rollRateDegPerSec || 90) * dt;
    if (dPitch > pitchStep) aircraft.pitchDeg += pitchStep;
    else if (dPitch < -pitchStep) aircraft.pitchDeg -= pitchStep;
    else aircraft.pitchDeg = pitchTarget;

    // -- Heading: 090 derajat + variasi kecil dari posisi lateral ------------
    // Terbang ke timur (+X); makin jauh dari tengah sungai, heading sedikit
    // menyimpang — variasi kecil saja, sesuai kontrak HUD.
    var headingBase = c.headingBaseDeg || 90;
    var factor = c.headingLateralFactor || 0.02;
    aircraft.headingDeg = headingBase + aircraft.y * factor;

    return aircraft;
  }

  // Apakah pesawat sedang stall (di bawah kecepatan stall)?
  function isStalled(aircraft) {
    var c = cfg();
    return aircraft.speedKt <= (c.stallSpeedKt || 90);
  }

  // Kecepatan maju dalam m/s (dipakai mission controller / jarak gate).
  function forwardSpeedMs(aircraft) {
    return aircraft.speedKt * KT_TO_MS;
  }

  MSR.flightPhysics = {
    update: update,
    resetAircraft: resetAircraft,
    isStalled: isStalled,
    forwardSpeedMs: forwardSpeedMs,
    KT_TO_MS: KT_TO_MS,
    FPM_TO_MS: FPM_TO_MS
  };
})();
