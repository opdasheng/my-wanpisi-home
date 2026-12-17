import { $ } from './shared.js';
// 粒子只在 resize 时重建，画布以右侧卡片为中心。px / py 是归一化鼠标偏移。
export function createStarfield(art) {
  const field = $('#field'),
    ctx = field.getContext('2d');
  let w,
    h,
    cx,
    cy,
    r,
    points = [];

  function resize() {
    const a = art.getBoundingClientRect(),
      home = $('#home').getBoundingClientRect();
    w = home.width;
    h = home.height;
    cx = a.left + a.width / 2;
    cy = a.top - home.top + .46 * a.height;
    r = a.width * .645;
    const d = Math.min(1.65, devicePixelRatio || 1);
    field.width = w * d;
    field.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    points = Array.from({
      length: Math.round(w * 1.7)
    }, () => [Math.random(), Math.random(), Math.random()]);
    paint(0);
  }

  function paint(t, px = 0, py = 0) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(cx + px * 16, cy + py * 14);
    ctx.rotate(-.37 + .04 * Math.sin(t * .47));
    const band = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.37);
    band.addColorStop(0, '#724bff40');
    band.addColorStop(.51, '#673ffc30');
    band.addColorStop(.79, '#532fc425');
    band.addColorStop(1, '#1e145100');
    ctx.save();
    ctx.scale(1.32, .52);
    ctx.fillStyle = band;
    ctx.fillRect(-2 * r, -2 * r, 4 * r, 4 * r);
    ctx.restore();
    for (let i = 0; i < 26; i++) {
      const a = t * .27 + i * .63,
        z = (.88 + i * .011 + .018 * Math.cos(a)) * r;
      ctx.beginPath();
      ctx.ellipse(0, 0, z, z * (.226 + .038 * Math.cos(a + i * .04)), Math.sin(a) * .055, 0, Math.PI * 2);
      ctx.strokeStyle = i % 7 === 0 ? '#bda9ff77' : '#916eff24';
      ctx.lineWidth = i % 7 === 0 ? 1 : .63;
      ctx.stroke();
    }
    for (let i = 0; i < points.length; i++) {
      const [u, v, s] = points[i],
        a = u * 6.28 + t * .117,
        z = r * (.79 + .44 * v);
      const x = Math.cos(a) * z,
        y = Math.sin(a) * z * (.18 + .125 * s) + Math.sin(6 * a + s * 2 + t * .22) * 9;
      ctx.fillStyle = 'rgba(174,150,255,' + (.11 + s * .6) + ')';
      ctx.fillRect(x, y, s * 1.9, s * 1.9);
      if (i % 195 === 0) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, 26);
        light.addColorStop(0, '#e0d5ff');
        light.addColorStop(.08, '#a885ff99');
        light.addColorStop(1, '#4d30d300');
        ctx.fillStyle = light;
        ctx.fillRect(x - 26, y - 26, 52, 52);
      }
    }
    ctx.restore();
    for (let i = 0; i < points.length / 3; i++) {
      const [u, v, s] = points[i];
      ctx.fillStyle = 'rgba(176,168,254,' + s * (.24 + .21 * Math.cos(i + t)) + ')';
      ctx.fillRect(u * w, v * h, s * 1.65, s * 1.65);
    }
  }
  return {
    resize,
    paint
  };
}
