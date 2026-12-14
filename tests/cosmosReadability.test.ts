import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v131 = css.slice(css.indexOf('V13.1 动态宇宙可读性修复'));

function token(name: string): string {
  const m = v131.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
  assert.ok(m, `token ${name} 存在`);
  return m[1];
}
function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('深空玻璃面板上所有文字对比度 >= 4.5', () => {
  const panel = token('--cosmos-panel');
  const panelSoft = token('--cosmos-panel-soft');
  for (const name of ['--cosmos-ink', '--cosmos-ink-muted', '--cosmos-ink-dim', '--cosmos-gold-ink']) {
    const ink = token(name);
    assert.ok(contrast(ink, panel) >= 4.5, `${name} on panel = ${contrast(ink, panel).toFixed(2)}`);
    assert.ok(contrast(ink, panelSoft) >= 4.5, `${name} on panel-soft = ${contrast(ink, panelSoft).toFixed(2)}`);
  }
  // 面板本身必须是深色 (不许近白底回归)
  assert.ok(luminance(panel) < 0.05, `panel luminance ${luminance(panel).toFixed(3)}`);
});

test('标题渐变每一段在深空面板上可读', () => {
  const panel = token('--cosmos-panel');
  const title = v131.match(/\.director-brand-title[^{]*\{[^}]*linear-gradient\(([^)]*)\)/);
  assert.ok(title, 'director-brand-title 渐变存在');
  const stops = [...title[1].matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0]);
  assert.ok(stops.length >= 4);
  for (const stop of stops) {
    assert.ok(contrast(stop, panel) >= 4.5, `title stop ${stop} = ${contrast(stop, panel).toFixed(2)}`);
  }
});

test('主卡/星图卡/次级按钮/老页面浅色面全部翻深空玻璃', () => {
  for (const sel of ['.director-brand-band', '.constellation', '.cosmos-quest',
    '.studio-panel', '.studio-button-secondary', '.nav-item-active',
    '.app-shell .bg-white', '.app-shell .bg-zinc-950', '.app-shell .text-zinc-500',
    '.app-shell .text-zinc-900', '.constellation-node-label']) {
    assert.ok(v131.includes(sel), `V13.1 覆盖 ${sel}`);
  }
  // V13.1 层内不许再出现近白面板底
  assert.doesNotMatch(v131, /rgba\(255,\s*249,\s*242|rgba\(255,\s*255,\s*255,\s*0\.9/);
});
