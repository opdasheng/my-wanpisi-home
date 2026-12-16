import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const splash = readFileSync(new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

test('V18.8 三段流程: 跳舞开屏->主页->工作台, 返回官网回主页', () => {
  assert.match(main, /useState<'dance' \| 'home' \| 'app'>\('dance'\)/);
  assert.ok(main.includes("<MoonDanceSplash onEnterHome={() => setStage('home')} />"));
  // V5 (2026-12-16): 第二段主页换成 GPT V5 全球营销官网, 三段流程不变
  assert.ok(main.includes("{stage === 'home' ? <V5Home onEnter={handleEnter} /> : null}"));
  assert.match(main, /setStage\('app'\)/);
  assert.match(main, /onReturn=\{\(\) => \{\s*\n\s*setSplashDismissedFlag\(false\);\s*\n\s*setStage\('home'\);/);
  assert.ok(main.includes('<BrandFilmDock'));
});

test('V18.8 月球跳舞开屏: 海报先行点画面出声失败也能进', () => {
  assert.ok(splash.includes('export function MoonDanceSplash'));
  assert.ok(splash.includes('一起跳舞'));
  assert.ok(splash.includes('进入主页 →'));
  assert.match(splash, /poster="\.\/assets\/hero-poster\.jpg"[\s\S]*src="\.\/assets\/temp\.mp4"/);
  assert.ok(splash.includes('onClick={toggleSound}'));
  assert.ok(splash.includes('onError={() => setVideoFailed(true)}'));
  assert.ok(splash.includes('点画面出声'));
});

test('V18.8 手机390: 开屏按钮同屏大热区', () => {
  assert.match(css, /\.nop-moon-splash\{position:fixed;inset:0;z-index:130/);
  assert.match(css, /\.nop-moon-splash-enter\{min-height:56px;min-width:220px/);
  assert.match(css, /\.nop-moon-splash-sound\{min-height:44px/);
  assert.match(css, /bottom:calc\(36px \+ env\(safe-area-inset-bottom/);
});
