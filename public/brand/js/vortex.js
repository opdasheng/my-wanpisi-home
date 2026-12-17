import { $, source, reduce } from './shared.js';
// 将两张拼图切入离屏小画布。五层隧道随时间推进，拖动时改由手势控制。
export function initVortex() {
  const c = $('#vortex'),
    g = c.getContext('2d'),
    root = c.parentElement,
    pic = new Image();
  let w,
    h,
    d = 1,
    visible = false,
    freeze = reduce,
    t = 0,
    prev = 0,
    dx = 0,
    dy = 0,
    tx = 0,
    ty = 0,
    drag = null;
  const btn = $('#freeze');

  function label() {
    btn.textContent = freeze ? '开启动效' : '暂停动效';
  }
  btn.onclick = () => {
    freeze = !freeze;
    label();
  };
  label();
  const tiles = [];

  // n 列、m 行。每边避开 7px 拼接线。
  function slice(img, n, m) {
    let W = img.width / n,
      H = img.height / m;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      let a = document.createElement('canvas');
      a.width = 248;
      a.height = 392;
      let v = a.getContext('2d'),
        x = Math.min(W - 14, (H - 14) * 248 / 392),
        y = x * 392 / 248;
      v.beginPath();
      v.roundRect(0, 0, 248, 392, 13);
      v.clip();
      v.drawImage(img, W * (i + .5) - x / 2, H * (j + .5) - y / 2, x, y, 0, 0, 248, 392);
      tiles.push(a);
    }
  }
  pic.onload = () => {
    slice(pic, 3, 2);
    if (source.naturalWidth) slice(source, 3, 1);
    paint();
  };
  pic.fetchPriority='low';
  pic.src = new URL('../assets/images/artists.png', import.meta.url).href;
  new ResizeObserver(() => {
    w = root.clientWidth;
    h = root.clientHeight;
    d = Math.min(1.6, devicePixelRatio);
    c.width = w * d;
    c.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    paint();
  }).observe(root);
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(root);
  root.addEventListener('pointermove', e => {
    if (freeze) return;
    let r = root.getBoundingClientRect();
    tx = (e.clientX - r.left) / w - .5;
    ty = (e.clientY - r.top) / h - .5;
    if (drag) t = Math.max(0, drag.t + (e.clientX - drag.x) * .027);
  });
  c.onpointerdown = e => {
    if (freeze) return;
    drag = {
      x: e.clientX,
      t
    };
    c.setPointerCapture(e.pointerId);
  };
  c.onpointerup = c.onpointercancel = () => drag = null;
  root.onpointerleave = () => {
    tx = ty = 0;
  };

  function paint() {
    if (!w || !tiles.length) return;
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w * .5 + dx * 32, h * .48 + dy * 27);
    const R = Math.max(300, Math.min(w * .51, h * .85));
    for (let j = 4; j >= 0; j--) {
      const phase = (j + .5 - t * .14 % 5 + 5) % 5;
      const r = R * (.48 + 2.08 * Math.pow(1 - phase / 5, 3));
      let a = Math.max(0, Math.min(1, (5 - phase) * 2, phase * 3));
      if (r > Math.hypot(w, h) * 1.2) continue;
      for (let i = 0; i < 19; i++) {
        let ang = i * 2 * Math.PI / 19 + .047 * t + .27 * phase + dx * .18;
        let x = r * Math.cos(ang) * (w < 700 ? .80 : 1.18),
          y = r * Math.sin(ang) * (w < 700 ? 1.34 : .82);
        let z = r * .296;
        if (Math.abs(x) > w / 2 + z || Math.abs(y) > h / 2 + z) continue;
        g.save();
        g.translate(x, y);
        g.rotate(ang + 1.85 + dy * .38);
        g.globalAlpha = a * (.92 - .09 * phase);
        g.drawImage(tiles[(i * 7 + Math.round(phase + t * .14 + .5) * 2) % tiles.length], -z * .5, -z * .79, z, z * 1.58);
        g.restore();
      }
    }
    g.restore();
  }

  // 隐藏、离屏、用户暂停或弹窗打开时不推进时间。
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden || freeze || $('dialog[open]')) {
      prev = now;
      return;
    }
    if (now - prev < 32) return;
    if (!drag) t += Math.min(58, now - prev) * .001;
    prev = now;
    dx += .07 * (tx - dx);
    dy += .07 * (ty - dy);
    paint();
  }
  requestAnimationFrame(frame);
}
