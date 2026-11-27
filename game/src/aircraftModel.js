// aircraftModel.js — MUSI SKYLINE RALLY: chase-view aircraft sprite.
// Fixed screen anchor (640, 540) — centre-bottom, 25% up from the bottom edge —
// total width ~150 px (Gate-0 lesson: never smaller, or it vanishes at thumbnail
// scale). Orange/white "MUSI SKYLINE RALLY" livery, warm sunset rim light,
// soft glow behind so it lifts off the dark river. Rolls with state.rollDeg.
// Drawn LAST by the renderer, always on top: the plane is never occluded by
// the bridge deck (no fly-through under the deck, ever).

var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var ANCHOR_X = 640;
  var ANCHOR_Y = 540;

  function draw(ctx, state) {
    if (!ctx) return;
    var roll = (state && state.aircraft) ? (state.aircraft.rollDeg || 0) : 0;
    // Offset layar vertikal khusus shot (px, default 0 = posisi chase
    // normal di ANCHOR_Y). Disetel shots.js per pose — hanya shot 3 yang
    // memakai nilai bukan-nol, supaya pesawat tampil DI ATAS dek Ampera
    // (bukan di bawahnya). Gameplay normal + shot lain selalu 0.
    var dy = (state && typeof state.aircraftScreenDY === 'number' &&
      isFinite(state.aircraftScreenDY)) ? state.aircraftScreenDY : 0;
    var ay = ANCHOR_Y + dy;

    // ---- Warm glow behind the plane (sunset lift off the dark water) ----
    var glow = ctx.createRadialGradient(ANCHOR_X, ay, 4, ANCHOR_X, ay, 115);
    glow.addColorStop(0, 'rgba(255, 190, 110, 0.40)');
    glow.addColorStop(0.6, 'rgba(255, 170, 90, 0.14)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ANCHOR_X - 115, ay - 115, 230, 230);

    ctx.save();
    ctx.translate(ANCHOR_X, ay);
    if (roll) ctx.rotate(roll * Math.PI / 180);

    // ---- Tail fin (orange, with white flash) ----
    ctx.fillStyle = '#e8590c';
    ctx.beginPath();
    ctx.moveTo(-40, -4); ctx.lineTo(-54, -26); ctx.lineTo(-44, -26); ctx.lineTo(-32, -5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-48, -14); ctx.lineTo(-52, -24); ctx.lineTo(-47, -24); ctx.lineTo(-42, -14);
    ctx.closePath(); ctx.fill();

    // ---- Far wing (up, thin, darker orange) ----
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.moveTo(2, -6); ctx.lineTo(-12, -22); ctx.lineTo(-4, -22); ctx.lineTo(12, -6);
    ctx.closePath(); ctx.fill();

    // ---- Main wing (swept back, below fuselage, orange) ----
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-6, 4); ctx.lineTo(-26, 26); ctx.lineTo(-14, 27); ctx.lineTo(14, 6);
    ctx.closePath(); ctx.fill();
    // Wingtip light (near wing, red) + far wingtip (white).
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath(); ctx.arc(-26, 26, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-12, -22, 2.5, 0, Math.PI * 2); ctx.fill();

    // ---- Fuselage (white, orange belly stripe) ----
    ctx.fillStyle = '#f8f4ec';
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, 4, 58, 4.5, 0, 0, Math.PI); ctx.fill();
    // Nose cone (orange tip, facing right).
    ctx.fillStyle = '#e8590c';
    ctx.beginPath();
    ctx.moveTo(52, -5); ctx.lineTo(74, 0); ctx.lineTo(52, 6); ctx.closePath(); ctx.fill();
    // Tail cone.
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(-52, -5); ctx.lineTo(-68, 0); ctx.lineTo(-52, 6); ctx.closePath(); ctx.fill();

    // ---- Warm rim light along the top of the fuselage (sunset edge) ----
    ctx.strokeStyle = '#ffb35c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 58, 10, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();

    // ---- Cockpit windows + lit cabin windows ----
    ctx.fillStyle = '#1b2740';
    ctx.beginPath(); ctx.moveTo(52, -5); ctx.lineTo(62, -2); ctx.lineTo(52, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (var i = -34; i <= 30; i += 8) ctx.fillRect(i, -3, 4, 3);

    // ---- Livery wordmark along the fuselage ----
    ctx.fillStyle = '#c2410c';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MUSI SKYLINE RALLY', -2, -6);

    ctx.restore();

    // ---- Short warm contrail behind the tail (screen space, fades left) ----
    var trail = ctx.createLinearGradient(ANCHOR_X - 74, ay, ANCHOR_X - 200, ay);
    trail.addColorStop(0, 'rgba(255, 220, 160, 0.55)');
    trail.addColorStop(1, 'rgba(255, 220, 160, 0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ANCHOR_X - 74, ay + 2); ctx.lineTo(ANCHOR_X - 200, ay + 7); ctx.stroke();
  }

  MSR.aircraftModel = {
    draw: draw,
    anchor: { x: ANCHOR_X, y: ANCHOR_Y }, // jangkar dasar (DY=0); draw()
    // memakai ANCHOR_Y + state.aircraftScreenDY saat state menyetelnya.
    widthPx: 150
  };
})();