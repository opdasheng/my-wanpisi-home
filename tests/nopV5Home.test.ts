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
  assert.ok(home.includes("import('./v5Orbit1.ts')"));
  assert.ok(home.includes("import('./v5Cases1.ts')"));
  assert.ok(!content.includes("'.mp4'"));
});
