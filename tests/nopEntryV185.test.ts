import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v185 = css.slice(css.indexOf('V18.5 桌面首屏按钮上提'));

test('V18.5 页脚文案与原包真图一致: 品牌演示素材, 无自绘示意', () => {
  assert.match(
    splash,
    /画面为品牌演示素材，静态预设演示，未接通生成\/投放\/获客\/预约/,
  );
  assert.doesNotMatch(splash, /自绘示意/);
});

test('V18.5 桌面首屏双栏: 左文案按钮右三卡, 按钮不下滚', () => {
  assert.ok(v185.length > 400);
  assert.match(v185, /@media \(min-width: 1024px\)/);
  assert.match(v185, /\.nop-entry-hero \{[^}]*display: grid/);
  assert.match(v185, /\.nop-entry-hero-actions \{[^}]*grid-column: 1; grid-row: 5/);
  assert.match(v185, /\.nop-entry-stage \{[^}]*grid-column: 2; grid-row: 1 \/ 6/);
  assert.match(v185, /\.nop-entry-stage \{[^}]*height: 460px/);
});

test('V18.5 手机 390 基础样式未动: 标题 42/主卡 145x257/顶栏 62', () => {
  assert.match(css, /\.nop-entry-title \{\s*\n\s*margin: 14px 0 0; font-size: 42px/);
  assert.match(css, /width: 145px; height: 257px/);
  assert.match(css, /\.nop-entry-topbar \{\s*\n\s*position: sticky; top: 0; z-index: 20; height: 62px/);
});
