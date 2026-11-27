var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // math3d.js — proyeksi pseudo-3D (Canvas 2D, painter's)
  // Dunia: X = jarak sepanjang Sungai Musi (terbang +X), Y = lateral
  // (- kiri, + kanan), Z = ketinggian (0 = permukaan air).
  // Layar: 1280x720, pusat horizontal 640, horizon y = 430.
  //
  // Rumus kontrak:
  //   d      = objX - camX            (jarak di depan kamera)
  //   scale  = F / d,  F = 900
  //   screenX = 640 + (objY - camY) * scale
  //   screenY = horizonY - (objZ - camZ) * scale
  // Objek d <= 5 tidak digambar (di belakang / terlalu dekat kamera).
  // ---------------------------------------------------------------------------

  function focal() {
    return (MSR.config && MSR.config.focal) || 900;
  }

  function horizonY() {
    return (MSR.config && MSR.config.horizonY) || 430;
  }

  function centerX() {
    return (MSR.config && MSR.config.centerX) || 640;
  }

  function minDrawDist() {
    return (MSR.config && MSR.config.minDrawDist) || 5;
  }

  // Proyeksi satu titik dunia (x, y, z) ke layar dari kamera cam {x, y, z}.
  // Mengembalikan { sx, sy, scale, d, visible }.
  // visible = false bila titik di belakang kamera / terlalu dekat (d <= 5).
  function project(x, y, z, cam) {
    var d = x - cam.x;
    if (d <= minDrawDist()) {
      return { sx: 0, sy: 0, scale: 0, d: d, visible: false };
    }
    var scale = focal() / d;
    return {
      sx: centerX() + (y - cam.y) * scale,
      sy: horizonY() - (z - cam.z) * scale,
      scale: scale,
      d: d,
      visible: true
    };
  }

  // Proyeksi hanya untuk mendapatkan skala di jarak d (tanpa titik penuh).
  function scaleAt(d) {
    if (d <= minDrawDist()) return 0;
    return focal() / d;
  }

  // Jarak depan kamera sebuah objek (dipakai urutan painter's: jauh dulu).
  function depthOf(x, cam) {
    return x - cam.x;
  }

  // Batasi nilai ke [min, max].
  function clamp(v, min, max) {
    if (v < min) return min;
    if (v > max) return max;
    return v;
  }

  // Interpolasi linear.
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // ---------------------------------------------------------------------------
  // Sudut & framing (dipakai survey evaluator + HUD)
  // ---------------------------------------------------------------------------

  // Sudut (derajat) antara dua vektor 3D a dan b.
  // 0 = searah, 180 = berlawanan. Aman untuk vektor nol (hasil 0).
  function angleBetweenDeg(ax, ay, az, bx, by, bz) {
    var la = Math.sqrt(ax * ax + ay * ay + az * az);
    var lb = Math.sqrt(bx * bx + by * by + bz * bz);
    if (la === 0 || lb === 0) return 0;
    var cos = (ax * bx + ay * by + az * bz) / (la * lb);
    if (cos > 1) cos = 1;
    if (cos < -1) cos = -1;
    return Math.acos(cos) * 180 / Math.PI;
  }

  // Sudut framing: antara vektor pandang pesawat (ke depan +X, dikoreksi
  // lateral/vertikal dari heading & pitch) dan vektor dari pesawat ke target.
  // view = { headingDeg, pitchDeg } — heading 090 = +X.
  // Mengembalikan sudut dalam derajat (0 = target tepat di tengah pandangan).
  function framingAngleDeg(from, target, view) {
    var pitch = ((view && view.pitchDeg) || 0) * Math.PI / 180;
    // Heading 090 = lurus +X. Variasi lateral kecil dari heading.
    var rel = (((view && view.headingDeg) || 90) - 90) * Math.PI / 180;
    var fx = Math.cos(pitch) * Math.cos(rel);
    var fy = Math.cos(pitch) * Math.sin(rel);
    var fz = Math.sin(pitch);
    var tx = target.x - from.x;
    var ty = target.y - from.y;
    var tz = target.z - from.z;
    return angleBetweenDeg(fx, fy, fz, tx, ty, tz);
  }

  // Jarak euclid 3D antara dua titik.
  function dist3(x1, y1, z1, x2, y2, z2) {
    var dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // Jarak 2D (Y-Z) dari titik ke pusat ring — dipakai pass precision survey.
  function ringOffset(y, z, ringY, ringZ) {
    var dy = y - ringY, dz = z - ringZ;
    return Math.sqrt(dy * dy + dz * dz);
  }

  // Normalisasi sudut ke (-180, 180].
  function wrapDeg(deg) {
    var d = deg % 360;
    if (d > 180) d -= 360;
    if (d <= -180) d += 360;
    return d;
  }

  MSR.math3d = {
    project: project,
    scaleAt: scaleAt,
    depthOf: depthOf,
    clamp: clamp,
    lerp: lerp,
    angleBetweenDeg: angleBetweenDeg,
    framingAngleDeg: framingAngleDeg,
    dist3: dist3,
    ringOffset: ringOffset,
    wrapDeg: wrapDeg
  };
})();
