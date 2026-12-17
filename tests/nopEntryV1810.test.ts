import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const splash = readFileSync('src/features/app/components/StartupSplash.tsx', 'utf8');
const css = readFileSync('src/index.css', 'utf8');
test('V18.10 宣传片静音首播后尝试出声, 被拦留点出声', () => {
  assert.ok(splash.includes('node.muted = !soundWantedRef.current'));
  assert.ok(splash.includes('node.defaultMuted = true'));
  assert.ok(splash.includes('onPlaying={tryUnmute}'));
  assert.ok(splash.includes('点出声'));
  assert.ok(!splash.includes('preload="none"'));
  assert.ok(splash.includes('preload="auto"'));
});
test('V18.10 开屏海报垫底, 视频真播放才盖上', () => {
  assert.ok(splash.includes('nop-moon-splash-poster'));
  assert.ok(splash.includes('attachSplashVideo'));
  assert.ok(splash.includes('is-playing'));
  assert.ok(css.includes('.nop-moon-splash-video.is-playing{opacity:1}'));
});
test('V18.10 三段流程不变', () => {
  assert.ok(splash.includes('一起跳舞'));
  assert.ok(splash.includes('进入主页'));
  assert.ok(splash.includes('宣传片 · 停一秒'));
});
