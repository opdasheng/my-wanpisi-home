import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
const splash = readFileSync('src/features/app/components/StartupSplash.tsx', 'utf8');
test('V18.9 停一秒主宣传片+月球跳舞, 旧35秒品牌片下架', () => {
  assert.ok(splash.includes('宣传片 · 停一秒'));
  assert.ok(splash.includes('▶ 宣传片 / 月球跳舞'));
  assert.ok(!splash.includes('品牌片 00:35'));
  assert.ok(!splash.includes('BRAND_MP4_B64'));
  assert.ok(!splash.includes('nopEntryVideo'));
});
test('V18.9 双版本按视口自动选, 点击才加载海报先行', () => {
  assert.match(splash, /matchMedia\('\(max-width: 719px\)'\)/);
  assert.match(splash, /import\('\.\/nopPromoMobile1\.ts'\)/);
  assert.match(splash, /import\('\.\/nopPromoDesktop1\.ts'\)/);
  assert.ok(splash.includes('poster={PROMO_POSTER}'));
  assert.ok(splash.includes('preload="none"'));
});
test('V18.9 压缩体积在预算内', () => {
  const d = [1,2,3,4].reduce((s,i)=>s+statSync(`src/features/app/components/nopPromoDesktop${i}.ts`).size,0);
  const m = [1,2].reduce((s,i)=>s+statSync(`src/features/app/components/nopPromoMobile${i}.ts`).size,0);
  assert.ok(d < 14_500_000, `desktop b64 ${d}`);
  assert.ok(m < 5_500_000, `mobile b64 ${m}`);
});
test('V18.9 三段流程与进入逻辑不变', () => {
  assert.ok(splash.includes('export function MoonDanceSplash'));
  assert.ok(splash.includes('data-enter-button="true"'));
  assert.ok(splash.includes('返回官网'));
});
