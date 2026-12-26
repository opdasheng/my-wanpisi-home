import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  REALISM_ACCEPTANCE,
  REALISM_DEFAULT_INPUT,
  REALISM_MODULES,
  REALISM_PRE_CHECKLIST,
  REALISM_STORAGE_KEY,
  buildRealismUgcPlan,
  normalizeRealismInput,
} from '../src/features/ugcRemake/utils/realismUgcTemplate.ts';

test('realism template: ten modules cover reaction, camera flaws, room sound, timing', () => {
  assert.equal(REALISM_MODULES.length, 10);
  const text = REALISM_MODULES.map((m) => `${m.title} ${m.body}`).join(' ');
  for (const word of ['纪录片开场', '具体地点时刻', '谁在拍', '活的背景', '镜头瑕疵', '房间的声音', '三段计时', '自然收尾']) {
    assert.ok(text.includes(word), word);
  }
  assert.ok(text.includes('不摆拍'));
  assert.ok(text.includes('对焦犹豫'));
});

test('realism plan: defaults are the passed Hangzhou mug example with cost gate', () => {
  const plan = buildRealismUgcPlan(null);
  assert.equal(plan.input.city, '杭州');
  assert.equal(plan.input.product, REALISM_DEFAULT_INPUT.product);
  assert.equal(plan.cost.durationSec, 15);
  assert.equal(plan.cost.promoPerClipUsd, 0.6);
  assert.equal(plan.cost.listPerClipUsd, 1.2);
  assert.equal(plan.cost.tries, 3);
  assert.equal(plan.cost.promoBudgetUsd, 1.8);
  assert.equal(plan.cost.listBudgetUsd, 3.6);
  assert.ok(plan.prompts.videoZh.includes('0–4s'));
  assert.ok(plan.prompts.videoZh.includes('9–15s'));
  assert.ok(plan.prompts.videoZh.includes('就一个蓝点啊？'));
  assert.ok(plan.prompts.videoZh.includes('忽略灰底与多视图'));
  assert.ok(plan.prompts.videoZh.includes('背景保持活着'));
  assert.ok(plan.prompts.videoEn.includes('@Image1'));
  assert.ok(plan.prompts.videoEn.includes('@Image2'));
});

test('realism plan: custom fields flow into zh/en prompts and markdown', () => {
  const plan = buildRealismUgcPlan({
    city: '成都',
    product: '手工皂',
    productDetail: '皂面一朵压印小花',
    line1: '这味道有点怪？',
    durationSec: 10,
    tries: 2,
  });
  assert.equal(plan.cost.durationSec, 10);
  assert.equal(plan.cost.promoPerClipUsd, 0.4);
  assert.equal(plan.cost.promoBudgetUsd, 0.8);
  assert.ok(plan.prompts.videoZh.includes('成都'));
  assert.ok(plan.prompts.videoZh.includes('手工皂'));
  assert.ok(plan.prompts.videoZh.includes('这味道有点怪？'));
  assert.ok(plan.prompts.videoZh.includes('0–3s'));
  assert.ok(plan.prompts.productRefZh.includes('皂面一朵压印小花'));
  assert.ok(plan.markdown.includes('# 真实感 UGC 制作包：手工皂'));
  assert.ok(plan.copyText.includes('EN:'));
});

test('realism plan: checklists carry enhancer-off, first-frame QC, AI labelling, acceptance four', () => {
  const pre = REALISM_PRE_CHECKLIST.join(' ');
  assert.ok(pre.includes('提示词美化'));
  assert.ok(pre.includes('首帧四项质检'));
  assert.ok(pre.includes('小细节'));
  assert.equal(REALISM_ACCEPTANCE.length, 4);
  const accept = REALISM_ACCEPTANCE.join(' ');
  for (const word of ['像不像广告', '同一个人', '小细节', '房间里真录']) {
    assert.ok(accept.includes(word), word);
  }
  const plan = buildRealismUgcPlan(null);
  assert.ok(plan.copyText.includes('发布标注 AI 生成'));
  assert.ok(plan.copyText.includes('不冒充真人测评'));
});

test('realism input: blank fields fall back, tries clamped', () => {
  const input = normalizeRealismInput({ city: '  ', tries: 99, durationSec: 15 });
  assert.equal(input.city, REALISM_DEFAULT_INPUT.city);
  assert.equal(input.tries, 5);
  assert.equal(normalizeRealismInput({ tries: 0 }).tries, 1);
});

test('realism panel: wired beside QA panel with localStorage persistence', () => {
  const workspace = readFileSync(
    new URL('../src/features/ugcRemake/components/UgcRemakeWorkspace.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(workspace.includes('RealismUgcPanel'));
  assert.ok(workspace.includes('真实感 UGC 模板 ↓ 拍反应不拍演示'));
  assert.ok(workspace.includes('QaUgcPanel'), 'existing QA panel kept');

  const panel = readFileSync(
    new URL('../src/features/ugcRemake/components/RealismUgcPanel.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(panel.includes('REALISM_STORAGE_KEY'));
  assert.ok(panel.includes('localStorage'));
  assert.ok(panel.includes('min-h-11') || panel.includes('min-h-12'), 'touch targets');
  assert.equal(REALISM_STORAGE_KEY, 'oneflow-realism-ugc-v1');
  // 设计禁令：新面板不引入橙色/蓝黑底
  assert.ok(!/#FF[0-9A-Fa-f]{4}/.test(panel.replace(/#FFFFFF/g, '')), 'no orange hex');
});
