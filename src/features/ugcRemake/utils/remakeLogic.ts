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
