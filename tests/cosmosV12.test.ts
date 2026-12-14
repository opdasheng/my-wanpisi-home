import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  PLANETS,
  achievementsFor,
  editionNo,
  moonOrbit,
  orbitEnergy,
  orbitStars,
  planetForStage,
  stageEnergy,
} from '../src/features/directorDesk/utils/cosmos.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('六颗星球各不相同: 色/环/卫星/尺寸齐全', () => {
  assert.equal(PLANETS.length, 6);
  assert.equal(new Set(PLANETS.map((p) => p.nameEn)).size, 6);
  assert.equal(new Set(PLANETS.map((p) => p.body[1])).size, 6);
  for (const p of PLANETS) {
    assert.ok(p.moons >= 1 && p.moons <= 3);
    assert.ok(p.size >= 50 && p.size <= 72);
    for (const c of [...p.body, p.ring]) assert.match(c, /^#[0-9A-F]{6}$/i);
  }
  assert.equal(planetForStage(6).nameEn, PLANETS[0].nameEn);
  assert.equal(planetForStage(-1).nameEn, PLANETS[5].nameEn);
});

test('能量由真实状态推导: 全空低能量, 全亮满格', () => {
  assert.equal(stageEnergy('done'), 100);
  assert.equal(stageEnergy('ready'), 55);
  assert.equal(stageEnergy('empty'), 12);
  assert.equal(orbitEnergy(['empty', 'empty', 'empty', 'empty', 'empty', 'empty']), 12);
  assert.equal(orbitEnergy(['done', 'done', 'done', 'done', 'done', 'done']), 100);
  assert.equal(orbitEnergy(['done', 'ready', 'empty']), 56);
  assert.equal(orbitEnergy([]), 0);
});

test('星级与成就只由真实完成数解锁', () => {
  assert.equal(orbitStars(['empty', 'ready']), 0);
  assert.equal(orbitStars(['done', 'done', 'done']), 3);
  assert.equal(orbitStars(['done', 'done', 'done', 'done', 'done', 'done']), 5);
  const none = achievementsFor(['empty', 'empty']);
  assert.ok(none.every((a) => !a.unlocked));
  const all = achievementsFor(['done', 'done', 'done', 'done', 'done', 'done']);
  assert.ok(all.every((a) => a.unlocked));
  const mid = achievementsFor(['done', 'ready', 'empty', 'empty', 'empty', 'empty']);
  assert.equal(mid.find((a) => a.id === 'first-light')?.unlocked, true);
  assert.equal(mid.find((a) => a.id === 'half-galaxy')?.unlocked, false);
});

test('编号陈列与卫星轨道确定性', () => {
  assert.equal(editionNo(0), 'NO.01');
  assert.equal(editionNo(5), 'NO.06');
  const moons = [0, 1, 2].map((i) => moonOrbit(i, 3));
  assert.equal(new Set(moons.map((m) => `${m.x},${m.y}`)).size, 3);
  for (const m of moons) {
    assert.ok(Math.abs(m.x) <= 78 && Math.abs(m.y) <= 34);
  }
  assert.deepEqual(moonOrbit(0, 0), { x: 0, y: 0 });
});

test('V12 接线: 星球/HUD/徽章在, 蓝黑底不回潮, 按钮位置不回退', () => {
  const constellation = read('src/features/directorDesk/components/PipelineConstellation.tsx');
  assert.match(constellation, /planet-orb/);
  assert.match(constellation, /cosmos-hud/);
  assert.match(constellation, /orbitEnergy/);
  assert.match(constellation, /type: 'spring'/);
  const css = read('src/index.css');
  const v12 = css.slice(css.indexOf('V12 星球宇宙'));
  assert.ok(v12.length > 2000);
  assert.match(v12, /planet-ring/);
  assert.match(v12, /cosmos-comet/);
  assert.match(v12, /prefers-reduced-motion/);
  assert.doesNotMatch(v12, /#04101F|#0A2342/i);
  const splash = read('src/features/app/components/StartupSplash.tsx');
  assert.match(splash, /planet-badge-btn/);
  assert.match(splash, /112px\+env\(safe-area-inset-bottom/);
});
