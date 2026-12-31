// Character rigs. Each pose is a stack of same-sized layers cut from the original vector art,
// so a single part (finger, eyelid, mouth, earring) can move on its own.
(function () {
  const POSES = {
    hello: { w: 507, h: 884, parts: { 'finger-l': [7.3, 43.6], 'finger-r': [14.6, 43.6], earring: [65.3, 39.3] } },
    story: { w: 814, h: 1022, parts: { blink: null } },
    work: { w: 584, h: 840, parts: { blink: null, 'type-a': null, 'type-b': null, 'type-c': null, 'type-d': null, earring: [40.1, 33.6] } },
    call: { w: 861, h: 987, parts: { 'mouth-closed': null, 'mouth-half': null, earring: [73.3, 52.8] } },
    love: { w: 702, h: 1010, parts: { earring: [36.8, 51.3] } }
  };
  const QUIPS = {
    hello: ['Peace! ✌', 'Hi player!', 'Hehe, that tickles!'],
    story: ['Psst… keep reading!', 'No peeking. Okay, peek.'],
    work: ['Shh, typing a banger.', 'One more draft…', 'Ctrl + S! Saved.'],
    call: ['Hold on, I’m on a call!', 'Ring ring!'],
    love: ['Aww, thank you!', 'Right back at you!']
  };
  const img = (src, cls, style) => `<img src="assets/girl/${src}.png" class="${cls}" alt="" draggable="false"${style ? ` style="${style}"` : ''}>`;

  function html(name) {
    const P = POSES[name];
    let back = '', front = '';
    if (name === 'hello') {
      back = img('hello-cloud', 'cloud', 'left:-19.5%;top:12.2%;width:134.3%')
        + img('spark', 'spark s1', 'left:-13%;top:13%;width:23%')
        + img('spark', 'spark s2', 'left:105%;top:54%;width:19%')
        + img('spark', 'spark s3', 'left:96%;top:73%;width:14%');
    }
    let layers = img(name, 'layer base');
    for (const [part, pivot] of Object.entries(P.parts))
      layers += img(`${name}-${part}`, `layer ${part}`, pivot ? `transform-origin:${pivot[0]}% ${pivot[1]}%` : '');
    if (name === 'work') front = '<div class="glyphs" aria-hidden="true"></div>';
    if (name === 'call') front = '<div class="waves" aria-hidden="true"><i></i><i></i><i></i></div>';
    if (name === 'love') front = `<div class="pulse-heart">${PX.svg('heart')}</div>`;
    return `<div class="rig rig-${name}" style="--ar:${P.w / P.h};aspect-ratio:${P.w}/${P.h}" tabindex="0" role="img" aria-label="Pixel-art illustration of Kholoud">
      <div class="rig-bob">${back}${layers}${front}</div><span class="quip"></span></div>`;
  }

  // wire up the living details; returns a cleanup function
  function mount(root) {
    const rig = root.querySelector('.rig');
    if (!rig) return () => {};
    const name = [...rig.classList].find(c => c.startsWith('rig-')).slice(4);
    const timers = [];
    let q = 0;
    const poke = () => {
      const bubble = rig.querySelector('.quip'), r = rig.getBoundingClientRect();
      bubble.textContent = QUIPS[name][q++ % QUIPS[name].length];
      rig.classList.remove('poked'); void rig.offsetWidth; rig.classList.add('poked');
      PX.Sound.play('coin'); PX.FX.burst(r.left + r.width / 2, r.top + r.height * .35, 22);
      clearTimeout(rig.t); rig.t = setTimeout(() => rig.classList.remove('poked'), 1600);
    };
    rig.addEventListener('click', poke);
    rig.addEventListener('keydown', e => { if (e.key === 'Enter') { e.stopPropagation(); poke(); } });

    if (name === 'work') {
      const box = rig.querySelector('.glyphs'), chars = ['A', 'ض', '#', '!', '✦', 'ك', '?', '…', 'Aa', '♥'];
      timers.push(setInterval(() => {
        if (document.hidden) return;
        const s = document.createElement('span');
        s.textContent = chars[Math.random() * chars.length | 0];
        s.style.setProperty('--dx', (Math.random() * 120 - 30) + '%');
        box.appendChild(s); setTimeout(() => s.remove(), 1900);
      }, 420));
    }
    if (name === 'love') {
      const bob = rig.querySelector('.rig-bob');
      timers.push(setInterval(() => {
        if (document.hidden) return;
        const s = document.createElement('div');
        s.className = 'float-heart'; s.innerHTML = PX.svg('heart');
        s.style.setProperty('--dx', (Math.random() * 90 - 45) + 'vmin');
        s.style.setProperty('--sz', (6 + Math.random() * 9) + '%');
        bob.appendChild(s); setTimeout(() => s.remove(), 3200);
      }, 600));
    }
    return () => timers.forEach(clearInterval);
  }

  // mouth: 'open' is the original drawing; the other two cover it
  function mouth(rig, state) {
    rig.querySelector('.mouth-closed').style.opacity = state === 'closed' ? 1 : 0;
    rig.querySelector('.mouth-half').style.opacity = state === 'half' ? 1 : 0;
  }

  // every image a pose needs, for the loading bar
  const files = () => Object.entries(POSES).flatMap(([name, P]) => [name, ...Object.keys(P.parts).map(p => `${name}-${p}`)])
    .concat('hello-cloud', 'spark').map(f => `assets/girl/${f}.png`);

  window.Girl = { html, mount, mouth, files };
})();
