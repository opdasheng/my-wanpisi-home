import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AUTONOMY_OPTIONS,
  buildAgentHandoffs,
  buildApprovalCard,
  deriveAgentTrail,
  parseAutonomyLevel,
} from '../src/features/directorDesk/utils/agentTrail.ts';
import {
  EMPTY_DIGITAL_HUMAN_PLAN,
  EMPTY_VOICE_PLAN,
  recommendNextStep,
  summarizePipeline,
} from '../src/features/directorDesk/utils/pipelinePlan.ts';

const script = '大家好，今天只讲一件事：把意图接住，把价值结清。';

function trailFor(digital = EMPTY_DIGITAL_HUMAN_PLAN, voice = EMPTY_VOICE_PLAN, extra = {}) {
  const summary = summarizePipeline({ digital, voice, projectCount: 0, queueCount: 0, ...extra });
  return { summary, trail: deriveAgentTrail({ summary, projectCount: 0, queueCount: 0, ...extra }) };
}

test('empty pipeline: intent is current, rest todo, no fake blockers', () => {
  const { trail } = trailFor();
  assert.equal(trail[0].status, 'active');
  assert.equal(trail[0].isCurrent, true);
  assert.ok(trail.slice(1).every((s) => s.status === 'todo'));
  assert.ok(trail.every((s) => s.blocker === null));
});

test('credits shortfall blocks visual stage with exact reason', () => {
  const long = Array.from({ length: 60 }, () => script).join('');
  const { summary, trail } = trailFor(
    { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人', script: long, tierId: 'free-50', usedCredits: '48' },
    { ...EMPTY_VOICE_PLAN, script: long },
  );
  assert.equal(summary.creditsEnough, false);
  const visual = trail.find((s) => s.id === 'visual');
  assert.equal(visual?.status, 'blocked');
  assert.match(visual?.blocker ?? '', new RegExp(`还差 ${summary.creditsShortfall}`));
  assert.equal(visual?.isCurrent, true);
});

test('mismatched scripts block voice stage; aligned scripts complete it', () => {
  const mismatched = trailFor(
    { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人', script },
    { ...EMPTY_VOICE_PLAN, script: '完全不同的稿子。' },
  ).trail;
  const voice = mismatched.find((s) => s.id === 'voice');
  assert.equal(voice?.status, 'blocked');
  assert.match(voice?.blocker ?? '', /不一致/);

  const aligned = trailFor(
    { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人', script },
    { ...EMPTY_VOICE_PLAN, script },
  ).trail;
  assert.equal(aligned.find((s) => s.id === 'voice')?.status, 'done');
  assert.equal(aligned.find((s) => s.id === 'intent')?.status, 'done');
  assert.equal(aligned.find((s) => s.id === 'casting')?.status, 'done');
});

test('approval card carries why and honest cost', () => {
  const empty = trailFor().summary;
  const card = buildApprovalCard(empty, recommendNextStep(empty));
  assert.equal(card.id, 'pick-template');
  assert.match(card.costLabel, /不消耗积分/);
  assert.ok(card.why.length > 0);

  const aligned = trailFor(
    { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人', script },
    { ...EMPTY_VOICE_PLAN, script },
  ).summary;
  const exportCard = buildApprovalCard(aligned, recommendNextStep(aligned));
  assert.match(exportCard.costLabel, new RegExp(`${aligned.flowCredits} Flow 积分`));
});

test('handoffs report transferred counts and real gaps', () => {
  const digital = { ...EMPTY_DIGITAL_HUMAN_PLAN, characterName: '创始人', script };
  const summary = summarizePipeline({ digital, voice: EMPTY_VOICE_PLAN, projectCount: 1, queueCount: 0 });
  const handoffs = buildAgentHandoffs({ summary, digital, voice: EMPTY_VOICE_PLAN, projectCount: 1, queueCount: 0 });
  assert.equal(handoffs.length, 3);
  assert.match(handoffs[0].transferred, /字 · \d+ 段/);
  assert.match(handoffs[0].missing, /未送配音/);
  assert.match(handoffs[2].transferred, /项目 1 个/);

  const voice = { ...EMPTY_VOICE_PLAN, script };
  const alignedSummary = summarizePipeline({ digital, voice, projectCount: 1, queueCount: 0 });
  const aligned = buildAgentHandoffs({ summary: alignedSummary, digital, voice, projectCount: 1, queueCount: 0 });
  assert.equal(aligned[0].status, 'done');
  assert.match(aligned[1].missing, /实际音频/);
});

test('autonomy dial: full is reserved, dirty values fall back to manual', () => {
  assert.equal(AUTONOMY_OPTIONS.find((o) => o.id === 'full')?.reserved, true);
  assert.equal(parseAutonomyLevel('semi'), 'semi');
  assert.equal(parseAutonomyLevel('nonsense'), 'manual');
  assert.equal(parseAutonomyLevel(null), 'manual');
});
