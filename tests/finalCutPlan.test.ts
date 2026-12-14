import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildExportPlan,
  clampVolumePercent,
  computeTargetSize,
  containRect,
  estimateVideoBitrate,
  formatDuration,
  moveSegment,
  moveSegmentBy,
  parseTrimInput,
  segmentEffectiveDuration,
  totalDurationSeconds,
  validateExportPlan,
  validateTrim,
  type FinalCutSegmentInput,
} from '../src/features/finalCut/utils/finalCutPlan.ts';

function seg(partial: Partial<FinalCutSegmentInput>): FinalCutSegmentInput {
  return {
    durationSeconds: 10,
    trimStartSeconds: 0,
    trimEndSeconds: 0,
    width: 1080,
    height: 1920,
    ...partial,
  };
}

test('moveSegment / moveSegmentBy reorder without mutating the original', () => {
  const items = ['a', 'b', 'c', 'd'];
  assert.deepEqual(moveSegment(items, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveSegment(items, 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(moveSegmentBy(items, 1, -1), ['b', 'a', 'c', 'd']);
  assert.deepEqual(moveSegmentBy(items, 1, 1), ['a', 'c', 'b', 'd']);
  // 越界 / 同位 / 非法下标：原样返回副本
  assert.deepEqual(moveSegmentBy(items, 0, -1), items);
  assert.deepEqual(moveSegmentBy(items, 3, 1), items);
  assert.deepEqual(moveSegment(items, 1, 1), items);
  assert.deepEqual(moveSegment(items, -1, 2), items);
  assert.deepEqual(moveSegment(items, 0, 99), items);
  assert.deepEqual(items, ['a', 'b', 'c', 'd']);
});

test('validateTrim enforces 0 <= trim < duration and leaves some picture', () => {
  assert.deepEqual(validateTrim(10, 0, 0), []);
  assert.deepEqual(validateTrim(10, 1.5, 2), []);
  assert.deepEqual(validateTrim(10, 9.9, 0), []);
  assert.ok(validateTrim(10, -1, 0).some((e) => e.includes('掐头') && e.includes('不能小于 0')));
  assert.ok(validateTrim(10, 0, -0.5).some((e) => e.includes('去尾')));
  assert.ok(validateTrim(10, 10, 0).some((e) => e.includes('大于等于整段时长')));
  assert.ok(validateTrim(10, 0, 12).some((e) => e.includes('去尾')));
  // 各自都 < duration，但加起来剪没了
  assert.ok(validateTrim(10, 6, 4).some((e) => e.includes('全剪没了')));
  assert.ok(validateTrim(10, 6, 5).some((e) => e.includes('全剪没了')));
  assert.ok(validateTrim(10, Number.NaN, 0).some((e) => e.includes('不是有效数字')));
  assert.ok(validateTrim(0, 0, 0).some((e) => e.includes('读不到时长')));
  assert.ok(validateTrim(Number.NaN, 0, 0).length > 0);
});

test('segmentEffectiveDuration and totalDurationSeconds', () => {
  assert.equal(segmentEffectiveDuration(seg({ durationSeconds: 10, trimStartSeconds: 1, trimEndSeconds: 2 })), 7);
  assert.equal(segmentEffectiveDuration(seg({ durationSeconds: 10, trimStartSeconds: 6, trimEndSeconds: 6 })), 0);
  assert.equal(segmentEffectiveDuration(seg({ durationSeconds: Number.NaN })), 0);
  const total = totalDurationSeconds([
    seg({ durationSeconds: 10, trimStartSeconds: 1, trimEndSeconds: 1 }),
    seg({ durationSeconds: 5, trimStartSeconds: 0.5, trimEndSeconds: 0 }),
    seg({ durationSeconds: 8, trimStartSeconds: 2, trimEndSeconds: 2 }),
  ]);
  assert.equal(total, 8 + 4.5 + 4);
  assert.equal(totalDurationSeconds([]), 0);
});

test('computeTargetSize caps width at 1080, keeps ratio, forces even', () => {
  // 竖屏正好压线不缩
  assert.deepEqual(computeTargetSize(1080, 1920), { width: 1080, height: 1920 });
  // 4K 竖屏等比缩到 1080 宽
  assert.deepEqual(computeTargetSize(2160, 3840), { width: 1080, height: 1920 });
  // 横屏 1920 宽缩到 1080
  assert.deepEqual(computeTargetSize(1920, 1080), { width: 1080, height: 606 });
  // 小尺寸不放大，奇数变偶数
  assert.deepEqual(computeTargetSize(719, 1279), { width: 718, height: 1278 });
  assert.deepEqual(computeTargetSize(721, 1281), { width: 720, height: 1280 });
  assert.deepEqual(computeTargetSize(640, 360), { width: 640, height: 360 });
  // 自定义上限
  assert.deepEqual(computeTargetSize(1920, 1080, 720), { width: 720, height: 404 });
  // 非法输入
  assert.deepEqual(computeTargetSize(0, 1080), { width: 0, height: 0 });
  assert.deepEqual(computeTargetSize(Number.NaN, 1080), { width: 0, height: 0 });
});

test('containRect letterboxes without crop or stretch', () => {
  // 同比例铺满
  assert.deepEqual(containRect(1080, 1920, 1080, 1920), { x: 0, y: 0, width: 1080, height: 1920 });
  // 横屏段进竖屏画布：上下留边
  const rect = containRect(1920, 1080, 1080, 1920);
  assert.equal(rect.width, 1080);
  assert.equal(rect.height, 607.5);
  assert.equal(rect.x, 0);
  assert.equal(rect.y, (1920 - 607.5) / 2);
  // 竖屏段进横屏画布：左右留边
  const rect2 = containRect(1080, 1920, 1920, 1080);
  assert.equal(rect2.height, 1080);
  assert.equal(rect2.width, 607.5);
  assert.equal(rect2.y, 0);
  // 非法源尺寸兜底铺满目标
  assert.deepEqual(containRect(0, 0, 640, 360), { x: 0, y: 0, width: 640, height: 360 });
});

test('estimateVideoBitrate scales with pixels and clamps', () => {
  assert.equal(estimateVideoBitrate(1920, 1080), 8_294_400);
  assert.equal(estimateVideoBitrate(1080, 1920), 8_294_400);
  assert.equal(estimateVideoBitrate(320, 240), 1_000_000);
  assert.equal(estimateVideoBitrate(3840, 2160), 12_000_000);
  assert.equal(estimateVideoBitrate(0, 0), 4_000_000);
});

test('validateExportPlan returns Chinese errors for empty / bad trim / zero total', () => {
  assert.ok(validateExportPlan([]).some((e) => e.includes('还没有片段')));
  const badTrim = validateExportPlan([
    seg({ name: '镜头1.mp4', durationSeconds: 6, trimStartSeconds: 5, trimEndSeconds: 2 }),
  ]);
  assert.ok(badTrim.some((e) => e.includes('第 1 段「镜头1.mp4」') && e.includes('全剪没了')));
  const noSize = validateExportPlan([seg({ width: 0, height: 0 })]);
  assert.ok(noSize.some((e) => e.includes('读不到画面尺寸')));
  assert.deepEqual(validateExportPlan([seg({})]), []);
  assert.deepEqual(
    validateExportPlan([seg({}), seg({ durationSeconds: 4, trimStartSeconds: 1 })]),
    [],
  );
});

test('buildExportPlan computes offsets, source ranges, total and target size', () => {
  const plan = buildExportPlan([
    seg({ name: 'a.mp4', durationSeconds: 10, trimStartSeconds: 1, trimEndSeconds: 2, width: 2160, height: 3840 }),
    seg({ name: 'b.mp4', durationSeconds: 5, trimStartSeconds: 0.5, trimEndSeconds: 0.5, width: 1920, height: 1080 }),
    seg({ name: 'c.mp4', durationSeconds: 8, trimStartSeconds: 0, trimEndSeconds: 3 }),
  ]);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.totalDurationSeconds, 7 + 4 + 5);
  assert.deepEqual(plan.targetSize, { width: 1080, height: 1920 });
  assert.deepEqual(
    plan.segments.map((s) => [s.startOffsetSeconds, s.sourceStartSeconds, s.sourceEndSeconds, s.effectiveDurationSeconds]),
    [
      [0, 1, 8, 7],
      [7, 0.5, 4.5, 4],
      [11, 0, 5, 5],
    ],
  );
  const empty = buildExportPlan([]);
  assert.ok(empty.errors.length > 0);
  assert.equal(empty.totalDurationSeconds, 0);
  assert.deepEqual(empty.targetSize, { width: 0, height: 0 });
});

test('formatDuration / parseTrimInput / clampVolumePercent', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(5), '0:05');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(83.4), '1:23.4');
  assert.equal(formatDuration(600), '10:00');
  assert.equal(formatDuration(Number.NaN), '0:00');
  assert.equal(parseTrimInput(''), 0);
  assert.equal(parseTrimInput('  '), 0);
  assert.equal(parseTrimInput('1.5'), 1.5);
  assert.equal(parseTrimInput('0'), 0);
  assert.ok(Number.isNaN(parseTrimInput('abc')));
  assert.equal(clampVolumePercent(80), 80);
  assert.equal(clampVolumePercent(120), 100);
  assert.equal(clampVolumePercent(-5), 0);
  assert.equal(clampVolumePercent(Number.NaN), 0);
});
