// Game flow: screens, treasure map, quests, progress.
(function () {
  const D = window.DATA, L = D.levels, { svg, Sound, FX, wipe } = PX;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stage = $('#stage'), modal = $('#modal'), modalBody = $('#modalBody');
  const pad = n => String(n).padStart(2, '0');

  /* ---------- saved progress ---------- */
  const KEY = 'kholoud-quest-v1';
  const fresh = () => ({ cleared: {}, gems: {}, seen: {}, opened: {}, allies: {}, checks: {}, xp: 0, fast: false, sound: true, music: true, tips: true, at: 0 });
  let S = fresh();
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  const gemCount = () => Object.keys(S.gems).length;
  const unlocked = i => S.fast || i === 0 || !!S.cleared[i - 1];
  const allCleared = () => L.every((_, i) => S.cleared[i]);
  const PER_LEVEL = 250;
  const rank = () => Math.floor(S.xp / PER_LEVEL) + 1;
  function addXP(n) {
    const before = rank();
    S.xp += n; save(); hud();
    const bar = $('.xpbar'), tag = document.createElement('span');
    tag.className = 'xp-pop'; tag.textContent = `+${n}`;
    bar.appendChild(tag); setTimeout(() => tag.remove(), 900);
    if (rank() > before) {
      bar.classList.remove('levelup'); void bar.offsetWidth; bar.classList.add('levelup');
      const r = bar.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.bottom, 30);
      setTimeout(() => { Sound.play('win'); toast(`Level up! You are now LV ${rank()}`); }, 120);
    }
  }
  function hud() {
    $('#gemCount').textContent = `${gemCount()}/${L.length}`;
    $('#xpCount').textContent = S.xp;
    $('#lvCount').textContent = rank();
    $('#xpFill').style.width = (S.xp % PER_LEVEL) / PER_LEVEL * 100 + '%';
    $('#soundBtn').setAttribute('aria-pressed', S.sound);
    $('#musicBtn').setAttribute('aria-pressed', S.music);
  }

  function toast(text) {
    const t = $('#toast'); t.textContent = text; t.classList.add('on');
    clearTimeout(t.t); t.t = setTimeout(() => t.classList.remove('on'), 2400);
  }
  function guide(text) {
    const g = $('#guide');
    g.hidden = !S.tips || !text;
    clearTimeout(g.t);
    // on phones and tablets the tip steps aside so it never covers the buttons
    if (text && innerWidth <= 1100) g.t = setTimeout(() => { g.hidden = true; }, 4500);
    if (text) { $('#guideText').textContent = text; g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
  }

  /* ---------- modal ---------- */
  let closers = [];
  function openModal(html, cls = '') {
    closeModal();
    modalBody.innerHTML = html; modal.className = cls; modal.hidden = false;
    $('.modal-x').focus({ preventScroll: true });
  }
  function closeModal() {
    closers.forEach(f => f()); closers = [];
    modal.hidden = true; modalBody.innerHTML = '';
  }
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.modal-x')) closeModal(); });

  /* ---------- links ---------- */
  const ytId = u => (u.match(/youtube\.com\/watch\?v=([\w-]+)/) || [])[1];
  const isVideo = u => /\.mp4($|\?)/.test(u) || (ytId(u) && location.protocol.startsWith('http'));
  function linkHTML(l, key) {
    return `<a class="btn small link" href="${l.url}" target="_blank" rel="noopener" data-key="${key}">${isVideo(l.url) ? '▶ ' : ''}${l.label} ↗</a>`;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a.link');
    if (!a) return;
    Sound.play('select');
    const k = a.dataset.key;
    if (k && !S.opened[k + a.href]) { S.opened[k + a.href] = 1; addXP(20); toast('+20 XP · film watched'); }
    const url = a.getAttribute('href'), id = ytId(url);
    if (!isVideo(url) || a.classList.contains('raw') || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const player = id
      ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Video"></iframe>`
      : `<video src="${url}" controls autoplay playsinline></video>`;
    openModal(`<div class="player">${player}</div><p><a class="btn small link raw" href="${url}" target="_blank" rel="noopener">Open original ↗</a></p>`, 'wide');
    Sound.hold = true; closers.push(() => { Sound.hold = false; });   // no music over a film
    const v = $('video', modalBody);
    if (v) v.addEventListener('error', () => { $('.player', modalBody).innerHTML = '<p>The film could not load here. Use the button below.</p>'; });
  });

  /* ---------- router ---------- */
  let current = '', cleanup = [];
  const screens = {};
  function route() {
    const h = location.hash.replace('#', '') || 'title';
    const m = h.match(/^level-(\d)$/);
    if (m && L[m[1] - 1]) return { name: 'level', arg: +m[1] - 1 };
    return { name: screens[h] ? h : 'title' };
  }
  let booting = true;
  function render() {
    if (booting) return;
    const r = route();
    if (r.name === 'level' && !unlocked(r.arg)) { toast(`Level ${pad(r.arg + 1)} is locked. Clear the one before, or use Speed-run.`); location.replace('#map'); return; }
    cleanup.forEach(f => f()); cleanup = [];
    closeModal();
    $('#levelCard').hidden = true;
    current = r.name;
    document.body.dataset.screen = r.name;
    screens[r.name](r.arg);
    cleanup.push(Girl.mount(stage));
    hud(); window.scrollTo(0, 0); stage.scrollTop = 0;
  }
  function go(target) {
    if (location.hash === '#' + target) { render(); return; }
    Sound.play('wipe');
    wipe(() => { location.hash = target; }, target.startsWith('level') ? '#335c69' : '#2a111c');
  }
  addEventListener('hashchange', render);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) { Sound.play('select'); go(b.dataset.go); }
    const btn = e.target.closest('.btn,.hbtn');
    if (btn && e.clientX) FX.burst(e.clientX, e.clientY, 8, ['#f6bd24', '#fbeabb'], 3);
  });
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('.btn,.hbtn,.node,.qtab,.ally,.check');
    if (t && e.pointerType === 'mouse' && !t.contains(e.relatedTarget)) Sound.play('hover');
  });

  /* ---------- title ---------- */
  screens.title = () => {
    const started = S.xp > 0;
    stage.innerHTML = `<section class="screen title">
      <div class="copy">
        <h1><span>An</span><span>Interesting</span><span>Portfolio</span></h1>
        <dl class="hero-card">
          <div><dt>Hero:</dt><dd>${D.hero.name}</dd></div>
          <div><dt>Quest:</dt><dd>${D.hero.role}</dd></div>
          <div class="mission"><dt>Mission:</dt><dd>${D.hero.mission}</dd></div>
        </dl>
        <div class="row">
          <button class="btn big pulse" id="start">${started ? 'Continue game' : 'Start game'}</button>
          <button class="btn alt" id="speed">⚡ Speed-run: unlock all</button>
        </div>
        <p class="hint">9 levels · 36 quests · about 5 minutes. In a hurry? Speed-run opens every level.</p>
        ${started ? '<button class="linkish" id="reset">New game</button>' : ''}
      </div>
      ${Girl.html('hello')}
    </section>`;
    $('#start').onclick = () => { Sound.play('start'); go(started ? 'map' : 'intro'); };
    $('#speed').onclick = () => { S.fast = true; save(); Sound.play('start'); toast('Speed-run on: every level is open'); go('map'); };
    const reset = $('#reset');
    if (reset) reset.onclick = () => { const { sound, music } = S; S = fresh(); Object.assign(S, { sound, music }); save(); render(); toast('Fresh save file created'); };
    guide('Tap Start Game. Psst… you can poke me too!');
  };

  /* ---------- player intro ---------- */
  screens.intro = () => {
    stage.innerHTML = `<section class="screen intro">
      <h2 class="giant">Player <br>Intro</h2>
      <div class="story-wrap">${Girl.html('story')}<div class="paper" aria-label="${D.story.join(' ')}"></div></div>
      <div class="row foot"><button class="btn alt" id="skip">Skip typing</button><button class="btn" data-go="career">Next: checkpoints →</button></div>
    </section>`;
    const paper = $('.paper');
    $('.rig-story .rig-bob').appendChild(paper);
    const ps = D.story.map(t => { const p = document.createElement('p'); p.innerHTML = `<span></span><span class="ghost">${t}</span>`; paper.appendChild(p); return p; });
    let i = 0, j = 0, timer;
    const finish = () => { clearTimeout(timer); ps.forEach((p, k) => { p.firstChild.textContent = D.story[k]; p.lastChild.textContent = ''; p.className = ''; }); $('#skip').hidden = true; };
    const type = () => {
      if (i >= D.story.length) { finish(); return; }
      const t = D.story[i], p = ps[i];
      p.className = 'typing'; j++;
      p.firstChild.textContent = t.slice(0, j); p.lastChild.textContent = t.slice(j);
      if (j % 2) Sound.play('type');
      let wait = /[.,…]/.test(t[j - 1]) ? 220 : 36;
      if (j >= t.length) { p.className = ''; i++; j = 0; wait = 420; }
      timer = setTimeout(type, wait);
    };
    timer = setTimeout(type, 500);
    cleanup.push(() => clearTimeout(timer));
    $('#skip').onclick = finish;
    guide('This is the origin story. Skip typing if you read faster than I write.');
  };

  /* ---------- career ---------- */
  screens.career = () => {
    stage.innerHTML = `<section class="screen career">
      <h2 class="giant">Career <br>Check&shy;points</h2>
      ${Girl.html('work')}
      <ol class="checks">${D.career.map((c, i) => `<li><button class="check${S.checks[i] ? ' on' : ''}" data-i="${i}">
          <span class="flag">${svg('flag')}</span>
          <span><b>${c.role}</b><em>${c.place} — ${c.when}</em><span class="more">${c.text}</span></span>
        </button></li>`).reverse().join('')}</ol>
      <div class="row foot"><button class="btn" data-go="allies">Next: meet the allies →</button></div>
    </section>`;
    $$('.check').forEach(b => b.onclick = () => {
      const i = b.dataset.i;
      if (!S.checks[i]) {
        S.checks[i] = 1; addXP(15); b.classList.add('on'); Sound.play('coin');
        const r = b.getBoundingClientRect(); FX.burst(r.left + 30, r.top + 20, 20);
        if (Object.keys(S.checks).length === D.career.length) { toast('All checkpoints saved!'); Sound.play('win'); }
      } else { b.classList.add('on'); Sound.play('select'); }
    });
    guide('Tap each flag to save that checkpoint (+15 XP each).');
  };

  /* ---------- allies ---------- */
  screens.allies = () => {
    stage.innerHTML = `<section class="screen allies">
      <h2 class="giant">Quest <br>Allies</h2>
      <div class="board">
        <picture><source media="(max-width: 820px)" srcset="assets/ui/billboard-tall.png"><img class="frame" src="assets/ui/billboard.png" alt=""></picture>
        <div class="grid">${D.allies.map(([f, n], i) => `<button class="ally${S.allies[f] ? ' on' : ''}" data-f="${f}" style="--i:${i}" title="${n}" aria-label="${n}" aria-pressed="${!!S.allies[f]}">
          <span class="card">
            <span class="face front"><img src="assets/logos/${f}.png" alt=""><small>+1 ally</small></span>
            <span class="face back"><img src="assets/logos/${f}.png" alt=""><b class="tick">✓</b></span>
          </span></button>`).join('')}</div>
        <div class="lamps" aria-hidden="true"><i></i><i></i><i></i></div>
      </div>
      <div class="row foot"><span class="count"></span><button class="btn alt" id="all">Recruit all</button><button class="btn" data-go="map">Open the treasure map →</button></div>
    </section>`;
    const count = () => { $('.count').textContent = `Party: ${Object.keys(S.allies).length} / ${D.allies.length}`; };
    const recruit = (b) => {
      if (S.allies[b.dataset.f]) return false;
      S.allies[b.dataset.f] = 1; b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); addXP(5);
      const r = b.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 12);
      count(); return true;
    };
    $$('.ally').forEach(b => b.onclick = () => { if (recruit(b)) Sound.play('coin'); else { Sound.play('select'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); } });
    $('#all').onclick = () => { $$('.ally').forEach((b, i) => { const t = setTimeout(() => { if (recruit(b)) Sound.play('coin'); }, i * 90); cleanup.push(() => clearTimeout(t)); }); };
    count();
    // each lamp flashes on its own random rhythm (kept under three flashes a second)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $$('.lamps i').forEach(lamp => {
      let timer;
      const flash = () => {
        const off = lamp.classList.toggle('off');
        timer = setTimeout(flash, off ? 90 + Math.random() * 260 : 260 + Math.random() * 1700);
      };
      timer = setTimeout(flash, 300 + Math.random() * 1500);
      cleanup.push(() => clearTimeout(timer));
    });
    guide('Brands and worlds I have written for. Tap a logo to add it to your party.');
  };

  /* ---------- treasure map ---------- */
  const WIDE = [[9, 73], [17, 37], [29.5, 62], [39, 27], [50, 57], [61, 79], [71.5, 53], [62, 24], [80, 22], [90.5, 61]];
  const TALL = [[28, 8], [70, 15], [34, 24], [72, 33], [30, 42], [68, 51], [28, 60], [72, 69], [34, 78], [62, 90]];
  function curve(a, b, c, d) {
    const k = 1 / 6;
    return `C${b[0] + (c[0] - a[0]) * k} ${b[1] + (c[1] - a[1]) * k} ${c[0] - (d[0] - b[0]) * k} ${c[1] - (d[1] - b[1]) * k} ${c[0]} ${c[1]}`;
  }

  screens.map = () => {
    const next = L.findIndex((_, i) => !S.cleared[i]);
    stage.innerHTML = `<section class="screen map">
      <div class="map-head"><h2>The Treasure Map</h2>
        <div class="row">
          <button class="btn small ${S.fast ? '' : 'alt'}" id="fast" aria-pressed="${S.fast}">⚡ Speed-run ${S.fast ? 'ON' : 'OFF'}</button>
          <button class="btn small" id="cont">${next < 0 ? 'Open the treasure' : `Play level ${pad(next + 1)}`}</button>
        </div>
      </div>
      <div class="chart"></div>
    </section>`;
    const chart = $('.chart');
    let pts = [], lens = [], trail = null, avatar = null, walking = 0;
    const tall = () => chart.clientWidth < 700;

    function build() {
      cancelAnimationFrame(walking); walking = 0;
      chart.classList.toggle('tall', tall());
      const W = chart.clientWidth, H = chart.clientHeight;
      pts = (tall() ? TALL : WIDE).map(([x, y]) => [x / 100 * W, y / 100 * H]);
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) segs.push(curve(pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]));
      const d = `M${pts[0][0]} ${pts[0][1]}` + segs.join('');
      const deco = [['palm', 4, 12, 7], ['mountain', 25, 9, 10], ['ship', 41, 87, 8], ['palm', 49, 7, 6], ['mountain', 80, 86, 11], ['palm', 95, 34, 6], ['ship', 13, 92, 6], ['mountain', 3, 50, 7], ['palm', 70, 92, 5], ['palm', 33, 40, 5]];
      const decoTall = [['palm', 72, 3, 14], ['mountain', 14, 16, 18], ['ship', 76, 24, 16], ['palm', 10, 33, 13], ['mountain', 84, 43, 18], ['ship', 14, 51, 16], ['palm', 84, 60, 13], ['mountain', 12, 70, 18], ['ship', 80, 80, 16], ['palm', 14, 92, 13]];
      chart.innerHTML = `
        ${(tall() ? decoTall : deco).map(([s, x, y, w], i) => `<span class="deco d-${s}" style="left:${x}%;top:${y}%;width:${w}%;--i:${i}">${svg(s)}</span>`).join('')}
        <span class="cloudlet c1"></span><span class="cloudlet c2"></span>
        <div class="compass" aria-hidden="true"><i></i><b>N</b></div>
        <svg class="trail" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <path class="t-back" d="${d}"/><path class="t-dash" d="${d}"/><path class="t-done" d=""/>
        </svg>
        ${L.map((lv, i) => `<button class="node ${unlocked(i) ? '' : 'locked'} ${S.cleared[i] ? 'cleared' : ''} ${i === next ? 'next' : ''}" data-i="${i}" style="left:${pts[i][0]}px;top:${pts[i][1]}px" aria-label="Level ${i + 1}: ${lv.title}${unlocked(i) ? '' : ' (locked)'}">
            <span class="medal"><img src="assets/ui/level${i + 1}.png" alt="">${unlocked(i) ? '' : '<span class="lock"></span>'}${S.gems[i] ? `<span class="got">${svg('gem')}</span>` : ''}</span>
            <span class="tag"><small>Level ${pad(i + 1)}</small>${lv.short}</span></button>`).join('')}
        <button class="node treasure ${allCleared() || S.fast ? 'ready' : 'locked'}" data-i="${L.length}" style="left:${pts[L.length][0]}px;top:${pts[L.length][1]}px" aria-label="Treasure">
          <span class="xmark">${svg('cross')}</span><span class="box">${svg('chest')}</span><span class="tag">Treasure</span></button>
        <div class="walker" aria-hidden="true"><i></i></div>`;
      trail = $('.t-back', chart); avatar = $('.walker', chart);
      // distance along the trail for every stop
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let run = `M${pts[0][0]} ${pts[0][1]}`;
      lens = [0];
      segs.forEach(s => { run += s; probe.setAttribute('d', run); lens.push(probe.getTotalLength()); });
      // golden trail up to the furthest cleared level
      let far = 0; while (far < L.length && S.cleared[far]) far++;
      if (far) $('.t-done', chart).setAttribute('d', `M${pts[0][0]} ${pts[0][1]}` + segs.slice(0, far).join(''));
      place(lens[Math.min(S.at, lens.length - 1)]);
      $$('.node', chart).forEach(n => n.onclick = () => travel(+n.dataset.i));
      if (tall()) { const n = $$('.node', chart)[next < 0 ? L.length : next]; if (next > 0 || next < 0) n.scrollIntoView({ block: 'center' }); }
    }
    function place(len) {
      const p = trail.getPointAtLength(len);
      avatar.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    function arrive(i) {
      walking = 0; S.at = i; save();
      if (i === L.length) openTreasure(); else go(`level-${i + 1}`);
    }
    function travel(i) {
      if (walking) return;
      const isT = i === L.length;
      if (isT ? !(allCleared() || S.fast) : !unlocked(i)) {
        const n = $$('.node', chart)[i];
        n.classList.remove('shake'); void n.offsetWidth; n.classList.add('shake'); Sound.play('no');
        toast(isT ? 'Clear all 9 levels to open the chest' : `Locked. Clear level ${pad(i)} first, or switch on Speed-run.`);
        return;
      }
      Sound.play('select');
      const from = lens[Math.min(S.at, lens.length - 1)], to = lens[i];
      const dur = Math.min(1500, 300 + Math.abs(to - from) * 1.1), t0 = performance.now();
      if (PX.reduced || document.hidden || from === to) { place(to); arrive(i); return; }
      avatar.classList.add('walking');
      avatar.classList.toggle('left', pts[i][0] < pts[Math.min(S.at, L.length)][0]);
      let beat = 0;
      const stepFn = now => {
        const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        place(from + (to - from) * e);
        if (now - t0 > beat) { Sound.play('step'); beat += 170; }
        if (k < 1) walking = requestAnimationFrame(stepFn); else { avatar.classList.remove('walking'); arrive(i); }
      };
      walking = requestAnimationFrame(stepFn);
    }
    build();
    let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 150); };
    addEventListener('resize', onResize);
    cleanup.push(() => { removeEventListener('resize', onResize); cancelAnimationFrame(walking); clearTimeout(rt); });
    $('#fast').onclick = () => { S.fast = !S.fast; save(); Sound.play('coin'); toast(S.fast ? 'Speed-run on: every level is open' : 'Speed-run off: levels unlock in order'); render(); };
    $('#cont').onclick = () => travel(next < 0 ? L.length : next);
    guide(next < 0 ? 'Every level cleared! Walk to the X and open your treasure.' : S.fast ? 'Speed-run is on: tap any island to jump there.' : `Tap the glowing island: Level ${pad(next + 1)}, ${L[next].title}.`);
  };

  function openTreasure() {
    openModal(`<div class="treasure-pop"><div class="chest-anim">${svg('chest')}</div><h3>The treasure is…</h3><p class="reveal">a storyteller for your team!</p>
      <p>You collected ${gemCount()} of ${L.length} gems.</p><button class="btn big reveal" data-go="won">Meet the player →</button></div>`);
    Sound.play('select');
    const t = setTimeout(() => { const c = $('.chest-anim', modalBody); if (!c) return; c.innerHTML = svg('chestOpen'); c.parentNode.classList.add('open'); Sound.play('win'); FX.confetti(); }, 900);
    closers.push(() => clearTimeout(t));
  }

  /* ---------- level & quests ---------- */
  screens.level = (li) => {
    const lv = L[li];
    let qi = 0;
    for (let i = 0; i < lv.quests.length; i++) if (!S.seen[`${li}-${i}`]) { qi = i; break; }
    S.at = li; save();
    stage.innerHTML = `<section class="screen level">
      <div class="level-head">
        <button class="btn small alt" data-go="map">← Map</button>
        <h2><small>Level ${pad(li + 1)}</small>${lv.title}</h2>
        <button class="btn small gemgo" id="challenge">${S.gems[li] ? `${svg('gem')} Gem won · replay` : `${svg('gemOff')} Win the gem`}</button>
      </div>
      <div class="qtabs" role="tablist">${lv.quests.map((q, i) => `<button class="qtab" role="tab" data-q="${i}"><b>#${pad(i + 1)}</b><span>${q.title}</span></button>`).join('')}</div>
      <article class="quest" aria-live="polite"></article>
      <div class="row foot"><button class="btn alt" id="prev">← Previous</button><button class="btn" id="next">Next →</button></div>
    </section>`;
    const art = $('.quest');
    function show(i, dir = 1) {
      qi = i;
      const q = lv.quests[i], key = `${li}-${i}`, tv = q.device === 'tv';
      art.innerHTML = `
        <div class="q-copy">
          <span class="banner">Quest #${pad(i + 1)}</span>
          <h3>${q.title}</h3>
          <ul class="tags">${q.tags.map(t => `<li>#${t}</li>`).join('')}</ul>
          <p>${q.desc}</p>
          <div class="row">${q.links.map(l => linkHTML(l, key)).join('')}</div>
        </div>
        <div class="q-media ${q.shots.length > 1 ? 'pair' : ''}">${q.shots.map((s, n) => `
          <button class="device ${q.device}" data-shot="${n}" aria-label="Zoom in on ${q.title}">
            <span class="screen-in"><img src="${s}" alt="Still from ${q.title}"></span>
            <img class="frame" src="assets/ui/${tv ? 'tv' : 'phone'}.png" alt=""></button>`).join('')}
        </div>`;
      art.style.setProperty('--dir', dir);
      art.classList.remove('in'); void art.offsetWidth; art.classList.add('in');
      $$('.device', art).forEach(d => d.onclick = () => {
        Sound.play('select');
        openModal(`<img class="zoom" src="${q.shots[d.dataset.shot]}" alt="${q.title}"><h3>${q.title}</h3><div class="row center">${q.links.map(l => linkHTML(l, key)).join('')}</div>`);
      });
      if (!S.seen[key]) { S.seen[key] = 1; addXP(10); }
      $$('.qtab').forEach((t, n) => { t.classList.toggle('on', n === i); t.classList.toggle('seen', !!S.seen[`${li}-${n}`]); t.setAttribute('aria-selected', n === i); });
      const tab = $$('.qtab')[i], bar = tab.parentNode;
      bar.scrollTo({ left: tab.offsetLeft - bar.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' });
      $('#prev').disabled = i === 0;
      const last = i === lv.quests.length - 1;
      $('#next').textContent = !last ? 'Next quest →' : S.cleared[li] ? (li < L.length - 1 ? `Level ${pad(li + 2)} →` : 'To the treasure →') : 'Level challenge →';
      $('#next').classList.toggle('pulse', last);
      const all = lv.quests.every((_, n) => S.seen[`${li}-${n}`]);
      $('#challenge').classList.toggle('pulse', all && !S.gems[li]);
      guide(last && !S.cleared[li] ? 'All quests seen? Take the challenge to unlock the next island. You can skip it.' : 'Use ← → or swipe between quests. Tap the screen to zoom, buttons to watch.');
    }
    $$('.qtab').forEach(t => t.onclick = () => { Sound.play('select'); show(+t.dataset.q, +t.dataset.q >= qi ? 1 : -1); });
    $('#prev').onclick = () => { if (qi > 0) { Sound.play('select'); show(qi - 1, -1); } };
    $('#next').onclick = () => {
      Sound.play('select');
      if (qi < lv.quests.length - 1) show(qi + 1, 1);
      else if (!S.cleared[li]) challenge(li, () => show(qi));
      else onward(li);
    };
    $('#challenge').onclick = () => challenge(li, () => show(qi));
    let sx = null, sy = null;
    art.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    art.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) $(dx < 0 ? '#next' : '#prev').click();
    });
    show(qi);
    levelCard(li);
  };

  function onward(li) {
    if (li < L.length - 1) go(`level-${li + 2}`);
    else if (allCleared() || S.fast) { S.at = L.length; save(); openTreasure(); }
    else { toast('Some islands are still uncleared'); go('map'); }
  }

  function levelCard(li) {
    const c = $('#levelCard');
    c.innerHTML = `<img src="assets/ui/level${li + 1}.png" alt=""><p><span class="banner">Level ${pad(li + 1)}</span><span class="banner">04 quests</span></p><h2>${L[li].title}</h2><small>tap to skip</small>`;
    c.hidden = false; c.classList.remove('leave');
    const t1 = setTimeout(() => c.classList.add('leave'), 1500), t2 = setTimeout(() => { c.hidden = true; }, 1900);
    c.onclick = () => { c.hidden = true; };
    cleanup.push(() => { clearTimeout(t1); clearTimeout(t2); });
  }

  function challenge(li, refresh) {
    const lv = L[li], c = lv.challenge;
    openModal(`<div class="challenge"><span class="banner">Challenge · Level ${pad(li + 1)}</span><h3>${c.title}</h3><p>${c.q}</p>
      <div class="ch-body"></div>
      <div class="row center ch-tools"><button class="btn small alt" id="hint">💡 Hint</button><button class="btn small alt" id="skipCh">Skip →</button></div>
      <p class="ch-hint" hidden>${c.hint}</p></div>`);
    const after = (won) => {
      const last = li === L.length - 1;
      $('.ch-body', modalBody).innerHTML = `<div class="victory">${svg(won ? 'gem' : 'gemOff')}<h3>${won ? 'Gem collected!' : 'Skipped. No time lost!'}</h3>
        <p>${allCleared() ? 'The treasure chest is waiting.' : last ? 'A few islands are still waiting on the map.' : `Level ${pad(li + 2)} is now open.`}</p>
        <div class="row center"><button class="btn alt" id="toMap">Back to map</button><button class="btn pulse" id="onward">${last ? 'To the treasure →' : `Level ${pad(li + 2)} →`}</button></div></div>`;
      $('.ch-tools', modalBody).remove(); $('.ch-hint', modalBody).remove();
      $('#toMap').onclick = () => { closeModal(); go('map'); };
      $('#onward').onclick = () => { closeModal(); onward(li); };
      refresh();
      const gb = $('#challenge');
      if (gb) gb.innerHTML = S.gems[li] ? `${svg('gem')} Gem won · replay` : `${svg('gemOff')} Win the gem`;
    };
    Challenges.render($('.ch-body', modalBody), c, () => {
      S.cleared[li] = 1;
      if (!S.gems[li]) { S.gems[li] = 1; addXP(100); }
      hud();
      save(); hud(); Sound.play('win'); FX.confetti();
      const t = setTimeout(() => after(true), 450); closers.push(() => clearTimeout(t));
    }, fn => closers.push(fn));
    $('#hint').onclick = () => { $('.ch-hint', modalBody).hidden = false; Sound.play('select'); };
    $('#skipCh').onclick = () => { closers.forEach(f => f()); closers = []; S.cleared[li] = 1; save(); Sound.play('select'); after(false); };
  }

  /* ---------- you won: the phone call ---------- */
  const ICONS = { phone: '✆', mail: '✉', in: 'in' };
  screens.won = () => {
    const c = D.contact;
    stage.innerHTML = `<section class="screen won">
      <div class="copy">
        <h2 class="giant">You won!</h2>
        <h3>Contact the player:</h3>
        <div class="contacts">
          <a class="btn contact" href="${c.whatsapp}" target="_blank" rel="noopener"><i>${ICONS.phone}</i>${c.phone}</a>
          <a class="btn contact" href="${c.linkedin}" target="_blank" rel="noopener"><i>${ICONS.in}</i>LinkedIn</a>
          <a class="btn contact wide" href="mailto:${c.email}"><i>${ICONS.mail}</i>${c.email}</a>
        </div>
        <div class="row"><button class="btn small alt" id="copyMail">Copy email</button><button class="btn small" data-go="end">Finish game →</button></div>
      </div>
      <div class="call-wrap">
        <div class="bubble them" hidden></div>
        ${Girl.html('call')}
        <div class="bubble me" hidden></div>
        <button class="btn small alt replay" hidden>↻ Replay call</button>
      </div>
    </section>`;
    $('#copyMail').onclick = () => {
      (navigator.clipboard ? navigator.clipboard.writeText(c.email) : Promise.reject()).then(() => toast('Email copied'), () => toast(c.email));
    };
    const rig = $('.rig-call'), them = $('.bubble.them'), me = $('.bubble.me'), replay = $('.replay');
    let timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const stopAll = () => { timers.forEach(clearTimeout); timers = []; };
    function say(n) {
      if (n >= D.call.length) { Girl.mouth(rig, 'open'); rig.classList.remove('ringing', 'listening'); replay.hidden = false; return; }
      const [who, text] = D.call[n], box = who === 'me' ? me : them, other = who === 'me' ? them : me;
      other.classList.add('old'); box.classList.remove('old'); box.hidden = false;
      rig.classList.toggle('listening', who === 'them');
      let k = 0;
      (function tick() {
        k++; box.textContent = text.slice(0, k);
        if (who === 'me') { if (k % 3 === 0) { Girl.mouth(rig, ['open', 'closed', 'half'][(Math.random() * 3) | 0]); Sound.play('talk'); } }
        else { Girl.mouth(rig, 'closed'); if (k % 3 === 0) Sound.play('caller'); }
        if (k < text.length) later(tick, 38);
        else { Girl.mouth(rig, who === 'me' ? 'open' : 'closed'); later(() => say(n + 1), 900); }
      })();
    }
    function ring() {
      stopAll(); replay.hidden = true; them.hidden = me.hidden = true;
      rig.classList.add('ringing'); Girl.mouth(rig, 'closed'); Sound.play('ring');
      later(() => Sound.play('ring'), 600);
      later(() => { rig.classList.remove('ringing'); say(0); }, 1200);
    }
    replay.onclick = ring;
    ring(); cleanup.push(stopAll);
    guide('Ring ring! WhatsApp, LinkedIn or email: all three work.');
  };

  /* ---------- game over ---------- */
  screens.end = () => {
    stage.innerHTML = `<section class="screen end">
      <h2 class="giant over"><span>Game</span><span>Over</span></h2>
      ${Girl.html('love')}
      <h3 class="thanks"><span>Thank</span><span>you!</span></h3>
      <p class="score">Final score: ${S.xp} XP · ${gemCount()}/${L.length} gems</p>
      <div class="row center foot"><button class="btn alt" data-go="title">Play again</button><button class="btn alt" data-go="map">Back to map</button><button class="btn" data-go="won">Contact me</button></div>
      <div class="credit">
        ${[['Designed', 'Raef Alaa', 'https://www.instagram.com/raef.alaa'], ['Developed', 'Amr El-Brolosy', 'http://amrelbrolosy.com/']]
          .map(([did, name, url]) => `<p>${did} with <span class="love" role="img" aria-label="love">${svg('heart')}</span> <span class="by">by
            <a class="maker" href="${url}" target="_blank" rel="noopener">${name}</a></span></p>`).join('<span class="dash" aria-hidden="true">-</span>')}
      </div>
    </section>`;
    const beat = setInterval(() => { if (!document.hidden) Sound.play('heart'); }, 1100);
    cleanup.push(() => clearInterval(beat));
    // little sparkles that pop up at random spots around the designer's and developer's names
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $$('.maker').forEach(maker => {
        let timer;
        const sparkle = () => {
          if (!document.hidden) {
            const s = document.createElement('i');
            s.className = 'twink'; s.setAttribute('aria-hidden', 'true');
            s.style.left = (Math.random() * 110 - 5) + '%';
            s.style.top = (Math.random() * 120 - 10) + '%';
            s.style.setProperty('--sz', (8 + Math.random() * 11) + 'px');
            s.style.setProperty('--c', ['#f4a52c', '#fbeabb', '#ffffff'][Math.random() * 3 | 0]);
            maker.appendChild(s);
            setTimeout(() => s.remove(), 900);
          }
          timer = setTimeout(sparkle, 140 + Math.random() * 360);
        };
        sparkle();
        cleanup.push(() => clearTimeout(timer));
      });
    }
    FX.confetti();
    guide('');
  };

  /* ---------- hud buttons & keys ---------- */
  $('#soundBtn').onclick = () => { S.sound = !S.sound; Sound.enabled = S.sound; save(); hud(); Sound.play('coin'); toast(S.sound ? 'Sound effects on' : 'Sound effects off'); };
  $('#musicBtn').onclick = () => { S.music = !S.music; Sound.music(S.music); save(); hud(); toast(S.music ? 'Music on' : 'Music off'); };
  // browsers only let audio start from a tap or key press, so wake it on the first one
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(t => addEventListener(t, () => { if (S.music) Sound.ctx(); }, true));
  $('#shareBtn').onclick = () => {
    const url = location.href.split('#')[0];
    if (navigator.share) navigator.share({ title: document.title, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Link copied'), () => toast(url));
    else toast(url);
  };
  $('#guideClose').onclick = () => { S.tips = false; save(); guide(''); };
  addEventListener('keydown', e => {
    if (booting || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { closeModal(); $('#levelCard').hidden = true; return; }
    if (!modal.hidden) return;
    if (e.key === 'm' || e.key === 'M') go('map');
    if (current === 'level' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { $('#levelCard').hidden = true; $(e.key === 'ArrowRight' ? '#next' : '#prev').click(); }
  });

  $$('[data-sprite]').forEach(e => { e.innerHTML = svg(e.dataset.sprite); });
  /* ---------- loading bar, then the welcome screen ---------- */
  function boot() {
    const el = $('#boot'), fill = $('.load-bar i', el), pct = $('.load-pct', el);
    const files = Girl.files()
      .concat('assets/ui/tv.png', 'assets/ui/phone.png', matchMedia('(max-width: 820px)').matches ? 'assets/ui/billboard-tall.png' : 'assets/ui/billboard.png', L.map((_, i) => `assets/ui/level${i + 1}.png`), D.allies.map(a => `assets/logos/${a[0]}.png`));
    let loaded = 0;
    const total = files.length + 1, tick = () => { loaded++; };
    files.forEach(src => { const im = new Image(); im.onload = im.onerror = tick; im.src = src; });
    (document.fonts ? document.fonts.load('40px Pixelta') : Promise.resolve()).then(tick, tick);

    const start = performance.now(), MIN = 1800, MAX = 9000;
    let shown = 0, last = start;
    const timer = setInterval(() => {
      const now = performance.now(), t = now - start, step = (now - last) / 1000;  // by time, so background tabs don't crawl
      last = now;
      // follow the real progress, but never faster than the minimum time and never stall
      const goal = t > MAX ? 1 : Math.min(loaded / total, t / MIN);
      shown = Math.min(goal, shown + step);
      fill.style.width = shown * 100 + '%';
      pct.textContent = Math.round(shown * 100) + '%';
      if (shown >= 1) { clearInterval(timer); setTimeout(splash, 250); }
    }, 40);

    function splash() {
      Sound.music(S.music);   // starts now where the browser allows it, otherwise on the first tap
      $('.loader', el).hidden = true;
      const box = $('.splash', el);
      box.hidden = false;
      $('.splash-girl', el).innerHTML = Girl.html('hello');
      const stopGirl = Girl.mount(box), btn = $('#explore');
      btn.focus({ preventScroll: true });
      btn.onclick = () => {
        btn.onclick = null;
        Sound.play('start');
        const r = btn.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 40, undefined, 8);
        wipe(() => {
          stopGirl(); el.remove();
          document.body.classList.remove('booting');
          booting = false; render();
        });
      };
    }
  }

  Sound.enabled = S.sound;
  hud();
  boot();
})();
