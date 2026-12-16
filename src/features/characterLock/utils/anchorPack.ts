// AI UGC 锚点包 + 首帧四项质检 + 成本门 + 分秒节拍骨架（纯逻辑）
// 来源：2026-12-16 学习两帖中帖后落地的 OneFlow 自有标准（规格卡
// AI-UGC锚点包-OneFlow落地卡）。只组装清单、结论与文本，不生图、不生视频、
// 不调用任何 API；成本为参考价估算，下单前以平台页面报价为准，不宣称 $0。

export const ANCHOR_PACK_STORAGE_KEY = 'oneflow-anchor-pack-v1';

/** 参考价：HappyWan API 标价（非本账号实扣，平台积分价会变）。 */
export const DRAFT_RATE_USD_PER_SEC = 0.05; // 480p 草稿
export const FINAL_RATE_USD_PER_SEC = 0.2; // 1080p 赢家

export type AnchorSlotId =
| 'front'
| 'three-quarter'
| 'profile'
| 'full-body'
| 'product-body'
| 'product-label'
| 'product-package';

export type AnchorSlot = {
id: AnchorSlotId;
group: 'character' | 'product';
label: string;
detail: string;
optional: boolean;
};

export const ANCHOR_SLOTS: AnchorSlot[] = [
{ id: 'front', group: 'character', label: '正面母版', detail: '正脸、眼神看镜头、脸占画面够大。', optional: false},
{ id: 'three-quarter', group: 'character', label: '3/4 母版', detail: '左右任一侧 45°，鼻梁和下颌线看得清。', optional: false},
{ id: 'profile', group: 'character', label: '侧面母版', detail: '纯侧脸轮廓，防止转头时模型猜侧脸。', optional: false},
{ id: 'full-body', group: 'character', label: '全身母版', detail: '头到鞋全身，身材比例和常穿搭配。', optional: true},
{ id: 'product-body', group: 'product', label: '产品瓶身', detail: '产品正面全貌，形状和颜色准确。', optional: true},
{ id: 'product-label', group: 'product', label: '产品标签', detail: '标签近景，字样和版式看得清。', optional: true},
{ id: 'product-package', group: 'product', label: '产品包装', detail: '外包装角度，带货出镜时不变形。', optional: true},
];

export const ANCHOR_RULE =
'只引用母版，永不引用生成图的生成图：每次生成都从这 3–4 张母版出发，脸才不会越传越偏。';

export type AnchorSlotState = { ready: boolean; fileName: string};

export type QcItemId = 'face' | 'marks' | 'hair' | 'outfit';
export type QcMark = 'pending' | 'pass' | 'fail';

export const QC_ITEMS: Array<{ id: QcItemId; label: string; detail: string}> = [
{ id: 'face', label: '脸', detail: '鼻子、下颌、眼距和锚点包母版是同一个人。'},
{ id: 'marks', label: '标记', detail: '痣、雀斑、纹身等识别点位置一致，没有漂移或消失。'},
{ id: 'hair', label: '头发', detail: '长度、颜色、发型高度一致，碎发保留真实感。'},
{ id: 'outfit', label: '服装配饰', detail: '衣服款式、手表在哪只手、首饰位置没有漂移。'},
];

export type ClipDurationSec = 8 | 10;

export type AnchorPackState = {
slots: Record<AnchorSlotId, AnchorSlotState>;
qc: Record<QcItemId, QcMark>;
draftCount: number;
winnerCount: number;
durationSec: ClipDurationSec;
/** 分秒节拍里用户填的动作（每行一个，可空，骨架会留占位）。 */
beatActions: string;
/** 成本记录里的文件/提示词备注，可空。 */
recordNote: string;
};

function emptySlots(): Record<AnchorSlotId, AnchorSlotState> {
return Object.fromEntries(
ANCHOR_SLOTS.map((slot) => [slot.id, { ready: false, fileName: ''}]),
) as Record<AnchorSlotId, AnchorSlotState>;
}

export const EMPTY_ANCHOR_PACK: AnchorPackState = {
slots: emptySlots(),
qc: { face: 'pending', marks: 'pending', hair: 'pending', outfit: 'pending'},
draftCount: 3,
winnerCount: 1,
durationSec: 10,
beatActions: '',
recordNote: '',
};

function asRecord(value: unknown): Record<string, unknown> {
return value && typeof value === 'object'? (value as Record<string, unknown>): {};
}

export function clampCount(value: unknown, fallback: number, max = 99): number {
const num = typeof value === 'number'? value: Number(value);
if (!Number.isFinite(num)) return fallback;
return Math.min(max, Math.max(0, Math.floor(num)));
}

/** 解析本地锚点包状态；脏数据逐字段回退默认值，绝不抛错。 */
export function parseAnchorPack(raw: unknown): AnchorPackState {
const parsed = asRecord(raw);
const rawSlots = asRecord(parsed.slots);
const slots = emptySlots();
for (const slot of ANCHOR_SLOTS) {
const entry = asRecord(rawSlots[slot.id]);
slots[slot.id] = {
ready: entry.ready === true,
fileName: typeof entry.fileName === 'string'? entry.fileName: '',
};
}
const rawQc = asRecord(parsed.qc);
const qc = {...EMPTY_ANCHOR_PACK.qc};
for (const item of QC_ITEMS) {
const mark = rawQc[item.id];
qc[item.id] = mark === 'pass' || mark === 'fail'? mark: 'pending';
}
return {
slots,
qc,
draftCount: clampCount(parsed.draftCount, EMPTY_ANCHOR_PACK.draftCount),
winnerCount: clampCount(parsed.winnerCount, EMPTY_ANCHOR_PACK.winnerCount),
durationSec: parsed.durationSec === 8? 8: 10,
beatActions: typeof parsed.beatActions === 'string'? parsed.beatActions: '',
recordNote: typeof parsed.recordNote === 'string'? parsed.recordNote: '',
};
}

export type AnchorCompleteness = {
characterReady: number;
characterTotal: number;
productReady: number;
productTotal: number;
/** 角色母版备齐 3 张及以上即可开工（全身为可选第 4 张）。 */
canStart: boolean;
summary: string;
};

export function anchorCompleteness(state: AnchorPackState): AnchorCompleteness {
const character = ANCHOR_SLOTS.filter((slot) => slot.group === 'character');
const product = ANCHOR_SLOTS.filter((slot) => slot.group === 'product');
const characterReady = character.filter((slot) => state.slots[slot.id].ready).length;
const productReady = product.filter((slot) => state.slots[slot.id].ready).length;
const canStart = characterReady >= 3;
return {
characterReady,
characterTotal: character.length,
productReady,
productTotal: product.length,
canStart,
summary: canStart
? `角色母版 ${characterReady}/${character.length} 已备，可以开工；产品母版 ${productReady}/${product.length}（可选）。`
: `角色母版还差 ${3 - characterReady} 张（至少备齐正面、3/4、侧面），先补母版再生成。`,
};
}

export type QcVerdict = {
status: 'pending' | 'redo' | 'go';
headline: string;
detail: string;
failedLabels: string[];
pendingLabels: string[];
};

/** 首帧四项质检结论：任一不过→重抽首帧；全过→可进视频草稿；未判完→先判完。 */
export function qcVerdict(qc: Record<QcItemId, QcMark>): QcVerdict {
const failedLabels = QC_ITEMS.filter((item) => qc[item.id] === 'fail').map((i) => i.label);
const pendingLabels = QC_ITEMS.filter((item) => qc[item.id] === 'pending').map((i) => i.label);
if (failedLabels.length > 0) {
return {
status: 'redo',
headline: '重抽首帧，不进视频',
detail: `「${failedLabels.join('、')}」不过关。回到生图重抽这一张首帧，不要指望视频模型把坏首帧修好——那只会白花视频钱。`,
failedLabels,
pendingLabels,
};
}
if (pendingLabels.length > 0) {
return {
status: 'pending',
headline: '质检还没判完',
detail: `还有「${pendingLabels.join('、')}」没判。四项逐项对着锚点包母版看，判完才有结论。`,
failedLabels,
pendingLabels,
};
}
return {
status: 'go',
headline: '可进视频草稿',
detail: '四项全过。先跑 480p 草稿看动作和手部，赢家再重跑 1080p。',
failedLabels,
pendingLabels,
};
}

export type CostGateEstimate = {
draftCount: number;
winnerCount: number;
durationSec: ClipDurationSec;
draftUsd: number;
finalUsd: number;
totalUsd: number;
};

function roundUsd(value: number): number {
return Math.round(value * 100) / 100;
}

/** 成本门估算：480p 草稿先试错，1080p 只给赢家。赢家数不超过草稿数。 */
export function estimateCostGate(input: {
draftCount: number;
winnerCount: number;
durationSec: ClipDurationSec;
}): CostGateEstimate {
const draftCount = clampCount(input.draftCount, 0);
const winnerCount = Math.min(clampCount(input.winnerCount, 0), draftCount);
const durationSec: ClipDurationSec = input.durationSec === 8? 8: 10;
const draftUsd = roundUsd(draftCount * durationSec * DRAFT_RATE_USD_PER_SEC);
const finalUsd = roundUsd(winnerCount * durationSec * FINAL_RATE_USD_PER_SEC);
return {
draftCount,
winnerCount,
durationSec,
draftUsd,
finalUsd,
totalUsd: roundUsd(draftUsd + finalUsd),
};
}

export function formatUsd(value: number): string {
return `$${value.toFixed(2)}`;
}

/** 可复制的成本记录文本：提示词/文件/时长/分辨率/成本/质检结果字段齐全。 */
export function buildCostRecordText(input: {
characterName: string;
state: AnchorPackState;
}): string {
const estimate = estimateCostGate(input.state);
const verdict = qcVerdict(input.state.qc);
const completeness = anchorCompleteness(input.state);
const readyFiles = ANCHOR_SLOTS.filter((slot) => input.state.slots[slot.id].ready).map(
(slot) => `${slot.label}${input.state.slots[slot.id].fileName.trim()? `：${input.state.slots[slot.id].fileName.trim()}`: ''}`,
);
return [
`AI UGC 成本记录 · 角色「${input.characterName.trim() || '未填'}」`,
`- 锚点包：${completeness.summary}`,
`- 母版文件：${readyFiles.length > 0? readyFiles.join('；'): '（未记录）'}`,
`- 首帧质检：${verdict.headline}（脸/标记/头发/服装配饰四项）`,
`- 计划：${estimate.draftCount} 条 ${estimate.durationSec} 秒 480p 草稿 + ${estimate.winnerCount} 条赢家 1080p`,
`- 估算成本：草稿 ${formatUsd(estimate.draftUsd)} + 赢家 ${formatUsd(estimate.finalUsd)} = ${formatUsd(estimate.totalUsd)}（参考价 HappyWan API 480p $0.05/秒、1080p $0.20/秒，非实扣；另加生图成本，下单前以平台报价为准）`,
`- 提示词/文件备注：${input.state.recordNote.trim() || '（待填：提示词版本、首帧文件名、成片文件名）'}`,
'- 规则：只引用母版，永不引用生成图的生成图；时长写死不用自动时长；字幕后期加。',
].join('\n');
}

/**
* 分秒节拍提示词骨架（OneFlow 自己的中文骨架）：每段一个动作、相机静止/轻手持、
* 环境声、结尾排除句、字幕后期加。actions 每行一个动作，不足的段留占位。
*/
export function buildBeatSkeleton(input: {
durationSec: ClipDurationSec;
actions?: string;
characterName?: string;
}): string {
const durationSec: ClipDurationSec = input.durationSec === 8? 8: 10;
const segments: Array<[number, number]> =
durationSec === 10
? [[0, 3], [3, 7], [7, 10]]
: [[0, 3], [3, 6], [6, 8]];
const actions = (input.actions?? '')
.split('\n')
.map((line) => line.trim())
.filter(Boolean);
const name = input.characterName?.trim();
const lines = [
`竖屏 9:16，${durationSec} 秒，真实手机拍摄感。人物以锚点包母版为准${name? `（角色「${name}」）`: ''}，全程同一张脸、同一套衣服。`,
'首帧模式只写动作、相机和环境声，不重复描述脸和衣服。',
'',
...segments.map(([start, end], index) => {
const action = actions[index] ?? ('(填动作 ' + (index + 1) + '：只做一个动作，写清手在做什么)');
const camera = index === 1? '相机静止或极轻微手持': '相机静止';
return `${start}-${end} 秒：${action}。${camera}，人物动时相机不乱飞。`;
}),
'',
'环境声：(填真实环境声，如室内轻微底噪、衣物摩擦、产品开盖声)，不要配乐盖住人声。',
'字幕、Logo、钩子文案全部后期加，不让模型生成任何文字。',
'排除：不要换脸，不要多余手指，不要磨皮滤镜，不要影棚感，不要夸张运镜，不要生成文字和水印。',
];
return lines.join('\n');
}
