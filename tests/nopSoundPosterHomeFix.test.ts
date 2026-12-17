import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';
import test from 'node:test';
const splash = readFileSync(new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
test('出声: ref回调稳定不重挂静音', () => {
  assert.ok(splash.includes('const attachSplashVideo = useCallback'));
  assert.ok(splash.includes('const attachVideo = useCallback'));
  assert.ok(splash.includes('node.muted = !soundOnRef.current'));
  assert.ok(splash.includes('node.muted = !soundWantedRef.current'));
  assert.ok(!splash.includes('const attachSplashVideo = (node'));
});
test('海报: 绝对路径且文件存在', () => {
  assert.ok(splash.includes('src="/assets/hero-poster.jpg"'));
  assert.ok(!splash.includes('./assets/hero-poster.jpg'));
  const u = new URL('../public/assets/hero-poster.jpg', import.meta.url);
  assert.ok(existsSync(u) && statSync(u).size > 10000);
});
test('主页: 开屏期间预载iframe+加载层+工作台延后', () => {
  assert.ok(main.includes("stage !== 'app'"));
  assert.ok(main.includes('homeLoaded'));
  assert.ok(main.includes('主页加载中'));
  assert.ok(main.includes('requestIdleCallback'));
});
