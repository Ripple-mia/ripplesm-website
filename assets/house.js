/* RippleSM hero: drag-to-orbit photoreal house with tracked hotspots. */
(function () {
  const VER = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  const TRADES = window.RIPPLE_TRADES || [];

  const stage = document.getElementById('stage'), canvas = document.getElementById('house');
  const ctx = canvas.getContext('2d'), spotsEl = document.getElementById('spots');
  const pop = document.getElementById('pop'), hint = document.getElementById('hint');
  const header = document.querySelector('.top'), copy = document.querySelector('.hero-copy');
  let manifest, frames = [], N = 0, pos = 0, vel = 0, dragging = false, lastX = 0, lastT = 0;
  let idle = true, idleDir = 1, lastInteract = 0, tiltX = 0, tiltY = 0, active = null;

  // ---------- trades grid: "before" photo, hover/tap reveals the finished job ----------
  const grid = document.getElementById('tradegrid');
  const touch = matchMedia('(hover: none)').matches;
  const HAS_PAIRS = !!window.RIPPLE_TRADE_PAIRS;          // set in index.html once the before/after photos exist
  TRADES.forEach(t => {
    const b = document.createElement('button');
    const pair = HAS_PAIRS && t.id !== 'realestate';
    b.className = 'trade reveal' + (t.wide ? ' wide' : '') + (pair ? ' pair' : '');
    const bgFor = which => pair ? `background-image:url(/assets/trades/${t.id}-${which}.jpg)`
                                : `background-image:url(/assets/house.jpg);background-position:${t.crop}`;
    b.innerHTML = (pair ? `<div class="bg before" style="${bgFor('before')}"></div><div class="bg after" style="${bgFor('after')}"></div>
        <span class="hint-pill">${touch ? 'Before' : 'Hover to finish the job'}</span>`
                        : `<div class="bg" style="${bgFor('after')}"></div>`) +
      `<div class="n">${t.n}</div><h3>${t.who}</h3><p>${t.h}</p>`;
    if (pair) {
      const set = e => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px'); };
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { set(e); b.classList.add('done'); } });
      b.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') b.classList.remove('done'); });
    }
    b.addEventListener('click', e => {
      document.getElementById('top').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => openCard(t.id), 500);
    });
    b.dataset.trade = t.id;
    grid.appendChild(b);
  });
  if (touch) {                          // phones: the page stops on each card, waits, then the job finishes itself
    const WAIT = 2000;                  // how long the "before" photo stays up, in ms
    grid.classList.add('scrolly'); document.documentElement.classList.add('card-stops');
    grid.style.setProperty('--wait', WAIT + 'ms');
    const cards = [...grid.querySelectorAll('.trade.pair')];
    let cur = null, timer = 0, ticking = false;
    const upd = () => {
      ticking = false; const mid = innerHeight / 2;
      const now = cards.find(c => { const r = c.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }) || null;
      if (now === cur) return;
      clearTimeout(timer); if (cur) cur.classList.remove('waiting');
      cur = now;
      if (!cur || cur.classList.contains('done')) return;
      cur.classList.add('waiting');
      timer = setTimeout(() => { now.classList.remove('waiting'); now.classList.add('done'); }, WAIT);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener('resize', upd); upd();
  }

  // ---------- hotspots ----------
  function buildSpots() {
    (manifest.spots || []).forEach(s => {
      const t = TRADES.find(x => x.id === s.id); if (!t) return;
      const el = document.createElement('div');
      el.className = 'spot off'; el.dataset.id = s.id;
      el.innerHTML = `<button aria-label="${t.name}"></button><span class="tag"><b>${t.n}</b>${t.name}</span>`;
      el.querySelector('button').addEventListener('click', e => { e.stopPropagation(); openCard(s.id); });
      el.querySelector('button').addEventListener('pointerdown', e => e.stopPropagation());
      spotsEl.appendChild(el); s.el = el;
    });
  }
  function spotAt(s, f) {             // interpolate key positions; null = hidden
    const k = s.keys; if (!k.length) return null;
    if (f < k[0][0] || f > k[k.length - 1][0]) return null;
    for (let i = 0; i < k.length - 1; i++) {
      const a = k[i], b = k[i + 1];
      if (f >= a[0] && f <= b[0]) {
        if (a[1] == null || b[1] == null) return null;
        const u = (f - a[0]) / Math.max(1, b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      }
    }
    const l = k[k.length - 1]; return l[1] == null ? null : [l[1], l[2]];
  }

  function openCard(id) {
    const t = TRADES.find(x => x.id === id); if (!t) return;
    active = id; idle = false; lastInteract = performance.now();
    document.getElementById('popk').textContent = t.n + ' · ' + t.who;
    document.getElementById('poph').textContent = t.h;
    document.getElementById('popp').textContent = t.p;
    document.getElementById('popl').innerHTML = t.l.map(x => `<li>${x}</li>`).join('');
    pop.classList.add('open'); document.body.classList.add('card-open');
    if (window.innerWidth <= 900) setTimeout(() => { const r = pop.getBoundingClientRect(); if (r.bottom > innerHeight) window.scrollBy({ top: r.bottom - innerHeight + 16, behavior: 'smooth' }); }, 350);
    document.querySelectorAll('.spot').forEach(e => e.classList.toggle('active', e.dataset.id === id));
    // turn the house so the chosen spot faces the viewer
    const s = manifest && manifest.spots.find(x => x.id === id);
    if (s && s.best != null) target = s.best;
    hint.classList.add('gone');
  }
  let target = null;
  document.getElementById('popback').onclick = () => document.getElementById('popx').click();
  document.getElementById('popx').onclick = () => { pop.classList.remove('open'); document.body.classList.remove('card-open'); active = null; document.querySelectorAll('.spot').forEach(e => e.classList.remove('active')); };

  // ---------- drawing ----------
  let cw = 0, ch = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect(); cw = r.width; ch = r.height;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  }
  function cover() {                    // frame -> canvas fit
    const iw = manifest.w, ih = manifest.h;
    const s = window.innerWidth > 900 ? Math.max(cw / iw, ch * 0.8 / ih) : Math.max(cw * 1.45 / iw, ch / ih);
    const dw = iw * s, dh = ih * s;
    return { s, ox: (cw - dw) / 2, oy: (ch - dh) / 2, dw, dh };
  }
  function draw() {
    if (!N) return;
    const f = Math.max(0, Math.min(N - 1, Math.round(pos)));
    const img = frames[f] && frames[f].complete && frames[f].naturalWidth ? frames[f] : nearestLoaded(f);
    if (!img) return;
    const c = cover();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(img, c.ox, c.oy, c.dw, c.dh);
    // hotspots in page coordinates
    const r = canvas.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    (manifest.spots || []).forEach(s => {
      if (!s.el) return;
      const p = spotAt(s, pos);
      if (!p) { s.el.classList.add('off'); s.sx = null; return; }
      const x = r.left - sr.left + c.ox + p[0] * c.dw, y = r.top - sr.top + c.oy + p[1] * c.dh;
      s.sx = x; s.sy = y;
      const cr = (document.body.classList.contains('card-open') ? pop : copy).getBoundingClientRect();
      const inCanvas = x > r.left - sr.left + 12 && x < r.right - sr.left - 12 && y > r.top - sr.top + 12 && y < r.bottom - sr.top - 40;
      const overCopy = sr.width > 900 && x < cr.right - sr.left + 10 && y > cr.top - sr.top - 10 && y < cr.bottom - sr.top + 10;
      const vis = inCanvas && !overCopy && x > 30 && x < sr.width - 30 && y > 80 && y < sr.height - 30;
      s.el.classList.toggle('off', !vis);
      s.el.classList.toggle('left', x > sr.width * 0.8);
      s.el.style.transform = `translate(${x}px,${y}px)`;
    });
  }
  function nearestLoaded(f) {
    for (let d = 1; d < N; d++) {
      if (frames[f - d] && frames[f - d].complete && frames[f - d].naturalWidth) return frames[f - d];
      if (frames[f + d] && frames[f + d].complete && frames[f + d].naturalWidth) return frames[f + d];
    }
    return null;
  }

  // ---------- interaction ----------
  const PX_PER_FRAME = () => Math.max(4, cw * 0.7 / N);
  stage.addEventListener('pointerdown', e => {
    dragging = true; idle = false; target = null; vel = 0; lastX = e.clientX; lastT = performance.now();
    downX = e.clientX; downY = e.clientY;
    stage.classList.add('dragging'); stage.setPointerCapture(e.pointerId); hint.classList.add('gone');
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX;
    const df = dx / PX_PER_FRAME();
    pos = Math.max(0, Math.min(N - 1, pos + df));
    vel = df / Math.max(1, now - lastT) * 16;
    lastX = e.clientX; lastT = now; lastInteract = now;
  });
  let downX = 0, downY = 0;
  const end = () => { dragging = false; stage.classList.remove('dragging'); lastInteract = performance.now(); };
  stage.addEventListener('pointerup', e => {
    end();
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;   // that was a drag, not a click
    // a click on the house: open the trade nearest to where they clicked (pool, rooms, panels, ...)
    const sr = stage.getBoundingClientRect(), x = e.clientX - sr.left, y = e.clientY - sr.top;
    let best = null, bd = Infinity;
    (manifest.spots || []).forEach(s => { if (s.sx == null) return; const d = Math.hypot(s.sx - x, s.sy - y); if (d < bd) { bd = d; best = s; } });
    if (best && bd < Math.max(140, canvas.getBoundingClientRect().width * 0.22)) { vel = 0; openCard(best.id); }
  }); stage.addEventListener('pointercancel', end);
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { pos = Math.max(0, pos - 3); idle = false; lastInteract = performance.now(); }
    if (e.key === 'ArrowRight') { pos = Math.min(N - 1, pos + 3); idle = false; lastInteract = performance.now(); }
    if (e.key === 'Escape') document.getElementById('popx').click();
  });

  function tick(now) {
    if (N) {
      if (!dragging) {
        if (target != null) { pos += (target - pos) * 0.08; if (Math.abs(target - pos) < .2) target = null; }
        else if (Math.abs(vel) > .02) { pos += vel; vel *= 0.93; }
        pos = Math.max(0, Math.min(N - 1, pos));
      }
      draw();
    }
    requestAnimationFrame(tick);
  }

  // ---------- load ----------
  fetch('/assets/orbit/manifest.json?' + VER).then(r => r.json()).then(m => {
    manifest = m; N = m.frames; resize(); buildSpots();
    const bar = document.getElementById('loadbar'); let loaded = 0;
    const order = [m.start || 0];          // the starting view first, then every 8th frame, then fill in
    for (let step of [8, 4, 2, 1]) for (let i = 0; i < N; i += step) if (!order.includes(i)) order.push(i);
    order.forEach((i, k) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { loaded++; bar.style.width = (loaded / N * 100) + '%'; if (loaded === N) document.getElementById('loader').classList.add('done'); };
      setTimeout(() => { im.src = `/assets/orbit/${String(i).padStart(3, '0')}.webp`; }, k < 12 ? 0 : 20 + k * 6);
      frames[i] = im;
    });
    pos = m.start || 0;
    window.RIPPLE_HOUSE = { manifest: m, cover, spotAt, pos: () => pos };   // used by Site Studio to move the dots
    requestAnimationFrame(tick);
  });
  window.addEventListener('resize', resize);

  // ---------- header + reveals ----------
  const onScroll = () => header.classList.toggle('solid', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  document.querySelectorAll('.reveal, .pillar, .steps li').forEach(el => { el.classList.add('reveal'); io.observe(el); });
})();
