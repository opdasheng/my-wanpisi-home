import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v14 = css.slice(css.indexOf('V14 COSMIC DIRECTOR'));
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

test('V14 功能一个不丢: 18 个侧边栏入口全部可达', () => {
  const views = [
    'directorDesk', 'home', 'inspirationBlindbox', 'ugcRemake', 'shotPrevis',
    'imageCreation', 'weddingPhoto', 'portraitLibrary', 'characterLock',
    'digitalHuman', 'voiceStudio', 'soundLab', 'bgmLibrary', 'finalCut',
    'publishDesk', 'assetLibrary', 'cliQueue', 'tutorials',
  ];
  for (const view of views) {
    assert.match(nav, new RegExp(`view: '${view}'`), `入口 ${view} 存在`);
  }
  for (const label of ['导演台', '创作项目', '灵感盲盒', '爆款复刻台', '长镜头预演',
    '图片制作', 'AI婚纱照', '人像素材库', '角色锁定', '数字人', '配音',
    '声音拆解', 'BGM 素材库', '成片台', '发布台', '我的素材', '任务队列', '教程']) {
    assert.ok(nav.includes(`label: '${label}'`), `标签 ${label}`);
  }
  // API 配置按钮保留
  assert.match(nav, /onOpenApiConfig/);
});

test('V14 导航三级: GPT 工具宇宙分类', () => {
  for (const group of ['导演台', '灵感创意', '影像实验室', '声音实验室', '电影交付', '素材星库', '系统']) {
    assert.ok(nav.includes(`group: '${group}'`), `分类 ${group}`);
  }
});

test('V14 导演台首屏先创作 + 片场监视器真实进度', () => {
  assert.match(desk, /让灵感，成为电影。/);
  assert.match(desk, /开始导演/);
  assert.match(desk, /cosmic-stage-input/);
  assert.match(desk, /片场监视器 · 真实进度/);
  assert.match(desk, /projectCount/);
  assert.match(desk, /queueCount/);
  // 高频工具入口露在首屏
  assert.match(desk, /inspirationBlindbox/);
  assert.match(desk, /ugcRemake/);
});

test('V14 手机底部四导航 导演台/工具/作品/我的', () => {
  assert.match(app, /mobile-bottom-nav/);
  for (const label of ['导演台', '工具', '作品', '我的']) {
    assert.ok(app.includes(`label: '${label}'`), `底栏 ${label}`);
  }
  assert.match(v14, /safe-area-inset-bottom/);
});

test('V14 色彩对比度 >= 4.5 (暖白工作室)', () => {
  const porcelain = '#FFF4E7';
  for (const ink of ['#29172F', '#5B4368', '#6E5578', '#7438FF', '#D61C6E']) {
    assert.ok(contrast(ink, porcelain) >= 4.5, `${ink} on porcelain = ${contrast(ink, porcelain).toFixed(2)}`);
  }
  assert.ok(contrast('#FFFFFF', '#7438FF') >= 4.5, '白字电光紫');
  assert.ok(contrast('#2A0E04', '#FF6338') >= 4.5, '深字熔岩橙珐琅按钮');
  assert.ok(contrast('#FFF4E7', '#29172F') >= 4.5, '舞台暖白字深葡萄紫');
  assert.ok(contrast('#B6F09C', '#29172F') >= 4.5, '酸橙绿状态字');
  assert.ok(v14.includes('--v14-porcelain: #FFF4E7'));
  assert.ok(v14.includes('--v14-violet: #7438FF'));
  assert.ok(v14.includes('--v14-orange: #FF6338'));
});

test('V14 宇宙是场景: Canvas 保留但退为舞台光场, 不全屏铺底', () => {
  assert.match(app, /CosmosBackground/);
  assert.match(v14, /\.cosmos-bg-canvas \{ opacity: 0\.16; \}/);
  assert.match(v14, /cosmic-stage/);
  assert.match(v14, /prefers-reduced-motion/);
  assert.match(v14, /scale\(0\.97\)/);
});

test('V14.1 六阶段手机横向轨道无重叠裁切, 选中项对比度达标', () => {
  assert.match(v14, /overflow-x: auto/);
  assert.match(v14, /flex: 0 0 104px/);
  assert.match(v14, /scroll-snap-type: x proximity/);
  // 导航选中项电光紫底白字, 不是浅桃底浅字
  assert.ok(contrast('#FFFFFF', '#7438FF') >= 4.5);
  assert.match(v14, /\.nav-item-active \{[^}]*#7438FF/);
});
