import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ANCHOR_RULE,
  ANCHOR_SLOTS,
  EMPTY_ANCHOR_PACK,
  anchorCompleteness,
  buildBeatSkeleton,
  buildCostRecordText,
  estimateCostGate,
  parseAnchorPack,
  qcVerdict,
  type AnchorPackState,
} from '../src/features/characterLock/utils/anchorPack.ts';

function stateWith(patch: Partial<AnchorPackState>): AnchorPackState {
  return { ...parseAnchorPack(null), ...patch };
}

test('anchor slots cover 4 character masters and 3 optional product masters', () => {
  const character = ANCHOR_SLOTS.filter((slot) => slot.group === 'character');
  const product = ANCHOR_SLOTS.filter((slot) => slot.group === 'product');
  assert.deepEqual(
    character.map((slot) => slot.id),
    ['front', 'three-quarter', 'profile', 'full-body'],
  );
  assert.deepEqual(
    product.map((slot) => slot.id),
    ['product-body', 'product-label', 'product-package'],
  );
  assert.ok(product.every((slot) => slot.optional));
  assert.match(ANCHOR_RULE, /只引用母版，永不引用生成图的生成图/);
});

test('anchor completeness needs 3 character masters to start, product is optional', () => {
  const empty = anchorCompleteness(parseAnchorPack(null));
  assert.equal(empty.characterReady, 0);
  assert.equal(empty.canStart, false);
  assert.match(empty.summary, /还差 3 张/);

  const state = parseAnchorPack(null);
  state.slots.front.ready = true;
  state.slots['three-quarter'].ready = true;
  assert.equal(anchorCompleteness(state).canStart, false);
  state.slots.profile.ready = true;
  const ready = anchorCompleteness(state);
  assert.equal(ready.characterReady, 3);
  assert.equal(ready.productReady, 0);
  assert.equal(ready.canStart, true);
  assert.match(ready.summary, /可以开工/);
});

test('qc verdict: any fail means redo first frame, never enter video', () => {
  const verdict = qcVerdict({ face: 'pass', marks: 'fail', hair: 'pass', outfit: 'pending' });
  assert.equal(verdict.status, 'redo');
  assert.equal(verdict.headline, '重抽首帧，不进视频');
  assert.deepEqual(verdict.failedLabels, ['标记']);
});

test('qc verdict: all pass goes to draft, pending blocks the verdict', () => {
  const go = qcVerdict({ face: 'pass', marks: 'pass', hair: 'pass', outfit: 'pass' });
  assert.equal(go.status, 'go');
  assert.equal(go.headline, '可进视频草稿');

  const pending = qcVerdict({ face: 'pass', marks: 'pending', hair: 'pass', outfit: 'pass' });
  assert.equal(pending.status, 'pending');
  assert.deepEqual(pending.pendingLabels, ['标记']);
});

test('cost gate: 3 drafts + 1 winner at 10s matches the spec card math', () => {
  const estimate = estimateCostGate({ draftCount: 3, winnerCount: 1, durationSec: 10 });
  assert.equal(estimate.draftUsd, 1.5);
  assert.equal(estimate.finalUsd, 2);
  assert.equal(estimate.totalUsd, 3.5);
});

test('cost gate: 8s duration, winner capped by drafts, junk inputs clamped', () => {
  const estimate = estimateCostGate({ draftCount: 2, winnerCount: 5, durationSec: 8 });
  assert.equal(estimate.winnerCount, 2);
  assert.equal(estimate.draftUsd, 0.8);
  assert.equal(estimate.finalUsd, 3.2);
  assert.equal(estimate.totalUsd, 4);

  const junk = estimateCostGate({ draftCount: -3, winnerCount: Number.NaN, durationSec: 10 });
  assert.equal(junk.draftCount, 0);
  assert.equal(junk.totalUsd, 0);
});

test('beat skeleton for 10s has three timed beats, camera, ambience, exclusions', () => {
  const skeleton = buildBeatSkeleton({
    durationSec: 10,
    characterName: '小满',
    actions: '拿起产品停一秒\n挤一泵抹开\n抬头点头',
  });
  assert.match(skeleton, /0-3 秒：拿起产品停一秒/);
  assert.match(skeleton, /3-7 秒：挤一泵抹开/);
  assert.match(skeleton, /7-10 秒：抬头点头/);
  assert.match(skeleton, /相机静止/);
  assert.match(skeleton, /环境声/);
  assert.match(skeleton, /字幕、Logo、钩子文案全部后期加/);
  assert.match(skeleton, /排除：不要换脸/);
  assert.match(skeleton, /角色「小满」/);
});

test('beat skeleton for 8s rescales segments and leaves placeholders for empty actions', () => {
  const skeleton = buildBeatSkeleton({ durationSec: 8 });
  assert.match(skeleton, /0-3 秒：\(填动作 1/);
  assert.match(skeleton, /3-6 秒：\(填动作 2/);
  assert.match(skeleton, /6-8 秒：\(填动作 3/);
  assert.doesNotMatch(skeleton, /7-10 秒/);
});

test('cost record text carries prompt/file/duration/resolution/cost/qc fields', () => {
  const state = stateWith({
    qc: { face: 'pass', marks: 'pass', hair: 'pass', outfit: 'pass' },
    recordNote: '提示词 v3、首帧 小满-首帧-01.png',
  });
  state.slots.front = { ready: true, fileName: '小满-正面-v1.png' };
  const record = buildCostRecordText({ characterName: '小满', state });
  assert.match(record, /角色「小满」/);
  assert.match(record, /小满-正面-v1\.png/);
  assert.match(record, /首帧质检：可进视频草稿/);
  assert.match(record, /3 条 10 秒 480p 草稿 \+ 1 条赢家 1080p/);
  assert.match(record, /\$3\.50/);
  assert.match(record, /参考价/);
  assert.match(record, /下单前以平台报价为准/);
  assert.match(record, /提示词 v3/);
  assert.doesNotMatch(record, /\$0 成本|免费生成/);
});

test('parseAnchorPack falls back safely on dirty data and keeps valid fields', () => {
  assert.deepEqual(parseAnchorPack(null), EMPTY_ANCHOR_PACK);
  assert.deepEqual(parseAnchorPack('garbage'), EMPTY_ANCHOR_PACK);
  const parsed = parseAnchorPack({
    slots: { front: { ready: true, fileName: 'a.png' }, bogus: { ready: true } },
    qc: { face: 'pass', marks: 'maybe' },
    draftCount: 4.9,
    winnerCount: -1,
    durationSec: 8,
    beatActions: '动作一',
  });
  assert.equal(parsed.slots.front.ready, true);
  assert.equal(parsed.slots.front.fileName, 'a.png');
  assert.equal(parsed.slots.profile.ready, false);
  assert.equal(parsed.qc.face, 'pass');
  assert.equal(parsed.qc.marks, 'pending');
  assert.equal(parsed.draftCount, 4);
  assert.equal(parsed.winnerCount, 0);
  assert.equal(parsed.durationSec, 8);
  assert.equal(parsed.beatActions, '动作一');
});

import {
  buildAssetLogTemplate,
  performanceReady,
  scanBannedPolishWords,
} from '../src/features/characterLock/utils/anchorPack.ts';

test('polish word scan catches english and chinese banned words, case-insensitive', () => {
  const hits = scanBannedPolishWords('Beautiful flawless cinematic 8K studio lighting, 电影感 影棚光 beautiful');
  const byWord = Object.fromEntries(hits.map((h) => [h.word, h.count]));
  assert.equal(byWord.beautiful, 2);
  assert.equal(byWord.flawless, 1);
  assert.equal(byWord.cinematic, 1);
  assert.equal(byWord['8k'], 1);
  assert.equal(byWord['studio lighting'], 1);
  assert.equal(byWord['电影感'], 1);
  assert.equal(byWord['影棚光'], 1);
  assert.deepEqual(scanBannedPolishWords('visible pores, flyaway hairs, phone camera'), []);
  assert.deepEqual(scanBannedPolishWords(''), []);
});

test('performance reference needs file name plus all three confirmations', () => {
  assert.equal(performanceReady({ fileName: '', muted: true, rhythmOnly: true, noIdentity: true }).ready, false);
  assert.equal(performanceReady({ fileName: 'ref.mp4', muted: true, rhythmOnly: true, noIdentity: false }).ready, false);
  const ready = performanceReady({ fileName: 'ref.mp4', muted: true, rhythmOnly: true, noIdentity: true });
  assert.equal(ready.ready, true);
  assert.match(ready.summary, /只借节奏/);
  assert.match(performanceReady({ fileName: '', muted: false, rhythmOnly: false, noIdentity: false }).summary, /未就绪/);
});

test('asset log template carries six folders and per-step record fields', () => {
  const tpl = buildAssetLogTemplate('小满');
  for (const dir of ['01-brief', '02-references', '03-stills', '04-audio', '05-clips', '06-exports']) {
    assert.match(tpl, new RegExp(dir));
  }
  assert.match(tpl, /工具 \| 模型\/模式 \| 关键设置 \| 原提示词 \| 成本 \| 质检结论/);
});

test('parseAnchorPack keeps realism and performance fields, drops junk', () => {
  const parsed = parseAnchorPack({
    flawChecks: { pores: true, bogus: true },
    realismPrompt: 'visible pores',
    performance: { fileName: 'ref.mp4', muted: true, rhythmOnly: 'yes' },
  });
  assert.equal(parsed.flawChecks.pores, true);
  assert.equal(parsed.flawChecks.flyaways, false);
  assert.equal(parsed.realismPrompt, 'visible pores');
  assert.equal(parsed.performance.fileName, 'ref.mp4');
  assert.equal(parsed.performance.muted, true);
  assert.equal(parsed.performance.rhythmOnly, false);
});
