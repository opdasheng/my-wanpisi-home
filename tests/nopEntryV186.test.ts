import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const splash = readFileSync('src/features/app/components/StartupSplash.tsx', 'utf8');
test('V18.6 双品牌片双入口双切换', () => {
  assert.ok(splash.includes('宣传片 · 停一秒')); // V18.9 旧片下架
  assert.ok(splash.includes('月球跳舞'));
  assert.ok(splash.includes('nop-entry-film-tabs'));
});
test('月球跳舞原素材海报先行点击出声', () => {
  assert.ok(splash.includes('./assets/temp.mp4'));
  assert.ok(splash.includes('./assets/hero-poster.jpg'));
  assert.ok(splash.includes('autoPlay'));
});
test('不新增开屏拦截进入逻辑不变', () => {
  assert.ok(splash.includes('data-enter-button="true"'));
  assert.ok(splash.includes('onClick={onEnter}'));
});
