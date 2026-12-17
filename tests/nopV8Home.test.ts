import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const brand = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');
const media = readFileSync(new URL('../public/brand/js/media.js', import.meta.url), 'utf8');

test('V8 三段流程: 跳舞开屏->V8主页->工作台', () => {
  assert.ok(main.includes("<MoonDanceSplash onEnterHome={() => setStage('home')} />"));
  assert.ok(main.includes('src="/brand/"'));
  assert.ok(main.includes('进入工作台 →'));
  assert.ok(main.includes("get('stage')"));
  assert.ok(main.includes('<BrandFilmDock'));
});

test('V8 主页内容与工作台链接', () => {
  assert.ok(brand.includes('让世界看见'));
  assert.ok(brand.includes('href="/?stage=app"'));
  assert.ok(!brand.includes('https://www.wanpisi.com/'));
  assert.ok(!brand.includes('1999'));
});

test('六国复盘原位保留, V8海信入口并排新增', () => {
  assert.ok(brand.includes('id="caseReview"'));
  assert.ok(brand.includes('五组项目复盘 · 01:06'));
  assert.ok(brand.includes('id="caseFilm"'));
  assert.ok(brand.includes('回看海信片段'));
  assert.ok(brand.indexOf('caseReview') < brand.indexOf('caseFilm'));
  assert.ok(media.includes("videoUrl('cases')"));
});

test('V8 关键素材存在', () => {
  for (const f of ['video-b64/orbit8-0.txt', 'video-b64/orbit8-mobile-0.txt', 'video-b64/cases-0.txt', 'js/img-planet-0.js', 'js/main.js', 'styles/orbit8.css']) {
    const url = new URL(`../public/brand/${f}`, import.meta.url);
    assert.ok(existsSync(url), f);
    assert.ok(statSync(url).size > 1000, f);
  }
});
