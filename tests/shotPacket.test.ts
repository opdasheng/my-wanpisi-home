import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PREVIS_TEMPLATES,
  VIDEO_MODEL_REGISTRY,
  actorPositionAt,
  assessPrevisWorth,
  assignActorColors,
  buildSegmentPrompt,
  buildShotPacketExport,
  buildShotPacketMarkdown,
  cameraPoseAt,
  createBlankPacket,
  estimateCost,
  packetDurationSec,
  parseShotPacket,
  splitSegments,
  type ShotPacket,
} from '../src/features/shotPrevis/utils/shotPacket.ts';

const happywan = VIDEO_MODEL_REGISTRY.find((item) => item.id === 'happywan')!;
const seedance = VIDEO_MODEL_REGISTRY.find((item) => item.id === 'seedance')!;

function template(id: string): ShotPacket {
  return PREVIS_TEMPLATES.find((item) => item.id === id)!.build();
}

test('templates have the promised duration, actors and scenes', () => {
  const commerce = template('commerce-walk');
  assert.equal(packetDurationSec(commerce), 20);
  assert.equal(commerce.actors.length, 2);
  const wedding = template('wedding-entrance');
  assert.equal(packetDurationSec(wedding), 30);
  assert.equal(wedding.actors.length, 2);
  assert.equal(wedding.scenes.length, 2);
  const drama = template('drama-confrontation');
  assert.equal(packetDurationSec(drama), 45);
  assert.equal(drama.actors.length, 3);
  assert.equal(drama.scenes.length, 2);
});

test('assignActorColors is stable, unique and preserves existing colors', () => {
  const packet = template('drama-confrontation');
  const colors = packet.actors.map((item) => item.color);
  assert.equal(new Set(colors).size, 3);
  assert.deepEqual(packet.actors.map((item) => item.colorName), ['红色', '蓝色', '橙色']);
  // 追加角色不改变已有颜色
  const extended = assignActorColors([
    ...packet.actors,
    { id: 'x', name: '路人', color: '', colorName: '', role: '', appearanceAnchor: '' },
  ]);
  assert.deepEqual(extended.slice(0, 3).map((item) => item.color), colors);
  assert.equal(extended[3].colorName, '绿色');
  // 重复颜色会被重新分配
  const dup = assignActorColors([
    { id: 'a', name: '甲', color: '#E5484D', colorName: '红色', role: '', appearanceAnchor: '' },
    { id: 'b', name: '乙', color: '#E5484D', colorName: '红色', role: '', appearanceAnchor: '' },
  ]);
  assert.notEqual(dup[0].color, dup[1].color);
});

test('splitSegments cuts on beat boundaries within the model limit', () => {
  const drama = template('drama-confrontation'); // 45 秒
  const one = splitSegments(drama, 45);
  assert.equal(one.length, 1);
  assert.equal(one[0].durationSec, 45);

  const two = splitSegments(drama, 30);
  assert.equal(two.length, 2);
  // 切点落在节拍边界 29 秒（不超过 30 的最后一个节拍结束点）
  assert.equal(two[0].endSec, 29);
  assert.equal(two[1].startSec, 29);
  assert.equal(two[1].endSec, 45);
  assert.equal(two[1].hardCutStart, false);
  assert.match(two[1].continuityNote, /关键帧/);

  const many = splitSegments(drama, 15);
  assert.ok(many.every((segment) => segment.durationSec <= 15));
  assert.equal(many.reduce((sum, segment) => sum + segment.durationSec, 0), 45);
});

test('splitSegments hard-cuts a single beat longer than the limit', () => {
  const packet = createBlankPacket();
  packet.beats = [
    {
      ...packet.beats[0],
      id: 'long',
      startSec: 0,
      endSec: 50,
      action: '超长独白走位',
    },
  ];
  const segments = splitSegments(packet, 45);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].durationSec, 45);
  assert.equal(segments[1].hardCutStart, true);
  assert.match(segments[1].continuityNote, /节拍中间/);
  assert.deepEqual(splitSegments(packet, 0), []);
});

test('buildSegmentPrompt carries color table, geometry rule, beats and no-cut rule', () => {
  const drama = template('drama-confrontation');
  const segments = splitSegments(drama, 30);
  const prompt = buildSegmentPrompt(drama, segments[1], happywan);
  assert.match(prompt, /红色方块 = 女主/);
  assert.match(prompt, /蓝色方块 = 男主/);
  assert.match(prompt, /橙色方块 = 反派/);
  assert.match(prompt, /方块只确定谁在什么位置/);
  assert.match(prompt, /重新表演/);
  assert.match(prompt, /禁止切镜/);
  assert.match(prompt, /关键帧/);
  assert.match(prompt, /从你以为没人会看的地方/);
  assert.match(prompt, /运镜：拉远/);
  // 本段内时间从 0 起算
  assert.match(prompt, /0 秒–8 秒/);
});

test('assessPrevisWorth recommends long/multi and skips simple talking head', () => {
  assert.equal(assessPrevisWorth(template('wedding-entrance')).recommend, true);
  assert.equal(assessPrevisWorth(template('drama-confrontation')).recommend, true);
  const blank = createBlankPacket(); // 12 秒 2 角色 1 场景
  const verdict = assessPrevisWorth(blank);
  assert.equal(verdict.recommend, false);
  assert.match(verdict.verdict, /跳过预演/);
  // 恰好 20 秒单场景 2 角色不触发（>20 才触发）
  const commerce = template('commerce-walk');
  assert.equal(assessPrevisWorth(commerce).recommend, false);
});

test('estimateCost only prices verified models and excludes retries', () => {
  const drama = template('drama-confrontation');
  const segments = splitSegments(drama, happywan.maxSegmentSec);
  const cost720 = estimateCost(segments, happywan, '720P');
  assert.equal(cost720?.totalSec, 45);
  assert.equal(cost720?.totalYuan, 27);
  const cost1080 = estimateCost(segments, happywan, '1080P');
  assert.equal(cost1080?.totalYuan, 54);
  assert.match(cost720!.note, /不含废片重试/);
  // 未核查价格的模型不估算，绝不编造
  assert.equal(estimateCost(segments, seedance, '720P'), null);
  assert.equal(seedance.pricePerSecByResolution, undefined);
});

test('actorPositionAt interpolates and holds between beats', () => {
  const wedding = template('wedding-entrance');
  assert.deepEqual(actorPositionAt(wedding, 'bride', 0), { x: 0, z: -3.6 });
  const mid = actorPositionAt(wedding, 'bride', 10);
  assert.ok(mid.z > -2.8 && mid.z < 0.6);
  assert.deepEqual(actorPositionAt(wedding, 'bride', 30), { x: -0.3, z: 2.0 });
  assert.deepEqual(actorPositionAt(wedding, 'nobody', 5), { x: 0, z: 0 });
});

test('cameraPoseAt follows the beat camera move', () => {
  const drama = template('drama-confrontation');
  const push = cameraPoseAt(drama, 15); // 推近节拍刚开始，机位远
  const pushLate = cameraPoseAt(drama, 20.5); // 推近节拍末尾，机位近
  assert.ok(push.position.z > pushLate.position.z);
  const pull = cameraPoseAt(drama, 44);
  assert.ok(Number.isFinite(pull.position.x));
});

test('export JSON and markdown carry segments, prompts and honest notes', () => {
  const wedding = template('wedding-entrance');
  const exported = buildShotPacketExport(wedding, happywan, '720P') as {
    kind: string;
    segments: Array<{ prompt: string }>;
    costEstimate: { totalYuan: number } | null;
    notes: string[];
  };
  assert.equal(exported.kind, 'oneflow-shot-packet');
  assert.equal(exported.segments.length, 1);
  assert.match(exported.segments[0].prompt, /颜色对应表/);
  assert.equal(exported.costEstimate?.totalYuan, 18);
  assert.ok(exported.notes.some((note) => note.includes('不直接生成视频')));

  const markdown = buildShotPacketMarkdown(wedding, happywan, '720P');
  assert.match(markdown, /长镜头预演制作包/);
  assert.match(markdown, /验收清单/);
  assert.match(markdown, /只学运镜节奏/);
  assert.match(markdown, /已授权人物/);
});

test('parseShotPacket sanitizes bad data and round-trips good data', () => {
  assert.ok(parseShotPacket(null).actors.length > 0);
  assert.ok(parseShotPacket({ actors: 'nope' }).beats.length > 0);
  const drama = template('drama-confrontation');
  const restored = parseShotPacket(JSON.parse(JSON.stringify(drama)));
  assert.equal(restored.title, drama.title);
  assert.equal(restored.actors.length, 3);
  assert.equal(restored.beats.length, drama.beats.length);
  assert.deepEqual(
    restored.actors.map((item) => item.color),
    drama.actors.map((item) => item.color),
  );
});
