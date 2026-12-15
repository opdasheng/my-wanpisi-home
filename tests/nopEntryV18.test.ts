import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v18 = css.slice(css.indexOf('V18 NOP 入口层'));

test('V18 入口层: 保留进入工作台接线与既有布局字符串', () => {
  assert.ok(v18.length > 4000, 'V18 CSS layer present');
  assert.match(splash, /onEnter/);
  assert.match(splash, /data-enter-button/);
  assert.match(splash, /touch-manipulation/);
  assert.match(splash, /100dvh/);
  assert.match(splash, /planet-badge-btn/);
  assert.match(splash, /112px\+env\(safe-area-inset-bottom/);
  assert.match(splash, /进入 OneFlow 工作台/);
  assert.doesNotMatch(splash, /min-h-screen/);
});

test('V18 规格: 一款产品三种构图, 拖动/键盘/点侧卡切换, 纵向滚动', () => {
  for (const name of ['产品构图', '人物构图', '质地构图']) {
    assert.match(splash, new RegExp(name));
  }
  assert.match(splash, /Math\.abs\(dx\) > 32/);
  assert.match(splash, /ArrowLeft/);
  assert.match(splash, /ArrowRight/);
  assert.match(splash, /handleCardClick/);
  assert.match(splash, /overflow-y-auto/);
  assert.match(v18, /touch-action: pan-y/);
  assert.match(v18, /aspect-ratio: 9 \/ 16/);
});

test('V18 规格: 美国/日本/西班牙各三开场, 九版对比点选回版本', () => {
  for (const name of ['美国', '日本', '西班牙']) {
    assert.match(splash, new RegExp(name));
  }
  assert.equal((splash.match(/hook: '/g) ?? []).length, 9, 'nine openings');
  assert.match(splash, /九版对比，点选回对应版本/);
  assert.match(splash, /selectVersion\(item, itemOpening, true\)/);
  assert.match(splash, /scrollIntoView/);
});

test('V18 规格: 锁分镜换首三秒, 播放/拖进度同步, 字幕只改本版可还原', () => {
  assert.match(splash, /锁分镜，只换首三秒/);
  assert.match(splash, /start: 3,\s+end: 10/);
  assert.match(splash, /start: 10,\s+end: 15/);
  assert.match(splash, /用量演示/);
  assert.match(splash, /商品引导/);
  assert.equal((splash.match(/locked: true/g) ?? []).length, 2, 'two locked shots');
  assert.match(splash, /setPlayhead\(shot\.start\)/);
  assert.match(splash, /type="range"/);
  assert.match(splash, /currentShot\.subtitle/);
  assert.match(splash, /只改本版本/);
  assert.match(splash, /还原本版字幕/);
  assert.match(splash, /editedHooks\[opening\.id\]/);
});

test('V18 规格: 导出 CSV 9版27镜 与 PNG 1080x1920 canvas', () => {
  assert.match(splash, /9 版 × 3 镜 = 27 镜/);
  assert.match(splash, /text\/csv/);
  assert.match(splash, /canvas\.width = 1080/);
  assert.match(splash, /canvas\.height = 1920/);
  assert.match(splash, /toBlob/);
});

test('V18 视觉: 指定色板, 紫色飞白星环自绘, 无橙', () => {
  for (const color of ['#05050B', '#F8F8FF', '#B7B6CA', '#B4A2FF', '#6040DF', '#815AFF']) {
    assert.ok(v18.includes(color), `missing ${color}`);
  }
  assert.match(splash, /VioletRing/);
  assert.match(splash, /strokeDasharray/);
  const bannedOrange = /#FF6338|#F97316|#EA580C|#FB923C|#FF7A00|#FF8C00|orange/i;
  assert.doesNotMatch(v18, bannedOrange);
  assert.doesNotMatch(splash, bannedOrange);
});

test('V18 390 布局: 顶栏62 留白21 标题42 主按钮47 主画面257, 中文不竖排', () => {
  assert.match(v18, /\.nop-entry-topbar \{[^}]*height: 62px/);
  assert.match(v18, /padding: 0 21px/);
  assert.match(v18, /\.nop-entry-title \{[^}]*font-size: 42px/);
  assert.match(v18, /\.nop-entry-primary \{[^}]*height: 47px/);
  assert.match(v18, /\.nop-entry-card \{[^}]*height: 257px/);
  assert.match(v18, /writing-mode: horizontal-tb/);
  assert.doesNotMatch(v18, /vertical-rl|vertical-lr/);
  assert.match(v18, /prefers-reduced-motion: reduce/);
});

test('V18 诚实边界: 静态预设演示标注, 无未核对案例与联系方式', () => {
  assert.match(splash, /静态预设演示/);
  assert.match(splash, /未接通生成 \/ 投放 \/ 获客 \/ 预约/);
  assert.match(splash, /非真实生成结果/);
  assert.match(splash, /案例数据与联系方式未核对，暂不展示/);
  assert.match(splash, /丸霹斯（杭州）科技有限公司/);
  // 未核对的联系方式与案例数字不得上线展示
  assert.doesNotMatch(splash, /微信|WeChat|weixin/i);
  assert.doesNotMatch(splash, /1[3-9]\d{9}/);
  // V18.4 用户批准原包素材还原: campaign/brand 素材上线, 微信仍不公开
  assert.match(splash, /CAMPAIGN_IMG/);
  assert.match(splash, /PROMO_DESKTOP_MP4_B64/); // V18.9 旧品牌片下架, 停一秒为主宣传片
});
