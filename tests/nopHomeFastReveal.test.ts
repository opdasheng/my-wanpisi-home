import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const brand = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');
const boot = readFileSync(new URL('../public/brand/js/boot.js', import.meta.url), 'utf8');
test('iframe 不等 load 立即显示', () => {
  assert.ok(!main.includes('opacity: homeLoaded ? 1 : 0'));
  assert.ok(main.includes("opacity: 1, position: 'relative', zIndex: 1"));
});
test('地球大图不预加载', () => {
  assert.ok(!brand.includes('rel="preload" href="./assets/images/planet.webp"'));
  assert.ok(brand.includes('fetchpriority="low"'));
});
test('重初始化延后,播放器立即,复盘原位无分片', () => {
  assert.ok(boot.includes('requestIdleCallback(startHeavy'));
  assert.ok(boot.indexOf('initMedia()') < boot.indexOf('function startHeavy'));
  assert.ok(brand.includes('五组项目复盘'));
  assert.ok(!brand.includes('video-b64'));
});
