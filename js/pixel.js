// Pixel sprites, sound effects and particle effects. Everything is drawn or synthesised in code.
(function () {
  const PAL = {
    k: '#2a111c', r: '#c93032', d: '#84191e', y: '#f6bd24', o: '#e09e3e', c: '#fbeabb', w: '#ffffff',
    g: '#2f7d4f', G: '#1f5c3a', t: '#288a80', T: '#4e7a84', b: '#8a4b2a', B: '#5e2f1c', s: '#b5a6ad', p: '#ff6b81', O: '#f0874a'
  };
  const SPRITES = {
    heart: ['.kk...kk.', 'krrk.krrk', 'krpwkrrrk', 'krprrrrrk', 'krrrrrrdk', '.krrrrdk.', '..krrdk..', '...kdk...', '....k....'],
    gem: ['.kkkkk.', 'ktwwttk', 'kwtttTk', '.kttTk.', '..kTk..', '...k...'],
    gemOff: ['.kkkkk.', 'kssssdk', 'kssssdk', '.kssdk.', '..kdk..', '...k...'],
    star: ['...y...', '...y...', '..yyy..', 'yyywyyy', '..yyy..', '...y...', '...y...'],
    chest: ['..kkkkkkkkkk..', '.kbbbbbbbbbbk.', 'kbyBBBBBBBBybk', 'kbybbbbbbbbybk', 'kkkkkkyykkkkkk', 'kbybbbyybbbybk', 'kbybbbkkbbbybk', 'kbyBBBBBBBBybk', 'kkkkkkkkkkkkkk'],
    chestOpen: ['.kkkkkkkkkkkk.', 'kbBBBBBBBBBBbk', 'kkkkkkkkkkkkkk', '..y.wy.yy.wy..', '.yyyyywyyyyyy.', 'kkkkkkyykkkkkk', 'kbybbbyybbbybk', 'kbyBBBBBBBBybk', 'kkkkkkkkkkkkkk'],
    palm: ['..ggg..ggg..', '.gGGGggGGGg.', 'gG..gGGg..Gg', 'g..gGbbGg..g', '...g.bb.g...', '.....bB.....', '.....bB.....', '......bB....', '......bB....', '.....bbBB...', '..ccccccccc.'],
    mountain: ['......ww......', '.....wwww.....', '....kwwTwk....', '...kTTwTTTk...', '..kTTTTTTTTk..', '.kTTTTTTTTTTk.', 'kTTTTTTTTTTTTk'],
    ship: ['.......k......', '......kcck....', '.....kccccck..', '....kcccccck..', '.......k......', 'kkkkkkkkkkkkkk', '.kbbbbbbbbbbk.', '..kBByBByBBk..', '...kkkkkkkk...'],
    duck: ['.....kkk....', '....kyyyk...', '....kykyOO..', '....kyyykOO.', '.kk..kyyk...', 'kyykkkyyyk..', 'kyyyyyyyyyk.', '.kyyOOOyyyk.', '..kyyyyyyk..', '...kkkkkk...'],
    cross: ['rr.....rr', 'rrr...rrr', '.rrr.rrr.', '..rrrrr..', '...rrr...', '..rrrrr..', '.rrr.rrr.', 'rrr...rrr', 'rr.....rr'],
    flag: ['krrrrr..', 'krrrrrrr', 'krrrrr..', 'k.......', 'k.......', 'k.......', 'kk......'],
    cursor: ['k.........', 'kk........', 'kyk.......', 'kyyk......', 'kyyyk.....', 'kyyyyk....', 'kyyyyyk...', 'kyyyyyyk..', 'kyyykkkk..', 'kyk.kyk...', 'kk...kyk..', 'k.....kk..'],
    clue: ['..kkk..', '.kwwck.', 'kwcccck', 'kccccck', '.kccck.', '..kkkk.', '.....kk']
  };

  function svg(name) {
    const rows = SPRITES[name], w = Math.max(...rows.map(r => r.length)), h = rows.length;
    let out = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const ch = row[x]; let n = 1;
        while (row[x + n] === ch) n++;
        if (PAL[ch]) out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${PAL[ch]}"/>`;
        x += n;
      }
    });
    return `<svg class="px px-${name}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
  }

  /* ---------- sound ---------- */
  let ac = null, musicTimer = null, step = 0;
  const Sound = {
    enabled: true,
    ctx() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state !== 'running') ac.resume().catch(() => {}); return ac; },
    tone(freq, dur = .08, type = 'square', vol = .05, when = 0, slide) {
      const c = this.ctx(); if (!c) return;
      const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
    },
    play(name) {
      if (!this.enabled) return;
      const seq = (notes, gap, dur, type, vol) => notes.forEach((f, i) => this.tone(f, dur, type, vol, i * gap));
      ({
        hover: () => this.tone(880, .03, 'square', .015),
        select: () => seq([523, 784], .05, .07),
        start: () => seq([392, 523, 659, 784, 1046], .08, .12),
        coin: () => seq([988, 1319], .07, .14),
        win: () => seq([523, 659, 784, 1046, 784, 1046], .11, .16, 'square', .06),
        no: () => seq([220, 165], .1, .14, 'sawtooth', .05),
        step: () => this.tone(150, .05, 'triangle', .08),
        type: () => this.tone(1200 + Math.random() * 500, .015, 'square', .012),
        talk: () => this.tone(420 + Math.random() * 260, .05, 'square', .025),
        caller: () => this.tone(210 + Math.random() * 90, .06, 'sawtooth', .02),
        ring: () => { for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1100 : 900, .05, 'square', .03, i * .05); },
        quack: () => this.tone(500, .12, 'sawtooth', .06, 0, 260),
        heart: () => this.tone(110, .12, 'sine', .12, 0, 60),
        wipe: () => this.tone(200, .25, 'triangle', .04, 0, 900)
      }[name] || (() => {}))();
    },
    hold: false,   // true while a video is playing
    music(on) {
      clearInterval(musicTimer); musicTimer = null;
      if (!on) return;
      const lead = [523, 0, 659, 784, 0, 659, 880, 784, 0, 659, 587, 0, 659, 523, 0, 0, 587, 0, 698, 880, 0, 698, 784, 659, 0, 523, 587, 0, 494, 523, 0, 0];
      const bass = [131, 131, 175, 147];
      this.ctx();
      musicTimer = setInterval(() => {
        // until the browser allows audio, schedule nothing (queued notes would all blare at once)
        const c = this.ctx();
        if (!c || c.state !== 'running' || document.hidden || this.hold) return;
        const n = lead[step % lead.length];
        if (n) this.tone(n, .16, 'square', .018);
        if (step % 4 === 0) this.tone(bass[(step >> 3) % bass.length], .28, 'triangle', .06);
        step++;
      }, 180);
    }
  };

  /* ---------- particles ---------- */
  const cv = document.getElementById('fx'), g = cv.getContext('2d');
  let parts = [], running = false;
  function size() { cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener('resize', size); size();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame() {
    g.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter(p => p.life > 0);
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += p.gr; p.life--;
      g.globalAlpha = Math.min(1, p.life / 18); g.fillStyle = p.c;
      const s = p.s; g.fillRect(Math.round(p.x / 3) * 3, Math.round(p.y / 3) * 3, s, s);
    });
    g.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(frame); else running = false;
  }
  const FX = {
    burst(x, y, n = 18, colors = ['#f6bd24', '#fbeabb', '#e23b4e', '#fff'], power = 5) {
      if (reduced) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * power;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, gr: .18, life: 30 + Math.random() * 25, s: 3 + 3 * Math.floor(Math.random() * 3), c: colors[i % colors.length] });
      }
      if (!running) { running = true; requestAnimationFrame(frame); }
    },
    confetti() { for (let i = 0; i < 7; i++) setTimeout(() => this.burst(innerWidth * (.1 + Math.random() * .8), innerHeight * (.15 + Math.random() * .4), 40, ['#f6bd24', '#e23b4e', '#288a80', '#fbeabb'], 8), i * 140); }
  };

  /* ---------- screen wipe: a diagonal wave of pixel blocks ---------- */
  const wc = document.getElementById('wipe'), w = wc.getContext('2d');
  let wiping = false;
  function wipe(swap, color = '#2a111c') {
    if (reduced || document.hidden) { swap(); return; }
    if (wiping) { swap(); return; }
    wiping = true; wc.width = innerWidth; wc.height = innerHeight; wc.style.display = 'block';
    const S = Math.max(40, Math.round(innerWidth / 22)), cols = Math.ceil(wc.width / S), rows = Math.ceil(wc.height / S);
    const D = 330, start = performance.now();
    let swapped = false;
    const doSwap = () => { if (!swapped) { swapped = true; swap(); } };
    const done = () => { doSwap(); wiping = false; wc.style.display = 'none'; };
    function draw(now) {
      if (!wiping) return;
      const t = now - start, out = t > D;
      if (out) doSwap();
      const k = out ? (t - D) / D : t / D;
      w.clearRect(0, 0, wc.width, wc.height); w.fillStyle = color;
      for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
        const delay = (x + y) / (cols + rows) * .5;
        let s = Math.min(1, Math.max(0, (k - delay) * 2));
        if (out) s = 1 - s;
        if (s > 0) { const q = S * s + 1; w.fillRect(x * S + (S - q) / 2, y * S + (S - q) / 2, q, q); }
      }
      if (t < D * 2) requestAnimationFrame(draw); else done();
    }
    requestAnimationFrame(draw);
    setTimeout(() => { if (wiping) done(); }, D * 2 + 400); // never stall if frames are throttled
  }

  // pixel cursor
  (function () {
    const rows = SPRITES.cursor, c = document.createElement('canvas'), k = 2;
    c.width = 10 * k; c.height = rows.length * k;
    const x = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i * k, j * k, k, k); } }));
    document.documentElement.style.setProperty('--cursor', `url(${c.toDataURL()}) 1 1`);
  })();

  window.PX = { svg, Sound, FX, wipe, reduced };
})();
