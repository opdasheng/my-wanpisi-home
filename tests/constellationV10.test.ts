import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  CONSTELLATION_VIEWBOX,
  STAGE_HUES,
  adaptiveParticleCount,
  constellationNodes,
  constellationPath,
  currentStageIndex,
  lerp,
  pointAlongConstellation,
  tiltFromPointer,
} from '../src/features/directorDesk/utils/constellation.ts';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v10 = css.slice(css.indexOf('V10 活系统'));
const desk = readFileSync(
  new URL('../src/features/directorDesk/components/DirectorDeskWorkspace.tsx', import.meta.url),
  'utf8',
);
const constellation = readFileSync(
  new URL('../src/features/directorDesk/components/PipelineConstellation.tsx', import.meta.url),
  'utf8',
);
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('constellation layout: six nodes on an arc inside the viewBox, x increasing', () => {
  const nodes = constellationNodes(6);
  assert.equal(nodes.length, 6);
  for (let i = 0; i < nodes.length; i += 1) {
    assert.ok(nodes[i].x > 0 && nodes[i].x < CONSTELLATION_VIEWBOX.width);
    assert.ok(nodes[i].y > 0 && nodes[i].y < CONSTELLATION_VIEWBOX.height);
    if (i > 0) assert.ok(nodes[i].x > nodes[i - 1].x, 'nodes march left to right');
  }
  // arc: middle nodes sit higher (smaller y) than the ends
  assert.ok(nodes[2].y < nodes[0].y && nodes[3].y < nodes[5].y);
  assert.deepEqual(constellationNodes(0), []);
  assert.equal(constellationNodes(1).length, 1);
});

test('particles ride the drawn curve: endpoints exact, midpoint between nodes', () => {
  const nodes = constellationNodes(6);
  const start = pointAlongConstellation(nodes, 0);
  const end = pointAlongConstellation(nodes, 1);
  assert.ok(Math.abs(start.x - nodes[0].x) < 0.001 && Math.abs(start.y - nodes[0].y) < 0.001);
  assert.ok(Math.abs(end.x - nodes[5].x) < 0.001 && Math.abs(end.y - nodes[5].y) < 0.001);
  const mid = pointAlongConstellation(nodes, 0.5);
  assert.ok(mid.x > nodes[2].x && mid.x < nodes[3].x, 'halfway progress is between node 3 and 4');
  // out-of-range progress clamps instead of flying off
  assert.deepEqual(pointAlongConstellation(nodes, -3), pointAlongConstellation(nodes, 0));
  assert.deepEqual(pointAlongConstellation(nodes, 7), pointAlongConstellation(nodes, 1));
  const path = constellationPath(nodes);
  assert.ok(path.startsWith('M '));
  assert.equal((path.match(/ C /g) ?? []).length, 5, 'five cubic segments for six nodes');
});

test('tilt + lerp math: pointer corners tilt capped, centre flat, smoothing converges', () => {
  assert.deepEqual(tiltFromPointer(0, 0), { rotateX: 0, rotateY: 0 });
  const corner = tiltFromPointer(0.5, -0.5, 7);
  assert.equal(corner.rotateY, 7);
  assert.equal(corner.rotateX, 7);
  const capped = tiltFromPointer(9, -9, 5);
  assert.equal(capped.rotateY, 5, 'wild pointer input is capped');
  let value = 0;
  for (let i = 0; i < 60; i += 1) value = lerp(value, 100, 0.06);
  assert.ok(value > 97 && value < 100, 'lerp eases toward target without overshoot');
});

test('particle count adapts: reduced motion/save-data off, phones light, desktop rich', () => {
  assert.equal(adaptiveParticleCount({ viewportWidth: 1400, reducedMotion: true }), 0);
  assert.equal(adaptiveParticleCount({ viewportWidth: 1400, saveData: true }), 0);
  assert.ok(adaptiveParticleCount({ viewportWidth: 390, hardwareConcurrency: 8 }) <= 6);
  assert.ok(adaptiveParticleCount({ viewportWidth: 800, hardwareConcurrency: 8 }) <= 12);
  assert.equal(adaptiveParticleCount({ viewportWidth: 1440, hardwareConcurrency: 8 }), 22);
  assert.ok(adaptiveParticleCount({ viewportWidth: 1440, hardwareConcurrency: 2 }) <= 6);
});

test('current stage is first unfinished; stage hues are six distinct saturated domains', () => {
  assert.equal(currentStageIndex(['done', 'done', 'ready', 'empty', 'empty', 'empty']), 2);
  assert.equal(currentStageIndex(['empty', 'empty', 'empty', 'empty', 'empty', 'empty']), 0);
  assert.equal(currentStageIndex(['done', 'done', 'done', 'done', 'done', 'done']), 5);
  assert.equal(STAGE_HUES.length, 6);
  const primaries = new Set(STAGE_HUES.map(([a]) => a));
  assert.equal(primaries.size, 6, 'every stage owns a different colour');
});

test('V10 is interaction, not a palette: constellation, pointer aurora, dock wired in', () => {
  assert.ok(v10.length > 4000, 'V10 layer present');
  for (const marker of [
    '.constellation-node-current',
    '@keyframes v10-node-pulse',
    '@keyframes v10-flow-dash',
    '.pointer-aurora-orb-a',
    '.nav-dock-glow',
    '.approval-live::before',
    '@keyframes v10-sheen',
    'prefers-reduced-motion: reduce',
  ]) {
    assert.ok(v10.includes(marker), `V10 CSS missing ${marker}`);
  }
  // no blue-black base returns in the V10 layer
  for (const banned of ['#04101F', '#071A33', '#0A2342', '#0C1B29']) {
    assert.ok(!v10.includes(banned), `blue-black ${banned} must not return`);
  }
  assert.match(desk, /PipelineConstellation/);
  assert.ok(!desk.includes('FlowlineProgress'), 'static dashed flowline retired');
  assert.match(constellation, /requestAnimationFrame/);
  assert.match(constellation, /pointAlongConstellation/);
  assert.match(app, /PointerAurora/);
});
