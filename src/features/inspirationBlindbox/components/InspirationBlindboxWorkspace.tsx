import { useEffect, useMemo, useState} from 'react';
import { AnimatePresence, motion} from 'motion/react';
import {
ArrowLeft,
Check,
Copy,
FileDown,
Gift,
Heart,
Mail,
MailOpen,
PersonStanding,
RotateCcw,
ShieldCheck,
Shuffle,
Sparkles,
Star,
Trash2,
X,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx} from '../../../components/studio/StudioPrimitives.tsx';
import { DIGITAL_HUMAN_STORAGE_KEY} from '../../directorDesk/utils/pipelinePlan.ts';
import type { CreationPack} from '../data/blindboxData.ts';
import {
BLINDBOX_STORAGE_KEY,
TASTE_KEEP_TARGET,
addUserLetter,
buildFavoritesMarkdown,
buildGiftCardHtml,
buildIntentPack,
buildPackPrompt,
buildTasteProfile,
drawPack,
handoffPackToDigitalHuman,
judgeCard,
openLetter,
parseBlindboxState,
remainingCards,
removeFavorite,
resetTaste,
toggleFavorite,
type BlindboxState,
type LetterView,
} from '../utils/blindboxLogic.ts';

// 灵感盲盒：导演台「意图」阶段入口，解决进来不知道拍什么的空白页。
// 四个机制：单功能一键开局、Keep/Skip 选 5 个调口味、给下一个人留信、
// 礼物包装式交付；外加收藏清单。纯本地，不生成视频/图片，不联网分享。

type InspirationBlindboxWorkspaceProps = {
onBack: () => void;
onSendToDigitalHuman?: () => void;
};

function loadState(): BlindboxState {
if (typeof window === 'undefined') {
return parseBlindboxState(null);
}
try {
const raw = window.localStorage.getItem(BLINDBOX_STORAGE_KEY);
return parseBlindboxState(raw? JSON.parse(raw): null);
} catch {
return parseBlindboxState(null);
}
}

function downloadText(filename: string, text: string, type: string) {
const blob = new Blob([text], { type});
const url = URL.createObjectURL(blob);
const anchor = document.createElement('a');
anchor.href = url;
anchor.download = filename;
document.body.appendChild(anchor);
anchor.click();
document.body.removeChild(anchor);
URL.revokeObjectURL(url);
}

export default function InspirationBlindboxWorkspace({
onBack,
onSendToDigitalHuman,
}: InspirationBlindboxWorkspaceProps) {
const [state, setState] = useState<BlindboxState>(loadState);
const [pack, setPack] = useState<CreationPack | null>(null);
const [letter, setLetter] = useState<LetterView | null>(null);
const [letterDraft, setLetterDraft] = useState('');
const [letterSignoff, setLetterSignoff] = useState('');
const [notice, setNotice] = useState('');

useEffect(() => {
try {
window.localStorage.setItem(BLINDBOX_STORAGE_KEY, JSON.stringify(state));
} catch {
// localStorage 不可用时只保留内存状态，页面照常可用。
}
}, [state]);

const profile = useMemo(() => buildTasteProfile(state.keptCardIds), [state.keptCardIds]);
const deck = useMemo(() => remainingCards(state), [state]);
const currentCard = deck[0]?? null;
const keptCount = state.keptCardIds.length;
const isFavorite = pack? state.favorites.some((item) => item.id === pack.id): false;
const topTags = profile
? Object.entries(profile.tagWeights)
.sort((a, b) => Number(b[1]) - Number(a[1]))
.slice(0, 4)
.map(([tag]) => tag)
: [];

const handleDraw = () => {
const next = drawPack({ profile, excludePackId: pack?.id?? state.lastPackId});
setPack(next);
setState((prev) => ({...prev, lastPackId: next.id}));
setNotice('');
};

const handleJudge = (verdict: 'keep' | 'skip') => {
if (!currentCard) {
return;
}
setState((prev) => judgeCard(prev, currentCard.id, verdict));
};

const handleCopyPrompt = async () => {
if (!pack) {
return;
}
try {
await navigator.clipboard.writeText(buildPackPrompt(pack));
setNotice('提示词已复制，可以粘贴到数字人或生成工具里。');
} catch {
setNotice('复制失败：浏览器不允许访问剪贴板，请用「导出意图包 JSON」代替。');
}
};

const handleSendToDigitalHuman = () => {
if (!pack) {
return;
}
try {
const raw = window.localStorage.getItem(DIGITAL_HUMAN_STORAGE_KEY);
const result = handoffPackToDigitalHuman(pack, raw? JSON.parse(raw): null);
if (result.status === 'occupied') {
setNotice(result.reason);
return;
}
window.localStorage.setItem(DIGITAL_HUMAN_STORAGE_KEY, JSON.stringify(result.next));
} catch {
setNotice('本机存储不可用，没能送到数字人，请改用「复制提示词」。');
return;
}
setNotice('已送到数字人：台词、场景、角色名已填好，你原有的设置没动。');
window.setTimeout(() => onSendToDigitalHuman?.(), 700);
};

const handleOpenLetter = () => {
setLetter(openLetter({ userLetters: state.userLetters, excludeLetterId: letter?.id}));
};

const handleLeaveLetter = () => {
const result = addUserLetter(state, { body: letterDraft, signoff: letterSignoff});
if (result.error) {
setNotice(result.error);
return;
}
setState(result.state);
setLetterDraft('');
setLetterSignoff('');
setNotice('信已留在这台设备上。下次打开灵感信时，你可能会再遇见它。');
};

return (
<StudioPage className="studio-page-wide">
<div className="flex flex-wrap items-start justify-between gap-3">
<div>
<p className="studio-eyebrow">Inspiration Blindbox</p>
<h1 className="studio-page-title">灵感盲盒</h1>
<p className="studio-page-description">
导演台「意图」阶段的入口：不知道拍什么时，一键抽一个完整创作包——赛道、钩子、角色、镜头、BGM、时长、结尾，一次配齐。
</p>
</div>
<button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
<ArrowLeft size={16} /> 返回导演台
</button>
</div>

<StudioPanel tone="soft" className="mt-4 flex items-start gap-3 p-4">
<ShieldCheck size={18} className="mt-0.5 shrink-0" />
<p className="text-sm leading-6 text-[var(--studio-muted)]">
诚实边界：这一页只出创作思路，不生成视频或图片，也不调用付费模型。收藏、口味、灵感信都只存在这台设备的浏览器里，不联网、不分享。
</p>
</StudioPanel>

{notice? (
<p role="status" className="mt-4 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-3 text-sm leading-6 text-[var(--studio-text)]">
{notice}
</p>
): null}

{/* 一键开局 */}
<StudioPanel className="mt-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<div className="flex items-center gap-2">
<Sparkles size={18} />
<h2 className="text-base font-bold text-[var(--studio-text)]">一键开局</h2>
{profile? (
<span className="studio-chip">已按你的口味加权：{topTags.join(' · ')}</span>
): (
<span className="studio-chip">先随便抽，调过口味后抽得更准</span>
)}
</div>
<button
type="button"
onClick={handleDraw}
className="studio-button studio-button-primary min-h-12 px-6 text-base"
>
<Shuffle size={18} /> {pack? '再抽一个': '抽一个创作包'}
</button>
</div>

<AnimatePresence mode="wait">
{pack? (
<motion.div
key={pack.id}
initial={{ opacity: 0, y: 14, scale: 0.99}}
animate={{ opacity: 1, y: 0, scale: 1}}
exit={{ opacity: 0, y: -8}}
transition={{ duration: 0.28, ease: 'easeOut'}}
className="mt-5"
>
<p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-signal,#FFB454)]">
{pack.track} · 约 {pack.durationSec} 秒 · BGM {pack.bgmCategory}
</p>
<h3 className="mt-2 text-2xl font-bold leading-snug text-[var(--studio-text)]">{pack.title}</h3>
<dl className="mt-4 grid gap-3 sm:grid-cols-2">
{[
['3 秒钩子', pack.hook],
['角色设定', pack.character],
['镜头走位', pack.camera],
['结尾 CTA', pack.cta],
].map(([label, value]) => (
<div key={label} className="rounded-xl border border-[var(--studio-border)] p-3">
<dt className="text-xs font-semibold tracking-wide text-[var(--studio-muted)]">{label}</dt>
<dd className="mt-1 text-sm leading-6 text-[var(--studio-text)]">{value}</dd>
</div>
))}
</dl>
<div className="mt-4 flex flex-wrap gap-2">
<button
type="button"
onClick={() => setState((prev) => toggleFavorite(prev, pack))}
aria-pressed={isFavorite}
className={cx('studio-button min-h-11', isFavorite? 'studio-button-primary': 'studio-button-secondary')}
>
<Star size={16} /> {isFavorite? '已收藏': '收藏这个包'}
</button>
<button type="button" onClick={handleCopyPrompt} className="studio-button studio-button-secondary min-h-11">
<Copy size={16} /> 复制提示词
</button>
<button
type="button"
onClick={() => downloadText(`意图包-${pack.id}.json`, JSON.stringify(buildIntentPack(pack), null, 2), 'application/json;charset=utf-8')}
className="studio-button studio-button-secondary min-h-11"
>
<FileDown size={16} /> 导出意图包 JSON
</button>
<button
type="button"
onClick={() => downloadText(`灵感盲盒礼物卡-${pack.id}.html`, buildGiftCardHtml(pack), 'text/html;charset=utf-8')}
className="studio-button studio-button-secondary min-h-11"
>
<Gift size={16} /> 导出礼物卡
</button>
<button type="button" onClick={handleSendToDigitalHuman} className="studio-button studio-button-secondary min-h-11">
<PersonStanding size={16} /> 送到数字人
</button>
</div>
<p className="mt-3 text-xs leading-5 text-[var(--studio-muted)]">
礼物卡是一个单文件 HTML，发给朋友后对方点「拆开礼物」才看到内容。送到数字人只填台词、场景、角色名，数字人已有台词时不会覆盖。
</p>
</motion.div>
): (
<motion.p
key="empty"
initial={{ opacity: 0}}
animate={{ opacity: 1}}
exit={{ opacity: 0}}
className="mt-5 text-sm leading-6 text-[var(--studio-muted)]"
>
不用填表、不用想选题。点右上角按钮，盲盒直接给你一个能开拍的包；不喜欢就再抽一个，不会连续抽到同一个。
</motion.p>
)}
</AnimatePresence>
</StudioPanel>

<div className="mt-4 grid gap-4 lg:grid-cols-2">
{/* Keep/Skip 调味 */}
<StudioPanel className="p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<Heart size={18} />
<h2 className="text-base font-bold text-[var(--studio-text)]">调口味</h2>
</div>
<span className="studio-chip">
{profile? `口味已生效（Keep ${keptCount} 张）`: `Keep 进度 ${Math.min(keptCount, TASTE_KEEP_TARGET)}/${TASTE_KEEP_TARGET}`}
</span>
</div>
<p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
看到想拍的点 Keep，不想拍的点 Skip。Keep 满 {TASTE_KEEP_TARGET} 张生成口味画像，之后盲盒会更常抽到你喜欢的赛道和风格。
</p>
<div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--studio-border)]" aria-hidden="true">
<motion.div
className="h-full rounded-full bg-[var(--studio-signal,#FFB454)]"
animate={{ width: `${Math.min(100, (keptCount / TASTE_KEEP_TARGET) * 100)}%`}}
transition={{ duration: 0.3, ease: 'easeOut'}}
/>
</div>
<AnimatePresence mode="wait">
{currentCard? (
<motion.div
key={currentCard.id}
initial={{ opacity: 0, x: 24}}
animate={{ opacity: 1, x: 0}}
exit={{ opacity: 0, x: -24}}
transition={{ duration: 0.22, ease: 'easeOut'}}
className="mt-4 rounded-xl border border-[var(--studio-border)] p-4"
>
<p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-muted)]">
{currentCard.track} · 还剩 {deck.length} 张
</p>
<h3 className="mt-2 text-lg font-bold text-[var(--studio-text)]">{currentCard.title}</h3>
<p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">{currentCard.hint}</p>
<div className="mt-4 flex gap-2">
<button type="button" onClick={() => handleJudge('keep')} className="studio-button studio-button-primary min-h-11 flex-1">
<Check size={16} /> Keep 想拍
</button>
<button type="button" onClick={() => handleJudge('skip')} className="studio-button studio-button-secondary min-h-11 flex-1">
<X size={16} /> Skip 不拍
</button>
</div>
</motion.div>
): (
<motion.p
key="deck-empty"
initial={{ opacity: 0}}
animate={{ opacity: 1}}
className="mt-4 rounded-xl border border-[var(--studio-border)] p-4 text-sm leading-6 text-[var(--studio-muted)]"
>
选题卡都看完了，口味画像已经按你的选择生效。想换个口味，重置后重新选。
</motion.p>
)}
</AnimatePresence>
{(keptCount > 0 || state.skippedCardIds.length > 0) && (
<button
type="button"
onClick={() => setState((prev) => resetTaste(prev))}
className="studio-button studio-button-secondary mt-4 min-h-11"
>
<RotateCcw size={16} /> 重置口味
</button>
)}
</StudioPanel>

{/* 灵感信 */}
<StudioPanel className="p-5">
<div className="flex items-center gap-2">
<Mail size={18} />
<h2 className="text-base font-bold text-[var(--studio-text)]">灵感信</h2>
</div>
<p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
打开一封留给创作者的信，或者给下一个卡住的自己留一封。信只存在这台设备上，本机保存，未联网分享，也没有真陌生人在对面。
</p>
<button type="button" onClick={handleOpenLetter} className="studio-button studio-button-primary mt-4 min-h-11">
<MailOpen size={16} /> {letter? '再打开一封': '打开一封信'}
</button>
<AnimatePresence mode="wait">
{letter? (
<motion.blockquote
key={letter.id}
initial={{ opacity: 0, y: 10}}
animate={{ opacity: 1, y: 0}}
exit={{ opacity: 0, y: -6}}
transition={{ duration: 0.25, ease: 'easeOut'}}
className="mt-4 rounded-xl border border-[var(--studio-border)] p-4"
>
<p className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-signal,#FFB454)]">
{letter.theme}{letter.source === 'mine'? ' · 你在本机留的': ''}
</p>
<p className="mt-2 text-base leading-7 text-[var(--studio-text)]">{letter.body}</p>
<footer className="mt-3 text-sm text-[var(--studio-muted)]">—— {letter.signoff}</footer>
</motion.blockquote>
): null}
</AnimatePresence>
<div className="mt-4 space-y-2">
<label className="block text-sm font-medium text-[var(--studio-text)]" htmlFor="blindbox-letter-body">
给下一个人留一封（只留想法，不留联系方式）
</label>
<textarea
id="blindbox-letter-body"
value={letterDraft}
onChange={(event) => setLetterDraft(event.target.value)}
rows={3}
maxLength={300}
placeholder="比如：卡住的时候，先拍今天真实遇到的那件小事。"
className="studio-textarea w-full"
/>
<input
value={letterSignoff}
onChange={(event) => setLetterSignoff(event.target.value)}
maxLength={30}
placeholder="署名（可选，比如：一个夜猫子创作者）"
className="studio-input w-full"
aria-label="灵感信署名"
/>
<button type="button" onClick={handleLeaveLetter} className="studio-button studio-button-secondary min-h-11">
<Mail size={16} /> 留下这封信（本机保存）
</button>
{state.userLetters.length > 0? (
<p className="text-xs text-[var(--studio-muted)]">你已在本机留下 {state.userLetters.length} 封信，打开灵感信时可能随机遇见。</p>
): null}
</div>
</StudioPanel>
</div>

{/* 收藏清单 */}
<StudioPanel className="mt-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<Star size={18} />
<h2 className="text-base font-bold text-[var(--studio-text)]">收藏清单</h2>
<span className="studio-chip">{state.favorites.length} 个创作包</span>
</div>
<div className="flex flex-wrap gap-2">
<button
type="button"
disabled={state.favorites.length === 0}
onClick={() => downloadText('OneFlow-灵感盲盒收藏清单.md', buildFavoritesMarkdown(state.favorites), 'text/markdown;charset=utf-8')}
className="studio-button studio-button-secondary min-h-11"
>
<FileDown size={16} /> 导出 Markdown
</button>
<button
type="button"
disabled={state.favorites.length === 0}
onClick={() => downloadText('OneFlow-灵感盲盒收藏清单.json', JSON.stringify(state.favorites.map(buildIntentPack), null, 2), 'application/json;charset=utf-8')}
className="studio-button studio-button-secondary min-h-11"
>
<FileDown size={16} /> 导出 JSON
</button>
</div>
</div>
{state.favorites.length === 0? (
<p className="mt-3 text-sm leading-6 text-[var(--studio-muted)]">
还没有收藏。抽到喜欢的创作包，点「收藏这个包」，它就会留在这份清单里，刷新页面也不会丢。
</p>
): (
<ul className="mt-4 divide-y divide-[var(--studio-border)]">
{state.favorites.map((favorite) => (
<li key={favorite.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
<div className="min-w-0">
<p className="text-sm font-semibold text-[var(--studio-text)]">
{favorite.title}
</p>
<p className="mt-0.5 truncate text-xs text-[var(--studio-muted)]">{favorite.hook}</p>
</div>
<div className="flex gap-2">
<button
type="button"
onClick={() => setPack(favorite)}
className="studio-button studio-button-secondary min-h-10"
>
打开
</button>
<button
type="button"
onClick={() => setState((prev) => removeFavorite(prev, favorite.id))}
aria-label={`删除收藏 ${favorite.title}`}
className="studio-button studio-button-secondary min-h-10"
>
<Trash2 size={15} /> 删除
</button>
</div>
</li>
))}
</ul>
)}
</StudioPanel>
</StudioPage>
);
}
