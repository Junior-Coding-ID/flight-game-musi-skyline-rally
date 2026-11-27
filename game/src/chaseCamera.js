// chaseCamera.js — MUSI SKYLINE RALLY: chase camera following the aircraft.
// Contract (ARCHITECTURE.md): camX = aircraft.x - 260, camY = aircraft.y * 0.55,
// camZ = aircraft.z * 0.55 + 18. Light exponential smoothing so the view never
// snaps; snap() places the camera exactly (used for shots / restarts).
// Reads MSR.state.cam in place; never allocates per frame beyond one target object.

var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var FOLLOW_BEHIND = 260;   // metres behind the aircraft
  var LATERAL_DAMP = 0.55;   // camera follows 55% of lateral offset
  var HEIGHT_DAMP = 0.55;    // camera follows 55% of height
  var HEIGHT_BASE = 18;      // camera sits 18 m above the damped height
  var SMOOTH_RATE = 5;       // 1/s exponential smoothing rate

  function targetCam(a) {
    return {
      x: a.x - FOLLOW_BEHIND,
      y: a.y * LATERAL_DAMP,
      z: a.z * HEIGHT_DAMP + HEIGHT_BASE
    };
  }

  // Smooth-follow update. dt in seconds (clamped); state.cam is mutated in place.
  function update(state, dt) {
    if (!state || !state.aircraft || !state.cam) return null;
    var t = targetCam(state.aircraft);
    var step = (typeof dt === 'number' && dt > 0) ? Math.min(dt, 0.1) : 0.016;
    var k = 1 - Math.exp(-SMOOTH_RATE * step);
    var c = state.cam;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.z += (t.z - c.z) * k;
    return c;
  }

  // Hard snap to the contract position (no smoothing) — shots, restarts, init.
  function snap(state) {
    if (!state || !state.aircraft || !state.cam) return null;
    var t = targetCam(state.aircraft);
    state.cam.x = t.x;
    state.cam.y = t.y;
    state.cam.z = t.z;
    return state.cam;
  }

  // Initial camera for a fresh run: snap once so the first frame is already framed.
  function init(state) {
    if (!state) return null;
    if (!state.cam) state.cam = { x: 0, y: 0, z: 0 };
    return snap(state);
  }

  MSR.chaseCamera = {
    update: update,
    snap: snap,
    init: init,
    target: targetCam
  };
})();
