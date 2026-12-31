// One short, skippable mini-game per level. Each takes a container and calls win() once solved.
(function () {
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
  const no = (el) => { PX.Sound.play('no'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  const msg = (box, t) => { box.querySelector('.ch-msg').textContent = t; };

  const GAMES = {
    choice(box, c, win) {
      const wrap = h('div', 'ch-options');
      c.options.forEach((o, i) => {
        const b = h('button', 'btn alt', o);
        b.onclick = () => { if (i === c.answer) { b.classList.add('right'); win(); } else { no(b); b.disabled = true; msg(box, 'Not that one. Try again!'); } };
        wrap.appendChild(b);
      });
      box.appendChild(wrap);
    },

    memory(box, c, win) {
      const grid = h('div', 'ch-memory');
      let first = null, lock = false, found = 0;
      shuffle(c.pairs.flatMap((p, i) => [[p[0], i], [p[1], i]])).forEach(([label, id]) => {
        const card = h('button', 'mcard', `<span class="front">?</span><span class="back">${label}</span>`);
        card.onclick = () => {
          if (lock || card.classList.contains('up')) return;
          card.classList.add('up'); PX.Sound.play('select');
          if (!first) { first = { card, id }; return; }
          if (first.id === id) {
            card.classList.add('done'); first.card.classList.add('done'); first = null; PX.Sound.play('coin');
            if (++found === c.pairs.length) setTimeout(win, 500);
          } else {
            lock = true;
            setTimeout(() => { card.classList.remove('up'); first.card.classList.remove('up'); first = null; lock = false; }, 800);
          }
        };
        grid.appendChild(card);
      });
      box.appendChild(grid);
    },

    lock(box, c, win) {
      const wrap = h('div', 'ch-lock'), vals = [0, 0, 0];
      vals.forEach((_, i) => {
        const col = h('div', 'dial', `<button class="up" aria-label="Digit ${i + 1} up">▲</button><output>0</output><button class="down" aria-label="Digit ${i + 1} down">▼</button>`);
        const out = col.querySelector('output');
        const turn = d => { vals[i] = (vals[i] + d + 10) % 10; out.textContent = vals[i]; PX.Sound.play('step'); };
        col.querySelector('.up').onclick = () => turn(1);
        col.querySelector('.down').onclick = () => turn(-1);
        wrap.appendChild(col);
      });
      const go = h('button', 'btn', 'Unlock');
      go.onclick = () => { if (vals.join('') === c.code) win(); else { no(wrap); msg(box, 'The lock stays shut. Check the clues in the quests.'); } };
      box.append(wrap, go);
    },

    ducks(box, c, win, onClose) {
      const pond = h('div', 'ch-pond'), score = h('p', 'ch-score', `0 / ${c.goal}`);
      let n = 0, over = false;
      const spawn = () => {
        if (over || pond.childElementCount > 4) return;
        const d = h('button', 'duck', PX.svg('duck'));
        d.setAttribute('aria-label', 'Catch duck');
        const ltr = Math.random() > .5;
        d.style.top = (8 + Math.random() * 68) + '%';
        d.style.animationDuration = (3 + Math.random() * 2) + 's';
        d.classList.add(ltr ? 'ltr' : 'rtl');
        d.addEventListener('animationend', () => d.remove());
        d.onpointerdown = d.onclick = e => {
          if (d.disabled || over) return;
          d.disabled = true; PX.Sound.play('quack'); PX.FX.burst(e.clientX, e.clientY, 14, ['#f6bd24', '#fff', '#4e7a84']);
          d.remove(); score.textContent = `${++n} / ${c.goal}`;
          if (n >= c.goal) { over = true; clearInterval(t); win(); }
        };
        pond.appendChild(d);
      };
      const t = setInterval(spawn, 650); spawn(); spawn();
      onClose(() => clearInterval(t));
      box.append(score, pond);
    },

    flashlight(box, c, win) {
      const room = h('div', 'ch-dark'), score = h('p', 'ch-score', 'Clues 0 / 3');
      let n = 0;
      const spots = [[9, 16], [86, 24], [22, 80], [72, 78], [50, 12], [93, 70]];
      room.innerHTML = '<div class="corridor"><i></i><i></i><i></i></div>';
      shuffle(spots).slice(0, 3).forEach(([x, y]) => {
        const b = h('button', 'clue', PX.svg('clue'));
        b.style.left = x + '%'; b.style.top = y + '%'; b.setAttribute('aria-label', 'Hidden clue');
        b.onclick = () => {
          if (b.classList.contains('got')) return;
          b.classList.add('got'); PX.Sound.play('coin'); score.textContent = `Clues ${++n} / 3`;
          if (n === 3) { room.classList.add('lit'); setTimeout(win, 600); }
        };
        room.appendChild(b);
      });
      room.appendChild(h('div', 'shade'));
      const move = e => {
        const r = room.getBoundingClientRect();
        room.style.setProperty('--x', (e.clientX - r.left) + 'px');
        room.style.setProperty('--y', (e.clientY - r.top) + 'px');
      };
      room.addEventListener('pointermove', move); room.addEventListener('pointerdown', move);
      room.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const t = e.target; room.style.setProperty('--x', t.offsetLeft + 'px'); room.style.setProperty('--y', t.offsetTop + 'px'); });
      box.append(score, room);
    },

    order(box, c, win) {
      const wrap = h('div', 'ch-options'), tray = h('p', 'ch-score', '• • •');
      let at = 0;
      const picked = [];
      const icons = { Iftar: '🌙', Dessert: '🍮', Suhoor: '⭐' };
      shuffle(c.items).forEach(item => {
        const b = h('button', 'btn alt', `${icons[item] || ''} ${item}`);
        b.onclick = () => {
          if (item === c.items[at]) {
            at++; picked.push(item); b.disabled = true; b.classList.add('right'); PX.Sound.play('coin');
            tray.textContent = picked.join(' → ');
            if (at === c.items.length) setTimeout(win, 500);
          } else {
            no(wrap); at = 0; picked.length = 0; tray.textContent = '• • •';
            wrap.querySelectorAll('button').forEach(x => { x.disabled = false; x.classList.remove('right'); });
            msg(box, 'Oops, start the table again.');
          }
        };
        wrap.appendChild(b);
      });
      box.append(tray, wrap);
    },

    timing(box, c, win, onClose) {
      const bar = h('div', 'ch-bar', '<div class="zone"></div><div class="mark"></div>'), mark = bar.querySelector('.mark');
      const stop = h('button', 'btn', 'STOP');
      let pos = 0, raf = 0, last = null, t = 0, running = true;
      const tick = now => {
        if (last != null) t += now - last;
        last = now; pos = 50 - 50 * Math.cos(t / 1900 * Math.PI * 2);
        mark.style.left = pos + '%';
        if (running) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      stop.onclick = () => {
        if (!running) return;
        if (pos >= 37 && pos <= 63) { running = false; cancelAnimationFrame(raf); win(); }
        else { no(bar); msg(box, pos < 37 ? 'Too early! The crew is not ready.' : 'Too late! Dead time crept in.'); }
      };
      onClose(() => { running = false; cancelAnimationFrame(raf); });
      box.append(bar, stop);
    }
  };

  window.Challenges = {
    render(box, c, win, onClose) {
      box.innerHTML = '';
      let won = false;
      GAMES[c.type](box, c, () => { if (!won) { won = true; win(); } }, onClose);
      box.appendChild(h('p', 'ch-msg'));
    }
  };
})();
