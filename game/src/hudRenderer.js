var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // hudRenderer.js — HUD Canvas 2D untuk MUSI SKYLINE RALLY
  // Semua yang digambar di sini dibaca dari MSR.state (kontrak ARCHITECTURE.md).
  // Aman bila state kosong / sebagian field hilang: semua akses dijaga guard
  // dan fallback ke tampilan "--" / disembunyikan, tidak pernah throw.
  // Layout mengikuti tampilan HUD Gate-0: 3 kotak kiri atas, tag gate,
  // strip judul kiri bawah, strip kompas kanan bawah.
  // ---------------------------------------------------------------------------

  var W = 1280;
  var H = 720;

  // -- Ambil konfigurasi bila ada (ditulis agen config), kalau tidak pakai
  //    nilai default dari kontrak supaya file ini tetap berdiri sendiri. ------
  function cfg() {
    return (typeof MSR !== 'undefined' && MSR.config) ? MSR.config : null;
  }

  function colors() {
    var c = cfg();
    if (c && c.colors) return c.colors;
    return {
      hudPanel: 'rgba(8, 12, 28, 0.72)',
      hudText: '#eaf6ff',
      hudAccent: '#29e6ff',
      hudWarn: '#ffb02e',
      gateOpen: '#29e6ff',
      gateTechnical: '#ffb02e'
    };
  }

  function num(v, fallback) {
    return (typeof v === 'number' && isFinite(v)) ? v : fallback;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // Format ribuan gaya Gate-0: 1,240
  function fmtInt(v) {
    var n = Math.round(v);
    var s = String(Math.abs(n));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    out = s + out;
    return (n < 0 ? '-' : '') + out;
  }

  function pad3(v) {
    var n = Math.round(v) % 360;
    if (n < 0) n += 360;
    var s = String(n);
    while (s.length < 3) s = '0' + s;
    return s;
  }

  function fmtScore(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '--';
    return v.toFixed(2);
  }

  // -- Gate berikutnya ---------------------------------------------------------
  // state.nextGate = indeks ke daftar gate. Daftar diambil dari MSR.config.gates
  // bila ada; kalau tidak ada, pakai daftar darurat dari kontrak. Bila indeks
  // sudah melewati gate terakhir, yang ditampilkan adalah RUNWAY.
  // Daftar darurat — SELARAS config.gates (12 entri, tanpa G6).
  function fallbackGates() {
    return [
      { x: 700, label: 'GATE 01' },
      { x: 1500, label: 'GATE 02' },
      { x: 2300, label: 'GATE 03' },
      { x: 3100, label: 'FORK 01' },
      { x: 3900, label: 'GATE 04' },
      { x: 4700, label: 'GATE 05' },
      { x: 5500, label: 'CP07 — AMPERA SURVEY' },
      { x: 6300, label: 'FORK 02' },
      { x: 7500, label: 'FORK 03' }
    ];
  }

  function gateList() {
    var c = cfg();
    if (c && Array.isArray(c.gates) && c.gates.length) return c.gates;
    return fallbackGates();
  }

  function resolveNextGate(state) {
    // missionController boleh menaruh label siap pakai di state.nextGateLabel.
    if (state && typeof state.nextGateLabel === 'string' && state.nextGateLabel) {
      var d0 = null;
      if (typeof state.nextGateDist === 'number' && isFinite(state.nextGateDist)) {
        d0 = Math.max(0, Math.round(state.nextGateDist));
      }
      return { label: state.nextGateLabel, dist: d0, technical: false };
    }
    var list = gateList();
    var idx = (state && typeof state.nextGate === 'number') ? state.nextGate : 0;
    var ac = (state && state.aircraft) ? state.aircraft : null;
    var ax = ac ? num(ac.x, 0) : 0;
    if (idx >= 0 && idx < list.length) {
      var g = list[idx];
      var tech = (g.ring === 'technical');
      return { label: g.label || ('GATE ' + pad3(idx + 1)), dist: Math.max(0, Math.round(g.x - ax)), technical: tech };
    }
    // Lewat gate terakhir: menuju runway.
    var r = cfg() && cfg().runway ? cfg().runway : { xMin: 8700 };
    return { label: 'RUNWAY — PRECISION LANDING', dist: Math.max(0, Math.round(r.xMin - ax)), technical: false };
  }

  // -- Gambar satu kotak instrumen ---------------------------------------------
  function instrumentBox(ctx, x, y, w, h, label, value, unit, accent) {
    var C = colors();
    ctx.save();
    ctx.fillStyle = C.hudPanel;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    // garis aksen atas
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, w, 3);
    // label kecil
    ctx.fillStyle = accent;
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x + 10, y + 19);
    // nilai besar terang ("instrumen menyala")
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillText(value, x + 10, y + 50);
    ctx.shadowBlur = 0;
    // satuan
    ctx.fillStyle = 'rgba(234, 246, 255, 0.65)';
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    var vw = ctx.measureText(value).width;
    ctx.fillText(unit, x + 14 + vw, y + 50);
    ctx.restore();
  }

  // -- Renderer utama ----------------------------------------------------------
  function render(ctx, state) {
    if (!ctx) return;
    var C = colors();
    var st = state || {};
    var ac = st.aircraft || null;

    // Nilai dengan guard: bila aircraft hilang, tampilkan "--".
    var altFt = ac ? num(ac.z, 0) * 3.28084 : null;
    var spdKt = ac ? num(ac.speedKt, 0) : null;
    var hdgDeg = ac ? num(ac.headingDeg, 90) : null;
    var vsFpm = ac ? num(ac.vsFpm, 0) : 0;

    // --- 3 kotak kiri atas: ALT / SPD / HDG (Gate-0) -------------------------
    instrumentBox(ctx, 16, 16, 158, 64, 'ALTITUDE',
      altFt === null ? '--' : fmtInt(altFt), 'FT', C.hudAccent);
    instrumentBox(ctx, 182, 16, 158, 64, 'AIRSPEED',
      spdKt === null ? '--' : String(Math.round(spdKt)), 'KT', '#7dff9a');
    instrumentBox(ctx, 348, 16, 158, 64, 'HEADING',
      hdgDeg === null ? '--' : pad3(hdgDeg), '°', C.hudWarn);

    // --- Tag gate berikutnya + jarak ------------------------------------------
    var ng = resolveNextGate(st);
    var tagText = '◆ ' + ng.label + (ng.dist === null ? '' : '  —  ' + fmtInt(ng.dist) + ' m');
    ctx.save();
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    var tw = ctx.measureText(tagText).width + 28;
    ctx.fillStyle = C.hudPanel;
    ctx.strokeStyle = ng.technical ? C.gateTechnical : C.gateOpen;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(16, 92, tw, 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ng.technical ? C.gateTechnical : C.gateOpen;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, 30, 108);
    ctx.restore();

    // --- Skor survey (muncul saat ada) ----------------------------------------
    drawSurveyBox(ctx, st, C);

    // --- Indikator rute (O/T per fork) ----------------------------------------
    drawRouteChips(ctx, st, C);

    // --- Strip kompas kanan bawah + strip judul kiri bawah --------------------
    drawCompass(ctx, hdgDeg === null ? 90 : hdgDeg, C);
    drawTitleStrip(ctx, st, C);

    // --- Pesan tengah (mis. "GATE CLEAR +98") ---------------------------------
    drawCenterMessage(ctx, st, C);

    // --- Peringatan sink / stall ----------------------------------------------
    drawWarnings(ctx, st, ac, vsFpm, spdKt, C);

    // --- Indikator mute ---------------------------------------------------------
    if (typeof MSR !== 'undefined' && MSR.audio && MSR.audio.muted) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 28, 0.72)';
      ctx.fillRect(W - 92, 16, 76, 26);
      ctx.strokeStyle = 'rgba(234, 246, 255, 0.4)';
      ctx.strokeRect(W - 92, 16, 76, 26);
      ctx.fillStyle = '#eaf6ff';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MUTE (M)', W - 54, 30);
      ctx.restore();
    }
  }

  // -- Kotak skor survey (kanan atas; hanya bila sudah ada hasil) --------------
  function drawSurveyBox(ctx, st, C) {
    var sv = st.survey || null;
    if (!sv) return;
    var lines = [];
    if (sv.cp07) lines.push({ tag: 'CP07', s: sv.cp07 });
    if (sv.fork03) lines.push({ tag: 'FORK 03', s: sv.fork03 });
    if (!lines.length) return;
    var w = 268;
    var h = 30 + lines.length * 24;
    var x = W - w - 16;
    var y = 16;
    ctx.save();
    ctx.fillStyle = C.hudPanel;
    ctx.strokeStyle = C.hudAccent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.hudAccent;
    ctx.fillRect(x, y, w, 3);
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.hudAccent;
    ctx.fillText('SURVEY — AMPERA  A = 0.8P + 0.2F', x + 10, y + 19);
    ctx.font = 'bold 14px "Courier New", monospace';
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      var yy = y + 42 + i * 24;
      ctx.fillStyle = C.hudText;
      ctx.fillText(L.tag, x + 10, yy);
      ctx.fillStyle = '#ffd97a';
      ctx.fillText('A ' + fmtScore(L.s.A), x + 96, yy);
      ctx.fillStyle = 'rgba(234, 246, 255, 0.7)';
      ctx.font = '12px "Courier New", monospace';
      ctx.fillText('P ' + fmtScore(L.s.P) + '  F ' + fmtScore(L.s.F), x + 168, yy);
      ctx.font = 'bold 14px "Courier New", monospace';
    }
    ctx.restore();
  }

  // -- Indikator rute: satu chip per fork, O = Open (cyan), T = Technical (amber)
  function drawRouteChips(ctx, st, C) {
    var route = Array.isArray(st.route) ? st.route : [];
    var x = 16;
    var y = 132;
    ctx.save();
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(234, 246, 255, 0.75)';
    ctx.fillText('RUTE', x, y + 11);
    var cx = x + 46;
    for (var i = 0; i < 3; i++) {
      var pick = route[i] || null; // 'O' | 'T' | null (belum dipilih)
      var isOpen = pick === 'O';
      var isTech = pick === 'T';
      ctx.fillStyle = C.hudPanel;
      ctx.strokeStyle = isOpen ? C.gateOpen : (isTech ? C.gateTechnical : 'rgba(234,246,255,0.35)');
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(cx, y, 24, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isOpen ? C.gateOpen : (isTech ? C.gateTechnical : 'rgba(234,246,255,0.45)');
      ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pick || '–', cx + 12, y + 12);
      ctx.textAlign = 'left';
      cx += 30;
    }
    // Label kecil: F1 F2 F3 di bawah chip
    ctx.fillStyle = 'rgba(234, 246, 255, 0.5)';
    ctx.font = '10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    for (var j = 0; j < 3; j++) {
      ctx.fillText('F' + (j + 1), x + 46 + j * 30 + 12, y + 32);
    }
    ctx.restore();
  }

  // -- Strip kompas kanan bawah --------------------------------------------------
  function drawCompass(ctx, headingDeg, C) {
    var w = 380;
    var h = 38;
    var x = W - w - 16;
    var y = H - h - 14;
    var cx = x + w / 2;
    ctx.save();
    ctx.fillStyle = C.hudPanel;
    ctx.strokeStyle = 'rgba(234, 246, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    // Jendela pandang ±45° di sekitar heading
    var span = 90;
    var pxPerDeg = w / span;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (var d = -60; d <= 60; d += 5) {
      var deg = Math.round(headingDeg + d);
      var norm = ((deg % 360) + 360) % 360;
      var sx = cx + d * pxPerDeg;
      var isCard = norm % 90 === 0;
      var isMid = norm % 30 === 0;
      ctx.strokeStyle = isCard ? C.hudText : 'rgba(234, 246, 255, 0.45)';
      ctx.lineWidth = isCard ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(sx, y + h - 6);
      ctx.lineTo(sx, y + h - (isCard ? 18 : (isMid ? 13 : 9)));
      ctx.stroke();
      if (isCard) {
        var label = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : 'W';
        ctx.fillStyle = C.hudText;
        ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(label, sx, y + 16);
      } else if (norm % 30 === 0) {
        ctx.fillStyle = 'rgba(234, 246, 255, 0.6)';
        ctx.font = '10px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pad3(norm), sx, y + 14);
      }
    }
    ctx.restore();
    // Penanda tengah (heading saat ini) — digambar di luar clip
    ctx.save();
    ctx.fillStyle = C.hudWarn;
    ctx.beginPath();
    ctx.moveTo(cx, y + 2);
    ctx.lineTo(cx - 6, y + 12);
    ctx.lineTo(cx + 6, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(pad3(headingDeg) + '°', cx, y - 6);
    ctx.restore();
  }

  // -- Strip judul kiri bawah (Gate-0) -------------------------------------------
  function drawTitleStrip(ctx, st, C) {
    var c = cfg();
    var title = (c && c.title) ? c.title : 'MUSI SKYLINE RALLY';
    var sub = (c && c.subtitle) ? c.subtitle : 'Ampera Precision Run';
    var score = num(st.score, 0);
    var timeSec = num(st.timeSec, 0);
    var mm = Math.floor(timeSec / 60);
    var ss = Math.floor(timeSec % 60);
    var tstr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    var text = title + '  —  ' + sub + '    SKOR ' + fmtInt(score) + '    ' + tstr;
    ctx.save();
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    var tw = ctx.measureText(text).width + 24;
    var y = H - 40;
    ctx.fillStyle = C.hudPanel;
    ctx.fillRect(16, y, tw, 26);
    ctx.strokeStyle = 'rgba(234, 246, 255, 0.3)';
    ctx.strokeRect(16, y, tw, 26);
    ctx.fillStyle = C.hudText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 28, y + 14);
    ctx.restore();
  }

  // -- Pesan tengah layar ---------------------------------------------------------
  // missionController menaruh: state.hudMessage = { text, sub, at, kind }
  // ('gate' | 'survey' | 'info'). Tampil ~2.5 detik lalu hilang.
  function drawCenterMessage(ctx, st, C) {
    var m = st.hudMessage || null;
    if (!m || typeof m.text !== 'string' || !m.text) return;
    var now = num(st.timeSec, 0);
    var at = num(m.at, now);
    var age = now - at;
    if (age < 0 || age > 2.5) return;
    var alpha = age > 2.0 ? Math.max(0, 1 - (age - 2.0) / 0.5) : 1;
    var color = m.kind === 'survey' ? '#ffd97a' : (m.kind === 'warn' ? '#ff5a5a' : C.gateOpen);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.fillText(m.text, W / 2, 300);
    ctx.shadowBlur = 0;
    if (m.sub) {
      ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = 'rgba(234, 246, 255, 0.9)';
      ctx.fillText(m.sub, W / 2, 344);
    }
    ctx.restore();
  }

  // -- Peringatan sink rate / stall ----------------------------------------------
  function drawWarnings(ctx, st, ac, vsFpm, spdKt, C) {
    if (!ac) return;
    var now = num(st.timeSec, 0);
    var blink = Math.floor(now * 2) % 2 === 0; // kedip 2x/detik
    var warns = [];
    if (vsFpm <= -600) warns.push({ text: '⚠ SINK RATE — TARIK KE ATAS', color: '#ff5a5a' });
    if (spdKt !== null && spdKt < 95) warns.push({ text: '⚠ STALL — TAMBAH THROTTLE (SHIFT)', color: C.hudWarn });
    if (!warns.length || !blink) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    for (var i = 0; i < warns.length; i++) {
      var y = 170 + i * 32;
      var wtxt = ctx.measureText(warns[i].text).width + 32;
      ctx.fillStyle = 'rgba(8, 12, 28, 0.78)';
      ctx.fillRect((W - wtxt) / 2, y - 15, wtxt, 30);
      ctx.strokeStyle = warns[i].color;
      ctx.strokeRect((W - wtxt) / 2, y - 15, wtxt, 30);
      ctx.fillStyle = warns[i].color;
      ctx.fillText(warns[i].text, W / 2, y + 1);
    }
    ctx.restore();
  }

  // -- Helper publik untuk modul lain --------------------------------------------
  // missionController memanggil ini saat gate dilewati / survey selesai.
  function flashMessage(state, text, sub, kind) {
    if (!state) return;
    state.hudMessage = {
      text: text,
      sub: sub || '',
      at: num(state.timeSec, 0),
      kind: kind || 'gate'
    };
  }

  MSR.hudRenderer = {
    render: render,
    flashMessage: flashMessage,
    resolveNextGate: resolveNextGate,
    // dipakai shots.js / main.js untuk layar menu & hasil (HUD dimatikan di sana)
    isFlyingMode: function (state) {
      return !!state && (state.mode === 'flying' || state.mode === 'paused' || state.mode === 'landed');
    }
  };
})();
