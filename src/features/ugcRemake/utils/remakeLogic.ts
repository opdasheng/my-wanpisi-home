// 爆款复刻台 · 纯逻辑
// 核心不变量：3 个钩子变体的分镜（镜头数/顺序/时长/机位）与锁定分镜完全一致，
// 只有钩子台词与演示镜头文案不同。全部为确定性纯函数：无随机、无时间、无网络。

import {
UGC_SCENE_TEMPLATES,
type UgcCategory,
type UgcSceneTemplate,
type UgcShot,
} from '../data/sceneTemplates.ts';

export type UgcPlatform = '抖音' | '小红书' | 'TikTok' | '视频号';

export const UGC_PLATFORMS: UgcPlatform[] = ['抖音', '小红书', 'TikTok', '视频号'];

export type UgcProductInput = {
name: string;
sellingPoint: string;
price: string;
audience: string;
platform: UgcPlatform;
};

/** 输入为空时的示例产品兜底，页面明确标注是示例。 */
export const EXAMPLE_PRODUCT: UgcProductInput = {
name: '云朵洁面慕斯',
sellingPoint: '按压出泡，洗完不紧绷',
price: '59',
audience: '熬夜赶工的年轻人',
platform: '抖音',
};

export type NormalizedProduct = {
product: UgcProductInput;
/** 哪些字段用了示例兜底 */
exampleFields: string[];
};

export function normalizeProductInput(input: Partial<UgcProductInput> | null | undefined): NormalizedProduct {
const raw = input?? {};
const exampleFields: string[] = [];
const pick = (key: 'name' | 'sellingPoint' | 'price' | 'audience'): string => {
const value = typeof raw[key] === 'string'? raw[key].trim(): '';
if (value) return value;
// 价格可以真空着：不兜底，文案里就不出现价格。
if (key === 'price') return '';
exampleFields.push(key);
return EXAMPLE_PRODUCT[key];
};
const platform = UGC_PLATFORMS.includes(raw.platform as UgcPlatform)
? (raw.platform as UgcPlatform)
: EXAMPLE_PRODUCT.platform;
return {
product: {
name: pick('name'),
sellingPoint: pick('sellingPoint'),
price: pick('price'),
audience: pick('audience'),
platform,
},
exampleFields,
};
}

export function filterScenes(category: '全部' | UgcCategory): UgcSceneTemplate[] {
if (category === '全部') return [...UGC_SCENE_TEMPLATES];
return UGC_SCENE_TEMPLATES.filter((scene) => scene.category === category);
}

export type HookKind = 'pain' | 'result' | 'demo';

export const HOOK_KINDS: Array<{ kind: HookKind; label: string; hint: string}> = [
{ kind: 'pain', label: '痛点钩子', hint: '先戳中烦恼，再给解法'},
{ kind: 'result', label: '结果钩子', hint: '先亮结果，再倒回去演示'},
{ kind: 'demo', label: '演示钩子', hint: '开场就动手，眼见为实'},
];

export type VariantShot = {
shotId: string;
role: UgcShot['role'];
startSec: number;
endSec: number;
camera: string;
/** 这一镜头人物说的话 */
line: string;
/** 给视频模型的中文画面提示词 */
promptZh: string;
/** 给视频模型的简单英文画面提示词 */
promptEn: string;
/** 字幕文案 */
subtitle: string;
};

export type HookVariant = {
kind: HookKind;
label: string;
hint: string;
openingLine: string;
shots: VariantShot[];
/** 全片字幕稿（按镜头顺序） */
subtitleScript: string[];
/** 一键复制全文 */
copyText: string;
};

function fillProduct(text: string, product: UgcProductInput): string {
return text.split('{product}').join(product.name);
}

function openingLineFor(kind: HookKind, scene: UgcSceneTemplate, product: UgcProductInput): string {
switch (kind) {
case 'pain':
return `${product.audience}最怕的，就是花了钱还没效果。今天这条，只看实测。`;
case 'result':
return `先给你们看结果：${product.sellingPoint}。怎么做到的，往下看。`;
case 'demo':
return `不废话，直接上手。${scene.hookExample}`;
}
}

function lineForShot(
kind: HookKind,
shot: UgcShot,
scene: UgcSceneTemplate,
product: UgcProductInput,
): string {
if (shot.role === 'hook') return openingLineFor(kind, scene, product);
if (shot.role === 'demo') {
switch (kind) {
case 'pain':
return `我用的就是${product.name}，${product.sellingPoint}，步骤一步不跳。`;
case 'result':
return `刚才那个结果，就是这么来的：${product.name}，${product.sellingPoint}。`;
case 'demo':
return `看好这一步：${product.name}，${product.sellingPoint}。`;
}
}
if (shot.role === 'proof') {
return '别听我吹，你们自己看细节。';
}
// cta
const pricePart = product.price? `现在 ${product.price} 元，`: '';
return `${product.audience}可以试试，${pricePart}链接在下面，记得看清规格再下单。`;
}

function subtitleForShot(kind: HookKind, shot: UgcShot, scene: UgcSceneTemplate, product: UgcProductInput): string {
if (shot.role === 'hook') {
if (kind === 'pain') return '花了钱还没效果？';
if (kind === 'result') return `先看结果：${product.sellingPoint}`;
return scene.hookExample;
}
if (shot.role === 'demo') return `${product.name} · ${product.sellingPoint}`;
if (shot.role === 'proof') return '细节放大，自己看';
return product.price? `${product.price} 元 · 链接在下面`: '链接在下面';
}

const ROLE_EN: Record<UgcShot['role'], string> = {
hook: 'strong reaction hook, look at camera',
demo: 'hands-on product demo, clear steps',
proof: 'close-up proof shot, show the detail',
cta: 'friendly call to action, point down',
};

function promptZhForShot(shot: UgcShot, scene: UgcSceneTemplate, product: UgcProductInput, line: string): string {
return [
`竖屏 9:16，${scene.setting}。`,
`人物：${scene.character}（全程同一人、同一套衣服，不要换脸）。`,
`画面：${fillProduct(shot.visual, product)}。`,
`机位：${shot.camera}。`,
`产品：${product.name}，出现方式：${scene.productPlacement}。`,
`台词：「${line}」`,
'真实手机拍摄感，自然光，不要影棚感，不要夸张滤镜。',
].join('');
}

function promptEnForShot(shot: UgcShot, scene: UgcSceneTemplate, product: UgcProductInput): string {
return [
`Vertical 9:16 UGC ad, ${scene.settingEn}.`,
`${scene.characterEn}, same person and outfit in every shot.`,
`Shot ${shot.startSec}-${shot.endSec}s: ${ROLE_EN[shot.role]}.`,
`Product: ${product.name}.`,
'Shot on a phone, natural light, realistic, no studio look.',
].join(' ');
}

export function buildHookVariants(
scene: UgcSceneTemplate,
input: Partial<UgcProductInput> | null | undefined,
): HookVariant[] {
const { product} = normalizeProductInput(input);
return HOOK_KINDS.map(({ kind, label, hint}) => {
const shots: VariantShot[] = scene.shots.map((shot) => {
const line = lineForShot(kind, shot, scene, product);
return {
shotId: shot.id,
role: shot.role,
startSec: shot.startSec,
endSec: shot.endSec,
camera: shot.camera,
line,
promptZh: promptZhForShot(shot, scene, product, line),
promptEn: promptEnForShot(shot, scene, product),
subtitle: subtitleForShot(kind, shot, scene, product),
};
});
const openingLine = openingLineFor(kind, scene, product);
const subtitleScript = shots.map((shot) => shot.subtitle);
const copyText = [
`${scene.name} × ${product.name}（${product.platform}，${scene.durationSec} 秒）`,
`开场台词：${openingLine}`,
'',
...shots.flatMap((shot, index) => [
`镜头 ${index + 1}（${shot.startSec}-${shot.endSec}s，${shot.camera}）`,
`台词：${shot.line}`,
`画面提示词（中文）：${shot.promptZh}`,
`画面提示词（英文）：${shot.promptEn}`,
`字幕：${shot.subtitle}`,
'',
]),
'合规：发布时标注 AI 生成；学结构不抄素材；不用真人长相；功效宣称谨慎。',
].join('\n');
return { kind, label, hint, openingLine, shots, subtitleScript, copyText};
});
}

export const COMPLIANCE_CHECKLIST: string[] = [
'学的是场景结构、节奏和钩子方法，不复制任何人的原片、文案、音乐和画面。',
'人物用 AI 生成的虚拟形象或已获授权的真人，不冒用任何真人长相和声音。',
'发布时按平台规则标注「AI 生成」/ AI 内容声明。',
'功效、销量、价格等宣称必须有依据，不做无法证明的承诺，不伪造使用前后对比。',
'价格、规格、赠品信息与实际售卖页面一致，活动结束及时改文案。',
'生成素材先自查：手指、牙齿、文字、产品包装字样有没有变形，变形镜头重生成。',
];

export function buildProductionPackMarkdown(
scene: UgcSceneTemplate,
input: Partial<UgcProductInput> | null | undefined,
variants: HookVariant[],
): string {
const { product, exampleFields} = normalizeProductInput(input);
const lines: string[] = [
`# 爆款复刻制作包：${scene.name} × ${product.name}`,
'',
`- 场景模板：${scene.name}（${scene.category}，适用：${scene.fitFor}）`,
`- 产品：${product.name}｜卖点：${product.sellingPoint}${product.price? `｜价格：${product.price} 元`: ''}`,
`- 目标人群：${product.audience}｜发布平台：${product.platform}｜时长：${scene.durationSec} 秒`,
];
if (exampleFields.length > 0) {
lines.push('- 注意：部分产品信息为示例兜底，正式拍摄前请替换为真实信息。');
}
lines.push(
'',
'## 锁定的分镜（3 个变体共用，不许改顺序和时长）',
'',
`- 人物（锁死）：${scene.character}`,
`- 场景（锁死）：${scene.setting}`,
`- 产品出现方式（锁死）：${scene.productPlacement}`,
'',
'| 镜头 | 时间 | 画面 | 机位 | 台词位 |',
'| --- | --- | --- | --- | --- |',
...scene.shots.map(
(shot, index) =>
`| ${index + 1} | ${shot.startSec}-${shot.endSec}s | ${fillProduct(shot.visual, product)} | ${shot.camera} | ${shot.lineSlot} |`,
),
'',
'可变项只有两个：开场钩子台词、演示镜头文案。一次只测一个变量。',
'',
);
for (const variant of variants) {
lines.push(`## ${variant.label}（${variant.hint}）`, '', `开场台词：${variant.openingLine}`, '');
variant.shots.forEach((shot, index) => {
lines.push(
`### 镜头 ${index + 1}（${shot.startSec}-${shot.endSec}s，${shot.camera}）`,
'',
`- 台词：${shot.line}`,
`- 画面提示词（中文）：${shot.promptZh}`,
`- 画面提示词（英文）：${shot.promptEn}`,
`- 字幕：${shot.subtitle}`,
'',
);
});
lines.push(`字幕稿：${variant.subtitleScript.join(' / ')}`, '');
}
lines.push(
'## 资产六格留痕（每步留痕，批量时复现赢家）',
'',
'- 01-brief/（卖点简报）',
'- 02-references/（人物+产品+场景母版）',
'- 03-stills/（过检首帧）',
'- 04-audio/（声音）',
'- 05-clips/（片段）',
'- 06-exports/（成片）',
'',
'每个过检产物旁边记一行：文件 | 工具 | 模型/模式 | 关键设置 | 原提示词 | 成本 | 质检结论。失败样本保留不删。',
'',
'## 合规清单（发布前逐项打勾）',
'',
...COMPLIANCE_CHECKLIST.map((item) => `- [] ${item}`),
'',
'提醒：发布时标注 AI 生成。学结构，不抄素材。',
'',
'由 OneFlow 爆款复刻台生成。场景模板为 OneFlow 原创，墙面预览为模板示意，非真实成片。',
);
return lines.join('\n');
}

// ---- 2026-12-18 RUX Workkit 增量：字数预算 / 超常倍数 / 单变量 / 发布质检 ----
// 只学机制，文案自有；全部本地手填数，不抓取、不冒充实时数据。

export const UGC_DISCIPLINE_STORAGE_KEY = 'oneflow-ugc-discipline-v1';

export type ScriptDurationSec = 8 | 10 | 15 | 20;
export const SCRIPT_DURATIONS: ScriptDurationSec[] = [8, 10, 15, 20];
/** 英文口播约 3 词/秒；中文语速待用实测片校准，不套英文数字。 */
export const EN_WORDS_PER_SEC = 3;

export type ScriptBudget = {
durationSec: ScriptDurationSec;
englishWords: number;
chineseChars: number;
budgetWords: number;
overBudget: boolean;
summary: string;
};

/** 台词字数预算：英文按约 3 词/秒判超，中文只报字数+语速待校准。 */
export function scriptBudget(text: string, durationSec: ScriptDurationSec): ScriptBudget {
const raw = text ?? '';
const englishWords = (raw.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? []).length;
const chineseChars = (raw.match(/[\u4e00-\u9fff]/g) ?? []).length;
const budgetWords = durationSec * EN_WORDS_PER_SEC;
const overBudget = englishWords > budgetWords;
const parts = [
`${durationSec} 秒预算：英文约 ${budgetWords} 词（3 词/秒）`,
`当前英文 ${englishWords} 词 · 中文 ${chineseChars} 字（中文语速待校准，先按短句写）`,
];
if (overBudget) parts.push(`超预算 ${englishWords - budgetWords} 词：最后一词会被切，先删词再生成。`);
else if (englishWords > 0) parts.push('英文在预算内。');
return { durationSec, englishWords, chineseChars, budgetWords, overBudget, summary: parts.join('；')};
}

export type OutlierEntry = { id: string; title: string; views: number; usualViews: number};

/** 超常倍数 = 本条播放 ÷ 作者平时播放；数据不全返回 null，不编造。 */
export function outlierMultiple(entry: Pick<OutlierEntry, 'views' | 'usualViews'>): number | null {
if (!Number.isFinite(entry.views) || !Number.isFinite(entry.usualViews)) return null;
if (entry.views <= 0 || entry.usualViews <= 0) return null;
return Math.round((entry.views / entry.usualViews) * 10) / 10;
}

/** 按超常倍数从高到低排；算不出倍数的排最后，原顺序稳定。 */
export function sortByOutlier(entries: OutlierEntry[]): OutlierEntry[] {
return entries
.map((entry, index) => ({ entry, index, multiple: outlierMultiple(entry)}))
.sort((a, b) => {
if (a.multiple === null && b.multiple === null) return a.index - b.index;
if (a.multiple === null) return 1;
if (b.multiple === null) return -1;
return b.multiple - a.multiple || a.index - b.index;
})
.map((item) => item.entry);
}

export type VariableKind = 'hook' | 'opening-action' | 'format';
export const VARIABLE_KINDS: Array<{ kind: VariableKind; label: string}> = [
{ kind: 'hook', label: '开场钩子'},
{ kind: 'opening-action', label: '开场动作'},
{ kind: 'format', label: '格式'},
];

/** 只测一个变量：选第二项时切换到新项并提示，永远最多选中一个。 */
export function toggleVariable(
current: VariableKind[],
next: VariableKind,
): { selected: VariableKind[]; notice: string} {
if (current.includes(next)) return { selected: [], notice: ''};
if (current.length >= 1) {
const prevLabel = VARIABLE_KINDS.find((item) => item.kind === current[0])?.label ?? current[0];
const nextLabel = VARIABLE_KINDS.find((item) => item.kind === next)?.label ?? next;
return {
selected: [next],
notice: `一次只测一个变量：已从「${prevLabel}」切换到「${nextLabel}」，不同时改两个，才知道谁起作用。`,
};
}
return { selected: [next], notice: ''};
}

export type FinalQcId = 'transcript' | 'phoneSpeaker' | 'gradeDown';
export const FINAL_QC_ITEMS: Array<{ id: FinalQcId; label: string; detail: string}> = [
{ id: 'transcript', label: '转写逐词对台词', detail: '成片跑转写，逐词对脚本：模型会加词、丢词、换词，对不上就改。'},
{ id: 'phoneSpeaker', label: '真手机外放听过', detail: '导出后在真手机外放听一遍，声音比画面先露馅。'},
{ id: 'gradeDown', label: '降饱和降对比+掐头尾+帧率', detail: '后期降不升：饱和度对比度各降一点，掐头尾几帧；24fps 先插帧到 30/60。'},
];

export type UgcDisciplineState = {
scriptText: string;
scriptDurationSec: ScriptDurationSec;
references: OutlierEntry[];
sortByMultiple: boolean;
variables: VariableKind[];
finalQc: Record<FinalQcId, boolean>;
};

export const EMPTY_UGC_DISCIPLINE: UgcDisciplineState = {
scriptText: '',
scriptDurationSec: 10,
references: [
{ id: 'ref-1', title: '', views: 0, usualViews: 0},
{ id: 'ref-2', title: '', views: 0, usualViews: 0},
{ id: 'ref-3', title: '', views: 0, usualViews: 0},
],
sortByMultiple: false,
variables: [],
finalQc: { transcript: false, phoneSpeaker: false, gradeDown: false},
};

function asRecord2(value: unknown): Record<string, unknown> {
return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function clampViews(value: unknown): number {
const num = typeof value === 'number' ? value : Number(value);
if (!Number.isFinite(num) || num < 0) return 0;
return Math.min(999999999, Math.floor(num));
}

/** 解析本地生产纪律状态；脏数据逐字段回退，绝不抛错。 */
export function parseUgcDiscipline(raw: unknown): UgcDisciplineState {
const parsed = asRecord2(raw);
const rawRefs = Array.isArray(parsed.references) ? parsed.references : [];
const references = rawRefs.slice(0, 12).map((item, index) => {
const entry = asRecord2(item);
return {
id: typeof entry.id === 'string' && entry.id ? entry.id : `ref-${index + 1}`,
title: typeof entry.title === 'string' ? entry.title : '',
views: clampViews(entry.views),
usualViews: clampViews(entry.usualViews),
};
});
const rawVars = Array.isArray(parsed.variables) ? parsed.variables : [];
const variables = VARIABLE_KINDS.map((item) => item.kind).filter((kind) => rawVars.includes(kind)).slice(0, 1);
const rawQc = asRecord2(parsed.finalQc);
return {
scriptText: typeof parsed.scriptText === 'string' ? parsed.scriptText : '',
scriptDurationSec: SCRIPT_DURATIONS.includes(parsed.scriptDurationSec as ScriptDurationSec)
? (parsed.scriptDurationSec as ScriptDurationSec)
: 10,
references: references.length > 0 ? references : EMPTY_UGC_DISCIPLINE.references.map((r) => ({ ...r})),
sortByMultiple: parsed.sortByMultiple === true,
variables,
finalQc: {
transcript: rawQc.transcript === true,
phoneSpeaker: rawQc.phoneSpeaker === true,
gradeDown: rawQc.gradeDown === true,
},
};
}
