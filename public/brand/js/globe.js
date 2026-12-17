import { $, reduce } from './shared.js';
// 仅负责 Canvas 投影、拖动和拾取。排期、路线从控制器实时读取。
export function createGlobe({
  zones,
  geoDots,
  readSelection,
  choose,
  stopTour
}) {
  const field = $('#globe'),
    g = field.getContext('2d');
  let lon = 116,
    lat = 24,
    goal = 139.7,
    incl = 35.7,
    down = null,
    spun = false;
  let w,
    h,
    R,
    C,
    D,
    points = [],
    pins = [],
    visible = false;
  const rad = Math.PI / 180,
    pi = Math.PI;

  function resize() {
    w = field.clientWidth;
    h = field.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    field.width = w * dpr;
    field.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    C = w * .5;
    D = (h - 35) * .5;
    R = Math.min(w * .422, (h - 55) * .45);
  }
  new ResizeObserver(resize).observe(field);
  resize();
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(field);


  // 经纬度转单位球三维向量，避免为每一帧重复计算所有陆地点。
  for (const [longitude, latitude] of geoDots) points.push(xyz(longitude, latitude));

  function xyz(l, a) {
    l *= rad;
    a *= rad;
    return [Math.cos(a) * Math.sin(l), Math.sin(a), Math.cos(a) * Math.cos(l)];
  }
  const hubs = zones.map((z, i) => ({
    pt: xyz(z.x, z.y),
    phase: i * 7.3
  }));
  let last = 0;

  function draw(t) {
    requestAnimationFrame(draw);
    if (!visible || t - last < 36 || document.hidden || $('dialog[open]')) return;
    last = t;
    const f = reduce ? 1 : .136;
    const {
      primary,
      items,
      chosen
    } = readSelection();

    // 最近方向旋转到选中的城市。p 返回屏幕坐标和深度，负深度在背面。
    lon += ((goal - lon + 5400) % 360 - 180) * f;
    lat += (incl - lat) * f;
    const sl = Math.sin(rad * lon),
      cl = Math.cos(rad * lon),
      sb = Math.sin(rad * lat),
      cb = Math.cos(rad * lat);
    function p([x, y, z]) {
      const a = x * sl + z * cl;
      return [C + R * (x * cl - z * sl), D - R * (y * cb - a * sb), a * cb + y * sb];
    }
    g.clearRect(0, 0, w, h);
    function circle(x, y, r, c) {
      g.beginPath();
      g.arc(x, y, r, 0, 2 * pi);
      g.fillStyle = c;
      g.fill();
    }
    let grad = g.createRadialGradient(C, D, 0, C, D, R * 1.25);
    [[0, '#1f154c'], [.69, '#100b31'], [.775, '#4c2fc3'], [.796, '#b7aaff'], [.804, '#643cf9a6'], [.86, '#5825ed3a'], [1, '#28146f00']].forEach(([s, c]) => grad.addColorStop(s, c));
    circle(C, D, R * 1.25, grad);
    g.strokeStyle = '#ae98ff24';
    g.lineWidth = .75;
    for (let i = 0; i < 20; i++) {
      g.beginPath();
      let pen = false;
      for (let j = 0; j <= 100; j++) {
        let [x, y, z] = p(i < 12 ? xyz(i * 30, j * 1.8 - 90) : xyz(j * 3.6, (i - 15.5) * 20));
        if (z > 0) {
          if (pen) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        pen = z > 0;
      }
      g.stroke();
    }
    g.fillStyle = '#ad93ff';
    for (const pt of points) {
      const [x, y, z] = p(pt);
      if (z > .01) {
        g.globalAlpha = .21 + .61 * z;
        const a = .7 + R * .005 * z;
        g.fillRect(x, y, a, a);
      }
    }
    g.globalAlpha = 1;
    for (const o of hubs) {
      let [x, y, z] = p(o.pt);
      if (z < .05) continue;
      let wave = reduce ? 0.52 : .5 + .5 * Math.cos(t * .0027 + o.phase);
      circle(x, y, 1.2 + wave * .9, '#effaffcc');
      if (wave > .84) circle(x, y, 4, '#a982ff44');
    }


    // 发散弧线的起点取杭州。节点包括当前路线、排期和单独选中的城市。
    const origin = xyz(120.15, 30.28);
    pins = [];
    const all = [...new Set([...primary, ...items.map(a => a.z), chosen])];
    for (const [i, z] of all.entries()) {
      const end = xyz(z.x, z.y),
        active = z === chosen;
      let [x, y, depth] = p(end);
      const arc = k => {
        let v = origin.map((a, j) => a * (1 - k) + end[j] * k),
          L = Math.hypot(...v);
        return p(v.map(s => s * (1 + .28 * Math.sin(k * pi)) / L));
      };
      g.beginPath();
      let pen = false;
      for (let n = 0; n <= 90; n++) {
        const [xx, yy, d] = arc(n / 90);
        if (d > 0 || Math.hypot(xx - C, yy - D) > R) {
          if (pen) g.lineTo(xx, yy);
          else g.moveTo(xx, yy);
          pen = true;
        } else pen = false;
      }
      g.lineWidth = active ? 1.65 : .9;
      g.strokeStyle = active ? '#78fff5' : '#c8baff90';
      g.stroke();
      const [xx, yy, d] = arc(reduce ? .6 : (t / 2750 + .19 * i) % 1);
      if (d > 0 || Math.hypot(xx - C, yy - D) > R) circle(xx, yy, 2, '#fff');
      if (depth <= 0) continue;
      pins.push({
        x,
        y,
        z
      });
      circle(x, y, active ? 13 : 7, '#70ffec35');
      circle(x, y, active ? 5 : 3.6, active ? '#74ffea' : 'white');
      if (active) {
        g.font = 'bold 15px sans-serif';
        let m = g.measureText(z.title).width + 26;
        let left = Math.max(0, Math.min(w - m, x - m * .5));
        g.fillStyle = '#070518e8';
        g.beginPath();
        g.roundRect(left, y - 50, m, 32, 9);
        g.fill();
        g.fillStyle = 'white';
        g.fillText(z.title, left + 13, y - 28);
      }
    }
  }
  requestAnimationFrame(draw);
  field.onpointerdown = e => {
    stopTour();
    down = [e.clientX, e.clientY, lon, lat];
    spun = false;
    field.setPointerCapture(e.pointerId);
  };
  field.onpointermove = e => {
    if (!down) return;
    const dx = e.clientX - down[0],
      dy = e.clientY - down[1];
    if (Math.hypot(dx, dy) > 5) spun = true;
    if (spun) {
      goal = lon = down[2] - dx * 59 / R;
      incl = lat = Math.max(-80, Math.min(80, down[3] + dy * 59 / R));
    }
  };
  field.onpointercancel = () => down = null;


  // 点按优先命中标记，否则反投影到球面，寻找点积最大的城市。
  field.onpointerup = e => {
    if (!spun && down) {
      let b = field.getBoundingClientRect(),
        x = e.clientX - b.left,
        y = e.clientY - b.top;
      let z = pins.find(p => Math.hypot(x - p.x, y - p.y) < 21)?.z;
      if (!z && Math.hypot(x - C, y - D) < R) {
        const a = (x - C) / R,
          f = (D - y) / R,
          m = Math.sqrt(1 - a * a - f * f),
          v = lat * rad;
        const t = xyz(lon + Math.atan2(a, m * Math.cos(v) - f * Math.sin(v)) / rad, Math.asin(f * Math.cos(v) + m * Math.sin(v)) / rad);
        let max = -1;
        for (const o of zones) {
          let s = xyz(o.x, o.y).reduce((a, b, j) => a + b * t[j], 0);
          if (s > max) {
            max = s;
            z = o;
          }
        }
      }
      if (z) choose(z);
    }
    down = null;
  };
  field.onkeydown = e => {
    const {
      primary,
      chosen
    } = readSelection();
    if (!primary.length) return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      choose(primary[(Math.max(0, primary.indexOf(chosen)) + (e.key === 'ArrowLeft' ? primary.length - 1 : 1)) % primary.length]);
    }
  };
  return {
    focus(z) {
      goal = z.x;
      incl = z.y;
    }
  };
}
