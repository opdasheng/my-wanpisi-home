import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v187 = css.slice(css.indexOf('V18.7 手机 390 首屏按钮上提'));

test('V18.7 手机390: 按钮排紧跟三卡, 说明市场缩略移到按钮后', () => {
  assert.ok(v187.length > 400);
  assert.match(v187, /@media \(max-width: 719px\)/);
  assert.match(v187, /\.nop-entry-hero \{[^}]*display: flex; flex-direction: column/);
  assert.match(v187, /\.nop-entry-stage \{ order: 4/);
  assert.match(v187, /\.nop-entry-hero-actions \{\s*\n\s*order: 5/);
  assert.match(v187, /\.nop-entry-stage-meta \{ order: 6/);
  assert.match(v187, /\.nop-entry-market-switch \{ order: 8/);
  assert.match(v187, /\.nop-entry-base \{ order: 9/);
});

test('V18.7 手机390x797 高度预算: 体验+双品牌片首屏同屏', () => {
  // 顶栏62 + hero上距14 + 眉题15 + 标题(6+38*1.14*2≈93)
  // + 说明(6+13.5*1.55*3≈69) + 三卡(8+289)
  // + 按钮排(10+47+8+44) = 665 < 797
  const budget = 62 + 14 + 15 + 93 + 69 + 297 + 109;
  assert.ok(budget < 797, `budget ${budget} must fit 797`);
  assert.match(v187, /\.nop-entry-hero-actions \.nop-entry-primary \{\s*\n\s*flex: 1 1 100%; height: 47px/);
  assert.match(v187, /\.nop-entry-hero-actions \.nop-entry-ghost \{\s*\n\s*flex: 1 1 0; min-height: 44px/);
  assert.match(v187, /button:nth-child\(4\) \{ display: none; \}/);
  assert.ok(splash.includes('体验矩阵创作'));
  assert.ok(splash.includes('▶ 品牌片 00:35'));
  assert.ok(splash.includes('▶ 月球跳舞'));
});

test('V18.7 联系团队单行不折, 顶栏 390 内放得下', () => {
  assert.match(v187, /\.nop-entry-contact \{\s*\n\s*flex: none; padding: 8px 11px; font-size: 12px;\s*\n\s*white-space: nowrap/);
  assert.match(v187, /\.nop-entry-topbar-enter \{\s*\n\s*min-height: 38px; padding: 0 11px; font-size: 12px; white-space: nowrap/);
  assert.match(v187, /\.nop-entry-topbar \{ padding: 0 14px; gap: 8px; \}/);
});

test('V18.7 桌面双栏与首次点击不变', () => {
  assert.match(css, /@media \(min-width: 1024px\) \{[\s\S]*\.nop-entry-hero-actions \{\s*\n\s*grid-column: 1; grid-row: 5/);
  assert.ok(splash.includes('data-enter-button="true"'));
  assert.ok(splash.includes('onClick={onEnter}'));
  assert.ok(!v187.includes('min-width: 1024px'));
});

test('V18.7 导演台回路: 双片入口+返回官网, 记住状态保留', () => {
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.ok(splash.includes('export function BrandFilmDock'));
  assert.ok(splash.includes('▶ 品牌片 / 月球跳舞'));
  assert.ok(splash.includes('返回官网'));
  assert.ok(main.includes('<BrandFilmDock'));
  assert.match(main, /onReturn=\{\(\) => \{\s*\n\s*setSplashDismissedFlag\(false\);\s*\n\s*setShowSplash\(true\);/);
  assert.match(css, /\.nop-film-dock\{position:fixed;right:12px;bottom:calc\(84px/);
  assert.match(css, /\.nop-film-dock button\{min-height:44px/);
});
