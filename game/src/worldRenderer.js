// worldRenderer.js — MUSI SKYLINE RALLY: Canvas 2D pseudo-3D world renderer.
// Painter's order (far -> near): golden-hour sky + sun + clouds, Palembang
// skyline silhouette, Sungai Musi + reflections, runway, FORK 03 towers,
// Jembatan Ampera (face-on when near), boats, gate rings, aircraft (last,
// always on top — never drawn under the deck).
// Projection (ARCHITECTURE.md): F = 900, horizonY = 430,
//   scale = F / (objX - camX); screenX = 640 + (objY - camY) * scale;
//   screenY = 430 - (objZ - camZ) * scale. Objects with d <= 5 are not drawn.
// Geometry follows Gate-0 (deck 44% of frame when near, towers #d92038,
// sun at (1015, 165), river y 470..720 in the cover frame).

var MSR = window.MSR || (window.MSR = {});

(function () {
  'use strict';

  var W = 1280, H = 720;
  var FOCAL = 900;
  var HORIZON = 430;
  var CX = 640;
  var SUN = { x: 1015, y: 165, r: 52 };
  var RING_MAX_D = 3500;   // gate rings fade out beyond this distance

  function cfg() {
    var c = MSR.config || {};
    return {
      F: (typeof c.focal === 'number') ? c.focal : FOCAL,
      horizonY: (typeof c.horizonY === 'number') ? c.horizonY : HORIZON,
      width: (typeof c.width === 'number') ? c.width : W,
      height: (typeof c.height === 'number') ? c.height : H
    };
  }

  // Project a world point to screen. Returns null when behind the camera.
  function project(cam, x, y, z) {
    var c = cfg();
    var d = x - cam.x;
    if (d <= 5) return null;
    var s = c.F / d;
    return { x: CX + (y - cam.y) * s, y: c.horizonY - (z - cam.z) * s, s: s, d: d };
  }
  // Expose the projection so other modules share exactly this math.
  if (!MSR.project) MSR.project = project;

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  // ---------- 1. Golden-hour sky ----------
  function drawSky(ctx) {
    var sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0.00, '#241645'); // deep dusk purple
    sky.addColorStop(0.35, '#5b2a6e'); // violet
    sky.addColorStop(0.62, '#b23a5e'); // magenta-rose
    sky.addColorStop(0.82, '#e2603f'); // burnt orange
    sky.addColorStop(1.00, '#f7a94b'); // golden horizon
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON);

    // Sun: big low disc, upper right, with halo (away from the towers).
    var halo = ctx.createRadialGradient(SUN.x, SUN.y, 8, SUN.x, SUN.y, 190);
    halo.addColorStop(0, 'rgba(255, 224, 140, 0.95)');
    halo.addColorStop(0.35, 'rgba(255, 190, 100, 0.45)');
    halo.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(SUN.x - 215, 0, 430, 380);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(SUN.x, SUN.y, SUN.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(SUN.x, SUN.y, 40, 0, Math.PI * 2); ctx.fill();

    // Thin dusk clouds (dark violet bands with warm undersides).
    ctx.fillStyle = 'rgba(43, 22, 74, 0.55)';
    ctx.fillRect(60, 92, 330, 14); ctx.fillRect(120, 112, 210, 10);
    ctx.fillRect(760, 70, 180, 12);
    ctx.fillStyle = 'rgba(255, 150, 90, 0.35)';
    ctx.fillRect(60, 106, 330, 4); ctx.fillRect(760, 82, 180, 3);
  }

  // ---------- 2. Palembang skyline silhouette (behind the bridge) ----------
  function drawSkyline(ctx, world) {
    var bank = world.riverbank || { y0: 400, y1: 432, color: '#33204a' };
    rect(ctx, 0, bank.y0, W, bank.y1 - bank.y0, bank.color);
    ctx.fillStyle = '#3a2150';
    (world.skyline || []).forEach(function (b) { ctx.fillRect(b[0], b[1], b[2], b[3]); });
    ctx.fillStyle = '#ffd166';
    (world.skylineWindows || []).forEach(function (p) { ctx.fillRect(p[0], p[1], 4, 5); });
  }

  // ---------- 3. Sungai Musi + reflections ----------
  function drawRiver(ctx, towerScreenX) {
    var river = ctx.createLinearGradient(0, HORIZON, 0, H);
    river.addColorStop(0, '#57284e');    // sunset-lit water at horizon
    river.addColorStop(0.35, '#2c2350');
    river.addColorStop(1, '#141b38');    // deep blue-purple foreground
    ctx.fillStyle = river;
    ctx.fillRect(0, HORIZON, W, H - HORIZON);

    // Horizontal sunset streaks.
    var streaks = [
      [180, 452, 420, 5, 0.55], [640, 460, 300, 4, 0.45], [980, 454, 260, 5, 0.5],
      [90, 492, 300, 4, 0.35], [520, 500, 380, 5, 0.4], [950, 496, 240, 4, 0.35],
      [240, 548, 340, 4, 0.25], [700, 556, 300, 4, 0.28], [80, 612, 260, 4, 0.18],
      [560, 620, 360, 4, 0.2], [1000, 636, 200, 4, 0.16]
    ];
    streaks.forEach(function (s) {
      ctx.fillStyle = 'rgba(247, 141, 74, ' + s[4] + ')';
      ctx.fillRect(s[0], s[1], s[2], s[3]);
    });

    // Vertical red smears under each tower (reflection of the red towers).
    (towerScreenX || []).forEach(function (tx) {
      ctx.fillStyle = 'rgba(217, 32, 56, 0.35)';
      ctx.fillRect(tx - 12, HORIZON + 8, 24, 130);
      ctx.fillStyle = 'rgba(217, 32, 56, 0.18)';
      ctx.fillRect(tx - 22, HORIZON + 8, 44, 90);
    });
  }

  // ---------- 4. Jembatan Ampera (face-on, projected from world geometry) ----------
  // Returns the projected tower screen X positions (for the river reflections).
  function drawAmpera(ctx, cam, world) {
    var amp = world.ampera;
    var d = amp.x - cam.x;
    if (d <= 5) return [];
    var c = cfg();
    var s = c.F / d;
    var deck = amp.deck;
    var towerXs = [];

    // Deck: project the four corners (Y = +/-190, Z = 51..55) -> screen quad.
    var pTopL = project(cam, amp.x, deck.yMin, deck.zTop);
    var pTopR = project(cam, amp.x, deck.yMax, deck.zTop);
    var pBotL = project(cam, amp.x, deck.yMin, deck.zBot);
    if (!pTopL || !pTopR || !pBotL) return [];
    var deckX0 = pTopL.x, deckX1 = pTopR.x;
    var deckY = pTopL.y, deckH = Math.max(3, pBotL.y - pTopL.y);
    var near = d < 1500; // full detail only when close

    // Suspension cables first (behind deck + towers).
    if (near) {
      ctx.strokeStyle = amp.cableColor;
      ctx.lineWidth = 2;
      amp.towers.forEach(function (t) {
        var top = project(cam, amp.x, t.y, amp.tower.zTop);
        if (!top) return;
        var feet = [
          deck.yMin + 18, deck.yMax - 18,
          t.y - 150, t.y + 150
        ];
        feet.forEach(function (fy) {
          var foot = project(cam, amp.x, fy, deck.zTop);
          if (!foot) return;
          ctx.beginPath();
          ctx.moveTo(top.x, top.y + 8); ctx.lineTo(foot.x, foot.y);
          ctx.stroke();
        });
      });
    }

    // Deck body + red top edge + yellow lamps.
    rect(ctx, deckX0, deckY, deckX1 - deckX0, deckH, '#241026');
    rect(ctx, deckX0, deckY, deckX1 - deckX0, Math.max(2, deckH * 0.2), '#d92038');
    if (near) {
      ctx.fillStyle = '#ffd166';
      var lampStep = amp.lampsEvery * s;              // 20 m apart in world
      var lampW = Math.max(3, 7 * s);                 // ~10 px at cover pose
      var lampH = Math.max(2, 4 * s);
      for (var lx = deckX0 + 10 * s; lx < deckX1 - 10; lx += lampStep) {
        ctx.fillRect(lx, deckY + deckH * 0.5, lampW, lampH);
      }
    }
    // Piers down into the water at Y = +/-170.
    amp.piers.forEach(function (p) {
      var top = project(cam, amp.x, p.y, deck.zBot);
      var bot = project(cam, amp.x, p.y, 0);
      if (!top || !bot) return;
      var pw = Math.max(4, 26 * s / 1.6);
      rect(ctx, top.x - pw / 2, top.y, pw, bot.y - top.y, '#1c0b20');
    });

    // Towers: red bodies, dark outline, pale cap, cross beams, top light.
    amp.towers.forEach(function (t) {
      var tw = amp.tower.width;
      var top = project(cam, amp.x, t.y - tw / 2, amp.tower.zTop);
      var topR = project(cam, amp.x, t.y + tw / 2, amp.tower.zTop);
      var bot = project(cam, amp.x, t.y - tw / 2, amp.tower.zBot);
      if (!top || !topR || !bot) return;
      var tx0 = top.x, tx1 = topR.x, tyTop = top.y, tyBot = bot.y;
      var twPx = Math.max(6, tx1 - tx0);
      towerXs.push((tx0 + tx1) / 2);
      // Dark outline for separation from the bright sky.
      rect(ctx, tx0 - 2, tyTop - 8, twPx + 4, tyBot - tyTop + 8, '#5c0a18');
      // Red body.
      rect(ctx, tx0, tyTop, twPx, tyBot - tyTop, amp.tower.color);
      // Lighter red highlight on the left edge.
      rect(ctx, tx0, tyTop, Math.max(2, twPx * 0.2), tyBot - tyTop, '#f0506a');
      // Pale cap.
      rect(ctx, tx0 - 2, tyTop - 8, twPx + 4, Math.max(4, 10 * s / 1.6), '#ffe9a8');
      if (near) {
        // Cross beams (tower reads as a frame, not a slab).
        var beam1 = project(cam, amp.x, t.y, 120);
        var beam2 = project(cam, amp.x, t.y, 170);
        if (beam1) rect(ctx, tx0, beam1.y, twPx, Math.max(3, 10 * s / 1.6), '#a31226');
        if (beam2) rect(ctx, tx0, beam2.y, twPx, Math.max(3, 10 * s / 1.6), '#a31226');
        // Tower-top light (red dot).
        ctx.fillStyle = '#ff5a5a';
        ctx.beginPath(); ctx.arc((tx0 + tx1) / 2, tyTop - 12, Math.max(3, 5 * s / 1.6), 0, Math.PI * 2); ctx.fill();
      }
    });

    return towerXs;
  }

  // ---------- 5. FORK 03 twin marker towers (no full deck) ----------
  function drawFork03(ctx, cam, world) {
    var f = world.fork03;
    var d = f.x - cam.x;
    if (d <= 5) return;
    var c = cfg();
    var s = c.F / d;
    f.towers.forEach(function (t) {
      var top = project(cam, f.x, t.y - f.width / 2, f.zTop);
      var topR = project(cam, f.x, t.y + f.width / 2, f.zTop);
      var bot = project(cam, f.x, t.y - f.width / 2, f.zBot);
      if (!top || !topR || !bot) return;
      var tx0 = top.x, twPx = Math.max(4, topR.x - top.x);
      rect(ctx, tx0 - 1, top.y - 6, twPx + 2, bot.y - top.y + 6, '#5c0a18');
      rect(ctx, tx0, top.y, twPx, bot.y - top.y, f.color);
      rect(ctx, tx0, top.y, Math.max(2, twPx * 0.2), bot.y - top.y, '#f0506a');
      rect(ctx, tx0 - 1, top.y - 6, twPx + 2, Math.max(3, 8 * s / 1.6), '#ffe9a8');
    });
  }

  // ---------- 6. Runway (projected strip + centreline, only when near) ----------
  function drawRunway(ctx, cam, world) {
    var r = world.runway;
    if (r.x0 - cam.x <= 5) return;
    var c0 = project(cam, r.x0, -r.halfWidth, r.z);
    var c1 = project(cam, r.x1, -r.halfWidth, r.z);
    var c2 = project(cam, r.x1, r.halfWidth, r.z);
    var c3 = project(cam, r.x0, r.halfWidth, r.z);
    if (!c0 || !c1 || !c2 || !c3) return;
    ctx.fillStyle = '#2b2f3a';
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y);
    ctx.closePath(); ctx.fill();
    // Centreline dashes (projected segments along X).
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    for (var x = r.x0 + 40; x < r.x1 - 20; x += 80) {
      var a = project(cam, x, 0, r.z);
      var b = project(cam, x + 40, 0, r.z);
      if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Threshold bar at the runway start.
    var t0 = project(cam, r.x0 + 12, -r.halfWidth, r.z);
    var t1 = project(cam, r.x0 + 12, r.halfWidth, r.z);
    if (t0 && t1) {
      ctx.strokeStyle = '#f8f4ec';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.stroke();
    }
    // Glide indicator (PAPI): 2 putih + 2 merah di sisi runway dekat
    // threshold (X = x0+50, Y = +/-28) — "on glidepath" saat 2+2.
    // Tanpa ini, kontrak "centerline + glide indicator" tidak terpenuhi.
    var papiY = [-28, 28];
    var papiColors = ['#ffffff', '#ff3b30', '#ffffff', '#ff3b30'];
    var pi = 0;
    papiY.forEach(function (py) {
      for (var k = 0; k < 2; k++) {
        var pp = project(cam, r.x0 + 50 + k * 14, py, 2);
        if (!pp) { pi++; return; }
        var pr = Math.max(3, 6 * pp.s / 1.6);
        ctx.fillStyle = papiColors[pi % 4];
        ctx.beginPath(); ctx.arc(pp.x, pp.y, pr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(8, 12, 28, 0.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
        pi++;
      }
    });
  }

  // ---------- 7. Boats on the river (far -> near) ----------
  function drawBoats(ctx, cam, world) {
    var list = (world.boats || []).map(function (b) {
      var p = project(cam, b.x, b.y, 0.5);
      return p ? { p: p, b: b } : null;
    }).filter(function (v) { return !!v; });
    list.sort(function (a, b) { return b.p.d - a.p.d; }); // far first
    list.forEach(function (v) {
      var lenPx = Math.max(4, v.b.len * v.p.s);
      var hPx = Math.max(2, lenPx * 0.28);
      ctx.fillStyle = v.b.color;
      ctx.beginPath();
      ctx.moveTo(v.p.x - lenPx / 2, v.p.y);
      ctx.lineTo(v.p.x + lenPx / 2, v.p.y);
      ctx.lineTo(v.p.x + lenPx * 0.32, v.p.y + hPx);
      ctx.lineTo(v.p.x - lenPx * 0.32, v.p.y + hPx);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(v.p.x - 1, v.p.y - hPx * 0.9, 2, 2);
    });
  }

  // ---------- 8. Gate rings (projected, fade with distance) ----------
  // Only the NEXT gate is drawn at full strength; other upcoming rings are
  // faint hints so they never clutter the centre of the frame.
  // state.nextGate = indeks MSR.config.gates (selaras world.gates).
  // Saat slot berikutnya adalah fork (state.nextGateFork 1..3), KEDUA opsi
  // fork itu digambar penuh supaya pilihan terbaca.
  function drawGates(ctx, cam, world, state) {
    (world.gates || []).forEach(function (g) {
      var d = g.x - cam.x;
      if (d <= 5 || d > RING_MAX_D) return;
      var p = project(cam, g.x, g.y, g.z);
      if (!p) return;
      var isNext = state && typeof state.nextGate === 'number' &&
        world.gates[state.nextGate] === g;
      if (!isNext && state && state.nextGateFork &&
        g.fork === state.nextGateFork) isNext = true;
      if (!isNext && d > 2500) return;
      var alpha = Math.max(0.25, 1.15 - d / RING_MAX_D);
      if (!isNext) alpha *= 0.35;
      ctx.strokeStyle = g.kind === 'technical'
        ? 'rgba(255, 190, 80, ' + alpha.toFixed(3) + ')'
        : 'rgba(77, 226, 230, ' + alpha.toFixed(3) + ')';
      ctx.lineWidth = isNext ? 4 : 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(4, g.rx * p.s), Math.max(4, g.ry * p.s), 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  // ---------- 9. Master draw (painter's order, far -> near) ----------
  function draw(ctx, state) {
    if (!ctx || !state || !state.cam) return;
    var cam = state.cam;
    var world = MSR.world || {};
    var c = cfg();

    drawSky(ctx);
    drawSkyline(ctx, world);

    // Tower screen X positions (for the red reflection smears on the water).
    // Computed before the river is painted, since the bridge itself is drawn later.
    var towerXs = [];
    if (world.ampera) {
      world.ampera.towers.forEach(function (t) {
        var p = project(cam, world.ampera.x, t.y, world.ampera.tower.zBot);
        if (p) towerXs.push(p.x);
      });
    }

    drawRiver(ctx, towerXs);
    drawRunway(ctx, cam, world);   // farthest structure (X 8700+)
    drawFork03(ctx, cam, world);   // X 7500
    drawAmpera(ctx, cam, world);   // X 5500 — the hero
    drawBoats(ctx, cam, world);
    drawGates(ctx, cam, world, state);

    // Particles (contrail / spray) sit between the world and the aircraft.
    if (MSR.particles && typeof MSR.particles.draw === 'function') {
      MSR.particles.draw(ctx, state);
    }

    // Aircraft LAST, always on top: never occluded by the deck, never under it.
    if (MSR.aircraftModel && typeof MSR.aircraftModel.draw === 'function') {
      MSR.aircraftModel.draw(ctx, state);
    }
  }

  MSR.worldRenderer = {
    draw: draw,
    render: draw, // alias: main.js memanggil .render (kontrak), modul ini .draw
    project: project,
    config: cfg
  };
})();
