var MSR = window.MSR || (window.MSR = {});
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // presentationSystem.js — layar menu / briefing / pause / help
  // MUSI SKYLINE RALLY — Ampera Precision Run.
  // Semua digambar di canvas 2D, tanpa DOM tambahan. Dipanggil main.js sesuai
  // MSR.state.mode: 'menu', 'briefing', 'paused' (overlay di atas frame beku),
  // plus 'help' sebagai overlay kecil. Aman bila state kosong (guard).
  // ---------------------------------------------------------------------------

  var W = 1280;
  var H = 720;

  function cfg() {
    return (typeof MSR !== 'undefined' && MSR.config) ? MSR.config : null;
  }

  function num(v, fallback) {
    return (typeof v === 'number' && isFinite(v)) ? v : fallback;
  }

  function titleOf() {
    var c = cfg();
    return {
      title: (c && c.title) ? c.title : 'MUSI SKYLINE RALLY',
      subtitle: (c && c.subtitle) ? c.subtitle : 'Ampera Precision Run'
    };
  }

  // Panel gelap transparan di tengah layar
  function panel(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.82)';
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

  // Tombol palsu (kotak + label) — input nyata ditangani main.js via keyboard.
  function button(ctx, x, y, w, h, label, accent) {
    ctx.save();
    ctx.fillStyle = 'rgba(41, 230, 255, 0.14)';
    ctx.strokeStyle = accent || '#29e6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  // -- LAYAR MENU ----------------------------------------------------------------
  function renderMenu(ctx, state) {
    var t = titleOf();
    // Gelapkan latar supaya judul terbaca di atas dunia
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 28, 0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    centerText(ctx, t.title, 168, 'bold 64px "Segoe UI", Arial, sans-serif', '#eaf6ff', '#29e6ff');
    centerText(ctx, t.subtitle, 224, 'bold 26px "Segoe UI", Arial, sans-serif', '#ffd97a', null);
    // Garis pemisah emas
    ctx.save();
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(W / 2 - 130, 252, 260, 2);
    ctx.restore();
    centerText(ctx, 'Terbang menyusuri Sungai Musi, lewati 9 gate,',
      292, '18px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.9)', null);
    centerText(ctx, 'survey Jembatan Ampera, lalu mendarat presisi di runway.',
      318, '18px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.9)', null);

    // Tombol Start
    button(ctx, W / 2 - 170, 360, 340, 56, '▶  MULAI MISI  (ENTER)', '#29e6ff');
    centerText(ctx, 'atau tekan ENTER untuk briefing misi',
      440, '14px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.65)', null);

    // Cara main singkat
    panel(ctx, W / 2 - 330, 480, 660, 150);
    leftText(ctx, 'CARA MAIN', W / 2 - 306, 506, 'bold 14px "Segoe UI", Arial, sans-serif', '#29e6ff');
    var lines = [
      '↑ / W  naik        ↓ / S  turun        ← → / A D  geser kiri-kanan',
      'SHIFT  throttle naik      CTRL / ALT  throttle turun',
      'P  pause     M  mute     R  restart     H  bantuan'
    ];
    for (var i = 0; i < lines.length; i++) {
      leftText(ctx, lines[i], W / 2 - 306, 536 + i * 28,
        '16px "Courier New", monospace', '#eaf6ff');
    }
    centerText(ctx, 'v4.0  •  Canvas 2D  •  Golden hour di atas Sungai Musi, Palembang',
      668, '12px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.45)', null);
  }

  // -- LAYAR BRIEFING -------------------------------------------------------------
  function renderBriefing(ctx, state) {
    var t = titleOf();
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 28, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    centerText(ctx, 'BRIEFING MISI', 96, 'bold 40px "Segoe UI", Arial, sans-serif', '#eaf6ff', '#29e6ff');
    centerText(ctx, t.title + ' — ' + t.subtitle, 138,
      'bold 16px "Segoe UI", Arial, sans-serif', '#ffd97a', null);

    panel(ctx, W / 2 - 380, 170, 760, 330);
    var x = W / 2 - 352;
    var rows = [
      ['MISI', 'Terbang +X menyusuri Sungai Musi sejauh 9 km, dari start ke runway.'],
      ['GATE', '12 gate total, 9 diterbangkan per run: 6 gate tetap + 3 fork pilihan.'],
      ['FORK', 'Di FORK 01 / 02 / 03 pilih OPEN (cyan, besar) atau TECHNICAL'],
      ['', '     (amber, kecil). Pilihanmu membentuk rute: OOO sampai TTT.'],
      ['SURVEY', 'CP07 — Ampera: lewat ring DI ATAS bentang tengah antar menara.'],
      ['', 'FORK 03 — Twin Tower Alignment: survey ke-2 antar dua menara.'],
      ['SKOR SURVEY', 'A = 0.8P + 0.2F — P = presisi posisi di ring, F = framing target.'],
      ['LANDING', 'Presisi: heading ≤ 10°, roll ≤ 10°, sink rate ≤ 300 FPM saat touchdown.'],
      ['SKOR', 'Gate Open +100, Technical +100 (+50 bonus rute), survey +200 per survey (× A).']
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = 200 + i * 34;
      leftText(ctx, rows[i][0], x, y, 'bold 14px "Segoe UI", Arial, sans-serif', '#29e6ff');
      leftText(ctx, rows[i][1], x + 130, y, '15px "Segoe UI", Arial, sans-serif', '#eaf6ff');
    }

    button(ctx, W / 2 - 170, 530, 340, 56, '▶  TERBANG  (ENTER)', '#7dff9a');
    centerText(ctx, 'ESC kembali ke menu  •  H bantuan',
      612, '14px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.65)', null);
  }

  // -- LAYAR PAUSE (overlay di atas frame beku) -------------------------------------
  function renderPaused(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 24, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    panel(ctx, W / 2 - 260, 240, 520, 220);
    centerText(ctx, '❚❚  PAUSED', 292, 'bold 40px "Segoe UI", Arial, sans-serif', '#eaf6ff', '#29e6ff');
    var st = state || {};
    var score = num(st.score, 0);
    var timeSec = num(st.timeSec, 0);
    var mm = Math.floor(timeSec / 60);
    var ss = Math.floor(timeSec % 60);
    var tstr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    centerText(ctx, 'SKOR ' + score + '    •    WAKTU ' + tstr,
      344, '18px "Courier New", monospace', '#ffd97a', null);
    centerText(ctx, 'P  lanjut terbang        R  restart        H  bantuan',
      396, '16px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.85)', null);
    centerText(ctx, 'M  mute',
      424, '16px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.85)', null);
  }

  // -- HELP singkat (overlay, bisa di atas mode apa pun) ------------------------------
  function renderHelp(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 24, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    panel(ctx, W / 2 - 320, 150, 640, 420);
    centerText(ctx, 'BANTUAN — CARA MAIN', 190, 'bold 28px "Segoe UI", Arial, sans-serif', '#eaf6ff', '#29e6ff');
    var x = W / 2 - 288;
    var rows = [
      ['↑ / W', 'Naik'],
      ['↓ / S', 'Turun'],
      ['← / A', 'Geser kiri (Y negatif)'],
      ['→ / D', 'Geser kanan (Y positif)'],
      ['SHIFT', 'Throttle naik (cepat)'],
      ['CTRL / ALT', 'Throttle turun (pelan)'],
      ['P', 'Pause / lanjut'],
      ['R', 'Restart run'],
      ['M', 'Mute / unmute suara'],
      ['H / ESC', 'Tutup bantuan ini']
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = 230 + i * 30;
      leftText(ctx, rows[i][0], x, y, 'bold 15px "Courier New", monospace', '#29e6ff');
      leftText(ctx, rows[i][1], x + 150, y, '15px "Segoe UI", Arial, sans-serif', '#eaf6ff');
    }
    centerText(ctx, 'Lewati ring cyan (Open) atau amber (Technical) di tiap fork.',
      540, '14px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.75)', null);
    centerText(ctx, 'Survey Ampera: lewat DI ATAS bentang tengah — jangan bawah dek.',
      566, '14px "Segoe UI", Arial, sans-serif', 'rgba(234, 246, 255, 0.75)', null);
  }

  // -- Dispatcher utama ---------------------------------------------------------------
  // main.js memanggil ini setiap frame; fungsi memilih layar sesuai state.mode.
  // 'help' ditangani sebagai flag: state.showHelp === true menimpa layar apa pun.
  function render(ctx, state) {
    if (!ctx) return;
    var st = state || {};
    if (st.showHelp) {
      renderHelp(ctx, st);
      return;
    }
    switch (st.mode) {
      case 'menu':
        renderMenu(ctx, st);
        break;
      case 'briefing':
        renderBriefing(ctx, st);
        break;
      case 'paused':
        renderPaused(ctx, st);
        break;
      case 'flying':
      case 'landed':
      case 'results':
        // Layar terbang / mendarat / hasil digambar modul lain (worldRenderer,
        // hudRenderer, runResults). presentationSystem tidak menimpa mereka.
        break;
      default:
        renderMenu(ctx, st);
        break;
    }
  }

  MSR.presentationSystem = {
    render: render,
    renderMenu: renderMenu,
    renderBriefing: renderBriefing,
    renderPaused: renderPaused,
    renderHelp: renderHelp
  };
})();
