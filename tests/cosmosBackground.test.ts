import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  NEBULA_BLOBS,
  PARALLAX_BY_LAYER,
  cometProgress,
  constellationLinks,
  generateStars,
  nebulaCenter,
  starCountFor,
  starPosition,
} from '../src/components/studio/cosmosBackground.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('星数自适应: 桌面多于手机, 省流/低核更少, 有上下限', () => {
  const desktop = starCountFor(1920, 1080, 8, false);
  const phone = starCountFor(390, 844, 8, false);
  assert.ok(desktop > phone, `${desktop} > ${phone}`);
  assert.ok(starCountFor(1920, 1080, 8, true) < desktop);
  assert.ok(starCountFor(1920, 1080, 4, false) < desktop);
  assert.ok(starCountFor(8000, 8000, 16, false) <= 420);
  assert.ok(starCountFor(10, 10, 8, false) >= 60);
});

test('星生成确定性且三层齐全, 坐标/半径合法', () => {
  const a = generateStars(300);
  const b = generateStars(300);
  assert.deepEqual(a, b);
  assert.deepEqual([...new Set(a.map((s) => s.layer))].sort(), [0, 1, 2]);
  for (const s of a) {
    assert.ok(s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1);
    assert.ok(s.r > 0 && s.r < 4);
  }
  assert.ok(PARALLAX_BY_LAYER[2] > PARALLAX_BY_LAYER[1]);
  assert.ok(PARALLAX_BY_LAYER[1] > PARALLAX_BY_LAYER[0]);
});

test('星随时间漂移闪烁, 指针视差近层大于远层', () => {
  const stars = generateStars(200);
  const near = stars.find((s) => s.layer === 2)!;
  const far = stars.find((s) => s.layer === 0)!;
  const p0 = starPosition(near, 1000, 800, 0, { x: 0.5, y: 0.5 });
  const p1 = starPosition(near, 1000, 800, 5, { x: 0.5, y: 0.5 });
  assert.notEqual(p0.x.toFixed(2), p1.x.toFixed(2));
  assert.ok(p0.alpha >= 0.45 && p0.alpha <= 1);
  const nearShift = Math.abs(starPosition(near, 1000, 800, 0, { x: 1, y: 0.5 }).x
    - starPosition(near, 1000, 800, 0, { x: 0, y: 0.5 }).x);
  const farShift = Math.abs(starPosition(far, 1000, 800, 0, { x: 1, y: 0.5 }).x
    - starPosition(far, 1000, 800, 0, { x: 0, y: 0.5 }).x);
  assert.ok(nearShift > farShift);
});

test('星座连线只连近层且封顶, 彗星周期进出场', () => {
  const stars = generateStars(420);
  const links = constellationLinks(stars, 1600, 900);
  assert.ok(links.length > 0 && links.length <= 26);
  for (const [a, b] of links) {
    assert.equal(stars[a].layer, 2);
    assert.equal(stars[b].layer, 2);
  }
  assert.equal(cometProgress(0), 0);
  assert.ok(cometProgress(1.3) > 0.4 && cometProgress(1.3) < 0.6);
  assert.equal(cometProgress(5), -1);
  assert.equal(cometProgress(9), 0);
});

test('星云四色流动且中心随时间移动', () => {
  assert.ok(NEBULA_BLOBS.length >= 4);
  const colors = new Set(NEBULA_BLOBS.map((b) => b.color));
  for (const c of ['124,58,237', '225,29,143', '234,179,8', '8,145,178']) assert.ok(colors.has(c));
  const blob = NEBULA_BLOBS[0];
  const c0 = nebulaCenter(blob, 1200, 800, 0);
  const c1 = nebulaCenter(blob, 1200, 800, 20);
  assert.notEqual(c0.x.toFixed(1), c1.x.toFixed(1));
  assert.ok(c0.r > 200);
});

test('接线: App 挂动态宇宙画布, 旧静态层退役, 非死蓝黑', () => {
  const app = read('src/App.tsx');
  assert.match(app, /CosmosBackground/);
  assert.doesNotMatch(app, /studio-orb-1/);
  const comp = read('src/components/studio/CosmosBackground.tsx');
  assert.match(comp, /requestAnimationFrame/);
  assert.match(comp, /visibilitychange/);
  assert.match(comp, /data-cosmos-bg="dynamic"/);
  const css = read('src/index.css');
  const v13 = css.slice(css.indexOf('V13 动态宇宙背景'));
  assert.match(v13, /\.cosmos-bg-canvas/);
  assert.match(v13, /#2A0A4A/);
  assert.doesNotMatch(v13, /#04101F|#0A2342/);
});
