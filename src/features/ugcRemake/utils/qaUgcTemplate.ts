// 爆款复刻台 · 问答式 UGC 模板（OneFlow 原创）
// 结构：一个评论区钩子式问题 + 一句卖点回答，两段生成、同一张脸、同一个声音。
// 只借「提问段 + 回答段」的结构想法；文案、提示词、清单全部为 OneFlow 原创，
// 不使用任何第三方关注解锁资料。纯函数：无随机、无时间、无网络、不调用 API。
// 成本为参考估算（Flow 积分按数字人台口径、美元按锚点包参考价），下单前以平台报价为准。

import {
ANCHOR_RULE,
DRAFT_RATE_USD_PER_SEC,
FINAL_RATE_USD_PER_SEC,
QC_ITEMS,
} from '../../characterLock/utils/anchorPack.ts';
import { normalizeProductInput, type UgcProductInput} from './remakeLogic.ts';

/** Flow 中文段参考积分（与数字人台一致：720P 约 24 积分/段）。 */
export const QA_FLOW_CREDITS_PER_CLIP = 24;

export type QaClipDurationSec = 8 | 10;

export type QaUgcInput = {
/** 评论区钩子式问题，空则用默认问题 */
question: string;
/** 卖点回答，空则由产品卖点生成 */
answer: string;
durationSec: QaClipDurationSec;
};

export const QA_QUESTION_PRESETS: string[] = [
'上脸会不会黏？',
'敏感肌能用吗？',
'用一次能看到变化吗？',
'这个价钱，值吗？',
'新手会不会用错？',
];

export type QaUgcStep = {
step: string;
title: string;
body: string;
};

export const QA_UGC_STEPS: QaUgcStep[] = [
{
step: '1',
title: '角色锚点',
body: '先备 3–4 张同脸锚点图（正面、3/4、侧面，可选全身）当唯一母版。每次生成都从母版出发，不拿生成图再生图。',
},
{
step: '2',
title: '两张起始图',
body: '同脸、同光线、同场景出两张：提问帧（好奇表情）和回答帧（笃定表情）。首帧先过四项质检，不过就重抽，不硬救。',
},
{
step: '3',
title: '两段生成',
body: '提问段抛评论区最想问的问题，回答段给一句卖点回答。同声音、同语速，一段 8–10 秒、一段只做一个动作。',
},
{
step: '4',
title: '剪辑成片',
body: '按说话节奏切两段，中间插入产品图（避开 AI 手部和产品变形），字幕后期再加，竖屏导出，发布时标注 AI 生成。',
},
{
step: '5',
title: '成本门',
body: '先 480p 草稿跑两段看脸和口型，胜出的组合再上 1080p。草稿不过关就停，不为坏首帧花高清钱。',
},
];

export const QA_UGC_CHECKLIST: string[] = [
'锚点包母版已备齐 3 张以上，生成只引用母版，不引用生成图的生成图。',
'提问帧、回答帧同脸同光线同场景，首帧四项质检（脸 / 痣记 / 头发 / 服装配饰）全过才进视频。',
'问题是评论区真的会问的那句，回答只讲一个卖点，不堆功效承诺。',
'两段同声音、同语速，一段一个动作，台词只说一遍。',
'产品用图片插入，不让 AI 生成手持产品，避免手部和包装变形。',
'字幕后期添加，生成画面本身不带字幕、不带水印文字。',
'先 480p 草稿验证，胜出再 1080p；草稿脸崩或口型错就重抽对应段。',
'发布时按平台规则标注「AI 生成」，人物为虚拟形象或已授权真人。',
];

export type QaUgcCost = {
clipCount: number;
durationSec: QaClipDurationSec;
/** 两段 Flow 参考积分（720P 中文段约 24/段） */
flowCredits: number;
/** 480p 草稿参考价（美元） */
draftUsd: number;
/** 胜出组合 1080p 参考价（美元） */
finalUsd: number;
};

export type QaUgcPlan = {
product: UgcProductInput;
exampleFields: string[];
question: string;
answer: string;
durationSec: QaClipDurationSec;
anchorRule: string;
qcLabels: string[];
steps: QaUgcStep[];
checklist: string[];
cost: QaUgcCost;
prompts: {
startFrameQuestionZh: string;
startFrameQuestionEn: string;
startFrameAnswerZh: string;
startFrameAnswerEn: string;
clipQuestionZh: string;
clipQuestionEn: string;
clipAnswerZh: string;
clipAnswerEn: string;
};
copyText: string;
markdown: string;
};

function roundUsd(value: number): number {
return Math.round(value * 100) / 100;
}

export function buildQaUgcPlan(
productInput: Partial<UgcProductInput> | null | undefined,
qaInput: Partial<QaUgcInput> | null | undefined,
): QaUgcPlan {
const { product, exampleFields} = normalizeProductInput(productInput);
const question =
typeof qaInput?.question === 'string' && qaInput.question.trim()
? qaInput.question.trim()
: QA_QUESTION_PRESETS[0];
const answer =
typeof qaInput?.answer === 'string' && qaInput.answer.trim()
? qaInput.answer.trim()
: `不会。我用的是${product.name}，${product.sellingPoint}，${product.audience}可以放心试。`;
const durationSec: QaClipDurationSec = qaInput?.durationSec === 10? 10: 8;

const cost: QaUgcCost = {
clipCount: 2,
durationSec,
flowCredits: QA_FLOW_CREDITS_PER_CLIP * 2,
draftUsd: roundUsd(2 * durationSec * DRAFT_RATE_USD_PER_SEC),
finalUsd: roundUsd(2 * durationSec * FINAL_RATE_USD_PER_SEC),
};

const qcLabels = QC_ITEMS.map((item) => item.label);
const anchorLine = `角色锚点：只引用锚点包 3–4 张同脸母版（正面、3/4、侧面），${ANCHOR_RULE}`;
const qcLine = `首帧四项质检：${qcLabels.join(' / ')}，任一不过就重抽首帧，不进视频。`;

const prompts = {
startFrameQuestionZh: [
'竖屏 9:16 起始图（提问帧）。',
anchorLine,
'同脸、同光线、同场景：明亮居家环境，窗边自然光，手机前置自拍感。',
'表情：微微歪头、好奇，像在替评论区提问；嘴巴微张准备说话，手不挡脸。',
'真实皮肤质感，不要影棚感，不要夸张滤镜，画面里不要出现文字。',
qcLine,
].join(''),
startFrameQuestionEn: [
'Vertical 9:16 start frame for the question clip.',
'Use the same face from the anchor photos. Same light. Same room.',
'She looks curious. Her head tilts a little. She is about to ask a question.',
'Natural window light. Real skin. Shot on a phone. No text in the image.',
].join(' '),
startFrameAnswerZh: [
'竖屏 9:16 起始图（回答帧）。',
anchorLine,
'与提问帧同脸、同光线、同场景、同服装，只换表情。',
'表情：笃定微笑、点头，像刚验证完给出答案；手不挡脸，产品先不入画（后期插图）。',
'真实皮肤质感，不要影棚感，不要夸张滤镜，画面里不要出现文字。',
qcLine,
].join(''),
startFrameAnswerEn: [
'Vertical 9:16 start frame for the answer clip.',
'Use the same face, same light, same room and same outfit as the question frame.',
'Only the expression changes. She smiles and nods with confidence.',
'Natural window light. Real skin. Shot on a phone. No text in the image.',
].join(' '),
clipQuestionZh: [
`竖屏 9:16，${durationSec} 秒提问段，以提问帧为首帧。`,
'人物只做一个动作：微微歪头看镜头提问，不要走动，不要换脸。',
`台词只说一遍：「${question}」`,
'声音：年轻女生自然口语，语速中等；与回答段用同一个声音、同一语速。',
'画面不要字幕、不要文字、不要水印。真实手机拍摄感，自然光。',
].join(''),
clipQuestionEn: [
`Vertical 9:16 video, ${durationSec} seconds. Start from the question frame.`,
'One action only. She tilts her head and asks the camera one question.',
`She says this line once: "${question}"`,
'Same voice and same speed as the answer clip. No subtitles. No text. No watermark.',
].join(' '),
clipAnswerZh: [
`竖屏 9:16，${durationSec} 秒回答段，以回答帧为首帧。`,
'人物只做一个动作：点头微笑回答，不要走动，不要换脸，产品不入画（剪辑时插产品图）。',
`台词只说一遍：「${answer}」`,
'声音：与提问段同一个声音、同一语速，像同一个人接着说。',
'画面不要字幕、不要文字、不要水印。真实手机拍摄感，自然光。',
].join(''),
clipAnswerEn: [
`Vertical 9:16 video, ${durationSec} seconds. Start from the answer frame.`,
'One action only. She nods, smiles and answers the question.',
`She says this line once: "${answer}"`,
'Same voice and same speed as the question clip. No product in frame. No subtitles. No text.',
].join(' '),
};

const editLine =
'剪辑：按说话节奏切提问段→回答段，回答段中插入产品图 1–2 秒（避开 AI 手部/产品变形），字幕后期添加，竖屏 9:16 导出，发布标注 AI 生成。';
const costLine = `成本门：先 480p 草稿跑 2 段（参考 $${cost.draftUsd.toFixed(2)}），胜出再 1080p（参考 $${cost.finalUsd.toFixed(2)}）；走 Flow 则约 ${cost.flowCredits} 积分（720P 中文段约 ${QA_FLOW_CREDITS_PER_CLIP}/段）。参考估算，下单前以平台报价为准。`;

const copyText = [
`问答式 UGC × ${product.name}（${product.platform}，两段各 ${durationSec} 秒）`,
`提问：「${question}」`,
`回答：「${answer}」`,
'',
`${prompts.startFrameQuestionZh}`,
`EN: ${prompts.startFrameQuestionEn}`,
'',
`${prompts.startFrameAnswerZh}`,
`EN: ${prompts.startFrameAnswerEn}`,
'',
`${prompts.clipQuestionZh}`,
`EN: ${prompts.clipQuestionEn}`,
'',
`${prompts.clipAnswerZh}`,
`EN: ${prompts.clipAnswerEn}`,
'',
editLine,
costLine,
'合规：发布标注 AI 生成；学结构不抄素材；不用未授权真人长相和声音。',
].join('\n');

const markdown = [
`# 问答式 UGC 制作包：${product.name}`,
'',
`- 产品：${product.name}｜卖点：${product.sellingPoint}${product.price? `｜价格：${product.price} 元`: ''}`,
`- 目标人群：${product.audience}｜发布平台：${product.platform}｜两段各 ${durationSec} 秒`,
...(exampleFields.length > 0
? ['- 注意：部分产品信息为示例兜底，正式生成前请替换为真实信息。']
: []),
'',
`## 提问（评论区钩子）`,
'',
`「${question}」`,
'',
`## 回答（只讲一个卖点）`,
'',
`「${answer}」`,
'',
'## 五步流程',
'',
...QA_UGC_STEPS.map((item) => `${item.step}. **${item.title}**：${item.body}`),
'',
'## 提示词（中英对照）',
'',
`### 起始图 · 提问帧`,
'',
`- 中文：${prompts.startFrameQuestionZh}`,
`- EN: ${prompts.startFrameQuestionEn}`,
'',
`### 起始图 · 回答帧`,
'',
`- 中文：${prompts.startFrameAnswerZh}`,
`- EN: ${prompts.startFrameAnswerEn}`,
'',
`### 提问段（${durationSec} 秒）`,
'',
`- 中文：${prompts.clipQuestionZh}`,
`- EN: ${prompts.clipQuestionEn}`,
'',
`### 回答段（${durationSec} 秒）`,
'',
`- 中文：${prompts.clipAnswerZh}`,
`- EN: ${prompts.clipAnswerEn}`,
'',
'## 剪辑与成本门',
'',
`- ${editLine}`,
`- ${costLine}`,
'',
'## 检查清单（逐项打勾）',
'',
...QA_UGC_CHECKLIST.map((item) => `- [] ${item}`),
'',
'提醒：发布时标注 AI 生成。学结构，不抄素材。',
'',
'由 OneFlow 爆款复刻台「问答式 UGC」模板生成，文案与提示词为 OneFlow 原创。',
].join('\n');

return {
product,
exampleFields,
question,
answer,
durationSec,
anchorRule: ANCHOR_RULE,
qcLabels,
steps: QA_UGC_STEPS,
checklist: QA_UGC_CHECKLIST,
cost,
prompts,
copyText,
markdown,
};
}
