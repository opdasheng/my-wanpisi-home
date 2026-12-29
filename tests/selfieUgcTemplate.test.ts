import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  SELFIE_ACCEPTANCE,
  SELFIE_DEFAULT_INPUT,
  SELFIE_HOOKS,
  SELFIE_INPUTS,
  SELFIE_PRICE_WARNING,
  SELFIE_QC_GATES,
  SELFIE_RECEIPT_FIELDS,
  SELFIE_STORAGE_KEY,
  buildSelfieUgcPlan,
  normalizeSelfieInput,
} from '../src/features/ugcRemake/utils/selfieUgcTemplate.ts';

test('selfie template: five locked inputs and three QC gates', () => {
  assert.equal(SELFIE_INPUTS.length, 5);
  const inputText = SELFIE_INPUTS.map((item) => `${item.title} ${item.body}`).join(' ');
  for (const word of ['角色锚点包', '产品母版图', '一句卖点', '一个证明镜头', '一句行动指令']) {
    assert.ok(inputText.includes(word), word);
  }
  assert.equal(SELFIE_QC_GATES.length, 3);
  const gateText = SELFIE_QC_GATES.map((gate) => `${gate.title} ${gate.items.join(' ')}`).join(' ');
  for (const word of ['首帧门', '片段门', '发布门', 'AI 生成标注', '同文案不许多账号齐发']) {
    assert.ok(gateText.includes(word), word);
  }
  assert.ok(SELFIE_ACCEPTANCE.length >= 4);
  assert.ok(SELFIE_RECEIPT_FIELDS.join(' ').includes('提示词哈希'));
  assert.ok(SELFIE_RECEIPT_FIELDS.join(' ').includes('NOP-Score') === false);
});

test('selfie plan: defaults are the Xiaoyu mug example with hook A and cost gate', () => {
  const plan = buildSelfieUgcPlan(null);
  assert.equal(plan.input.name, '小鱼');
  assert.equal(plan.input.product, SELFIE_DEFAULT_INPUT.product);
  assert.equal(plan.hook.id, 'A');
  assert.equal(plan.cost.durationSec, 15);
  assert.equal(plan.cost.promoPerClipUsd, 0.6);
  assert.equal(plan.cost.listPerClipUsd, 1.2);
  assert.equal(plan.cost.promoPerRoundUsd, 1.8);
  assert.equal(plan.cost.listPerRoundUsd, 3.6);
  assert.equal(plan.cost.rounds, 2);
  assert.equal(plan.cost.promoBudgetUsd, 3.6);
  assert.equal(plan.cost.listBudgetUsd, 7.2);
  assert.ok(plan.prompts.segmentAZh.includes('0–7s'));
  assert.ok(plan.prompts.segmentBZh.includes('7–15s'));
  assert.ok(plan.prompts.segmentAZh.includes('就一个蓝点，卖我八十九？'));
  assert.ok(plan.prompts.segmentAZh.includes('只作身份参考'));
  assert.ok(plan.prompts.segmentBZh.includes('真实图后期贴'));
  assert.ok(plan.prompts.anchorSheetZh.includes('9 宫格'));
  assert.ok(plan.prompts.segmentAEn.includes('One blue dot'));
});

test('selfie hooks: three hooks with zh/en lines and proof actions', () => {
  assert.equal(SELFIE_HOOKS.length, 3);
  assert.deepEqual(SELFIE_HOOKS.map((hook) => hook.id), ['A', 'B', 'C']);
  for (const hook of SELFIE_HOOKS) {
    assert.ok(hook.lineA.length > 0, hook.id);
    assert.ok(hook.lineB.length > 0, hook.id);
    assert.ok(hook.lineAEn.length > 0, hook.id);
    assert.ok(hook.lineBEn.length > 0, hook.id);
    assert.ok(hook.proofAction.length > 0, hook.id);
  }
  const planB = buildSelfieUgcPlan({ hookId: 'B' });
  assert.equal(planB.hook.id, 'B');
  assert.ok(planB.prompts.segmentAZh.includes('我室友说这杯子像没画完。'));
  const planC = buildSelfieUgcPlan({ hookId: 'C', durationSec: 12, rounds: 1 });
  assert.ok(planC.prompts.segmentAZh.includes('0–6s'));
  assert.ok(planC.prompts.segmentBZh.includes('6–12s'));
  assert.equal(planC.cost.promoBudgetUsd, 1.44);
});

test('selfie plan: custom fields flow into zh/en prompts and markdown', () => {
  const plan = buildSelfieUgcPlan({
    name: '阿May',
    product: '手工皂',
    productDetail: '皂面一朵压印小花',
    sellingPoint: '洗完不紧绷',
    proofShot: '手指按一下皂面小花',
    cta: '链接在下面',
    lineA: '这皂面怎么有个花？',
  });
  assert.ok(plan.prompts.segmentAZh.includes('阿May'));
  assert.ok(plan.prompts.segmentAZh.includes('手工皂'));
  assert.ok(plan.prompts.segmentAZh.includes('这皂面怎么有个花？'));
  assert.ok(plan.prompts.segmentBZh.includes('洗完不紧绷'));
  assert.ok(plan.prompts.segmentBZh.includes('手指按一下皂面小花'));
  assert.ok(plan.prompts.productRefZh.includes('皂面一朵压印小花'));
  assert.ok(plan.markdown.includes('手工皂'));
  assert.ok(plan.copyText.includes('手工皂'));
});

test('selfie plan: example price always carries the verify-real-price warning', () => {
  const plan = buildSelfieUgcPlan(null);
  assert.ok(SELFIE_PRICE_WARNING.includes('示例价格'));
  assert.ok(SELFIE_PRICE_WARNING.includes('核真实价格'));
  assert.ok(plan.copyText.includes(SELFIE_PRICE_WARNING));
  assert.ok(plan.markdown.includes(SELFIE_PRICE_WARNING));
  const gateText = plan.qcGates.flatMap((gate) => gate.items).join(' ');
  assert.ok(gateText.includes(SELFIE_PRICE_WARNING));
});

test('selfie normalize: bad input falls back to defaults and clamps rounds', () => {
  const normalized = normalizeSelfieInput({ hookId: 'Z' as never, rounds: 99, name: '  ' });
  assert.equal(normalized.hookId, 'A');
  assert.equal(normalized.rounds, 3);
  assert.equal(normalized.name, SELFIE_DEFAULT_INPUT.name);
  assert.equal(normalizeSelfieInput(null).durationSec, 15);
  assert.ok(SELFIE_STORAGE_KEY.includes('selfie'));
});

test('selfie panel is wired into the remake workspace beside qa and realism', () => {
  const workspace = readFileSync(
    new URL('../src/features/ugcRemake/components/UgcRemakeWorkspace.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(workspace.includes('SelfieUgcPanel'));
  assert.ok(workspace.includes('自拍口播 UGC 模板'));
  assert.ok(workspace.includes('QaUgcPanel'));
  assert.ok(workspace.includes('RealismUgcPanel'));
  const panel = readFileSync(
    new URL('../src/features/ugcRemake/components/SelfieUgcPanel.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(panel.includes('不直接生成视频'));
  assert.ok(panel.includes('priceWarning'));
});
