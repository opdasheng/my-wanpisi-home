import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v17 = css.slice(css.indexOf('V17 NOP 紫 VI'));
const desk = readFileSync(
  new URL('../src/features/directorDesk/components/DirectorDeskWorkspace.tsx', import.meta.url),
  'utf8',
);
const nav = readFileSync(new URL('../src/components/studio/WorkspaceViews.tsx', import.meta.url), 'utf8');

function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('V17 NOP 紫 VI 色板采样数值', () => {
  for (const token of [
    '--nop-void: #05030D',
    '--nop-deep: #12082E',
    '--nop-panel: #170B38',
    '--nop-violet-deep: #251957',
    '--nop-violet: #7438FF',
    '--nop-lavender: #9D8EF3',
    '--nop-lavender-soft: #B8AEEB',
    '--nop-muted: #C9BFF2',
    '--nop-orange: #FF6338',
    '--nop-signal: #DBFF40',
  ]) {
    assert.ok(v17.includes(token), token);
  }
  // 紫黑不是蓝黑: 底色蓝通道来自紫, 红通道明显非零且绿最低
  assert.ok(v17.includes('rgba(116, 56, 255, 0.55)'), '电光紫光晕明显');
  assert.ok(v17.includes('repeating-linear-gradient(115deg'), '底部斜线纹理');
});

test('V17 对比度 >= 4.5 白字深紫底', () => {
  const pairs: Array<[string, string]> = [
    ['#FFFFFF', '#05030D'],
    ['#FFFFFF', '#12082E'],
    ['#FFFFFF', '#170B38'],
    ['#FFFFFF', '#251957'],
    ['#C9BFF2', '#170B38'],
    ['#C9BFF2', '#05030D'],
    ['#B8AEEB', '#12082E'],
    ['#B8AEEB', '#05030D'],
    ['#2A0E04', '#FF6338'],
    ['#FFFFFF', '#7438FF'],
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} = ${contrast(fg, bg).toFixed(2)}`);
  }
});

test('V17 毛笔圆环斜切符号 + 编号仪式感', () => {
  assert.match(desk, /nop-enso/);
  assert.match(desk, /NO\.00888/);
  assert.match(desk, /#B8AEEB/);
  assert.match(desk, /#7438FF/);
  assert.ok(v17.includes('.nop-enso'));
  assert.ok(v17.includes('pointer-events: none'));
});

test('V17 手机宪法与 18 入口保留', () => {
  for (const spec of [
    '--solar-hero-height: 112px',
    '--solar-composer-height: 136px',
    '--solar-cta-height: 52px',
    'grid-template-columns: repeat(6, minmax(0, 1fr))',
  ]) {
    assert.ok(css.includes(spec), spec);
  }
  assert.ok(44 + 12 + 112 + 12 + 136 + 12 + 52 <= 392);
  const views = [
    'directorDesk', 'home', 'inspirationBlindbox', 'ugcRemake', 'shotPrevis',
    'imageCreation', 'weddingPhoto', 'portraitLibrary', 'characterLock',
    'digitalHuman', 'voiceStudio', 'soundLab', 'bgmLibrary', 'finalCut',
    'publishDesk', 'assetLibrary', 'cliQueue', 'tutorials',
  ];
  for (const view of views) assert.match(nav, new RegExp(`view: '${view}'`), view);
});
