/* SAI Stick Brawl v1.0 - standalone embeddable game. No libraries, no network, no audio files. */
'use strict';
(function () {
  const VERSION = '1.0';
  const DEBUG = /(?:^|[?&])debug=1(?:&|$)/.test(location.search);

  /* ================= THEMES ================= */
  const THEMES = {
    sai: { bg: '#1c1f24', bgAccent: '#1394d8', floor: '#262b33', player: '#33c078', villain: '#1394d8', accent: '#1fa8a8', spark: '#ffffff', text: '#f3f5f8', hudBg: 'rgba(28,31,36,0.78)', bgA: 0.13 },
    twilight: { bg: '#2A2D34', bgAccent: '#FF7B54', floor: '#33363F', player: '#F7F3E3', villain: '#FF7B54', accent: '#FFB26B', spark: '#FFD8A8', text: '#F7F3E3', hudBg: 'rgba(42,45,52,0.8)', bgA: 0.13 },
    showroom: { bg: '#f7f8fa', bgAccent: '#e5e7eb', floor: '#dfe3ea', player: '#111318', villain: '#e11d48', accent: '#1394d8', spark: '#f59e0b', text: '#111318', hudBg: 'rgba(255,255,255,0.82)', bgA: 0.9 },
    jmk: { bg: '#f5f6f8', bgAccent: '#e2e5eb', floor: '#d8dde6', player: '#0f172a', villain: '#0284c7', accent: '#15803d', spark: '#f97316', text: '#0f172a', hudBg: 'rgba(255,255,255,0.84)', bgA: 0.9 },
    hemvij: { bg: '#11100e', bgAccent: '#24201a', floor: '#1c1915', player: '#f5efe6', villain: '#c9a96e', accent: '#c9a96e', spark: '#fff4dc', text: '#f5efe6', hudBg: 'rgba(17,16,14,0.82)', bgA: 0.9 },
    vivaah: { bg: '#faf6ee', bgAccent: '#f0e5d1', floor: '#e6d7bd', player: '#5b1424', villain: '#d98a1b', accent: '#c6a254', spark: '#d98a1b', text: '#3b0d17', hudBg: 'rgba(250,246,238,0.86)', bgA: 0.9 },
    amd: { bg: '#f6f6f4', bgAccent: '#e6e6e1', floor: '#dcdcd5', player: '#1e2024', villain: '#b86b43', accent: '#b86b43', spark: '#d2855a', text: '#1e2024', hudBg: 'rgba(246,246,244,0.86)', bgA: 0.9 }
  };
  const CSS_KEYS = ['bg', 'bgAccent', 'floor', 'player', 'villain', 'accent', 'spark', 'text', 'hudBg'];
  let themeKey = 'sai', P = THEMES.sai, bgDirty = true;

  function normTheme(t) {
    t = typeof t === 'string' ? t.trim().toLowerCase() : '';
    return Object.prototype.hasOwnProperty.call(THEMES, t) ? t : 'sai';
  }
  function applyTheme(t) {
    themeKey = normTheme(t); P = THEMES[themeKey];
    const root = document.documentElement, s = root.style;
    for (let i = 0; i < CSS_KEYS.length; i++) s.setProperty('--' + CSS_KEYS[i], P[CSS_KEYS[i]]);
    root.setAttribute('data-theme', themeKey);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', P.bg);
    bgDirty = true;
  }

  /* ================= SAFE STORAGE ================= */
  const memStore = Object.create(null);
  function sGet(k) {
    try { const v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) { /* storage blocked */ }
    return k in memStore ? memStore[k] : null;
  }
  function sSet(k, v) {
    v = String(v); memStore[k] = v;
    try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked: in-memory only */ }
  }
  const K_MUTE = 'saiBrawl.muted', K_BEST = 'saiBrawl.best';

  /* ================= DOM ================= */
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), hud = $('hud'), elPHp = $('pHp'), elVHp = $('vHp'), elLvl = $('lvl'), elScore = $('score'),
    elBest = $('best'), elVName = $('vName'), bPause = $('bPause'), bMute = $('bMute'), bFs = $('bFs'),
    ov = $('ov'), ovT = $('ovT'), ovS = $('ovS'), ovB = $('ovB');
  const ctx = cv.getContext('2d', { alpha: false });
  const bgc = document.createElement('canvas'), bgx = bgc.getContext('2d', { alpha: false });

  /* ================= AUDIO (procedural) ================= */
  let actx = null, master = null, nbuf = null, muted = sGet(K_MUTE) === '1';
  const sfxLast = new Float64Array(10);
  function unlockAudio() {
    if (actx) {
      if (actx.state === 'suspended') { try { const pr = actx.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* ignore */ } }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      actx = new AC();
      master = actx.createGain(); master.gain.value = muted ? 0 : 0.5;
      const comp = actx.createDynamicsCompressor();
      master.connect(comp); comp.connect(actx.destination);
      const len = (actx.sampleRate * 0.6) | 0;
      nbuf = actx.createBuffer(1, len, actx.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (actx.state === 'suspended') { const pr = actx.resume(); if (pr && pr.catch) pr.catch(() => {}); }
    } catch (e) { actx = null; }
  }
  function audioOk() { return actx && !muted && actx.state === 'running'; }
  function tone(f0, f1, dur, type, vol, delay) {
    const t = actx.currentTime + (delay || 0);
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, ftype, f0, f1, q, delay) {
    const t = actx.currentTime + (delay || 0);
    const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = nbuf; f.type = ftype; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.03);
  }
  // 0 punch,1 kick,2 whoosh,3 crash,4 dodge zip,5 KO,6 fanfare,7 game over,8 wall splat
  function sfx(id) {
    if (!audioOk()) return;
    const now = actx.currentTime;
    if (now - sfxLast[id] < 0.03) return;
    sfxLast[id] = now;
    try {
      switch (id) {
        case 0: noise(0.07, 0.55, 'highpass', 2200, 900, 0.7); tone(260, 90, 0.06, 'square', 0.14); break;
        case 1: tone(160, 45, 0.17, 'sine', 0.75); noise(0.09, 0.32, 'lowpass', 2600, 400, 0.7); break;
        case 2: noise(0.16, 0.2, 'bandpass', 500, 2800, 2.2); break;
        case 3: noise(0.32, 0.5, 'lowpass', 1400, 90, 0.8); tone(95, 32, 0.28, 'sine', 0.6); break;
        case 4: tone(320, 1500, 0.13, 'square', 0.07); noise(0.12, 0.12, 'highpass', 3000, 6000, 0.6); break;
        case 5: tone(150, 26, 1.2, 'sine', 0.95); noise(0.7, 0.28, 'lowpass', 900, 50, 0.7); break;
        case 6: tone(523, 523, 0.2, 'triangle', 0.25, 0); tone(659, 659, 0.2, 'triangle', 0.25, 0.11); tone(784, 784, 0.2, 'triangle', 0.25, 0.22); tone(1047, 1047, 0.45, 'triangle', 0.3, 0.33); break;
        case 7: tone(392, 380, 0.3, 'sawtooth', 0.1, 0); tone(330, 320, 0.3, 'sawtooth', 0.1, 0.2); tone(262, 255, 0.3, 'sawtooth', 0.1, 0.4); tone(196, 150, 0.7, 'sawtooth', 0.11, 0.6); break;
        case 8: noise(0.22, 0.6, 'lowpass', 3000, 200, 0.9); tone(120, 40, 0.18, 'square', 0.18); break;
      }
    } catch (e) { /* never let audio break the game */ }
  }
  function setMuted(m) {
    muted = !!m; sSet(K_MUTE, muted ? '1' : '0');
    if (master) { try { master.gain.value = muted ? 0 : 0.5; } catch (e) { /* ignore */ } }
    bMute.classList.toggle('on', muted);
    bMute.setAttribute('aria-label', muted ? 'Unmute (M)' : 'Mute (M)');
  }

  /* ================= GAME DATA ================= */
  const WORLD_H = 450, G = 1800, DT = 1 / 60, BASE_VHP = 260, PLAYER_HP = 100, PLAYER_SPD = 215, HEAL = 0.45, FINAL_LEVEL = 10;
  const ST = { TITLE: 'TITLE', INTRO: 'LEVEL_INTRO', FIGHT: 'FIGHTING', KO: 'KO_SLOWMO', CLEAR: 'LEVEL_CLEAR', PAUSED: 'PAUSED', OVER: 'GAME_OVER', VICTORY: 'VICTORY' };

  // pose: [lean, crouch, frontArmUpper, frontArmLower, backArmUpper, backArmLower, frontLegUpper, frontLegLower, backLegUpper, backLegLower]
  // angles in radians from straight-down, positive = toward facing direction
  const RAW = {
    idle: [0.1, 3, 0.75, 2.5, 0.35, 2.25, 0.3, -0.05, -0.3, -0.4],
    walkA: [0.16, 2, 0.6, 2.3, 0.2, 2.0, 0.6, 0.1, -0.5, -0.7],
    walkB: [0.16, 2, 0.6, 2.3, 0.2, 2.0, -0.4, -0.8, 0.5, 0.2],
    pW: [-0.12, 6, -0.45, 1.9, 0.6, 2.4, 0.35, 0, -0.4, -0.5],
    pA: [0.3, 4, 1.62, 1.6, -0.3, 1.6, 0.45, 0, -0.6, -0.7],
    rW: [-0.25, 6, 0.3, 2.2, -0.4, 1.2, 0.95, -0.6, -0.2, -0.3],
    rA: [-0.55, 0, 1.2, 1.8, -1.0, -0.4, 1.85, 1.75, -0.15, -0.2],
    dW: [-0.3, 12, 0.2, 1.6, -0.5, 1.0, 0.6, -0.5, 0.2, -0.6],
    dA: [-1.05, 0, -1.2, -0.6, -1.6, -1.0, 1.75, 1.7, 1.45, 1.5],
    sW: [0.0, 16, 2.6, 3.0, 2.4, 2.9, 0.9, -0.9, 0.7, -1.0],
    sA: [0.25, 0, 2.9, 3.1, 2.7, 3.0, 1.3, -0.5, 1.0, -0.8],
    sL: [0.45, 20, 1.0, 0.6, 0.8, 0.5, 0.9, -0.7, -0.7, -1.2],
    tA: [-0.1, 0, 1.5, 1.5, -1.5, -1.5, 1.6, 1.6, -0.3, -0.5],
    hurt: [-0.5, 0, -2.4, -2.9, 2.6, 3.0, 0.7, 0.2, -0.6, -0.3],
    down: [0, 0, -2.9, -3.0, 2.9, 3.0, 0.15, 0.1, -0.15, -0.1],
    dodge: [0.6, 0, 2.2, 1.4, 1.8, 1.2, 1.4, -0.6, 1.1, -0.9],
    win: [0, 0, 2.8, 3.0, 0.4, 1.6, 0.2, 0, -0.2, -0.2]
  };
  const PO = {};
  for (const k in RAW) PO[k] = Float32Array.from(RAW[k]);

  // sfx: 0 punch, 1 kick, 3 crash. tip: 0 hand, 1 foot
  const MOVES = [
    { id: 'punch', name: 'Snap Punch', wind: 0.07, act: 0.09, rec: 0.14, reach: 64, dmg: 6, kx: 330, ky: -170, hits: 1, lunge: 190, ljy: 0, spin: 7, sfx: 0, tip: 0, pw: PO.pW, pa: PO.pA },
    { id: 'round', name: 'Whip Roundhouse', wind: 0.15, act: 0.11, rec: 0.22, reach: 92, dmg: 9, kx: 560, ky: -230, hits: 1, lunge: 110, ljy: 0, spin: 10, sfx: 1, tip: 1, pw: PO.rW, pa: PO.rA },
    { id: 'drop', name: 'Flying Dropkick', wind: 0.13, act: 0.26, rec: 0.26, reach: 60, dmg: 12, kx: 780, ky: -300, hits: 1, lunge: 560, ljy: -280, spin: 14, sfx: 1, tip: 1, pw: PO.dW, pa: PO.dA },
    { id: 'slam', name: 'Aerial Jump Slam', wind: 0.11, act: 0, rec: 0.22, reach: 118, dmg: 11, kx: 170, ky: -640, hits: 1, lunge: 200, ljy: -660, spin: 6, sfx: 3, tip: 1, pw: PO.sW, pa: PO.sA, slam: true },
    { id: 'tornado', name: 'Tornado Spin Kick', wind: 0.09, act: 0.45, rec: 0.22, reach: 74, dmg: 4.5, kx: 260, ky: -460, hits: 3, lunge: 150, ljy: -140, spin: 12, sfx: 1, tip: 1, pw: PO.sW, pa: PO.tA }
  ];

  // pref = move weights [punch, round, drop, slam, tornado]
  const VILLAINS = [
    { name: 'Ronin Kaze', acc: { band: 1 }, pref: [3, 2, 1, 1, 1] },
    { name: 'Horned Brute', acc: { horns: 1 }, pref: [2, 3, 1, 2, 1] },
    { name: 'Crimson Cape', acc: { cape: 1 }, pref: [1, 2, 3, 1, 2] },
    { name: 'Twin Gale', acc: { scarf: 1 }, pref: [1, 2, 1, 1, 4] },
    { name: 'Spike Aura', acc: { aura: 1 }, pref: [2, 1, 2, 3, 1] },
    { name: 'Iron Fists', acc: { fists: 1 }, pref: [5, 1, 1, 1, 1] },
    { name: 'Horned Phantom', acc: { horns: 1, cape: 1 }, pref: [2, 2, 3, 2, 2] },
    { name: 'Storm Scarf', acc: { band: 1, scarf: 1 }, pref: [2, 3, 2, 1, 3] },
    { name: 'Fist Overlord', acc: { fists: 1, aura: 1 }, pref: [4, 2, 2, 3, 1] },
    { name: 'The Last Shade', acc: { horns: 1, cape: 1, aura: 1, fists: 1 }, pref: [3, 3, 3, 3, 3] }
  ];

  function levelParams(L) {
    const k = L - 1, e = Math.min(k, 14); // behaviour caps at level 15, HP/damage keep scaling in endless
    return {
      hp: Math.round(BASE_VHP * (1 + 0.34 * k)),
      spd: 185 + 16 * e,
      react: Math.max(0.12, 0.42 - 0.026 * e),
      feint: Math.min(0.42, 0.05 + 0.033 * e),
      aggro: Math.min(0.9, 0.36 + 0.045 * e),
      dodge: Math.min(0.42, 0.08 + 0.032 * e),
      intercept: Math.min(0.4, 0.03 + 0.035 * e),
      dmg: 0.8 + 0.055 * k,
      wind: Math.max(0.75, 1.5 - 0.08 * e),
      rec: Math.max(0.7, 1.15 - 0.04 * e)
    };
  }

  function makeFighter(isPlayer) {
    return {
      isPlayer, x: 0, y: 0, vx: 0, vy: 0, face: 1, hp: 100, maxHp: 100, st: 'idle', t: 0, rot: 0, av: 0, lie: 0,
      bounces: 0, juggle: 0, inv: 0, stunT: 0, move: null, ph: 0, mt: 0, windT: 0, curSeg: -1, segHit: false,
      dmgMul: 1, squash: 1, flash: 0, spinPh: 0, dead: false, win: false, feint: 0, walkPh: 0,
      pose: Float32Array.from(RAW.idle), tgt: new Float32Array(10), trail: new Float32Array(12), trailN: 0
    };
  }
  const player = makeFighter(true), villain = makeFighter(false);
  player.maxHp = player.hp = PLAYER_HP;

  /* ================= WORLD / LAYOUT ================= */
  let cssW = 1, cssH = 1, dpr = 1, dprCap = 2, scale = 1, W = 800;
  const A = { l: 20, r: 780, floor: 402, ceil: 40 };
  function clampX(f) { if (f.x < A.l) f.x = A.l; else if (f.x > A.r) f.x = A.r; if (f.y > A.floor) f.y = A.floor; }
  function resize() {
    cssW = Math.max(1, window.innerWidth || cv.clientWidth || 1);
    cssH = Math.max(1, window.innerHeight || cv.clientHeight || 1);
    dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(cssW * dpr)); cv.height = Math.max(1, Math.round(cssH * dpr));
    scale = cssH / WORLD_H; W = cssW / scale;
    const aw = Math.min(W, 1100), offX = (W - aw) / 2;
    A.l = offX + 16; A.r = offX + aw - 16; A.floor = WORLD_H - 48;
    const hh = hud.offsetHeight || 0;
    A.ceil = Math.min(A.floor - 210, hh / scale + 6);
    clampX(player); clampX(villain);
    bgDirty = true;
    queueResizeMsg();
  }

  /* ================= PARTICLES (fixed pools) ================= */
  const PN = 320;
  const px = new Float32Array(PN), py = new Float32Array(PN), pvx = new Float32Array(PN), pvy = new Float32Array(PN),
    pl = new Float32Array(PN), pm = new Float32Array(PN), ps = new Float32Array(PN), pt = new Uint8Array(PN), pc = new Uint8Array(PN);
  let pHead = 0;
  function emit(x, y, vx, vy, life, size, type, col) {
    const i = pHead; pHead = (pHead + 1) % PN;
    px[i] = x; py[i] = y; pvx[i] = vx; pvy[i] = vy; pl[i] = life; pm[i] = life; ps[i] = size; pt[i] = type; pc[i] = col;
  }
  function burst(x, y, dir, n, speed, col, type, spread) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread, s = speed * (0.35 + Math.random() * 0.85);
      emit(x, y, Math.cos(a) * s, Math.sin(a) * s - 60, 0.22 + Math.random() * 0.25, type === 2 ? 3 + Math.random() * 2.5 : 1.5 + Math.random() * 2.2, type, col);
    }
  }
  function dust(x, n) {
    for (let i = 0; i < n; i++) {
      const s = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 180);
      emit(x, A.floor - 3, s, -15 - Math.random() * 60, 0.45 + Math.random() * 0.3, 3 + Math.random() * 4, 1, 2);
    }
  }
  const RN = 12;
  const rx = new Float32Array(RN), ry = new Float32Array(RN), rr = new Float32Array(RN), rl = new Float32Array(RN), rm = new Float32Array(RN);
  let rHead = 0;
  function ring(x, y, r) { const i = rHead; rHead = (rHead + 1) % RN; rx[i] = x; ry[i] = y; rr[i] = r; rl[i] = 0.32; rm[i] = 0.32; }
  const NN = 16;
  const nx = new Float32Array(NN), ny = new Float32Array(NN), nl = new Float32Array(NN), nc = new Uint8Array(NN), ntxt = new Array(NN).fill('');
  let nHead = 0;
  function dmgNum(x, y, v, byPlayer) {
    const i = nHead; nHead = (nHead + 1) % NN;
    nx[i] = x + (Math.random() - 0.5) * 14; ny[i] = y; nl[i] = 0.75; nc[i] = byPlayer ? 1 : 3; ntxt[i] = String(Math.max(1, Math.round(v)));
  }
  function updFx(dt) {
    for (let i = 0; i < PN; i++) {
      if (pl[i] <= 0) continue;
      pl[i] -= dt;
      if (pt[i] === 1) { pvx[i] *= 0.92; pvy[i] = pvy[i] * 0.92 - 4; } else pvy[i] += 900 * dt;
      px[i] += pvx[i] * dt; py[i] += pvy[i] * dt;
      if (pt[i] !== 1 && py[i] > A.floor) { py[i] = A.floor; pvy[i] *= -0.3; pvx[i] *= 0.6; }
    }
    for (let i = 0; i < RN; i++) if (rl[i] > 0) rl[i] -= dt;
    for (let i = 0; i < NN; i++) if (nl[i] > 0) { nl[i] -= dt; ny[i] -= 45 * dt; }
  }
  function clearFx() { pl.fill(0); rl.fill(0); nl.fill(0); }

  /* ================= GAME STATE ================= */
  let state = ST.TITLE, stateT = 0, pausedFrom = null, pausedT = 0;
  let level = 1, endless = false, score = 0, levelStartScore = 0, lastBonus = 0, newBest = false;
  let best = parseInt(sGet(K_BEST) || '0', 10); if (!(best >= 0)) best = 0;
  let lp = levelParams(1), vdef = VILLAINS[0];
  let gameClock = 0, inputBuf = 0, hitstop = 0, shakeMag = 0, shakeX = 0, shakeY = 0, acc = 0;
  let wallBounceT = 0, wallBounceWho = null, nanFixes = 0;
  const ai = { think: 0.6, react: 0.3, goal: 80 };
  const tapTimes = new Float64Array(8).fill(-99); let tapIdx = 0;
  let lastM1 = -1, lastM2 = -1;

  function saveBest() {
    if (score > best) { best = score; newBest = true; }
    sSet(K_BEST, best);
  }

  function resetFighters() {
    const span = A.r - A.l;
    player.x = A.l + span * 0.3; villain.x = A.r - span * 0.3;
    for (const f of [player, villain]) {
      f.y = A.floor; f.vx = f.vy = f.av = f.rot = f.lie = 0; f.st = 'idle'; f.t = 0; f.move = null; f.ph = 0;
      f.inv = 0; f.juggle = 0; f.bounces = 0; f.squash = 1; f.flash = 0; f.dead = false; f.win = false; f.feint = 0; f.trailN = 0;
    }
    player.face = 1; villain.face = -1;
    player.dmgMul = 1 + 0.32 * (level - 1);
    villain.maxHp = villain.hp = lp.hp; villain.dmgMul = lp.dmg;
    ai.think = 0.5; ai.react = 0.3; ai.goal = 80;
    inputBuf = 0; wallBounceT = 0; wallBounceWho = null; hitstop = 0; acc = 0;
    clearFx();
  }

  function beginLevel(fresh) {
    if (fresh) levelStartScore = score;
    lp = levelParams(level); vdef = VILLAINS[(level - 1) % VILLAINS.length];
    newBest = false;
    resetFighters();
    setState(ST.INTRO);
  }
  function startGame() {
    level = 1; score = 0; endless = false;
    player.maxHp = PLAYER_HP; player.hp = PLAYER_HP;
    beginLevel(true);
  }
  function retryLevel() { score = levelStartScore; player.hp = player.maxHp; beginLevel(false); }
  function nextLevel() {
    if (state !== ST.CLEAR && state !== ST.VICTORY) return;
    level++;
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * HEAL);
    beginLevel(true);
  }
  function continueEndless() { if (state !== ST.VICTORY) return; endless = true; nextLevel(); }

  function onKO(loser) {
    if (state !== ST.FIGHT) return;
    (loser === villain ? player : villain).win = true;
    setState(ST.KO);
    sfx(5); shakeMag = 18; ring(loser.x, loser.y - 50, 70); ring(loser.x, loser.y - 50, 40);
  }
  function resolveKO() {
    if (state !== ST.KO) return;
    if (villain.dead) {
      lastBonus = 500 * level + Math.round((player.hp / player.maxHp) * 1000);
      score += lastBonus; saveBest(); sfx(6);
      setState(level === FINAL_LEVEL && !endless ? ST.VICTORY : ST.CLEAR);
    } else { saveBest(); sfx(7); setState(ST.OVER); }
  }

  function pause() {
    if (state !== ST.FIGHT && state !== ST.INTRO && state !== ST.KO && state !== ST.CLEAR) return;
    pausedFrom = state; pausedT = stateT; inputBuf = 0;
    setState(ST.PAUSED);
  }
  function resume() {
    if (state !== ST.PAUSED || document.hidden) return;
    const s = pausedFrom || ST.FIGHT, t = pausedT;
    pausedFrom = null;
    setState(s); stateT = t; inputBuf = 0;
  }
  function togglePause() { if (state === ST.PAUSED) resume(); else pause(); }

  function setState(s) {
    if (state === s) return;
    state = s; stateT = 0;
    renderOverlay();
    bPause.classList.toggle('on', s === ST.PAUSED);
    bPause.setAttribute('aria-label', s === ST.PAUSED ? 'Resume (P)' : 'Pause (P)');
    sendState();
  }
  function updateStateTimers() {
    if (state === ST.INTRO && stateT >= 1.5) setState(ST.FIGHT);
    else if (state === ST.KO && stateT >= 1.6) resolveKO();
    else if (state === ST.CLEAR && stateT >= 3.5) nextLevel();
  }

  /* ================= COMBAT ================= */
  function pickMove() {
    let m = (Math.random() * 5) | 0;
    if (m === lastM1 && m === lastM2) m = (m + 1 + ((Math.random() * 4) | 0)) % 5;
    lastM2 = lastM1; lastM1 = m;
    return m;
  }
  function tapRate() { let c = 0; for (let i = 0; i < 8; i++) if (gameClock - tapTimes[i] < 1) c++; return c; }
  function tap() {
    if (state !== ST.FIGHT) return;
    tapTimes[tapIdx] = gameClock; tapIdx = (tapIdx + 1) & 7;
    inputBuf = 0.12; // 120 ms buffer
  }
  function toIdle(f) { f.st = 'idle'; f.t = 0; f.move = null; f.ph = 0; f.trailN = 0; }
  function startAttack(f, idx) {
    const m = MOVES[idx];
    f.st = 'atk'; f.move = m; f.ph = 0; f.mt = 0; f.t = 0; f.curSeg = -1; f.segHit = false; f.feint = 0; f.trailN = 0;
    f.windT = m.wind * (f.isPlayer ? 1 : lp.wind);
    f.vx *= 0.3;
  }
  function updateAttack(f, o, dt) {
    const m = f.move; f.mt += dt;
    if (f.ph === 0) {
      if (f.mt >= f.windT) {
        f.ph = 1; f.mt = 0; f.curSeg = -1; f.vx = f.face * m.lunge;
        if (m.ljy) { f.vy = m.ljy; f.y -= 1; }
        sfx(2);
      }
    } else if (f.ph === 1) {
      if (m.slam) {
        if (f.mt > 0.1 && f.y >= A.floor - 0.5) { slamImpact(f, o, m); f.ph = 2; f.mt = 0; }
        else if (f.mt > 1.6) { f.ph = 2; f.mt = 0; }
      } else {
        const per = m.act / m.hits, seg = Math.min(m.hits - 1, (f.mt / per) | 0);
        if (seg !== f.curSeg) { f.curSeg = seg; f.segHit = false; }
        if (!f.segHit && f.mt >= per * seg + per * 0.15 && tryHit(f, o, m, seg === m.hits - 1)) f.segHit = true;
        if (f.mt >= m.act) { f.ph = 2; f.mt = 0; }
      }
    } else {
      const grounded = f.y >= A.floor - 0.5;
      if ((grounded && f.mt >= m.rec * (f.isPlayer ? 1 : lp.rec)) || f.mt > 2) toIdle(f);
    }
  }
  function slamImpact(f, o, m) {
    ring(f.x, A.floor - 4, m.reach); dust(f.x, 10); shakeMag = Math.min(18, shakeMag + 8); sfx(3);
    if (state !== ST.FIGHT) return;
    if (Math.abs(o.x - f.x) <= m.reach && o.y >= A.floor - 45 && o.inv <= 0 && o.st !== 'down' && o.st !== 'dodge' && !(o.st === 'air' && o.juggle >= 3)) {
      applyHit(f, o, m, true, o.x >= f.x ? 1 : -1);
    }
  }
  function tryHit(a, d, m, last) {
    if (state !== ST.FIGHT) return false;
    if (d.inv > 0 || d.st === 'down' || d.st === 'dodge') return false;
    if (d.st === 'air' && d.juggle >= 3) return false;
    const dx = d.x - a.x, ad = Math.abs(dx);
    if (ad > 10 && (dx > 0 ? 1 : -1) !== a.face) return false;
    if (ad > m.reach + 14 || Math.abs(d.y - a.y) > 80) return false;
    applyHit(a, d, m, last, a.face);
    return true;
  }
  function applyHit(a, d, m, heavy, dir) {
    const dmg = m.dmg * a.dmgMul * (heavy && m.hits > 1 ? 1.5 : 1);
    d.hp -= dmg; if (d.hp < 0 || !(d.hp === d.hp)) d.hp = 0;
    if (heavy) {
      d.st = 'air'; d.t = 0; d.vx = dir * m.kx * (0.9 + Math.random() * 0.2); d.vy = m.ky * (0.9 + Math.random() * 0.2);
      d.av = dir * m.spin * (0.7 + Math.random() * 0.6); d.bounces = 0; d.juggle++;
      if (d.y > A.floor - 2) d.y = A.floor - 2;
    } else { d.st = 'stun'; d.t = 0; d.stunT = 0.24; d.vx = dir * 80; }
    d.move = null; d.ph = 0; d.feint = 0; d.squash = 0.7; d.flash = 0.1; d.trailN = 0;
    a.squash = 0.86;
    if (m.id === 'drop') a.vx = -a.face * 150;
    hitstop = Math.max(hitstop, 0.035 + Math.min(0.02, dmg * 0.0009)); // 35-55 ms
    shakeMag = Math.min(18, shakeMag + 3 + dmg * 0.3);
    const cx = d.x - dir * 8, cy = d.y - 52;
    burst(cx, cy, dir > 0 ? 0 : Math.PI, 11, 520, 0, 0, 1.4);
    ring(cx, cy, 30);
    dmgNum(cx, cy - 22, dmg, a.isPlayer);
    sfx(m.sfx);
    if (a.isPlayer) score += Math.round(dmg * 10);
    if (d.hp <= 0 && !d.dead) {
      d.dead = true; d.st = 'air'; d.juggle = 9;
      d.vx = dir * Math.max(Math.abs(d.vx), 700); d.vy = Math.min(d.vy, -560); d.av = dir * 16;
      onKO(d);
    }
  }
  function wallHit(f, side) {
    const x = side < 0 ? A.l - 10 : A.r + 10;
    burst(x, f.y - 50, side < 0 ? 0 : Math.PI, 12, 460, 1, 2, 1.9);
    ring(x, f.y - 50, 26);
    shakeMag = Math.min(18, shakeMag + 7); sfx(8);
    f.squash = 0.65;
    if (f.st === 'air') { wallBounceT = 0.45; wallBounceWho = f; }
  }
  function physics(f, dt) {
    const flying = f.st === 'air' || f.st === 'dodge';
    if (f.y < A.floor - 0.01 || f.vy < 0) f.vy += G * dt;
    if (f.vy > 1600) f.vy = 1600;
    if (f.vx > 1800) f.vx = 1800; else if (f.vx < -1800) f.vx = -1800;
    f.x += f.vx * dt; f.y += f.vy * dt;
    if (flying) f.rot += f.av * dt;
    // elastic walls
    if (f.x < A.l) { f.x = A.l; if (flying && f.vx < -80) { f.vx = -f.vx * 0.72; f.av = -f.av * 0.8; f.bounces++; wallHit(f, -1); } else if (f.vx < 0) f.vx = 0; }
    else if (f.x > A.r) { f.x = A.r; if (flying && f.vx > 80) { f.vx = -f.vx * 0.72; f.av = -f.av * 0.8; f.bounces++; wallHit(f, 1); } else if (f.vx > 0) f.vx = 0; }
    // ceiling deflection
    if (f.y - 92 < A.ceil) {
      f.y = A.ceil + 92;
      if (f.vy < 0) { f.vy = -f.vy * 0.45; if (flying) { burst(f.x, A.ceil, Math.PI / 2, 6, 300, 0, 0, 1.2); shakeMag = Math.min(18, shakeMag + 4); } }
    }
    // floor with restitution + friction
    if (f.y >= A.floor) {
      f.y = A.floor;
      if (f.vy > 0) {
        if (f.st === 'air') {
          if (f.vy > 300 && f.bounces < 2) {
            f.vy = -f.vy * 0.42; f.vx *= 0.6; f.av *= 0.6; f.bounces++;
            dust(f.x, 8); shakeMag = Math.min(18, shakeMag + 5); sfx(3); f.squash = 0.7;
          } else {
            f.vy = 0; f.st = 'down'; f.t = 0; f.rot = Math.atan2(Math.sin(f.rot), Math.cos(f.rot)); dust(f.x, 5);
          }
        } else if (f.st === 'dodge') {
          f.vy = 0; toIdle(f); f.inv = Math.max(f.inv, 0.12); f.rot = Math.atan2(Math.sin(f.rot), Math.cos(f.rot)); dust(f.x, 4);
        } else { if (f.vy > 250) dust(f.x, 3); f.vy = 0; }
      }
      if (f.st === 'down') f.vx *= 0.82;
      else if (f.st === 'air') f.vx *= 0.9;
      else if (f.st !== 'idle') f.vx *= 0.86;
    }
    if (f.st === 'air' && f.t > 3.5) { f.y = A.floor; f.vy = 0; f.st = 'down'; f.t = 0; }
    if (!(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.vx) && Number.isFinite(f.vy) && Number.isFinite(f.rot) && Number.isFinite(f.av))) {
      f.x = (A.l + A.r) / 2; f.y = A.floor; f.vx = f.vy = f.av = f.rot = 0; toIdle(f); nanFixes++;
    }
  }
  function separate() {
    const a = player, b = villain;
    if (a.st === 'air' || b.st === 'air' || a.st === 'dodge' || b.st === 'dodge' || a.st === 'down' || b.st === 'down') return;
    if (a.y < A.floor - 30 || b.y < A.floor - 30) return;
    const dx = b.x - a.x, ad = Math.abs(dx);
    if (ad < 28) { const push = (28 - ad) * 0.5, s = dx >= 0 ? 1 : -1; a.x -= s * push; b.x += s * push; clampX(a); clampX(b); }
  }

  /* ================= CONTROLLERS ================= */
  function playerCtrl(f, o) {
    if (f.st !== 'idle') return;
    f.face = o.x >= f.x ? 1 : -1;
    if (inputBuf > 0 && f.y >= A.floor - 0.5) { inputBuf = 0; startAttack(f, pickMove()); return; }
    const ad = Math.abs(o.x - f.x);
    let want = 0;
    if (o.st === 'down' || o.st === 'air') { if (ad > 120) want = f.face * PLAYER_SPD * 0.8; }
    else if (ad > 72) want = f.face * PLAYER_SPD;
    else if (ad < 30) want = -f.face * 120;
    f.vx += (want - f.vx) * 0.25;
  }
  function aiMove(ad) {
    const w = vdef.pref;
    // distance gating: [punch, round, drop, slam, tornado]
    const g0 = ad < 75 ? 1 : 0, g1 = ad < 105 ? 1 : 0, g2 = ad > 50 ? 1 : 0.2, g3 = ad < 130 ? 1 : 0.3, g4 = ad < 90 ? 1 : 0;
    const a0 = w[0] * g0, a1 = w[1] * g1, a2 = w[2] * g2, a3 = w[3] * g3, a4 = w[4] * g4;
    let r = Math.random() * (a0 + a1 + a2 + a3 + a4);
    if ((r -= a0) < 0) return 0; if ((r -= a1) < 0) return 1; if ((r -= a2) < 0) return 2; if ((r -= a3) < 0) return 3; return 4;
  }
  function dodgeLeap(v, over) {
    v.st = 'dodge'; v.t = 0; v.move = null; v.feint = 0;
    const nearWall = (v.face < 0 && v.x > A.r - 60) || (v.face > 0 && v.x < A.l + 60);
    if (over || nearWall) { v.vx = v.face * 430; v.vy = -720; } else { v.vx = -v.face * 380; v.vy = -470; }
    v.y -= 1; v.av = v.face * (over ? 13 : -11); sfx(4);
  }
  function villainCtrl(v, p, dt) {
    ai.think -= dt; ai.react -= dt;
    if (v.st !== 'idle' || v.y < A.floor - 0.5) return;
    v.face = p.x >= v.x ? 1 : -1;
    const ad = Math.abs(p.x - v.x);
    if (v.feint > 0) {
      v.feint -= dt; v.vx *= 0.8;
      if (v.feint <= 0) { if (Math.random() < 0.6 && ad < 115) startAttack(v, aiMove(ad)); else v.vx = -v.face * 260; }
      return;
    }
    if (ai.react <= 0) {
      ai.react = lp.react * (0.7 + Math.random() * 0.6);
      const mash = tapRate() >= 4;
      if (p.st === 'atk' && p.ph === 0 && ad < 160 && Math.random() < lp.dodge * (mash ? 1.7 : 1)) { dodgeLeap(v, Math.random() < 0.45); return; }
      if (p.st === 'atk' && p.ph === 2 && ad < 115 && Math.random() < lp.aggro * (mash ? 1.2 : 0.8)) { startAttack(v, ad < 70 ? 0 : 1); return; }
      if (p.st === 'air' && !p.dead && p.juggle < 2 && ad < 240 && Math.random() < lp.intercept) { startAttack(v, Math.random() < 0.5 ? 2 : 4); return; }
      if (wallBounceT > 0 && wallBounceWho === p && ad < 320 && Math.random() < lp.aggro) { wallBounceT = 0; startAttack(v, 2); return; }
    }
    if (ai.think <= 0) {
      ai.think = lp.react * (1 + Math.random() * 1.2) + 0.12;
      if (p.st === 'down' || p.st === 'air' || p.inv > 0) ai.goal = 100;
      else if (ad > 170) {
        if (ad < 300 && Math.random() < lp.aggro * 0.45) { startAttack(v, 2); return; }
        ai.goal = 75;
      } else if (ad <= 115) {
        if (Math.random() < lp.feint) { v.feint = 0.2; sfx(2); return; }
        if (Math.random() < lp.aggro) { startAttack(v, aiMove(ad)); return; }
        ai.goal = Math.random() < 0.5 ? 135 : 80;
      } else ai.goal = 80;
    }
    const err = ad - ai.goal;
    let want = 0;
    if (Math.abs(err) > 10) want = (err > 0 ? v.face : -v.face) * lp.spd * (Math.abs(err) > 60 ? 1 : 0.6);
    v.vx += (want - v.vx) * 0.2;
  }

  /* ================= SIMULATION ================= */
  function blendPose(f, r) { const p = f.pose, T = f.tgt; for (let i = 0; i < 10; i++) p[i] += (T[i] - p[i]) * r; }
  function poseTarget(f) {
    const T = f.tgt; let src = PO.idle, rate = 0.22;
    switch (f.st) {
      case 'atk': {
        const m = f.move;
        if (f.ph === 0) { src = m.pw; rate = 0.4; }
        else if (f.ph === 1) { src = m.pa; rate = 0.55; }
        else { src = m.slam && f.y >= A.floor - 1 ? PO.sL : m.pa; rate = 0.15; }
        break;
      }
      case 'air': case 'stun': src = PO.hurt; rate = 0.28; break;
      case 'down': src = PO.down; rate = 0.2; break;
      case 'dodge': src = PO.dodge; rate = 0.3; break;
      default:
        if (f.feint > 0) { src = PO.pW; rate = 0.45; break; }
        if (f.win) { src = PO.win; break; }
        if (Math.abs(f.vx) > 40) {
          f.walkPh += Math.abs(f.vx) * DT * 0.06;
          const s = Math.sin(f.walkPh) * 0.5 + 0.5;
          for (let i = 0; i < 10; i++) T[i] = PO.walkA[i] * s + PO.walkB[i] * (1 - s);
          blendPose(f, 0.3); return;
        }
    }
    for (let i = 0; i < 10; i++) T[i] = src[i];
    blendPose(f, rate);
  }
  function tick(f, o, dt) {
    f.t += dt;
    if (f.inv > 0) f.inv -= dt;
    if (f.flash > 0) f.flash -= dt;
    if (f.feint > 0 && f.st !== 'idle') f.feint = 0;
    if (f.squash < 1) { f.squash += (1 - f.squash) * 0.18; if (f.squash > 0.995) f.squash = 1; }
    switch (f.st) {
      case 'atk': updateAttack(f, o, dt); break;
      case 'stun': if (f.t >= f.stunT) toIdle(f); break;
      case 'down': if (!f.dead && f.t >= 0.34) { toIdle(f); f.inv = 0.18; f.juggle = 0; } break; // 180 ms wake-up immunity
      case 'idle': if (state !== ST.FIGHT) f.vx *= 0.8; break;
    }
    physics(f, dt);
    if (f.st === 'air' || f.st === 'dodge') f.lie *= 0.8;
    else {
      const down = f.st === 'down';
      f.rot += ((down ? -f.face * 1.5708 : 0) - f.rot) * 0.25;
      f.lie += ((down ? 1 : 0) - f.lie) * 0.25;
    }
    if (f.st === 'atk' && f.ph === 1 && f.move.id === 'tornado') f.spinPh += dt * 28;
  }
  function simStep(dt) {
    gameClock += dt;
    if (state === ST.FIGHT) {
      if (inputBuf > 0) inputBuf -= dt;
      if (wallBounceT > 0) wallBounceT -= dt;
      playerCtrl(player, villain);
      villainCtrl(villain, player, dt);
    } else if (state === ST.INTRO || state === ST.TITLE) {
      player.face = villain.x >= player.x ? 1 : -1; villain.face = -player.face;
    }
    tick(player, villain, dt);
    tick(villain, player, dt);
    separate();
    poseTarget(player); poseTarget(villain);
    updFx(dt);
  }
  function advance(rdt) {
    if (state === ST.PAUSED) return;
    stateT += rdt;
    updateStateTimers();
    if (state === ST.PAUSED) return;
    if (hitstop > 0) { hitstop -= rdt; return; }
    acc += rdt * (state === ST.KO ? 0.22 : 1);
    let n = 0;
    while (acc >= DT && n < 5) { simStep(DT); acc -= DT; n++; }
    if (n >= 5) acc = 0;
  }

  /* ================= RENDER ================= */
  function drawBg() {
    bgDirty = false;
    if (bgc.width !== cv.width || bgc.height !== cv.height) { bgc.width = cv.width; bgc.height = cv.height; }
    const k = dpr * scale, cx = (A.l + A.r) / 2;
    bgx.setTransform(1, 0, 0, 1, 0, 0);
    bgx.fillStyle = P.bg; bgx.fillRect(0, 0, bgc.width, bgc.height);
    bgx.setTransform(k, 0, 0, k, 0, 0);
    bgx.globalAlpha = P.bgA; bgx.fillStyle = P.bgAccent;
    bgx.beginPath(); bgx.arc(cx, A.floor - 30, Math.min(190, (A.r - A.l) * 0.36), 0, 6.2832); bgx.fill();
    for (let i = -6; i < 12; i++) {
      const x = cx + i * 90;
      bgx.beginPath(); bgx.moveTo(x, A.ceil); bgx.lineTo(x + 26, A.ceil); bgx.lineTo(x - 90, A.floor); bgx.lineTo(x - 116, A.floor); bgx.closePath();
      bgx.globalAlpha = P.bgA * 0.35; bgx.fill();
    }
    bgx.globalAlpha = 1;
    bgx.fillStyle = P.floor; bgx.fillRect(0, A.floor, W, WORLD_H - A.floor + 20);
    bgx.fillStyle = P.accent; bgx.fillRect(0, A.floor, W, 2.5);
    bgx.globalAlpha = 0.25; bgx.strokeStyle = P.text; bgx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) { bgx.beginPath(); bgx.moveTo(cx + i * 40, A.floor + 3); bgx.lineTo(cx + i * 70, WORLD_H + 10); bgx.stroke(); }
    bgx.globalAlpha = 0.35; bgx.lineWidth = 3; bgx.strokeStyle = P.accent;
    bgx.beginPath(); bgx.moveTo(A.l - 12, A.ceil); bgx.lineTo(A.l - 12, A.floor); bgx.moveTo(A.r + 12, A.ceil); bgx.lineTo(A.r + 12, A.floor); bgx.stroke();
    bgx.globalAlpha = P.bgA < 0.5 ? 0.06 : 0.5; bgx.fillStyle = P.bg === '#11100e' || P.bgA < 0.5 ? P.text : P.bgAccent;
    bgx.font = '900 64px system-ui,sans-serif'; bgx.textAlign = 'center'; bgx.textBaseline = 'middle';
    if (P.bgA < 0.5 || themeKey === 'hemvij') bgx.globalAlpha = 0.05;
    bgx.fillText('SAI', cx, A.floor - 30);
    bgx.globalAlpha = 1;
  }
  function colOf(i) {
    switch (i) { case 0: return P.spark; case 1: return P.accent; case 2: return P.text; case 3: return P.villain; default: return P.player; }
  }

  let jx = 0, jy = 0;
  function seg(x, y, a, len) { jx = x + Math.sin(a) * len; jy = y + Math.cos(a) * len; }
  const AUR = 28, auC = new Float32Array(AUR), auS = new Float32Array(AUR);
  for (let i = 0; i < AUR; i++) { auC[i] = Math.cos((i / AUR) * 6.2832); auS[i] = Math.sin((i / AUR) * 6.2832); }

  function drawFighter(f, col, isV) {
    const p = f.pose, acs = isV ? vdef.acc : null, gc = gameClock;
    const bob = f.st === 'idle' && f.feint <= 0 ? Math.sin(gc * 5 + (isV ? 1.3 : 0)) * 1.2 : 0;
    const hipY = f.y - (46 - p[1] + bob) * (1 - f.lie) - 7 * f.lie;
    let sx = 1, sy = 1;
    if (f.squash < 0.999) { sy = f.squash; sx = 1 + (1 - f.squash) * 0.7; }
    let spin = 1;
    if (f.st === 'atk' && f.ph === 1 && f.move.id === 'tornado') { spin = Math.cos(f.spinPh); if (spin > -0.22 && spin < 0.22) spin = spin < 0 ? -0.22 : 0.22; }
    // shadow
    const air = Math.max(0, A.floor - f.y);
    ctx.globalAlpha = Math.max(0.05, 0.22 - air * 0.0008); ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(f.x, A.floor + 2, Math.max(8, 24 - air * 0.05), 4, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(f.x, hipY); ctx.rotate(f.rot); ctx.scale(sx * f.face * spin, sy);
    const lean = p[0], sl = Math.sin(lean), cl = Math.cos(lean);
    const nkx = sl * 34, nky = -cl * 34, hx = nkx + sl * 12, hy = nky - cl * 12, shx = nkx * 0.86, shy = nky * 0.86;
    const ink = f.flash > 0 ? P.spark : col, wv = Math.sin(gc * 7 + (isV ? 0 : 2));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (acs && acs.aura) {
      ctx.globalAlpha = 0.16 + 0.08 * Math.sin(gc * 9); ctx.fillStyle = P.accent; ctx.beginPath();
      for (let i = 0; i < AUR; i++) { const r = (i & 1) ? 36 : 52 + 6 * Math.sin(gc * 12 + i); ctx.lineTo(auC[i] * r * 0.85, -22 + auS[i] * r); }
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (acs && acs.cape) {
      ctx.fillStyle = P.accent; ctx.globalAlpha = 0.9; ctx.beginPath();
      ctx.moveTo(shx + 3, shy); ctx.lineTo(shx - 4, shy - 1);
      ctx.quadraticCurveTo(-22 + wv * 4, -8, -32 + wv * 6, 14); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    // back limbs
    ctx.globalAlpha = 0.68; ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.beginPath();
    seg(0, 0, p[8], 23); ctx.moveTo(0, 0); ctx.lineTo(jx, jy); seg(jx, jy, p[9], 23); ctx.lineTo(jx, jy);
    seg(shx, shy, p[4], 19); ctx.moveTo(shx, shy); ctx.lineTo(jx, jy); seg(jx, jy, p[5], 19); ctx.lineTo(jx, jy);
    const bhx = jx, bhy = jy;
    ctx.stroke(); ctx.globalAlpha = 1;
    // torso + front limbs
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(nkx, nky);
    seg(0, 0, p[6], 23); ctx.moveTo(0, 0); ctx.lineTo(jx, jy); seg(jx, jy, p[7], 23); ctx.lineTo(jx, jy);
    const ffx = jx, ffy = jy;
    seg(shx, shy, p[2], 19); ctx.moveTo(shx, shy); ctx.lineTo(jx, jy); seg(jx, jy, p[3], 19); ctx.lineTo(jx, jy);
    const fhx = jx, fhy = jy;
    ctx.stroke();
    // head + eye
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(hx, hy, 9.5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = P.bg; ctx.beginPath(); ctx.arc(hx + 4.5, hy - 1.5, 1.8, 0, 6.2832); ctx.fill();
    if (acs) {
      if (acs.horns) {
        ctx.fillStyle = ink; ctx.beginPath();
        ctx.moveTo(hx - 7, hy - 5); ctx.lineTo(hx - 15, hy - 24); ctx.lineTo(hx - 1, hy - 9); ctx.closePath();
        ctx.moveTo(hx + 3, hy - 9); ctx.lineTo(hx + 13, hy - 24); ctx.lineTo(hx + 8, hy - 4); ctx.closePath(); ctx.fill();
      }
      if (acs.band) {
        ctx.strokeStyle = P.accent; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(hx - 9.5, hy - 3); ctx.lineTo(hx + 9.5, hy - 3);
        ctx.moveTo(hx - 9, hy - 3); ctx.quadraticCurveTo(hx - 18, hy - 4 + wv * 3, hx - 27, hy + 2 + wv * 5);
        ctx.moveTo(hx - 9, hy - 2); ctx.quadraticCurveTo(hx - 17, hy + 2 - wv * 3, hx - 24, hy + 10 - wv * 4); ctx.stroke();
      }
      if (acs.scarf) {
        ctx.strokeStyle = P.accent; ctx.lineWidth = 4; ctx.beginPath();
        ctx.moveTo(nkx, nky + 2); ctx.quadraticCurveTo(nkx - 18, nky - 2 + wv * 4, nkx - 40, nky + 4 + wv * 7);
        ctx.moveTo(nkx, nky + 4); ctx.quadraticCurveTo(nkx - 16, nky + 9 - wv * 4, nkx - 35, nky + 19 - wv * 6); ctx.stroke();
      }
      if (acs.fists) {
        ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(fhx, fhy, 7.5, 0, 6.2832); ctx.moveTo(bhx + 7, bhy); ctx.arc(bhx, bhy, 7, 0, 6.2832); ctx.fill();
      }
    }
    // swing smear
    if (f.st === 'atk' && f.ph === 1) {
      const tx = f.move.tip === 0 ? fhx : ffx, ty = f.move.tip === 0 ? fhy : ffy, tr = f.trail;
      for (let i = 10; i >= 2; i -= 2) { tr[i] = tr[i - 2]; tr[i + 1] = tr[i - 1]; }
      tr[0] = tx; tr[1] = ty; if (f.trailN < 6) f.trailN++;
      if (f.trailN > 1) {
        ctx.globalAlpha = 0.32; ctx.strokeStyle = isV ? P.spark : P.accent; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(tr[0], tr[1]);
        for (let i = 1; i < f.trailN; i++) ctx.lineTo(tr[i * 2], tr[i * 2 + 1]);
        ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  function render(rdt) {
    if (bgDirty) drawBg();
    if (state !== ST.PAUSED) {
      shakeMag *= Math.exp(-rdt * 9); if (shakeMag < 0.05) shakeMag = 0;
      shakeX = (Math.random() * 2 - 1) * shakeMag; shakeY = (Math.random() * 2 - 1) * shakeMag * 0.7;
    }
    const k = dpr * scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (shakeMag > 0) { ctx.fillStyle = P.bg; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.drawImage(bgc, shakeX * k, shakeY * k);
    ctx.setTransform(k, 0, 0, k, shakeX * k, shakeY * k);
    for (let i = 0; i < RN; i++) {
      if (rl[i] <= 0) continue;
      const a = rl[i] / rm[i];
      ctx.globalAlpha = a; ctx.strokeStyle = P.spark; ctx.lineWidth = 4 * a + 0.5;
      ctx.beginPath(); ctx.arc(rx[i], ry[i], rr[i] * (1.15 - a * 0.85), 0, 6.2832); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawFighter(villain, P.villain, true);
    drawFighter(player, P.player, false);
    ctx.lineCap = 'round';
    for (let i = 0; i < PN; i++) {
      if (pl[i] <= 0) continue;
      const a = pl[i] / pm[i], c = colOf(pc[i]);
      if (pt[i] === 1) { ctx.globalAlpha = a * 0.45; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px[i], py[i], ps[i] * (2 - a), 0, 6.2832); ctx.fill(); }
      else { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = ps[i]; ctx.beginPath(); ctx.moveTo(px[i], py[i]); ctx.lineTo(px[i] - pvx[i] * 0.025, py[i] - pvy[i] * 0.025); ctx.stroke(); }
    }
    ctx.font = '900 19px system-ui,-apple-system,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = P.bg;
    for (let i = 0; i < NN; i++) {
      if (nl[i] <= 0) continue;
      ctx.globalAlpha = Math.min(1, nl[i] * 2.5); ctx.fillStyle = colOf(nc[i]);
      ctx.strokeText(ntxt[i], nx[i], ny[i]); ctx.fillText(ntxt[i], nx[i], ny[i]);
    }
    ctx.globalAlpha = 1;
  }

  /* ================= HUD + OVERLAYS ================= */
  const hudC = { php: -1, vhp: -1, lvl: '', score: -1, best: -1, vname: '' };
  function updateHud() {
    const php = Math.round((player.hp / player.maxHp) * 200) || 0;
    if (php !== hudC.php) { hudC.php = php; elPHp.style.transform = 'scaleX(' + php / 200 + ')'; }
    const vhp = Math.round((villain.hp / villain.maxHp) * 200) || 0;
    if (vhp !== hudC.vhp) { hudC.vhp = vhp; elVHp.style.transform = 'scaleX(' + vhp / 200 + ')'; }
    const lv = endless && level > FINAL_LEVEL ? 'LV ' + level + ' ∞' : 'LV ' + level;
    if (lv !== hudC.lvl) { hudC.lvl = lv; elLvl.textContent = lv; }
    if (score !== hudC.score) { hudC.score = score; elScore.textContent = String(score); }
    const b = Math.max(best, score);
    if (b !== hudC.best) { hudC.best = b; elBest.textContent = 'BEST ' + b; }
    if (vdef.name !== hudC.vname) { hudC.vname = vdef.name; elVName.textContent = vdef.name; }
  }
  let overlayLockUntil = 0;
  function showOverlay(title, sub, buttons, banner) {
    ovT.textContent = title; ovS.textContent = sub || ''; ovS.hidden = !sub;
    ovB.textContent = '';
    if (buttons) for (let i = 0; i < buttons.length; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = buttons[i][0]; b.setAttribute('data-act', buttons[i][1]);
      if (buttons[i][2]) b.className = buttons[i][2];
      ovB.appendChild(b);
    }
    ov.className = banner ? 'show banner' : 'show';
    ov.setAttribute('aria-hidden', 'false');
    overlayLockUntil = performance.now() + 300; // swallow taps that spill over from the fight
  }
  function hideOverlay() { ov.className = ''; ov.setAttribute('aria-hidden', 'true'); ovB.textContent = ''; }
  function renderOverlay() {
    switch (state) {
      case ST.TITLE: showOverlay('SAI Stick Brawl', 'Tap, click or press Space to attack. Five random moves, no blocking, 10 villains. Best: ' + best, [['Fight!', 'start']]); break;
      case ST.INTRO: showOverlay('Level ' + level, (endless && level > FINAL_LEVEL ? 'Endless · ' : '') + 'vs ' + vdef.name, null, true); break;
      case ST.FIGHT: hideOverlay(); break;
      case ST.KO: showOverlay('K.O.!', '', null, true); break;
      case ST.CLEAR: showOverlay('Level ' + level + ' cleared!', '+' + lastBonus + ' bonus · +45% HP · Next: ' + VILLAINS[level % VILLAINS.length].name, [['Next Level', 'next']]); break;
      case ST.PAUSED: showOverlay('Paused', 'Level ' + level + ' · Score ' + score, [['Resume', 'resume'], ['Restart', 'restart', 'alt']]); break;
      case ST.OVER: showOverlay('Game Over', 'Level ' + level + ' · Score ' + score + (newBest ? ' · New best!' : ' · Best ' + best), [['Retry Level', 'retry'], ['Restart', 'restart', 'alt']]); break;
      case ST.VICTORY: showOverlay('Victory!', 'All 10 villains defeated. Score ' + score + (newBest ? ' · New best!' : ''), [['Continue Endless Brawl (Level 11+)', 'endless'], ['Restart from Level 1', 'restart', 'alt']]); break;
    }
  }
  function doAction(a) {
    switch (a) {
      case 'start': if (state === ST.TITLE) startGame(); break;
      case 'restart': if (state === ST.OVER || state === ST.VICTORY || state === ST.PAUSED) startGame(); break;
      case 'retry': if (state === ST.OVER) retryLevel(); break;
      case 'next': if (state === ST.CLEAR) nextLevel(); break;
      case 'endless': continueEndless(); break;
      case 'resume': resume(); break;
    }
  }
  function primaryAction() {
    if (performance.now() < overlayLockUntil) return;
    const b = ovB.firstElementChild;
    if (b && ov.className === 'show') doAction(b.getAttribute('data-act'));
  }
  function focusGame() { try { cv.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }

  /* ================= INPUT ================= */
  cv.addEventListener('pointerdown', (e) => {
    unlockAudio(); focusGame();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (state === ST.FIGHT) { e.preventDefault(); tap(); }
  });
  ov.addEventListener('pointerdown', () => { unlockAudio(); });
  ovB.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!b || performance.now() < overlayLockUntil) return;
    unlockAudio(); doAction(b.getAttribute('data-act')); focusGame();
  });
  bPause.addEventListener('click', () => { unlockAudio(); togglePause(); focusGame(); });
  bMute.addEventListener('click', () => { unlockAudio(); setMuted(!muted); focusGame(); });
  bFs.addEventListener('click', () => { unlockAudio(); toggleFs(); });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  const NAV_KEYS = { ' ': 1, Spacebar: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, PageUp: 1, PageDown: 1, Home: 1, End: 1 };
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (NAV_KEYS[k] || e.code === 'Space') e.preventDefault(); // never scroll the host page
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    unlockAudio();
    if (k === ' ' || k === 'Spacebar' || e.code === 'Space') { if (e.repeat) return; if (state === ST.FIGHT) tap(); else primaryAction(); return; }
    if (k === 'Enter') { if (state !== ST.FIGHT) { e.preventDefault(); primaryAction(); } return; }
    switch (k.toLowerCase()) {
      case 'p': case 'escape': togglePause(); break;
      case 'm': setMuted(!muted); break;
      case 'r': if (state === ST.OVER || state === ST.VICTORY) startGame(); break;
      case 'f': toggleFs(); break;
    }
  });
  function fsSupported() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }
  function toggleFs() {
    try {
      const d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) { const x = d.exitFullscreen || d.webkitExitFullscreen; if (x) { const pr = x.call(d); if (pr && pr.catch) pr.catch(() => {}); } }
      else if (fsSupported()) { const el = d.documentElement, r = el.requestFullscreen || el.webkitRequestFullscreen; if (r) { const pr = r.call(el); if (pr && pr.catch) pr.catch(() => {}); } }
    } catch (e) { /* fullscreen not allowed */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', () => { if (state === ST.FIGHT && document.hidden) pause(); });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);

  /* ================= postMessage BRIDGE ================= */
  const FIXED_ORIGINS = new Set(['https://sai.markets', 'https://www.sai.markets', 'https://amdtechlab.com', 'https://www.amdtechlab.com', 'https://game.sai.markets']);
  const SUB_RE = /^https:\/\/[a-z0-9-]+\.sai\.markets$/;
  function isAllowedOrigin(o) { return typeof o === 'string' && (FIXED_ORIGINS.has(o) || SUB_RE.test(o)); }
  const embedded = window.parent !== window;
  let parentOrigin = null;
  if (embedded) {
    try { if (document.referrer) { const o = new URL(document.referrer).origin; if (isAllowedOrigin(o)) parentOrigin = o; } } catch (e) { /* bad referrer */ }
  }
  function post(msg) { if (!embedded || !parentOrigin) return; try { window.parent.postMessage(msg, parentOrigin); } catch (e) { /* ignore */ } }
  function readyMsg() { return { type: 'sai-game:ready', version: VERSION, theme: themeKey }; }
  function sendResize() {
    const w = window.innerWidth || 0, h = window.innerHeight || 0;
    post({ type: 'sai-game:resize', width: w, height: h, aspectRatio: h ? Math.round((w / h) * 10000) / 10000 : 0, recommendedMinHeight: 320 });
  }
  function sendState() { post({ type: 'sai-game:state', state, level, score, bestScore: Math.max(best, score) }); }
  let rzTimer = 0, rzLast = 0;
  function queueResizeMsg() {
    const now = Date.now();
    if (now - rzLast >= 150) { rzLast = now; sendResize(); }
    else if (!rzTimer) rzTimer = setTimeout(() => { rzTimer = 0; rzLast = Date.now(); sendResize(); }, 150 - (now - rzLast));
  }
  window.addEventListener('message', (e) => {
    if (!isAllowedOrigin(e.origin)) return; // silently ignore everyone else
    if (embedded && e.source !== window.parent) return;
    const d = e.data;
    if (!d || typeof d !== 'object' || typeof d.type !== 'string') return;
    switch (d.type) {
      case 'sai-game:hello':
        if (embedded) { parentOrigin = e.origin; post(readyMsg()); sendResize(); sendState(); }
        else if (e.source && e.source.postMessage) { try { e.source.postMessage(readyMsg(), e.origin); } catch (err) { /* ignore */ } }
        break;
      case 'sai-game:pause': pause(); break;
      case 'sai-game:resume': resume(); break;
      case 'sai-game:mute': if (typeof d.muted === 'boolean') setMuted(d.muted); break;
      case 'sai-game:set-theme': if (typeof d.theme === 'string') applyTheme(d.theme); break;
    }
  });

  /* ================= MAIN LOOP ================= */
  let last = 0, ema = 16.7, slowFrames = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    const raw = last ? (ts - last) / 1000 : DT;
    last = ts;
    const rdt = Math.min(Math.max(raw, 0), 0.05);
    const ms = raw * 1000;
    if (ms > 0 && ms < 100) {
      ema += (ms - ema) * 0.05;
      if (ema > 22 && dprCap > 1.25) { if (++slowFrames > 90) { dprCap = 1.25; resize(); } } else slowFrames = 0;
    }
    if (!(DEBUG && T.manual)) advance(rdt);
    render(rdt);
    updateHud();
  }

  /* ================= BOOT ================= */
  let qTheme = null;
  try { qTheme = new URLSearchParams(location.search).get('theme'); } catch (e) { /* ignore */ }
  applyTheme(qTheme);
  setMuted(muted);
  if (!fsSupported()) bFs.hidden = true;
  resize();
  resetFighters();
  renderOverlay();
  post(readyMsg()); sendResize(); sendState();

  const T = { manual: false };
  if (DEBUG) {
    Object.defineProperties(T, Object.getOwnPropertyDescriptors({
      get state() { return state; }, get level() { return level; }, get score() { return score; }, get best() { return best; },
      get theme() { return themeKey; }, get muted() { return muted; }, get endless() { return endless; }, get nanFixes() { return nanFixes; },
      get dprCap() { return dprCap; }, get clock() { return gameClock; }, get parentOrigin() { return parentOrigin; },
      p: player, v: villain, A, MOVES, levelParams, isAllowedOrigin,
      step(n) { for (let i = 0; i < n; i++) advance(DT); },
      tap, doAction, pause, resume,
      setLevel(n) { level = n; player.hp = player.maxHp; beginLevel(true); },
      kill(who) { const f = who === 'p' ? player : villain; if (state !== ST.FIGHT) return; f.hp = 0.0001; f.inv = 0; applyHit(who === 'p' ? villain : player, f, MOVES[0], true, 1); }
    }));
    window.__sai = T;
  }
  requestAnimationFrame(loop);
})();
