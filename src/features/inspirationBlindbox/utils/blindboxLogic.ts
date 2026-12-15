// 灵感盲盒纯逻辑：抽取加权、口味画像、收藏、灵感信、礼物卡、交接。
// 全部本地计算，不调用任何外部 API；随机源可注入，方便测试跑真数据。

import {
CREATION_PACKS,
SEED_LETTERS,
TOPIC_CARDS,
type CreationPack,
type SeedLetter,
type TopicCard,
} from '../data/blindboxData.ts';
import {
parseDigitalHumanPlan,
type DigitalHumanPlanState,
} from '../../directorDesk/utils/pipelinePlan.ts';

export const BLINDBOX_STORAGE_KEY = 'oneflow-inspiration-blindbox-v1';
export const TASTE_KEEP_TARGET = 5;

export type TasteProfile = {
/** 标签权重：Keep 的卡每带一个标签 +1。 */
tagWeights: Record<string, number>;
/** 赛道权重：Keep 的卡所在赛道 +1。 */
trackWeights: Record<string, number>;
keptCount: number;
};

export type UserLetter = {
id: string;
theme: string;
body: string;
signoff: string;
createdAt: string;
};

export type BlindboxState = {
favorites: CreationPack[];
keptCardIds: string[];
skippedCardIds: string[];
userLetters: UserLetter[];
lastPackId: string;
};

export const EMPTY_BLINDBOX_STATE: BlindboxState = {
favorites: [],
keptCardIds: [],
skippedCardIds: [],
userLetters: [],
lastPackId: '',
};

function asRecord(value: unknown): Record<string, unknown> {
return value && typeof value === 'object'? (value as Record<string, unknown>): {};
}

function asStringArray(value: unknown): string[] {
return Array.isArray(value)? value.filter((item): item is string => typeof item === 'string'): [];
}

function isCreationPack(value: unknown): value is CreationPack {
const record = asRecord(value);
return (
typeof record.id === 'string' &&
typeof record.track === 'string' &&
typeof record.title === 'string' &&
typeof record.hook === 'string' &&
typeof record.character === 'string' &&
typeof record.camera === 'string' &&
typeof record.bgmCategory === 'string' &&
typeof record.durationSec === 'number' &&
typeof record.cta === 'string' &&
Array.isArray(record.tags)
);
}

function isUserLetter(value: unknown): value is UserLetter {
const record = asRecord(value);
return (
typeof record.id === 'string' &&
typeof record.body === 'string' &&
record.body.trim().length > 0
);
}

/** 解析本机保存的盲盒状态；脏数据逐项过滤，绝不抛错。 */
export function parseBlindboxState(raw: unknown): BlindboxState {
const record = asRecord(raw);
const favorites = Array.isArray(record.favorites)? record.favorites.filter(isCreationPack): [];
const userLetters = Array.isArray(record.userLetters)
? record.userLetters.filter(isUserLetter).map((letter) => ({
id: letter.id,
theme: typeof letter.theme === 'string' && letter.theme? letter.theme: '我留的信',
body: letter.body,
signoff: typeof letter.signoff === 'string' && letter.signoff? letter.signoff: '本机的我',
createdAt: typeof letter.createdAt === 'string'? letter.createdAt: '',
}))
: [];
return {
favorites,
keptCardIds: asStringArray(record.keptCardIds),
skippedCardIds: asStringArray(record.skippedCardIds),
userLetters,
lastPackId: typeof record.lastPackId === 'string'? record.lastPackId: '',
};
}

/** Keep 满 5 张才算口味画像生效；未满时返回 null，抽取走均匀随机。 */
export function buildTasteProfile(keptCardIds: string[]): TasteProfile | null {
const keptCards = TOPIC_CARDS.filter((card) => keptCardIds.includes(card.id));
if (keptCards.length < TASTE_KEEP_TARGET) {
return null;
}
const tagWeights: Record<string, number> = {};
const trackWeights: Record<string, number> = {};
for (const card of keptCards) {
trackWeights[card.track] = (trackWeights[card.track]?? 0) + 1;
for (const tag of card.tags) {
tagWeights[tag] = (tagWeights[tag]?? 0) + 1;
}
}
return { tagWeights, trackWeights, keptCount: keptCards.length};
}

/** 创作包权重：基础 1 + 口味命中加成，保证任何包都有机会被抽到。 */
export function packWeight(pack: CreationPack, profile: TasteProfile | null): number {
if (!profile) {
return 1;
}
const tagScore = pack.tags.reduce((sum, tag) => sum + (profile.tagWeights[tag]?? 0), 0);
const trackScore = profile.trackWeights[pack.track]?? 0;
return 1 + tagScore + trackScore * 2;
}

/**
* 一键抽一个创作包：按口味加权，且不与上一个连续重复。
* rng 返回 [0,1)，测试可注入确定序列验证加权与去重。
*/
export function drawPack(options: {
profile: TasteProfile | null;
excludePackId?: string;
rng?: () => number;
packs?: CreationPack[];
}): CreationPack {
const packs = options.packs?? CREATION_PACKS;
const rng = options.rng?? Math.random;
const candidates = packs.length > 1
? packs.filter((pack) => pack.id!== options.excludePackId)
: packs;
const weights = candidates.map((pack) => packWeight(pack, options.profile));
const total = weights.reduce((sum, weight) => sum + weight, 0);
let cursor = rng() * total;
for (let index = 0; index < candidates.length; index += 1) {
cursor -= weights[index];
if (cursor < 0) {
return candidates[index];
}
}
return candidates[candidates.length - 1];
}

/** 还没判断过的选题卡（Keep/Skip 都算判断过）。 */
export function remainingCards(state: Pick<BlindboxState, 'keptCardIds' | 'skippedCardIds'>): TopicCard[] {
const judged = new Set([...state.keptCardIds,...state.skippedCardIds]);
return TOPIC_CARDS.filter((card) =>!judged.has(card.id));
}

export function judgeCard(
state: BlindboxState,
cardId: string,
verdict: 'keep' | 'skip',
): BlindboxState {
if (!TOPIC_CARDS.some((card) => card.id === cardId)) {
return state;
}
const keptCardIds = state.keptCardIds.filter((id) => id!== cardId);
const skippedCardIds = state.skippedCardIds.filter((id) => id!== cardId);
if (verdict === 'keep') {
keptCardIds.push(cardId);
} else {
skippedCardIds.push(cardId);
}
return {...state, keptCardIds, skippedCardIds};
}

export function resetTaste(state: BlindboxState): BlindboxState {
return {...state, keptCardIds: [], skippedCardIds: []};
}

/** 收藏切换：已收藏则取消，未收藏则把创作包快照存入清单。 */
export function toggleFavorite(state: BlindboxState, pack: CreationPack): BlindboxState {
const exists = state.favorites.some((item) => item.id === pack.id);
return {
...state,
favorites: exists
? state.favorites.filter((item) => item.id!== pack.id)
: [...state.favorites, pack],
};
}

export function removeFavorite(state: BlindboxState, packId: string): BlindboxState {
return {...state, favorites: state.favorites.filter((item) => item.id!== packId)};
}

export type LetterView = SeedLetter & { source: 'seed' | 'mine'};

/** 随机打开一封灵感信：种子信 + 本机留信，避免与上一封连续重复。 */
export function openLetter(options: {
userLetters: UserLetter[];
excludeLetterId?: string;
rng?: () => number;
}): LetterView {
const rng = options.rng?? Math.random;
const pool: LetterView[] = [
...SEED_LETTERS.map((letter) => ({...letter, source: 'seed' as const})),
...options.userLetters.map((letter) => ({
id: letter.id,
theme: letter.theme,
body: letter.body,
signoff: letter.signoff,
source: 'mine' as const,
})),
];
const candidates = pool.length > 1
? pool.filter((letter) => letter.id!== options.excludeLetterId)
: pool;
const index = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
return candidates[index];
}

const CONTACT_PATTERN = /(https?:\/\/|www\.|@[\w.-]+\.[a-z]{2,}|\d{7,})/i;

/**
* 留信校验：灵感信只留想法，不留联系方式。
* 含链接、邮箱或长串数字（疑似电话/QQ）一律拒绝，界面明说原因。
*/
export function validateLetterBody(body: string): { ok: true} | { ok: false; reason: string} {
const trimmed = body.trim();
if (trimmed.length < 6) {
return { ok: false, reason: '再多写一点，至少 6 个字，下一位才看得懂。'};
}
if (trimmed.length > 300) {
return { ok: false, reason: '信太长了，控制在 300 字以内，像一张小纸条。'};
}
if (CONTACT_PATTERN.test(trimmed)) {
return { ok: false, reason: '灵感信不留联系方式：请删掉链接、邮箱或长串数字。'};
}
return { ok: true};
}

export function addUserLetter(
state: BlindboxState,
input: { body: string; signoff?: string; now?: Date},
): { state: BlindboxState; error?: string} {
const validation = validateLetterBody(input.body);
if (!validation.ok) {
return { state, error: (validation as { reason?: string }).reason ?? '这封信没通过校验。'};
}
const now = input.now?? new Date();
const letter: UserLetter = {
id: `my-letter-${now.getTime()}`,
theme: '我留的信',
body: input.body.trim(),
signoff: input.signoff?.trim()? input.signoff.trim().slice(0, 30): '本机的我',
createdAt: now.toISOString(),
};
return { state: {...state, userLetters: [...state.userLetters, letter]}};
}

/** 复制用提示词：把创作包拼成一段可直接粘贴到生成工具的文字。 */
export function buildPackPrompt(pack: CreationPack): string {
return [
`${pack.title}`,
`3 秒钩子：${pack.hook}`,
`角色设定：${pack.character}`,
`镜头走位：${pack.camera}`,
`建议时长：约 ${pack.durationSec} 秒`,
`BGM 类别：${pack.bgmCategory}（去 OneFlow BGM 素材库选同类曲目）`,
`结尾 CTA：${pack.cta}`,
].join('\n');
}

/** 意图包 JSON：导演台「意图」阶段的结构化交接物。 */
export function buildIntentPack(pack: CreationPack): Record<string, unknown> {
return {
type: 'oneflow-intent-pack',
version: 1,
stage: 'intent',
source: 'inspiration-blindbox',
pack: {
id: pack.id,
track: pack.track,
title: pack.title,
hook: pack.hook,
character: pack.character,
camera: pack.camera,
bgmCategory: pack.bgmCategory,
durationSec: pack.durationSec,
cta: pack.cta,
tags: pack.tags,
},
};
}

export function buildFavoritesMarkdown(favorites: CreationPack[]): string {
const lines = ['# OneFlow 灵感盲盒收藏清单', ''];
if (favorites.length === 0) {
lines.push('（还没有收藏。抽一个创作包，点「收藏」就会出现在这里。）');
return lines.join('\n');
}
for (const pack of favorites) {
lines.push(`## ${pack.title}`, '');
lines.push(`- 3 秒钩子：${pack.hook}`);
lines.push(`- 角色设定：${pack.character}`);
lines.push(`- 镜头走位：${pack.camera}`);
lines.push(`- BGM 类别：${pack.bgmCategory}`);
lines.push(`- 建议时长：约 ${pack.durationSec} 秒`);
lines.push(`- 结尾 CTA：${pack.cta}`, '');
}
return lines.join('\n');
}

export function escapeHtml(text: string): string {
return text
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;')
.replace(/'/g, '&#39;');
}

/**
* 礼物卡：单文件 HTML，点击拆开才显示创作包。
* 所有包字段都经 escapeHtml，防注入；无外部资源、无脚本依赖第三方。
*/
export function buildGiftCardHtml(pack: CreationPack): string {
const rows: Array<[string, string]> = [
['3 秒钩子', pack.hook],
['角色设定', pack.character],
['镜头走位', pack.camera],
['BGM 类别', pack.bgmCategory],
['建议时长', `约 ${pack.durationSec} 秒`],
['结尾 CTA', pack.cta],
];
const rowsHtml = rows
.map(([label, value]) => ` <p><strong>${escapeHtml(label)}</strong><br>${escapeHtml(value)}</p>`)
.join('\n');
return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>灵感盲盒礼物卡 · ${escapeHtml(pack.title)}</title>
<style>
body { margin:0; min-height:100vh; display:grid; place-items:center; background:#0b1d2a; color:#e8f1f6; font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif; padding:24px; box-sizing:border-box;}
.card { max-width:520px; width:100%; border:1px solid rgba(163,190,208,.35); border-radius:20px; padding:32px 28px; background:rgba(255,255,255,.04);}
.eyebrow { letter-spacing:.28em; font-size:11px; color:#9d8ef3; text-transform:uppercase;}
h1 { font-size:24px; line-height:1.4; margin:12px 0 4px;}
.track { color:#a3bed0; font-size:14px;}
button { margin-top:24px; width:100%; min-height:52px; border:0; border-radius:999px; background:#9d8ef3; color:#0b1d2a; font-size:16px; font-weight:700; cursor:pointer;}
#gift { display:none; margin-top:24px; border-top:1px solid rgba(163,190,208,.35); padding-top:8px;}
#gift p { line-height:1.7; font-size:15px;}
#gift strong { color:#9d8ef3; font-size:13px; letter-spacing:.08em;}
.foot { margin-top:24px; font-size:12px; color:#7d97a8; line-height:1.6;}
</style>
</head>
<body>
<main class="card">
<p class="eyebrow">OneFlow · 灵感盲盒</p>
<h1>送你一个创作包</h1>
<p class="track">赛道：${escapeHtml(pack.track)} · 点下面拆开看</p>
<button id="open" type="button">拆开礼物</button>
<section id="gift">
<h1>${escapeHtml(pack.title)}</h1>
${rowsHtml}
</section>
<p class="foot">这是 OneFlow 灵感盲盒导出的礼物卡，只包含创作思路，不含视频或图片。</p>
</main>
<script>
document.getElementById('open').addEventListener('click', function () {
document.getElementById('gift').style.display = 'block';
this.style.display = 'none';
});
</script>
</body>
</html>
`;
}

export type DigitalHumanHandoff =
| { status: 'merged'; next: DigitalHumanPlanState}
| { status: 'occupied'; reason: string};

/**
* 送到数字人：严格只合并台词/场景/角色名，且绝不覆盖用户已有内容。
* 数字人已有台词时拒绝合并，界面引导用户改用复制提示词。
* route/tierId/usedCredits/checkedStepIds 原样保留。
*/
export function handoffPackToDigitalHuman(
pack: CreationPack,
currentRaw: unknown,
): DigitalHumanHandoff {
const current = parseDigitalHumanPlan(currentRaw);
if (current.script.trim()) {
return {
status: 'occupied',
reason: '数字人里已经有台词了，为避免覆盖你的内容，这次不自动送过去。可以点「复制提示词」手动粘贴。',
};
}
const script = [
pack.hook,
`今天这条讲「${pack.title}」。`,
`结尾这样收：${pack.cta}。`,
].join('');
return {
status: 'merged',
next: {
...current,
script,
scene: current.scene.trim()? current.scene: pack.camera,
characterName: current.characterName.trim()? current.characterName: pack.character,
},
};
}
