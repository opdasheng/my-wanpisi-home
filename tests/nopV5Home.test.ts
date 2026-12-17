import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const home = readFileSync(
  new URL('../src/features/app/components/v5/V5Home.tsx', import.meta.url),
  'utf8',
);
const content = readFileSync(
  new URL('../src/features/app/components/v5/v5Content.ts', import.meta.url),
  'utf8',
);

test('V5 三段流程: 跳舞开屏->V5官网主页->工作台, 返回官网回V5不重播', () => {
  assert.ok(main.includes("<MoonDanceSplash onEnterHome={() => setStage('home')} />"));
  assert.ok(main.includes("{stage === 'home' ? <V5Home onEnter={handleEnter} /> : null}"));
  assert.match(main, /onReturn=\{\(\) => \{\s*\n\s*setSplashDismissedFlag\(false\);\s*\n\s*setStage\('home'\);/);
  assert.ok(main.includes('<BrandFilmDock'));
});

test('V5 关键文案: 全球触达/口号/海信数据/微信按资料上', () => {
  for (const text of ['全球触达', '一个品牌，全球表达。', '海信世界杯项目', '3,257', '1,565', '15.8', 'adasheng0312', '丸霹斯（杭州）科技有限公司']) {
    assert.ok(content.includes(text), text);
  }
  // 诚实标注保留
  assert.ok(content.includes('文案为创意示例'));
  assert.ok(content.includes('不会发布内容'));
});

test('V5 隔离与进工作台: iframe srcDoc + postMessage, 无循环外链', () => {
  assert.ok(home.includes('srcDoc={srcDoc}'));
  assert.ok(home.includes("data.type === 'v5-enter'"));
  assert.ok(content.includes('data-v5-enter'));
  assert.ok(!content.includes('https://www.wanpisi.com/'));
  // 视频点击才动态加载分片, 不进首屏
  assert.ok(home.includes("import('../nopPromoDesktop1.ts')"));
  assert.ok(home.includes("import('./v5Cases1.ts')"));
  assert.ok(!content.includes("'.mp4'"));
});

test('V5 手机品牌片: 竖版选版 + iOS 静音首播 + 点击立刻开弹窗 + 空闲预加载', () => {
  // 选版: 手机竖屏 orbit-mobile, 桌面 orbit, 案例 cases
  assert.ok(content.includes("matchMedia('(max-width:719px)')"));
  assert.ok(content.includes("phone?'orbit-mobile':'orbit'"));
  // iOS 手势链: 点击立刻开弹窗显加载提示, 静音首播, 被拦留点出声
  assert.ok(home.includes('宣传片加载中…'));
  assert.ok(home.includes('filmVideo.muted = true'));
  assert.ok(home.includes('🔇 点出声'));
  assert.ok(home.includes("event.target.closest('[data-film], #caseFilm')"));
  // 主页空闲预加载本机版本, 点击不再等分片下载
  assert.ok(home.includes('requestIdleCallback'));
  assert.ok(home.includes("? 'orbit-mobile'"));
});

test('V5 手机首屏工作台按钮: 父层悬浮常驻, 不依赖 V5 顶栏/汉堡菜单', () => {
  // 根因: V5 移动端隐藏顶栏工作台链接, 另一个只在汉堡菜单内
  assert.ok(content.includes('.link{display:none}'));
  // 父层按钮: 文案/点击直达 onEnter/安全区/触控高度/z-index 高于 iframe(z-50)
  assert.ok(home.includes('进入工作台'));
  assert.ok(home.includes('data-testid="v5-enter-workbench"'));
  assert.ok(home.includes('onClick={onEnter}'));
  assert.ok(home.includes('env(safe-area-inset-bottom)'));
  assert.ok(home.includes('min-h-[52px]'));
  assert.ok(home.includes('z-[60]'));
});

test('主宣传片统一停一秒40秒: 双版本分片+文案00:40, 案例66秒保留, 阈值719统一', () => {
  // 桌面1920x1080 / 手机720x1280 同工作台分片, 一滴全球下架不引用
  for (const part of ['nopPromoDesktop1', 'nopPromoDesktop4', 'nopPromoMobile1', 'nopPromoMobile2']) {
    assert.ok(home.includes(part), part);
  }
  assert.ok(!home.includes('v5Orbit1'));
  assert.ok(!home.includes('v5OrbitMobile1'));
  // 案例区66秒保留
  assert.ok(home.includes("import('./v5Cases1.ts')"));
  // 文案
  assert.ok(content.includes('宣传片·停一秒'));
  assert.ok(content.includes('00:40'));
  assert.ok(!content.includes('00:48'));
  // 海报停一秒, 阈值与工作台719统一
  assert.ok(home.includes('PROMO_POSTER'));
  assert.ok(home.includes("(max-width: 719px)"));
  assert.ok(!content.includes("matchMedia('(max-width:750px)"));
});
