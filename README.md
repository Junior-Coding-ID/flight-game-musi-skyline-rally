[![Competition](https://make.fun/badge/best-flight-game-20261126-0057/Junior-Coding-ID/flight-game-musi-skyline-rally/competition.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/Junior-Coding-ID/flight-game-musi-skyline-rally/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/Junior-Coding-ID/flight-game-musi-skyline-rally/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

# MUSI SKYLINE RALLY — Ampera Precision Run

Game penerbangan pseudo-3D: terbangkan pesawat menyusuri Sungai Musi di Palembang, lewati 9 gate per run, pilih jalur di tiga fork, survey Jembatan Ampera dari udara, lalu mendarat presisi di runway. Satu run, tanpa network.

## Cara main

Panah atau WASD untuk pitch dan roll, Shift throttle naik, Control/Alt throttle turun, P jeda, R ulangi run, M bisu. Keyboard + mouse, desktop Chrome.

## Skor (maksimum teori 1650, rute TTT)

- **Gate ring:** 8 gate x 100 poin, dari presisi melewati pusat ring (0–100 per gate).
- **Fork:** tiap fork pilih Open (ring cyan, lebar) atau Technical (oktagon amber, sempit); tiap pilihan Technical memberi bonus rute **+50** (maks 3 x 50).
- **Survey:** 2 survey per run — CP07 bentang tengah Ampera dan FORK 03 Twin Tower Alignment — masing-masing **A x 200** poin, dengan **A = 0.8P + 0.2F** (P presisi pass, F framing target).
- **Landing presisi:** sukses bila heading error ≤ 10°, roll ≤ 10°, sink rate ≤ 300 FPM; skor landing 0–100 dikali 3 (0–300 poin).
- **8 rute:** OOO, OOT, OTO, OTT, TOO, TOT, TTO, TTT.

## Cara menjalankan

Buka `game/index.html` di Chrome desktop. Tanpa network, tanpa build, tanpa install — semua file lokal. Untuk membangun paket entry, jalankan `node main.ts` (Node 22, stdlib saja); output ditulis ke `MAKEFUN_OUTPUT_DIR` atau `/output`.

## Lisensi

MIT — lihat `LICENSE`.
