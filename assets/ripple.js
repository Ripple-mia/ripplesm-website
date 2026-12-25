/* RippleSM contact section: real-time water surface (height-field wave simulation).
   Drops fall where the logo's droplet is; the cursor drags a wake through the water. */
(function () {
  const sec = document.getElementById('contact'); if (!sec) return;
  const view = document.createElement('canvas'); view.className = 'water';
  sec.prepend(view);
  const vctx = view.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W, H, cur, prev, bg, img, off, octx, running = false, last = 0, nextDrop = 0;
  const SCALE = 3;                     // simulation cell = 3 css px, then smoothly upscaled

  function build() {
    const r = sec.getBoundingClientRect();
    W = Math.max(60, Math.round(r.width / SCALE)); H = Math.max(40, Math.round(r.height / SCALE));
    cur = new Float32Array(W * H); prev = new Float32Array(W * H);
    view.width = W; view.height = H;
    off = document.createElement('canvas'); off.width = W; off.height = H; octx = off.getContext('2d');
    // the "floor" the light refracts through: deep ocean blue, a teal glow in the middle, faint sand texture
    const g = octx.createRadialGradient(W * .5, H * .42, 4, W * .5, H * .5, Math.max(W, H) * .75);
    g.addColorStop(0, '#1b5f86'); g.addColorStop(.35, '#0d3a63'); g.addColorStop(.7, '#082447'); g.addColorStop(1, '#040f1f');
    octx.fillStyle = g; octx.fillRect(0, 0, W, H);
    const base = octx.getImageData(0, 0, W, H);
    for (let i = 0; i < base.data.length; i += 4) {         // subtle grain so refraction has something to bend
      const n = (Math.random() - .5) * 10; base.data[i] += n; base.data[i + 1] += n; base.data[i + 2] += n;
    }
    bg = base.data; img = octx.createImageData(W, H);
    render();
  }

  function drop(x, y, r, s) {          // push the surface down in a soft circle
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j); if (d > r) continue;
      const xx = x + i | 0, yy = y + j | 0; if (xx < 1 || yy < 1 || xx >= W - 1 || yy >= H - 1) continue;
      cur[yy * W + xx] -= s * (Math.cos(d / r * Math.PI) + 1) * .5;
    }
  }

  function step() {
    for (let y = 1; y < H - 1; y++) {
      const row = y * W;
      for (let x = 1; x < W - 1; x++) {
        const i = row + x;
        prev[i] = ((cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) * .5 - prev[i]) * .986;
      }
    }
    const t = cur; cur = prev; prev = t;
  }

  function render() {
    const d = img.data;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const dx = cur[i - 1] - cur[i + 1], dy = cur[i - W] - cur[i + W];
        // refraction: look up the floor colour slightly displaced by the surface slope
        let sx = x + (dx * 2.2 | 0), sy = y + (dy * 2.2 | 0);
        sx = sx < 0 ? 0 : sx >= W ? W - 1 : sx; sy = sy < 0 ? 0 : sy >= H ? H - 1 : sy;
        const s = (sy * W + sx) * 4, o = i * 4;
        // light from the top-left: bright crests, dark troughs; warm gold-white sheen
        const light = dx + dy;
        const shade = light * 9;
        const spec = light > 0 ? Math.min(150, light * light * 5) : 0;
        d[o] = bg[s] + shade * .8 + spec;
        d[o + 1] = bg[s + 1] + shade * .9 + spec * .9;
        d[o + 2] = bg[s + 2] + shade + spec * .7;
        d[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    vctx.imageSmoothingEnabled = true; vctx.drawImage(off, 0, 0);
  }

  function loop(t) {
    if (!running) return;
    if (t > nextDrop) {                 // a droplet falls into the middle every few seconds
      drop(W * .5 + (Math.random() - .5) * 4, H * .3, 3, 7);
      nextDrop = t + 2600 + Math.random() * 1400;
    }
    step(); step(); render();
    requestAnimationFrame(loop);
  }

  // cursor / finger leaves a gentle wake
  let lx = -1, ly = -1;
  sec.addEventListener('pointermove', e => {
    const r = sec.getBoundingClientRect();
    const x = (e.clientX - r.left) / SCALE, y = (e.clientY - r.top) / SCALE;
    if (Math.hypot(x - lx, y - ly) > 3) { drop(x, y, 2, 1.6); lx = x; ly = y; }
  });
  sec.addEventListener('pointerdown', e => {
    const r = sec.getBoundingClientRect(); drop((e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE, 3, 4.5);
  });

  build();
  new ResizeObserver(() => build()).observe(sec);
  if (reduce) return;
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !running) { running = true; nextDrop = 0; requestAnimationFrame(loop); }
    else if (!e.isIntersecting) running = false;
  }), { threshold: 0.05 }).observe(sec);
})();
