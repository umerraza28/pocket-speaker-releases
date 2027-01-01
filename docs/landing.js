'use strict';
// Motion for the download page: GSAP scroll scenes, live glass and small responses to the pointer.
// Without this file, or with reduced motion, the page still reads from top to bottom.
(() => {
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const clock = () => performance.now() / 1000;

/* ---------- A stand-in for the PC's sound ---------- */
const sound = new PcSound();
// Rolling swells of different heights, so the glass shows a landscape.
const bump = (t, every, shift, wide) => Math.exp(-(((((t + shift) % every) - every / 2) / wide) ** 2));
const wave = t => {
  const phrase = t % 34;
  if (phrase > 9 && phrase < 13.5) return .12 + .02 * Math.sin(t * 9);   // A quiet stretch, so the drop can be seen.
  return Math.min(1, .42 + .16 * Math.sin(t * 1.7) * Math.sin(t * .41 + 2) + .1 * Math.sin(t * .93 + 1) + .18 * bump(t, 6.1, 0, .9) + .1 * bump(t, 2.3, .7, .3));
};
for (let t = clock() - 40; t < clock(); t += .05) sound.put(wave(t), t);
let beat = null;
setInterval(() => { const t = clock(); sound.put(beat ? beat.level() : wave(t), t); }, 50);

const glasses = [];
function glassOn(canvas, look = 'play', options = {}) {
  const g = new Glass(canvas, sound, options); g.set(look); glasses.push(g);
  const poke = (e, a) => {
    const r = canvas.getBoundingClientRect();
    g.touch.x = (e.clientX - r.left) / r.width; g.touch.to = a;
    g.touch.y = (e.clientY - r.top) / r.height;
  };
  canvas.addEventListener('pointermove', e => poke(e, .55));
  canvas.addEventListener('pointerdown', e => poke(e, .95));
  return g;
}

/* ---------- The phone and the PC window, drawn live ---------- */
const svg = (w, h, inner, extra = '') => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" ${extra}>${inner}</svg>`;
const BARS = svg(70, 14, '<g fill="#fff"><rect y="9" width="3" height="5"/><rect x="5" y="6" width="3" height="8"/><rect x="10" y="3" width="3" height="11"/><rect x="15" width="3" height="14"/><path d="M33 13l-8-8a12 12 0 0 1 16 0z"/><rect x="46" y="1" width="21" height="12" rx="3"/><rect x="68" y="5" width="2" height="4"/></g>');
const PAUSE = svg(14, 18, '<rect width="5" height="18" rx="1.5"/><rect x="9" width="5" height="18" rx="1.5"/>', 'fill="currentColor"');
const PLAY = svg(16, 18, '<path d="M1 2v14c0 1 1.2 1.600 2 1l11-7c.8-.5.800-1.500 0-2L3 1C2.200.4 1 1 1 2Z"/>', 'fill="currentColor"');
// A pattern that looks like a code but is not one, so nobody scans a dead link.
function pattern() {
  let seed = 7, cells = '';
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, n = 25;
  const eye = (x, y) => x < 8 && y < 8 || x > n - 9 && y < 8 || x < 8 && y > n - 9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!eye(x, y) && rnd() > .52) cells += `M${x} ${y}h1v1h-1z`;
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) cells += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"><path fill="#0d0b0e" fill-rule="evenodd" d="${cells}"/></svg>`;
}
const STATES = {
  live: {look: 'play', chip: 'Live', title: 'Playing from your PC', behind: 'Straight from your PC', button: PAUSE + 'Pause listening',
    rows: [['Background mode', 'For a locked phone. Adds delay.', 'off'], ['Keep screen awake', 'Sleep would drop live sound.', 'on']]},
  background: {look: 'play', chip: 'Background', title: 'Playing from your PC', behind: 'A few seconds behind', button: PAUSE + 'Pause listening',
    rows: [['Background mode', 'On. You can lock your phone.', 'on'], ['Keep screen awake', 'Not needed in Background mode.', 'off']]},
  ready: {look: 'calm', chip: 'Ready', title: 'Hear your PC\non this phone', behind: '', button: PLAY + 'Listen on this phone',
    rows: [['Your PC keeps playing too', 'The phone is added, not switched to.'], ['Same Wi-Fi', 'Sound goes straight from PC to phone.']]},
  scan: {look: 'calm', chip: 'Ready', title: '', behind: '', button: '', rows: []},
};
function phone(slot, state) {
  const el = document.createElement('div'); el.className = 'device';
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'The Pocket Speaker page on a phone');
  el.innerHTML = `<div class="screen"><canvas></canvas><div class="veil"></div><div class="bar"><span>9:41</span>${BARS}</div>
    <span class="chip"><i></i><span></span></span><span class="q">?</span><div class="head"></div><div class="jump">Jump to live &#9193;&#xFE0E;</div>
    <div class="axis"><span>30 sec ago</span><span>Now</span></div>
    <div class="words"><h4></h4><p class="source"><span>192.0.2.24</span><span></span></p><div class="pbtn"></div><div class="card"></div></div>
    <div class="cam"><div class="frame">${pattern()}</div><p>Open link</p></div><div class="ripple"></div></div>`;
  slot.textContent = ''; slot.append(el);
  const screen = $('.screen', el), glass = glassOn($('canvas', el), STATES[state].look, {ribs: 17});
  const show = name => {
    const s = STATES[name]; screen.dataset.state = name; glass.set(s.look);
    $('.chip span', el).textContent = s.chip; $('h4', el).textContent = s.title;
    $('.source span:last-child', el).textContent = s.behind; $('.pbtn', el).innerHTML = s.button;
    $('.card', el).innerHTML = s.rows.map(([a, b, sw]) => `<div class="row"><span><b>${a}</b><small>${b}</small></span>${sw ? `<i class="sw ${sw === 'on' ? 'on' : ''}"></i>` : ''}</div>`).join('');
  };
  show(state);
  const fit = () => { el.style.transform = `scale(${slot.clientWidth / 414})`; };
  new ResizeObserver(fit).observe(slot); fit();
  return {el, screen, glass, show};
}
function pcWindow(slot) {
  const el = document.createElement('div'); el.className = 'pc';
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Pocket Speaker on the PC: the installer, then its window with a code to scan');
  el.innerHTML = `<div class="pcwin"><div class="left"><canvas></canvas><span class="chip"><i></i><span>Sharing</span></span>
      <div class="lead"><h4></h4><p></p><span class="pill">${PAUSE}Pause sharing</span></div></div>
    <div class="side"><h4>Add a phone</h4><p>Scan with the phone’s camera, on the same Wi-Fi.</p>
      <div class="code">${pattern()}<em>Your code shows here</em><div class="scanline"></div></div>
      <div class="address"><span><small>PC address</small><b>192.0.2.24:8765</b></span><span>Copy link</span></div>
      <div class="slots"><span></span><span>${'<i></i>'.repeat(6)}</span></div>
      <div class="foot"><span>Version 1.0.3</span><b>Close</b></div></div></div>
    <div class="setup"><div class="title"><span>Pocket Speaker Setup</span><span>&#10005;</span></div><div class="art"><canvas></canvas></div>
      <div class="bottom-row"><div><h4>Hear your PC on your phone</h4><p>Installs for this Windows account. Free, no sign-up.</p><label><i class="sw on"></i>Create a desktop shortcut</label></div><span class="pill">Install</span></div></div>`;
  slot.textContent = ''; slot.classList.add('live'); slot.append(el);
  const [main, setup] = $$('canvas', el);
  glassOn(main, 'play', {ribs: 22}); glassOn(setup, 'play', {ribs: 40});
  const joined = on => {
    $('.lead h4', el).textContent = on ? 'One phone\nis listening' : 'Ready for\na phone';
    $('.lead p', el).textContent = on ? 'Your PC keeps playing too, and stays awake.' : 'Scan the code with your phone’s camera.';
    $('.slots span', el).textContent = `${on ? 1 : 0} of 6 places used`;
    $('.slots i', el).classList.toggle('on', on);
  };
  joined(false);
  const fit = () => { el.style.transform = `scale(${slot.clientWidth / 940})`; };
  new ResizeObserver(fit).observe(slot); fit();
  return {el, joined, setup: $('.setup', el), scanline: $('.scanline', el)};
}

const heroPhone = phone($('.hero-phone'), 'live');
const demoPhone = phone($('.demo-phone'), 'live');
const stepPhone = phone($('.step-phone'), 'ready');
const pc = pcWindow($('.pc-slot'));
glassOn($('.portal-glass'), 'play', {rib: 46});
glassOn($('.mark canvas'), 'play', {ribs: 14});

/* ---------- Live and Background, on the demo phone ---------- */
const lag = {v: 0};
function setLag(v) {
  const paint = () => { demoPhone.glass.lag = lag.v; $('.head', demoPhone.el).style.left = `${100 - lag.v / 30 * 100}%`; };
  if (window.gsap && !reduced) gsap.to(lag, {v, duration: 1.4, ease: 'expo.out', onUpdate: paint, overwrite: true});
  else { lag.v = v; paint(); }
}
function mode(name) {
  demoPhone.show(name); setLag(name === 'background' ? 6.5 : 0);
  for (const b of $$('.mode')) b.setAttribute('aria-pressed', String(b.dataset.mode === name));
}
for (const b of $$('.mode')) b.addEventListener('click', () => mode(b.dataset.mode));
$('.jump', demoPhone.el).addEventListener('click', () => mode('live'));

/* ---------- The demo beat: a short loop made in the browser ---------- */
function startBeat() {
  const ac = new AudioContext(), out = ac.createGain(), meter = ac.createAnalyser(), data = new Float32Array(1024);
  meter.fftSize = 1024; out.gain.value = .5; out.connect(meter); meter.connect(ac.destination);
  const noise = ac.createBuffer(1, ac.sampleRate / 10, ac.sampleRate);
  noise.getChannelData(0).forEach((_, i, a) => { a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3; });
  const tone = (t, from, to, dur, vol, type = 'sine') => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur);
  };
  const hat = (t, vol) => { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(t); };
  const notes = [55, 55, 65.4, 49];
  let next = ac.currentTime + .05, n = 0;
  const timer = setInterval(() => {
    while (next < ac.currentTime + .2) {
      if (n % 4 === 0) tone(next, 150, 42, .34, .9);
      if (n % 2 === 1) hat(next, n % 4 === 3 ? .35 : .18);
      if (n % 8 === 6) tone(next, notes[(n >> 3) % 4] * 4, notes[(n >> 3) % 4] * 4, .22, .18, 'triangle');
      if (n % 4 === 2) tone(next, notes[(n >> 4) % 4], notes[(n >> 4) % 4], .24, .5, 'triangle');
      next += .13; n++;
    }
  }, 40);
  return {
    level() { meter.getFloatTimeDomainData(data); let s = 0; for (const v of data) s += v * v; return Math.min(1, Math.max(0, (10 * Math.log10(s / data.length + 1e-9) + 42) / 38)); },
    stop() { clearInterval(timer); ac.close(); },
  };
}
const beatButton = $('.beat');
function setBeat(on) {
  if (on === !!beat) return;
  if (on) { try { beat = startBeat(); } catch { return; } } else { beat.stop(); beat = null; }
  beatButton.setAttribute('aria-pressed', String(on));
  $('span', beatButton).textContent = on ? 'Stop the beat' : 'Play a demo beat';
}
beatButton.addEventListener('click', () => setBeat(!beat));
document.addEventListener('visibilitychange', () => { if (document.hidden) setBeat(false); });

/* ---------- Three steps ---------- */
const items = $$('.steps li'), tapRipple = $('.ripple', stepPhone.el);
let step = -1, pending = [];
const later = (s, f) => pending.push(setTimeout(f, s * 1000));
function setStep(n) {
  if (n === step) return;
  const first = step < 0; step = n;
  pending.forEach(clearTimeout); pending = [];
  items.forEach((li, i) => { li.classList.toggle('now', i === n); });
  const move = window.gsap && !reduced && !first;
  const to = (el, vars) => window.gsap && gsap[move ? 'to' : 'set'](el, {duration: .8, ease: 'expo.out', overwrite: 'auto', ...vars});
  to(pc.setup, {autoAlpha: n === 0 ? 1 : 0, scale: n === 0 ? 1 : .86, y: n === 0 ? 0 : 60});
  to(stepPhone.el.parentNode, {autoAlpha: n === 0 ? 0 : 1, y: n === 0 ? 90 : 0});
  if (window.gsap) { gsap.killTweensOf(pc.scanline); gsap.set(pc.scanline, {opacity: 0, y: 0}); }
  pc.joined(false);
  if (n === 1) {
    stepPhone.show('scan');
    if (window.gsap && !reduced) gsap.fromTo(pc.scanline, {y: 0, opacity: 1}, {y: 182, duration: 1.3, ease: 'power1.inOut', yoyo: true, repeat: -1});
  } else stepPhone.show('ready');
  if (n === 2) {
    const listen = () => { stepPhone.show('live'); pc.joined(true); };
    if (reduced || !window.gsap) listen();
    else {
      later(.9, () => {
        const b = $('.pbtn', stepPhone.el);
        gsap.fromTo(b, {scale: 1}, {scale: .94, duration: .12, yoyo: true, repeat: 1});
        gsap.fromTo(tapRipple, {x: 195, y: b.offsetTop + b.offsetParent.offsetTop + 30, scale: .2, opacity: .7}, {scale: 4, opacity: 0, duration: .7, ease: 'power2.out'});
      });
      later(1.25, listen);
    }
  }
}
setStep(reduced ? 2 : 0);

/* ---------- Six places ---------- */
const ribs = $('.ribs'), count = $('.places output');
for (let i = 0; i < 6; i++) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'rib';
  b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', `Place ${i + 1}`);
  b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); tally(); });
  ribs.append(b);
}
const tally = () => { count.textContent = $$('.rib[aria-pressed=true]').length; };
const fill = n => { $$('.rib').forEach((b, i) => b.setAttribute('aria-pressed', String(i < n))); tally(); };

/* ---------- Film ---------- */
const video = $('video'), box = $('.film-box'), play = $('.play');
video.controls = false;
play.addEventListener('click', () => video.play());
video.addEventListener('play', () => { box.classList.add('playing'); video.controls = true; delete box.dataset.cursor; setBeat(false); });
video.addEventListener('ended', () => { box.classList.remove('playing'); video.controls = false; box.dataset.cursor = 'Play'; });
box.addEventListener('click', e => { if (e.target === video && !box.classList.contains('playing')) video.play(); });

/* ---------- Questions ---------- */
for (const d of $$('.faq details')) {
  const panel = $('div', d);
  $('summary', d).addEventListener('click', e => {
    if (!window.gsap || reduced) return;
    e.preventDefault();
    const opening = !d.open || d.classList.contains('closing');
    const done = () => { if (!opening) { d.open = false; d.classList.remove('closing'); } gsap.set(panel, {clearProps: 'height'}); window.ScrollTrigger?.refresh(); };
    d.classList.toggle('closing', !opening);
    if (opening) { if (!d.open) gsap.set(panel, {height: 0}); d.open = true; }
    gsap.to(panel, {height: opening ? $('p', panel).offsetHeight : 0, duration: .6, ease: 'expo.out', overwrite: true, onComplete: done});
  });
}

/* ---------- Headline size: each line fills the width ---------- */
function fitLines() {
  const lines = $$('.hero .line');
  const sizes = lines.map(line => {
    line.style.fontSize = '100px';
    return 100 * line.clientWidth / $('.fit', line).getBoundingClientRect().width * .998;
  });
  // On short screens the headline gives way, so the download button stays in view.
  const tall = sizes.reduce((sum, s) => sum + s * .86, 0), k = Math.min(1, innerHeight * .52 / tall);
  lines.forEach((line, i) => { line.style.fontSize = `${sizes[i] * k}px`; });
}

/* ---------- Pause motion ---------- */
const motion = $('.motion');
motion.addEventListener('click', () => {
  const paused = !Glass.paused; Glass.paused = paused;
  motion.setAttribute('aria-pressed', String(paused)); motion.textContent = paused ? 'Play motion' : 'Pause motion';
});

/* ---------- Header colour ---------- */
const header = $('.top');
function headerTheme() {
  const y = 40;
  let theme = 'red';
  for (const s of $$('main > section, .stage > section, footer')) {
    const r = s.getBoundingClientRect();
    if (s.classList.contains('portal') && stageZoomed() && zoom < .62) continue;   // Not open yet.
    if (r.top <= y && r.bottom > y) theme = s.dataset.theme;
  }
  header.dataset.theme = theme;
}
let lastY = 0, queued = false;
function onScroll() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const y = scrollY;
    header.classList.toggle('solid', y > 24 && !(stageZoomed() && y < zoomEnd));
    header.classList.toggle('away', y > innerHeight && y > lastY + 4 && !header.contains(document.activeElement));
    if (y < lastY - 4 || y <= innerHeight) header.classList.remove('away');
    lastY = y; headerTheme();
  });
}
const stageZoomed = () => $('.stage').classList.contains('zoom');
let zoomEnd = 0, zoom = 0;
addEventListener('scroll', onScroll, {passive: true});

if (!window.gsap || reduced) { fitLines(); document.fonts.ready.then(fitLines); addEventListener('resize', () => { fitLines(); onScroll(); }); onScroll(); return; }

/* ---------- GSAP ---------- */
gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);
const smoother = fine ? ScrollSmoother.create({wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.1, effects: false}) : null;
for (const a of $$('a[href^="#"]')) a.addEventListener('click', e => {
  const target = $(a.getAttribute('href'));
  if (!target || !smoother) return;
  e.preventDefault(); smoother.scrollTo(target, true, 'top top'); try { history.replaceState(null, '', a.getAttribute('href')); } catch {}   // A framed preview can refuse.
});

document.fonts.ready.then(() => {
  fitLines();
  addEventListener('resize', fitLines);

  // The opening: words rise, then the phone.
  const heroSplit = SplitText.create('.hero .fit', {type: 'words', wordsClass: 'word', mask: 'words'});
  fitLines();
  gsap.from(heroSplit.words, {yPercent: 118, duration: 1.2, ease: 'expo.out', stagger: .08});
  gsap.from(['.hero-lead', '.hero-cta'], {y: 40, autoAlpha: 0, duration: 1, ease: 'expo.out', delay: .45, stagger: .08});
  gsap.from(heroPhone.el.parentNode, {y: () => innerHeight * .45, duration: 1.4, ease: 'expo.out', delay: .25});
  gsap.from(header, {autoAlpha: 0, duration: .8, delay: .5, clearProps: 'opacity,visibility'});   // Fade only: its slide belongs to CSS.

  const mm = gsap.matchMedia();
  mm.add('(min-width: 1001px) and (min-height: 600px)', () => {
    const stage = $('.stage'), portal = $('.portal'), slot = $('.hero-phone'), lines = $$('.hero .line');
    stage.classList.add('zoom'); fitLines();
    // Where the phone's screen sits once it has risen, as a clip of the whole stage.
    const rise = () => Math.min(0, 92 - slot.offsetTop);
    const screenClip = () => {
      const w = slot.offsetWidth, s = w / 414, left = slot.offsetLeft + 12 * s, top = slot.offsetTop + rise() + 12 * s;
      const right = stage.clientWidth - left - 390 * s, bottom = Math.max(0, stage.clientHeight - top - 844 * s);
      return `inset(${top}px ${right}px ${bottom}px ${left}px round ${52 * s}px)`;
    };
    const tl = gsap.timeline({scrollTrigger: {trigger: stage, start: 'top top', end: '+=190%', pin: true, scrub: smoother ? true : .6, invalidateOnRefresh: true,
      onRefresh: self => { zoomEnd = self.end; }, onUpdate: self => { zoom = self.progress; onScroll(); }}});
    tl.to(lines[0], {xPercent: -9, y: -60, ease: 'none', duration: 1}, 0)
      .to(lines[1], {xPercent: 9, y: -60, ease: 'none', duration: 1}, 0)
      .to(['.hero-lead', '.hero-cta'], {y: -80, autoAlpha: 0, duration: .5, ease: 'power1.in'}, 0)
      .to(slot, {y: rise, duration: 1, ease: 'power2.inOut'}, 0)
      .fromTo(portal, {autoAlpha: 0, clipPath: screenClip}, {autoAlpha: 1, duration: .25, immediateRender: false}, .9)
      .to(portal, {clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 1.2, ease: 'power2.inOut'}, 1.1)
      .from('.portal h2, .portal p', {y: 90, autoAlpha: 0, duration: .6, stagger: .15, ease: 'power3.out'}, 1.9)
      // Once the glass fills the screen, put away what is under it: its bright words showed as a hairline below.
      .set('.hero', {visibility: 'hidden'}, 2.35)
      .set(stage, {backgroundColor: '#0d0b0e'}, 2.35)
      .to({}, {duration: .5});
    gsap.set(portal, {autoAlpha: 0});

    // The steps stay on screen while scrolling moves through them.
    const how = $('.how'), bars = $$('.steps li > i');
    how.classList.add('pinned');
    const st = ScrollTrigger.create({trigger: how, start: 'top top', end: '+=220%', pin: true, invalidateOnRefresh: true,
      onUpdate: self => {
        const p = self.progress * 3;
        bars.forEach((bar, i) => { bar.style.transform = `scaleX(${Math.max(0, Math.min(1, p - i))})`; });
        setStep(Math.min(2, Math.floor(p)));
      }});
    items.forEach((li, i) => { $('button', li).onclick = () => { const y = st.start + (st.end - st.start) * (i + .5) / 3; smoother ? smoother.scrollTo(y, true) : scrollTo({top: y, behavior: 'smooth'}); }; });

    return () => { stage.classList.remove('zoom'); how.classList.remove('pinned'); items.forEach(li => { $('button', li).onclick = null; }); };
  });

  mm.add('(max-width: 1000px), (max-height: 599px)', () => {
    // No pinning on small screens: the three steps play by themselves while in view.
    let timer = 0;
    const bars = $$('.steps li > i');
    const show = i => { bars.forEach((b, k) => { b.style.transform = `scaleX(${k <= i ? 1 : 0})`; }); setStep(i); };
    const loop = () => { clearInterval(timer); timer = setInterval(() => { if (!Glass.paused) show((step + 1) % 3); }, 3600); };
    const st = ScrollTrigger.create({trigger: '.steps', start: 'top 80%', endTrigger: '.scene', end: 'bottom 20%',
      onToggle: self => { if (self.isActive) { show(Math.max(0, step)); loop(); } else clearInterval(timer); }});
    items.forEach((li, i) => { $('button', li).onclick = () => { show(i); loop(); }; });
    return () => { clearInterval(timer); st.kill(); items.forEach(li => { $('button', li).onclick = null; }); };
  });

  // Headlines rise word by word.
  for (const el of $$('[data-split]')) {
    if (el.closest('.portal')) continue;
    const split = SplitText.create(el, {type: 'words', wordsClass: 'word', mask: 'words'});
    gsap.from(split.words, {yPercent: 118, duration: 1.1, ease: 'expo.out', stagger: .06, scrollTrigger: {trigger: el, start: 'top 88%'}});
  }
  // 30 counts up.
  const num = $('[data-count]'), n = {v: 0};
  gsap.to(n, {v: 30, duration: 1.8, ease: 'power3.out', onUpdate: () => { num.textContent = Math.round(n.v); }, scrollTrigger: {trigger: num, start: 'top 80%'}});
  gsap.from(demoPhone.el.parentNode, {yPercent: 18, rotate: 5, ease: 'none', scrollTrigger: {trigger: '.demo', start: 'top bottom', end: 'top 10%', scrub: true}});
  gsap.fromTo(box, {scale: .72, borderRadius: 64}, {scale: 1, borderRadius: innerWidth > 860 ? 28 : 0, ease: 'none', scrollTrigger: {trigger: '.film', start: 'top bottom', end: 'center center', scrub: true}});
  // Places fill one by one.
  fill(0);
  ScrollTrigger.create({trigger: '.places', start: 'top 85%', end: 'top 25%', onUpdate: self => fill(Math.ceil(self.progress * 6)), onLeave: () => fill(6)});
  gsap.from('.specs > div', {y: 70, autoAlpha: 0, duration: .9, ease: 'expo.out', stagger: .09, scrollTrigger: {trigger: '.specs', start: 'top 88%'}});
  gsap.from('.limits dd', {y: 30, autoAlpha: 0, duration: .8, ease: 'expo.out', scrollTrigger: {trigger: '.limits dl', start: 'top 70%'}, stagger: .1});
  gsap.from('.mark', {yPercent: 30, rotate: -8, ease: 'none', scrollTrigger: {trigger: '.end', start: 'top bottom', end: 'center center', scrub: true}});

  ScrollTrigger.sort(); ScrollTrigger.refresh(); onScroll();
});

/* ---------- Pointer details ---------- */
if (fine) {
  for (const m of $$('.magnet')) {
    const x = gsap.quickTo(m, 'x', {duration: .5, ease: 'power3'}), y = gsap.quickTo(m, 'y', {duration: .5, ease: 'power3'});
    m.addEventListener('pointermove', e => { const r = m.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .22); y((e.clientY - r.top - r.height / 2) * .32); });
    m.addEventListener('pointerleave', () => { x(0); y(0); });
  }
  const cursor = $('.cursor'), label = $('span', cursor);
  const cx = gsap.quickTo(cursor, 'x', {duration: .35, ease: 'power3'}), cy = gsap.quickTo(cursor, 'y', {duration: .35, ease: 'power3'});
  addEventListener('pointermove', e => {
    cx(e.clientX); cy(e.clientY);
    const at = e.target.closest?.('[data-cursor]');
    cursor.classList.toggle('on', !!at);
    if (at) label.textContent = at.dataset.cursor;
    // The hero phone leans toward the pointer.
    if (scrollY < innerHeight * .4) gsap.to(heroPhone.screen.parentNode, {rotationY: (e.clientX / innerWidth - .5) * 12, rotationX: (.5 - e.clientY / innerHeight) * 6, transformPerspective: 1400, duration: .9, ease: 'power3', overwrite: 'auto'});
  }, {passive: true});
}
})();
