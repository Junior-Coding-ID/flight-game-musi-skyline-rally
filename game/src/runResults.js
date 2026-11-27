var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // runResults.js — layar hasil akhir MUSI SKYLINE RALLY
  // Menampilkan: rute (mis. O-T-O), skor per gate, skor survey CP07 & FORK 03
  // (P / F / A), skor landing, skor total, peringkat teks, dan tombol R ulang.
  // Semua dibaca dari MSR.state dengan guard — bila field hilang, tampilkan "--"
  // atau baris "belum ada data", tidak pernah throw.
  // ---------------------------------------------------------------------------

  var W = 1280;
  var H = 720;

  function cfg() {
    return (typeof MSR !== 'undefined' && MSR.config) ? MSR.config : null;
  }

  function num(v, fallback) {
    return (typeof v === 'number' && isFinite(v)) ? v : fallback;
  }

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

  function fmtScore(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '--';
    return v.toFixed(2);
  }

  function panel(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.85)';
    ctx.strokeStyle = 'rgba(41, 230, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#29e6ff';
    ctx.fillRect(x, y, w, 3);
    ctx.restore();
  }

  function centerText(ctx, text, y, font, color, shadow) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (shadow) {
      ctx.shadowColor = shadow;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, y);
    ctx.restore();
  }

  function leftText(ctx, text, x, y, font, color) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // -- Peringkat teks dari skor total --------------------------------------------
  // Ambang dari struktur skor v4 (maks teori 1650, rute TTT): 8 gate ring
  // (8x100) + 2 survey (maks 400) + landing (maks 300) + bonus rute (maks 150).
  function rankText(total, landedOk) {
    if (!landedOk) return 'RUNWAY MISS — LANDING GAGAL';
    if (total >= 1500) return '★ LEGENDA MUSI — PENERBANG SEMPURNA';
    if (total >= 1250) return '★ ELITE — PRESISI TINGGI';
    if (total >= 950) return 'PILOT HANDAL — HAMPIR SEMPURNA';
    if (total >= 600) return 'PILOT BAIK — TERUS ASAH';
    if (total >= 300) return 'PEMBELAJAR — RUTE SELESAI';
    return 'PENERBANG PEMULA — COBA LAGI';
  }

  // -- Normalisasi entri gatesPassed ----------------------------------------------
  // gatesPassed bisa berisi: {label, score} | {name, points} | angka | string.
  function gateEntry(e, i) {
    if (e && typeof e === 'object') {
      return {
        label: e.label || e.name || e.id || ('GATE ' + (i + 1)),
        score: num(e.score, num(e.points, null))
      };
    }
    if (typeof e === 'number') return { label: 'GATE ' + (i + 1), score: e };
    if (typeof e === 'string') return { label: e, score: null };
    return { label: 'GATE ' + (i + 1), score: null };
  }

  // -- Renderer utama ----------------------------------------------------------------
  function render(ctx, state) {
    if (!ctx) return;
    var st = state || {};
    var c = cfg();

    // Latar gelap supaya panel hasil terbaca
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 28, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    var title = (c && c.title) ? c.title : 'MUSI SKYLINE RALLY';
    centerText(ctx, 'HASIL MISI', 78, 'bold 44px "Segoe UI", Arial, sans-serif', '#eaf6ff', '#29e6ff');
    centerText(ctx, title + ' — ' + ((c && c.subtitle) ? c.subtitle : 'Ampera Precision Run'),
      122, 'bold 16px "Segoe UI", Arial, sans-serif', '#ffd97a', null);

    // --- Rute: O-T-O ------------------------------------------------------------------
    var route = Array.isArray(st.route) ? st.route : [];
    var routeStr = '';
    for (var i = 0; i < 3; i++) {
      routeStr += (route[i] === 'O' || route[i] === 'T') ? route[i] : '–';
      if (i < 2) routeStr += ' – ';
    }
    var routeLabel = routeStr.replace(/ – /g, '-');
    centerText(ctx, 'RUTE  ' + routeLabel, 162,
      'bold 24px "Courier New", monospace', '#29e6ff', null);
    var routeNote = route.length === 3
      ? '(O = Open, T = Technical — satu pilihan per fork)'
      : '(rute belum lengkap — ' + route.length + ' dari 3 fork dipilih)';
    centerText(ctx, routeNote, 190, '13px "Segoe UI", Arial, sans-serif',
      'rgba(234, 246, 255, 0.6)', null);

    // --- Panel kiri: skor per gate ------------------------------------------------------
    panel(ctx, 140, 214, 470, 300);
    leftText(ctx, 'SKOR PER GATE', 164, 240, 'bold 15px "Segoe UI", Arial, sans-serif', '#29e6ff');
    var passed = Array.isArray(st.gatesPassed) ? st.gatesPassed : [];
    if (!passed.length) {
      leftText(ctx, 'Belum ada gate yang dilewati.', 164, 276,
        '15px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.7)');
    } else {
      var rows = Math.min(passed.length, 9);
      for (var g = 0; g < rows; g++) {
        var ge = gateEntry(passed[g], g);
        var y = 276 + g * 26;
        leftText(ctx, ge.label, 164, y, '15px "Courier New", monospace', '#eaf6ff');
        leftText(ctx, ge.score === null ? '--' : '+' + fmtInt(ge.score),
          520, y, 'bold 15px "Courier New", monospace', '#7dff9a');
      }
      if (passed.length > 9) {
        leftText(ctx, '… +' + (passed.length - 9) + ' gate lagi', 164, 276 + 9 * 26,
          '13px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.6)');
      }
    }
    // Waktu tempuh
    var timeSec = num(st.timeSec, 0);
    var mm = Math.floor(timeSec / 60);
    var ss = Math.floor(timeSec % 60);
    var tstr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    leftText(ctx, 'WAKTU TEMPUH   ' + tstr, 164, 486,
      'bold 15px "Courier New", monospace', '#ffd97a');

    // --- Panel kanan: survey + landing ---------------------------------------------------
    panel(ctx, 670, 214, 470, 300);
    leftText(ctx, 'SURVEY AMPERA  (A = 0.8P + 0.2F)', 694, 240,
      'bold 15px "Segoe UI", Arial, sans-serif', '#29e6ff');
    var sv = st.survey || {};
    drawSurveyRow(ctx, 'CP07 — AMPERA', sv.cp07, 276);
    drawSurveyRow(ctx, 'FORK 03 — TWIN TOWER', sv.fork03, 306);

    // Garis pemisah
    ctx.save();
    ctx.strokeStyle = 'rgba(234, 246, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(694, 340);
    ctx.lineTo(1116, 340);
    ctx.stroke();
    ctx.restore();

    leftText(ctx, 'PRECISION LANDING', 694, 366,
      'bold 15px "Segoe UI", Arial, sans-serif', '#29e6ff');
    var ld = st.landed || null;
    if (!ld) {
      leftText(ctx, 'Belum mendarat / tidak ada data landing.', 694, 396,
        '15px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.7)');
    } else {
      var ok = ld.ok === true;
      leftText(ctx, ok ? '✓  LANDING SUKSES' : '✗  LANDING GAGAL', 694, 396,
        'bold 16px "Segoe UI", Arial, sans-serif', ok ? '#7dff9a' : '#ff5a5a');
      leftText(ctx, 'Heading err  ' + fmtScore(num(ld.headingErr, null)) + '°   (maks 10°)',
        694, 424, '14px "Courier New", monospace', '#eaf6ff');
      leftText(ctx, 'Roll          ' + fmtScore(num(ld.roll, null)) + '°   (maks 10°)',
        694, 450, '14px "Courier New", monospace', '#eaf6ff');
      leftText(ctx, 'Sink rate     ' + (ld.sinkFpm === undefined || ld.sinkFpm === null
        ? '--' : fmtInt(ld.sinkFpm) + ' FPM') + '   (maks 300 FPM)',
        694, 476, '14px "Courier New", monospace', '#eaf6ff');
    }

    // --- Skor total + peringkat -------------------------------------------------------------
    var total = num(st.score, 0);
    var landedOk = !!(ld && ld.ok === true);
    centerText(ctx, 'SKOR TOTAL   ' + fmtInt(total), 556,
      'bold 40px "Courier New", monospace', '#ffd97a', '#ffb02e');
    centerText(ctx, rankText(total, landedOk), 600,
      'bold 20px "Segoe UI", Arial, sans-serif', '#eaf6ff', null);

    // --- Tombol ulang -------------------------------------------------------------------------
    ctx.save();
    ctx.fillStyle = 'rgba(41, 230, 255, 0.14)';
    ctx.strokeStyle = '#29e6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(W / 2 - 170, 632, 340, 52);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('↻  ULANG MISI  (R)', W / 2, 659);
    ctx.restore();
    centerText(ctx, 'ENTER kembali ke menu',
      700, '13px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.55)', null);
  }

  // -- Satu baris survey: label + P/F/A -------------------------------------------------------
  function drawSurveyRow(ctx, label, s, y) {
    leftText(ctx, label, 694, y, '15px "Courier New", monospace', '#eaf6ff');
    if (!s) {
      leftText(ctx, 'belum disurvey', 900, y, '14px "Segoe UI", Arial, sans-serif',
        'rgba(234, 246, 255, 0.55)');
      return;
    }
    leftText(ctx, 'A ' + fmtScore(s.A), 900, y, 'bold 16px "Courier New", monospace', '#ffd97a');
    leftText(ctx, 'P ' + fmtScore(s.P) + '   F ' + fmtScore(s.F), 990, y,
      '13px "Courier New", monospace', 'rgba(234, 246, 255, 0.75)');
  }

  MSR.runResults = {
    render: render,
    rankText: rankText
  };
})();
