import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v182 = css.slice(css.indexOf('V18.2 自查缺陷修复'));

test('V18.2 入口层 z-120 压过底栏, 三处进入按钮同一 onEnter', () => {
  assert.ok(v182.length > 500);
  assert.match(v182, /\.nop-entry \{ z-index: 120 !important; \}/);
  assert.equal((splash.match(/onClick=\{onEnter\}/g) ?? []).length, 3);
  assert.match(v182, /\.nop-entry-footer \{[^}]*padding-bottom: calc\(96px/);
});

test('V18.2 三构图卡标签全露: 右卡标签翻右下', () => {
  assert.match(splash, /is-side is-left/);
  assert.match(splash, /is-side is-right/);
  assert.match(v182, /\.nop-entry-card\.is-right \.nop-entry-card-label \{ left: auto; right: 10px; \}/);
  assert.match(v182, /\.nop-entry-card-label \{[^}]*white-space: nowrap/);
});

test('V18.2 窄屏滚动容器与底部留白, 六阶段可滚出底栏', () => {
  assert.match(v182, /\.app-workspace \{[^}]*overflow-y: auto !important/);
  assert.match(v182, /\.app-main \{ flex: none !important; overflow: visible !important;/);
  assert.match(v182, /padding-bottom: calc\(120px \+ env\(safe-area-inset-bottom/);
});

test('V18.2 NO.00888 不被圆环遮挡', () => {
  assert.match(v182, /\.nop-no \{[^}]*z-index: 3/);
  assert.match(v182, /\.nop-enso \{ width: 138px; height: 138px;[^}]*bottom: -52px; \}/);
});
