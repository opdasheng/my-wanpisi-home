import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  QA_FLOW_CREDITS_PER_CLIP,
  QA_QUESTION_PRESETS,
  QA_UGC_CHECKLIST,
  QA_UGC_STEPS,
  buildQaUgcPlan,
} from '../src/features/ugcRemake/utils/qaUgcTemplate.ts';

const PRODUCT = {
  name: '云朵洁面慕斯',
  sellingPoint: '按压出泡，洗完不紧绷',
  price: '59',
  audience: '熬夜赶工的年轻人',
  platform: '抖音' as const,
};

test('qa template: five steps cover anchor, start frames, two clips, edit, cost gate', () => {
  assert.equal(QA_UGC_STEPS.length, 5);
  const titles = QA_UGC_STEPS.map((item) => item.title).join(' ');
  for (const word of ['角色锚点', '两张起始图', '两段生成', '剪辑', '成本门']) {
    assert.ok(titles.includes(word), word);
  }
  const bodies = QA_UGC_STEPS.map((item) => item.body).join(' ');
  assert.ok(bodies.includes('3–4 张同脸锚点图'));
  assert.ok(bodies.includes('同脸、同光线、同场景'));
  assert.ok(bodies.includes('同声音、同语速'));
  assert.ok(bodies.includes('产品图'));
  assert.ok(bodies.includes('480p'));
  assert.ok(bodies.includes('1080p'));
});

test('qa plan: defaults give hook question and one-selling-point answer', () => {
  const plan = buildQaUgcPlan(PRODUCT, null);
  assert.equal(plan.question, QA_QUESTION_PRESETS[0]);
  assert.ok(plan.answer.includes(PRODUCT.name));
  assert.ok(plan.answer.includes(PRODUCT.sellingPoint));
  assert.equal(plan.durationSec, 8);
  assert.equal(plan.cost.clipCount, 2);
  assert.equal(plan.cost.flowCredits, QA_FLOW_CREDITS_PER_CLIP * 2);
  assert.equal(plan.cost.flowCredits, 48);
  assert.equal(plan.cost.draftUsd, 0.8);
  assert.equal(plan.cost.finalUsd, 3.2);
});

test('qa plan: custom question/answer and 10s duration flow into prompts and cost', () => {
  const plan = buildQaUgcPlan(PRODUCT, {
    question: '敏感肌能用吗？',
    answer: '能，我自己就是敏感肌，洗完不泛红。',
    durationSec: 10,
  });
  assert.equal(plan.question, '敏感肌能用吗？');
  assert.ok(plan.prompts.clipQuestionZh.includes('敏感肌能用吗？'));
  assert.ok(plan.prompts.clipAnswerZh.includes('洗完不泛红'));
  assert.ok(plan.prompts.clipQuestionZh.includes('10 秒'));
  assert.equal(plan.cost.draftUsd, 1);
  assert.equal(plan.cost.finalUsd, 4);
  // 同声音同语速、一段一个动作、产品后期插图
  assert.ok(plan.prompts.clipAnswerZh.includes('同一个声音、同一语速'));
  assert.ok(plan.prompts.clipQuestionZh.includes('只做一个动作'));
  assert.ok(plan.prompts.clipAnswerZh.includes('产品不入画'));
});

test('qa prompts: anchor discipline, four-point QC, bilingual, no burned subtitles', () => {
  const plan = buildQaUgcPlan(PRODUCT, { question: '上脸会不会黏？', answer: '', durationSec: 8 });
  for (const zh of [plan.prompts.startFrameQuestionZh, plan.prompts.startFrameAnswerZh]) {
    assert.ok(zh.includes('锚点包'));
    assert.ok(zh.includes('首帧四项质检'));
    assert.ok(zh.includes('重抽首帧'));
  }
  assert.deepEqual(plan.qcLabels, ['脸', '标记', '头发', '服装配饰']);
  for (const en of [
    plan.prompts.startFrameQuestionEn,
    plan.prompts.startFrameAnswerEn,
    plan.prompts.clipQuestionEn,
    plan.prompts.clipAnswerEn,
  ]) {
    assert.ok(en.length >= 60, en);
    assert.ok(/^[ -~]+$/.test(en.replace(/[^\x00-\x7F]/g, '')), en);
  }
  assert.ok(plan.prompts.clipQuestionZh.includes('不要字幕'));
  assert.ok(plan.copyText.includes('EN:'));
  assert.ok(plan.copyText.includes('标注 AI 生成'));
});

test('qa pack: markdown has steps, prompts, cost gate, checklist; deterministic', () => {
  const plan = buildQaUgcPlan(PRODUCT, null);
  assert.ok(plan.markdown.includes('# 问答式 UGC 制作包'));
  assert.ok(plan.markdown.includes('## 五步流程'));
  assert.ok(plan.markdown.includes('## 检查清单'));
  assert.ok(plan.markdown.includes('480p'));
  assert.ok(plan.markdown.includes('48 积分'));
  for (const item of QA_UGC_CHECKLIST) {
    assert.ok(plan.markdown.includes(item), item);
  }
  assert.deepEqual(buildQaUgcPlan(PRODUCT, null), plan);
  // 空输入不崩，示例兜底有标注
  const empty = buildQaUgcPlan(null, { question: '  ', answer: ' ', durationSec: 99 as never });
  assert.equal(empty.durationSec, 8);
  assert.ok(empty.markdown.includes('示例兜底'));
});

test('qa panel mounted in remake workspace with NOP violet, no orange/grey/blue-black tokens', () => {
  const workspace = readFileSync(
    new URL('../src/features/ugcRemake/components/UgcRemakeWorkspace.tsx', import.meta.url),
    'utf8',
  );
  const panel = readFileSync(
    new URL('../src/features/ugcRemake/components/QaUgcPanel.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(workspace.includes("import QaUgcPanel from './QaUgcPanel.tsx'"));
  assert.ok(workspace.includes('<QaUgcPanel form={form} onNotice={setNotice} />'));
  assert.ok(workspace.includes('问答式 UGC 模板'));
  assert.ok(panel.includes('问答式 UGC 模板'));
  assert.ok(panel.includes('#523F9D'));
  assert.ok(panel.includes('#7B5AE9'));
  for (const banned of ['#FF5A2E', '#F97316', '#F59E0B', 'orange', 'bg-gray', 'text-gray', '#0B1220', '#0F172A']) {
    assert.ok(!panel.includes(banned), banned);
  }
  // 现有功能未删：场景墙、3 变体、合规清单仍在
  assert.ok(workspace.includes('动态带货场景墙'));
  assert.ok(workspace.includes('一键生成 3 个钩子变体'));
  assert.ok(workspace.includes('合规清单'));
});
