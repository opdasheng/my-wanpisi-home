import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const brand = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');

test('V7 三段流程: 跳舞开屏->V7主页->工作台', () => {
  assert.ok(main.includes("<MoonDanceSplash onEnterHome={() => setStage('home')} />"));
  assert.ok(main.includes('src="/brand/"'));
  assert.ok(main.includes('进入工作台 →'));
  assert.ok(main.includes("get('stage')"));
  assert.ok(main.includes('<BrandFilmDock'));
});

test('V7 主页内容与工作台链接', () => {
  assert.ok(brand.includes('让世界看见'));
  assert.ok(brand.includes('href="/?stage=app"'));
  assert.ok(!brand.includes('https://www.wanpisi.com/'));
});

test('V7 关键素材存在且已压缩', () => {
  for (const f of ['video-b64/orbit7-0.txt', 'video-b64/orbit7-mobile-0.txt', 'video-b64/cases-0.txt', 'js/img-planet-0.js', 'js/main.js']) {
    const url = new URL(`../public/brand/${f}`, import.meta.url);
    assert.ok(existsSync(url), f);
    assert.ok(statSync(url).size > 1000, f);
  }
});
