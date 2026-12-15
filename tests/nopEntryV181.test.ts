import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v181 = css.slice(css.indexOf('V18.1 线上实测修复'));

test('V18.1 入口底部按钮与右上角同一进入逻辑且不被底栏拦截', () => {
  assert.ok(v181.length > 500, 'V18.1 CSS layer present');
  // 三处进入按钮(右上角/首屏/页脚)全部 onEnter, 两处主按钮带接线标记
  assert.equal((splash.match(/onClick=\{onEnter\}/g) ?? []).length, 3);
  assert.equal((splash.match(/data-enter-button="true"/g) ?? []).length, 2);
  // 入口层 z-80 压过工作台手机底栏 z-50
  assert.match(v181, /\.nop-entry \{ z-index: 80 !important; \}/);
  assert.match(v181, /\.nop-entry-primary \{[^}]*pointer-events: auto/);
});

test('V18.1 开始导演清橙: 主题作用域电光紫渐变, 本层无橙色值', () => {
  assert.match(v181, /\.theme-light \.studio-button-primary/);
  assert.match(v181, /\.theme-dark \.studio-button-primary/);
  assert.match(v181, /linear-gradient\(135deg, #8B5CF6 0%, #7438FF 48%, #5B21D6 100%\) !important/);
  assert.doesNotMatch(v181, /#FF6338|#FF7A4D|#F04E24|255, 99, 56/i);
  // V18.1 层必须在 V14 橙层与 V18 入口层之后
  assert.ok(css.indexOf('V18.1 线上实测修复') > css.indexOf('#FF7A4D'));
  assert.ok(css.indexOf('V18.1 线上实测修复') > css.indexOf('V18 NOP 入口层'));
});
