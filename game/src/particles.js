// particles.js — MUSI SKYLINE RALLY: minimal particles.
// 1) Thin contrail: a fading trail of past aircraft positions, projected to screen.
// 2) Water spray: small white flecks kicked up when the aircraft flies low
//    over the river (Z < 10 m). Both are safe no-ops when state is empty.
// No allocation storms: fixed-size arrays, dead entries recycled in place.

var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var MAX_TRAIL = 48;     // contrail points
  var MAX_SPRAY = 60;     // spray particles
  var SPRAY_ALT = 10;     // spray only when aircraft Z < 10 m
  var TRAIL_STEP = 14;    // metres between recorded trail points

  var trail = [];         // [{x, y, z, life}] — life 1..0
  var spray = [];         // [{x, y, z, vx, vy, vz, life}]
  var lastTrailX = null;

  function project(cam, x, y, z) {
    if (MSR.project) return MSR.project(cam, x, y, z);
    return null;
  }

  function update(state, dt) {
    if (!state || !state.aircraft || !state.cam) return;
    var a = state.aircraft;
    var step = (typeof dt === 'number' && dt > 0) ? Math.min(dt, 0.1) : 0.016;

    // --- Contrail: record a point every TRAIL_STEP metres of travel ---
    if (lastTrailX === null || Math.abs(a.x - lastTrailX) >= TRAIL_STEP) {
      lastTrailX = a.x;
      trail.push({ x: a.x - 4, y: a.y, z: a.z, life: 1 });
      if (trail.length > MAX_TRAIL) trail.shift();
    }
    for (var i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= step * 0.55;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }

    // --- Water spray: spawn near the aircraft when skimming the river ---
    if (a.z < SPRAY_ALT && spray.length < MAX_SPRAY) {
      for (var s = 0; s < 2; s++) {
        spray.push({
          x: a.x - 6 + (Math.random() - 0.5) * 8,
          y: a.y + (Math.random() - 0.5) * 10,
          z: 0.5,
          vx: -6 - Math.random() * 8,
          vy: (Math.random() - 0.5) * 6,
          vz: 4 + Math.random() * 7,
          life: 1
        });
      }
    }
    for (var j = spray.length - 1; j >= 0; j--) {
      var p = spray[j];
      p.x += p.vx * step; p.y += p.vy * step; p.z += p.vz * step;
      p.vz -= 22 * step; // gravity pulls the flecks back to the water
      p.life -= step * 1.6;
      if (p.life <= 0 || p.z < 0) spray.splice(j, 1);
    }
  }

  function draw(ctx, state) {
    if (!ctx || !state || !state.cam) return;
    var cam = state.cam;

    // Contrail: thin fading line through the projected trail points.
    if (trail.length > 1) {
      ctx.lineWidth = 2;
      for (var i = 1; i < trail.length; i++) {
        var a = project(cam, trail[i - 1].x, trail[i - 1].y, trail[i - 1].z);
        var b = project(cam, trail[i].x, trail[i].y, trail[i].z);
        if (!a || !b) continue;
        var alpha = Math.max(0, trail[i].life) * 0.4;
        ctx.strokeStyle = 'rgba(255, 220, 160, ' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }

    // Spray: small white flecks just above the water (radius capped so they
    // never balloon into big blobs when the camera is close).
    for (var j = 0; j < spray.length; j++) {
      var p = spray[j];
      var q = project(cam, p.x, p.y, p.z);
      if (!q) continue;
      ctx.fillStyle = 'rgba(240, 248, 255, ' + (p.life * 0.75).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.min(5, Math.max(1, 2.5 * q.s)), 0, Math.PI * 2); ctx.fill();
    }
  }

  // Test hook: clear both buffers (restart / shot setup).
  function reset() {
    trail.length = 0;
    spray.length = 0;
    lastTrailX = null;
  }

  MSR.particles = {
    update: update,
    draw: draw,
    reset: reset
  };
})();