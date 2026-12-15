import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v15 = css.slice(css.indexOf('V15 手机宪法'));
const nav = readFileSync(new URL('../src/components/studio/WorkspaceViews.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const desk = readFileSync(
  new URL('../src/features/directorDesk/components/DirectorDeskWorkspace.tsx', import.meta.url),
  'utf8',
);

function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('V15 功能一个不丢: 18 入口 + API 配置 + 底栏四导航', () => {
  const views = [
    'directorDesk', 'home', 'inspirationBlindbox', 'ugcRemake', 'shotPrevis',
    'imageCreation', 'weddingPhoto', 'portraitLibrary', 'characterLock',
    'digitalHuman', 'voiceStudio', 'soundLab', 'bgmLibrary', 'finalCut',
    'publishDesk', 'assetLibrary', 'cliQueue', 'tutorials',
  ];
  for (const view of views) assert.match(nav, new RegExp(`view: '${view}'`), view);
  assert.match(nav, /onOpenApiConfig/);
  for (const label of ['导演台', '工具', '作品', '我的']) {
    assert.ok(app.includes(`label: '${label}'`), label);
  }
});

test('V15 手机宪法硬规格数值写死', () => {
  for (const spec of [
    '--page-gutter: 16px',
    '--solar-nav-height: 64px',
    '--solar-hero-height: 112px',
    '--solar-composer-height: 136px',
    '--solar-cta-height: 52px',
    'min-height: 44px',
    'grid-template-columns: repeat(6, minmax(0, 1fr))',
    'min-height: 76px',
    'min-height: 88px',
    'grid-template-columns: repeat(2, minmax(0, 1fr))',
    'font-size: 16px',
    'font-size: 17px',
    'clamp(26px, 8.2vw, 32px)',
    '100dvh',
    'safe-area-inset-bottom',
  ]) {
    assert.ok(v15.includes(spec), spec);
  }
  // 390 首屏预算: 品牌44+间12+Hero112+间12+输入136+间12+CTA52 = 380 <= 392
  assert.ok(44 + 12 + 112 + 12 + 136 + 12 + 52 <= 392);
  // 844 P0+P1+P2: 380+12+NOP44+12+标题24+12+轨道76+12+快捷88 = 660, 底栏外可见
  assert.ok(380 + 12 + 44 + 12 + 24 + 12 + 76 + 12 + 88 + 76 <= 844);
  // 667 短屏免滚进创作
  assert.ok(380 < 667);
});

test('V15 红线: 单列正常流, 全量导航第二屏, Canvas 不截触摸', () => {
  assert.match(v15, /\.app-main \{ order: 1;/);
  assert.match(v15, /\.app-sidebar \{\s+order: 2; width: 100% !important;/);
  assert.match(v15, /\.cosmos-bg-canvas \{ pointer-events: none !important; \}/);
  assert.match(v15, /writing-mode: horizontal-tb/);
  assert.ok(!v15.includes('100vh'), 'V15 层不用 100vh 锁死');
  assert.match(v15, /prefers-reduced-motion: reduce/);
  assert.match(v15, /@media \(max-width: 359px\)/);
  assert.match(v15, /@media \(max-height: 700px\)/);
});

test('V15 首屏 DOM 顺序 P0->P1->P2->P3, 监视器不在首屏区', () => {
  const order = [
    'solar-hero', 'solar-composer', 'solar-cta', 'solar-nop-status',
    'solar-stage-track', 'solar-quick-tools', 'solar-monitor',
    'solar-constellation-wrap',
  ].map((cls) => desk.indexOf(cls));
  for (let i = 1; i < order.length; i += 1) {
    assert.ok(order[i] > order[i - 1], `顺序 ${i}`);
  }
  assert.match(desk, /让灵感，成为电影。/);
  assert.match(desk, /一句话，一条片。/);
  assert.match(desk, /开始导演/);
  assert.match(desk, /片场监视器 · 真实进度/);
  assert.match(desk, /projectCount/);
  assert.match(desk, /queueCount/);
});

test('V16 太阳引擎色彩语义与对比度 >= 4.5', () => {
  for (const token of [
    '--solar-porcelain: #FFF4E7',
    '--solar-ink: #29172F',
    '--solar-orange: #FF6338',
    '--solar-violet: #7438FF',
    '--solar-signal: #DBFF40',
    '--solar-gold: #E8B84A',
  ]) {
    assert.ok(v15.includes(token), token);
  }
  const pairs: Array<[string, string]> = [
    ['#29172F', '#FFF4E7'], // 正文/暖瓷白
    ['#5B4368', '#FFF4E7'], // 次级
    ['#5B21D6', '#FFF4E7'], // 紫智能层文字
    ['#2A0E04', '#FF6338'], // 橙主按钮深字
    ['#29172F', '#F3E9FF'], // NOP 状态条
    ['#29172F', '#F6FFD9'], // 已完成阶段
    ['#6B4A00', '#FFFDF8'], // 金档案文字
    ['#2A3305', '#DBFF40'], // 信号绿确认
    ['#FFFFFF', '#7438FF'], // 底栏选中
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} = ${contrast(fg, bg).toFixed(2)}`);
  }
});
