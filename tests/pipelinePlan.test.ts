import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EMPTY_DIGITAL_HUMAN_PLAN,
  EMPTY_VOICE_PLAN,
  PIPELINE_TEMPLATES,
  applyPipelineTemplate,
  getPipelineTemplate,
  handoffScriptToVoice,
  parseDigitalHumanPlan,
  parseVoicePlan,
  recommendNextStep,
  summarizePipeline,
} from '../src/features/directorDesk/utils/pipelinePlan.ts';
import {
  EMPTY_CHARACTER_LOCK_PLAN,
  buildCharacterLockAcceptance,
  buildCharacterLockSteps,
} from '../src/features/characterLock/utils/characterLockPlan.ts';

test('parse plans falls back safely on dirty data', () => {
  const digital = parseDigitalHumanPlan({ script: 42, route: 'nope', checkedStepIds: ['a', 1] });
  assert.equal(digital.script, '');
  assert.equal(digital.route, 'zh-clone');
  assert.deepEqual(digital.checkedStepIds, ['a']);

  const voice = parseVoicePlan('not an object');
  assert.equal(voice.script, '');
  assert.equal(voice.presetId, EMPTY_VOICE_PLAN.presetId);
});

test('summarizePipeline reports real segments, credits and stage status', () => {
  const script = '大家好，我是创始人。今天只讲一件事：把意图接住。';
  const summary = summarizePipeline({
    digital: { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人本人', script },
    voice: { ...EMPTY_VOICE_PLAN, script },
    projectCount: 2,
    queueCount: 0,
  });

  assert.equal(summary.hasDigitalScript, true);
  assert.equal(summary.scriptsMatch, true);
  assert.ok(summary.digitalSegmentCount >= 1);
  assert.equal(summary.flowCredits, summary.digitalSegmentCount * 24);
  assert.ok(summary.voiceSegmentCount >= 1);
  assert.equal(summary.stageStatus.intent, 'done');
  assert.equal(summary.stageStatus.casting, 'done');
  assert.equal(summary.stageStatus.visual, 'ready');
  assert.equal(summary.stageStatus.voice, 'ready');
  assert.equal(summary.stageStatus.publish, 'empty');
});

test('recommendNextStep walks the state machine', () => {
  const empty = summarizePipeline({
    digital: EMPTY_DIGITAL_HUMAN_PLAN,
    voice: EMPTY_VOICE_PLAN,
    projectCount: 0,
    queueCount: 0,
  });
  assert.equal(recommendNextStep(empty).id, 'pick-template');

  const script = '大家好，今天讲数字人。';
  const visualOnly = summarizePipeline({
    digital: { ...EMPTY_DIGITAL_HUMAN_PLAN, script },
    voice: EMPTY_VOICE_PLAN,
    projectCount: 0,
    queueCount: 0,
  });
  assert.equal(recommendNextStep(visualOnly).id, 'send-to-voice');
  assert.equal(recommendNextStep(visualOnly).targetView, 'voiceStudio');

  const voiceOnly = summarizePipeline({
    digital: EMPTY_DIGITAL_HUMAN_PLAN,
    voice: { ...EMPTY_VOICE_PLAN, script },
    projectCount: 0,
    queueCount: 0,
  });
  assert.equal(recommendNextStep(voiceOnly).id, 'fill-visual');

  const mismatched = summarizePipeline({
    digital: { ...EMPTY_DIGITAL_HUMAN_PLAN, script },
    voice: { ...EMPTY_VOICE_PLAN, script: '完全不同的另一份稿子。' },
    projectCount: 0,
    queueCount: 0,
  });
  assert.equal(recommendNextStep(mismatched).id, 'sync-scripts');

  const aligned = summarizePipeline({
    digital: { ...EMPTY_DIGITAL_HUMAN_PLAN, script },
    voice: { ...EMPTY_VOICE_PLAN, script },
    projectCount: 1,
    queueCount: 0,
  });
  assert.equal(recommendNextStep(aligned).id, 'export-pack');
});

test('templates cover founder, sales and overseas with matching scripts', () => {
  assert.equal(PIPELINE_TEMPLATES.length, 3);
  assert.equal(getPipelineTemplate('founder-ip').route, 'zh-clone');
  assert.equal(getPipelineTemplate('sales-short').voicePresetId, 'zh-sales-female');
  assert.equal(getPipelineTemplate('english-overseas').route, 'en-avatar');
  assert.equal(getPipelineTemplate('missing').id, 'founder-ip');

  for (const template of PIPELINE_TEMPLATES) {
    const applied = applyPipelineTemplate(template, {
      digital: { ...EMPTY_DIGITAL_HUMAN_PLAN, tierId: 'free-50', usedCredits: '24', checkedStepIds: ['x'] },
      voice: { ...EMPTY_VOICE_PLAN, commercialConfirmed: true, providerId: 'cloud-openai-compat' },
    });
    assert.equal(applied.digital.script, template.script);
    assert.equal(applied.voice.script, template.script);
    assert.equal(applied.voice.presetId, template.voicePresetId);
    // 用户自己的套餐/已用积分/引擎设置保留，进度清零。
    assert.equal(applied.digital.tierId, 'free-50');
    assert.equal(applied.digital.usedCredits, '24');
    assert.deepEqual(applied.digital.checkedStepIds, []);
    assert.equal(applied.voice.commercialConfirmed, true);
    assert.equal(applied.voice.providerId, 'cloud-openai-compat');
  }
});

test('handoffScriptToVoice replaces script but keeps voice settings', () => {
  const current = { ...EMPTY_VOICE_PLAN, script: '旧稿。', presetId: 'zh-calm-male' };
  const next = handoffScriptToVoice('新台词。', current);
  assert.equal(next.script, '新台词。');
  assert.equal(next.presetId, 'zh-calm-male');
  assert.equal(handoffScriptToVoice('   ', current), current);
});


test('summarizePipeline reports character lock progress from real checklist ids', () => {
  const base = {
    digital: EMPTY_DIGITAL_HUMAN_PLAN,
    voice: EMPTY_VOICE_PLAN,
    projectCount: 0,
    queueCount: 0,
  };

  const empty = summarizePipeline({ ...base, characterLock: EMPTY_CHARACTER_LOCK_PLAN });
  assert.equal(empty.characterLockStatus, 'empty');
  assert.equal(empty.characterLockDone, 0);
  assert.ok(empty.characterLockTotal > 0);
  assert.equal(empty.stageStatus.casting, 'empty');

  const steps = buildCharacterLockSteps('face', 'nano');
  const acceptance = buildCharacterLockAcceptance('face');
  const active = summarizePipeline({
    ...base,
    characterLock: {
      ...EMPTY_CHARACTER_LOCK_PLAN,
      characterName: '测试角色',
      checkedStepIds: [steps[0].id, steps[1].id, 'not-a-real-step'],
      checkedAcceptanceIds: [acceptance[0].id],
    },
  });
  assert.equal(active.characterLockStatus, 'active');
  assert.equal(active.characterLockDone, 3);
  assert.equal(active.characterLockTotal, steps.length + acceptance.length);
  assert.equal(active.characterLockName, '测试角色');
  assert.equal(active.stageStatus.casting, 'ready');

  const locked = summarizePipeline({
    ...base,
    characterLock: {
      ...EMPTY_CHARACTER_LOCK_PLAN,
      characterName: '测试角色',
      checkedStepIds: steps.map((step) => step.id),
      checkedAcceptanceIds: acceptance.map((item) => item.id),
    },
  });
  assert.equal(locked.characterLockStatus, 'locked');
  assert.equal(locked.characterLockDone, locked.characterLockTotal);
  assert.equal(locked.stageStatus.casting, 'done');
});
