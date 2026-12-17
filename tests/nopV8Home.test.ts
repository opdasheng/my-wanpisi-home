import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const brand = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');
const player = readFileSync(new URL('../public/brand/js/player.js', import.meta.url), 'utf8');
const timeline = readFileSync(new URL('../public/brand/js/timeline.js', import.meta.url), 'utf8');
test('V8.0.1 三段流程: 跳舞开屏->主页->工作台', () => {
  assert.ok(main.includes("<MoonDanceSplash onEnterHome={() => setStage('home')} />"));
  assert.ok(main.includes('src="/brand/"'));
  assert.ok(main.includes('进入工作台 →'));
  assert.ok(brand.includes('让世界看见'));
  assert.ok(brand.includes('href="/?stage=app"'));
  assert.ok(!brand.includes('1999'));
});
test('六国复盘01:06原位, 海信入口并排', () => {
  assert.ok(brand.includes('id="caseReview"'));
  assert.ok(brand.includes('五组项目复盘 · 01:06'));
  assert.ok(brand.indexOf('caseReview') < brand.indexOf('caseFilm'));
  assert.ok(player.includes("review?(portrait?'cases-mobile':'cases')"));
});
test('独立MP4直连, 禁止base64分片与Blob拼接', () => {
  assert.ok(player.includes("'../assets/video/'+name+'.mp4'"));
  assert.ok(timeline.includes("'../assets/video/studio-'+movie+'.mp4'"));
  for (const s of [brand, player, timeline]) {
    assert.ok(!s.includes('video-b64'));
    assert.ok(!s.includes('atob'));
  }
});
test('六个独立MP4存在且为真视频', () => {
  for (const f of ['orbit8.mp4','orbit8-mobile.mp4','cases.mp4','studio-0.mp4','studio-1.mp4','studio-2.mp4']) {
    const url = new URL(`../public/brand/assets/video/${f}`, import.meta.url);
    assert.ok(existsSync(url), f);
    assert.ok(statSync(url).size > 100000, f);
  }
});
