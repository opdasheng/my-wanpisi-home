import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHARACTER_LOCK_CARDS,
  DEFAULT_CHARACTER_LOCK_ROUTE,
  buildCharacterLockAcceptance,
  buildCharacterLockFileNames,
  buildCharacterLockSteps,
  buildCharacterPackMarkdown,
  buildDigitalHumanHandoffNote,
  getCardsForTier,
  getCharacterLockRoute,
  handoffCharacterToDigitalHuman,
  parseCharacterLockPlan,
} from '../src/features/characterLock/utils/characterLockPlan.ts';

test('tiers map to exactly the cards each use case needs', () => {
  assert.deepEqual(
    getCardsForTier('face').map((card) => card.id),
    ['FACE-01'],
  );
  assert.deepEqual(
    getCardsForTier('face-body').map((card) => card.id),
    ['FACE-01', 'BODY-01'],
  );
  assert.deepEqual(
    getCardsForTier('full').map((card) => card.id),
    ['FACE-01', 'BODY-01', 'HAIR-01'],
  );
});

test('default route is Nano Banana with Gemini link, GPT is the fallback', () => {
  assert.equal(DEFAULT_CHARACTER_LOCK_ROUTE, 'nano');
  assert.equal(getCharacterLockRoute('nano').url, 'https://gemini.google.com');
  assert.equal(getCharacterLockRoute('gpt').url, 'https://chatgpt.com');
  assert.match(getCharacterLockRoute('nano').badge, /49\/60/);
  assert.match(getCharacterLockRoute('gpt').badge, /46\.5\/60/);
});

test('FACE-01 prompt carries the v2 guards from the same-photo test', () => {
  const prompt = CHARACTER_LOCK_CARDS['FACE-01'].prompt;
  assert.match(prompt, /under-eye bags/);
  assert.match(prompt, /stubble density/);
  assert.match(prompt, /messy stray hairs/);
  assert.match(prompt, /chin raised about 20 degrees/);
  assert.match(prompt, /chin lowered about 20 degrees/);
  assert.match(prompt, /must not look like the front view/);
  assert.match(prompt, /label in the margin below its cell/);
  assert.match(prompt, /highest resolution available/);
  assert.match(prompt, /Do not beautify/);
});

test('BODY and HAIR prompts keep realism and label-margin guards', () => {
  for (const cardId of ['BODY-01', 'HAIR-01'] as const) {
    const prompt = CHARACTER_LOCK_CARDS[cardId].prompt;
    assert.match(prompt, /under-eye bags/, cardId);
    assert.match(prompt, /label in the margin below its cell/, cardId);
    assert.match(prompt, /highest resolution available/, cardId);
  }
  assert.match(CHARACTER_LOCK_CARDS['BODY-01'].prompt, /opaque fitted neutral clothing/);
  assert.match(CHARACTER_LOCK_CARDS['HAIR-01'].prompt, /change only the hairstyle/);
});

test('steps generate one card at a time and acceptance gates BODY by tier', () => {
  const faceSteps = buildCharacterLockSteps('face', 'nano');
  assert.equal(
    faceSteps.filter((step) => step.id.startsWith('step-generate-')).length,
    1,
  );
  const fullSteps = buildCharacterLockSteps('full', 'gpt');
  assert.equal(
    fullSteps.filter((step) => step.id.startsWith('step-generate-')).length,
    3,
  );
  assert.ok(fullSteps.some((step) => step.title.includes('ChatGPT')));

  assert.ok(
    !buildCharacterLockAcceptance('face').some((item) => item.id === 'accept-body'),
  );
  assert.ok(
    buildCharacterLockAcceptance('face-body').some((item) => item.id === 'accept-body'),
  );
});

test('parseCharacterLockPlan falls back safely on dirty data', () => {
  assert.deepEqual(parseCharacterLockPlan(null), {
    characterName: '',
    tierId: 'face',
    routeId: 'nano',
    checkedStepIds: [],
    checkedAcceptanceIds: [],
  });
  assert.deepEqual(parseCharacterLockPlan('garbage'), parseCharacterLockPlan(null));
  const parsed = parseCharacterLockPlan({
    characterName: 42,
    tierId: 'everything',
    routeId: 'midjourney',
    checkedStepIds: ['step-review', 7, null],
    checkedAcceptanceIds: 'nope',
  });
  assert.equal(parsed.characterName, '');
  assert.equal(parsed.tierId, 'face');
  assert.equal(parsed.routeId, 'nano');
  assert.deepEqual(parsed.checkedStepIds, ['step-review']);
  assert.deepEqual(parsed.checkedAcceptanceIds, []);
});

test('file names follow 角色名-CARD-v1 plus cropped front and 45deg refs', () => {
  assert.deepEqual(buildCharacterLockFileNames('小满', 'face-body'), [
    '小满-FACE-01-v1.png',
    '小满-BODY-01-v1.png',
    '小满-FACE-01-front-v1.png',
    '小满-FACE-01-45deg-v1.png',
  ]);
  assert.equal(buildCharacterLockFileNames('  ', 'face')[0], '角色-FACE-01-v1.png');
});

test('handoff to digital human only replaces characterName, keeps everything else', () => {
  const current = {
    characterName: '旧名字',
    scene: '办公室',
    script: '台词不要丢',
    route: 'zh-clone',
    tierId: 'pro-1000',
    usedCredits: '24',
    checkedStepIds: ['portrait'],
    futureField: { keep: true },
  };
  const merged = handoffCharacterToDigitalHuman('小满', current);
  assert.equal(merged.characterName, '小满');
  assert.equal(merged.script, '台词不要丢');
  assert.equal(merged.usedCredits, '24');
  assert.deepEqual(merged.checkedStepIds, ['portrait']);
  assert.deepEqual(merged.futureField, { keep: true });

  // 空角色名不覆盖；脏数据不抛错。
  assert.equal(handoffCharacterToDigitalHuman('  ', current).characterName, '旧名字');
  assert.deepEqual(handoffCharacterToDigitalHuman('小满', 'garbage'), {
    characterName: '小满',
  });
});

test('character pack markdown contains route, prompts, checklists and naming', () => {
  const markdown = buildCharacterPackMarkdown({
    characterName: '小满',
    tierId: 'face-body',
    routeId: 'nano',
    checkedStepIds: ['step-reference'],
    checkedAcceptanceIds: [],
  });
  assert.match(markdown, /# 角色锁定包 · 小满/);
  assert.match(markdown, /Nano Banana 3（默认）/);
  assert.match(markdown, /FACE-01 · 脸部锁定 提示词/);
  assert.match(markdown, /BODY-01 · 全身锁定 提示词/);
  assert.doesNotMatch(markdown, /HAIR-01 · 发型锁定 提示词/);
  assert.match(markdown, /- \[x\] 准备一张清晰参考照/);
  assert.match(markdown, /小满-FACE-01-v1\.png/);
  assert.match(markdown, /不做真人冒充/);
  assert.match(markdown, /后台锚点不是成片首帧/);
});

test('handoff note names the character and the cropped front reference', () => {
  const note = buildDigitalHumanHandoffNote({
    characterName: '小满',
    tierId: 'face',
    routeId: 'nano',
    checkedStepIds: [],
    checkedAcceptanceIds: [],
  });
  assert.match(note, /小满/);
  assert.match(note, /FACE-01 裁出的正脸格/);
});
