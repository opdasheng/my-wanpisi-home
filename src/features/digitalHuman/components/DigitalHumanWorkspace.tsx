import { useEffect, useMemo, useState} from 'react';
import { motion} from 'motion/react';
import {
ArrowLeft,
AudioLines,
Check,
Clapperboard,
Copy,
FileDown,
ListChecks,
PersonStanding,
RotateCcw,
ShieldAlert,
Sparkles,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx} from '../../../components/studio/StudioPrimitives.tsx';
import {
DIGITAL_HUMAN_PLAN_TIERS,
DIGITAL_HUMAN_ROUTES,
SEGMENT_SECONDS,
buildChecklist,
buildColabAgentInstruction,
buildFlowSegmentPrompt,
buildPortraitPrompt,
buildProductionPackMarkdown,
estimatePlan,
formatDuration,
getRouteMeta,
measureSegment,
splitScript,
type DigitalHumanPlanTierId,
type DigitalHumanRoute,
} from '../utils/digitalHumanPlan.ts';
import {
VOICE_STUDIO_STORAGE_KEY,
handoffScriptToVoice,
parseVoicePlan,
} from '../../directorDesk/utils/pipelinePlan.ts';

type DigitalHumanWorkspaceProps = {
onBack: () => void;
onSendToVoice?: () => void;
};

type PersistedState = {
characterName: string;
scene: string;
script: string;
route: DigitalHumanRoute;
tierId: DigitalHumanPlanTierId;
usedCredits: string;
checkedStepIds: string[];
};

const STORAGE_KEY = 'oneflow-digital-human-v1';

const DEFAULT_STATE: PersistedState = {
characterName: '',
scene: '',
script: '',
route: 'zh-clone',
tierId: 'pro-1000',
usedCredits: '0',
checkedStepIds: [],
};

const SAMPLE_SCRIPT =
'大家好，我是这条视频的主讲人。今天只讲一件事：数字人不用先买一堆工具。先把定妆照做对，再把台词拆成八秒一段。画面交给 Flow，声音用自己的原声克隆。最后逐段验收，拼起来就是一条能发的口播。';

function loadPersistedState(): PersistedState {
if (typeof window === 'undefined') {
return DEFAULT_STATE;
}
try {
const raw = window.localStorage.getItem(STORAGE_KEY);
if (!raw) {
return DEFAULT_STATE;
}
const parsed = JSON.parse(raw) as Partial<PersistedState>;
return {
characterName: typeof parsed.characterName === 'string'? parsed.characterName: '',
scene: typeof parsed.scene === 'string'? parsed.scene: '',
script: typeof parsed.script === 'string'? parsed.script: '',
route: DIGITAL_HUMAN_ROUTES.some((item) => item.id === parsed.route)
? (parsed.route as DigitalHumanRoute)
: DEFAULT_STATE.route,
tierId: DIGITAL_HUMAN_PLAN_TIERS.some((item) => item.id === parsed.tierId)
? (parsed.tierId as DigitalHumanPlanTierId)
: DEFAULT_STATE.tierId,
usedCredits: typeof parsed.usedCredits === 'string'? parsed.usedCredits: '0',
checkedStepIds: Array.isArray(parsed.checkedStepIds)
? parsed.checkedStepIds.filter((item): item is string => typeof item === 'string')
: [],
};
} catch {
return DEFAULT_STATE;
}
}

async function copyText(text: string): Promise<boolean> {
try {
await navigator.clipboard.writeText(text);
return true;
} catch {
const textarea = document.createElement('textarea');
textarea.value = text;
textarea.style.position = 'fixed';
textarea.style.opacity = '0';
document.body.appendChild(textarea);
textarea.select();
let ok = false;
try {
ok = document.execCommand('copy');
} catch {
ok = false;
}
document.body.removeChild(textarea);
return ok;
}
}

function CopyButton({
copyKey,
copiedKey,
onCopy,
label = '复制',
}: {
copyKey: string;
copiedKey: string | null;
onCopy: (key: string) => void;
label?: string;
}) {
const copied = copiedKey === copyKey;
return (
<button
type="button"
onClick={() => onCopy(copyKey)}
className={cx(
'studio-button studio-button-secondary shrink-0 px-3 py-1.5 text-xs',
copied && 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]',
)}
aria-live="polite"
>
{copied? <Check className="h-3.5 w-3.5" />: <Copy className="h-3.5 w-3.5" />}
{copied? '已复制': label}
</button>
);
}

function PromptBlock({ text}: { text: string}) {
return (
<pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-sans text-[13px] leading-6 text-[var(--studio-muted)]">
{text}
</pre>
);
}

export default function DigitalHumanWorkspace({ onBack, onSendToVoice}: DigitalHumanWorkspaceProps) {
const [state, setState] = useState<PersistedState>(loadPersistedState);
const [copiedKey, setCopiedKey] = useState<string | null>(null);
const [sentToVoice, setSentToVoice] = useState(false);

useEffect(() => {
try {
window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
} catch {
// localStorage 不可用时静默跳过，工具本身照常工作。
}
}, [state]);

useEffect(() => {
if (!copiedKey) {
return;
}
const timer = window.setTimeout(() => setCopiedKey(null), 1800);
return () => window.clearTimeout(timer);
}, [copiedKey]);

const brief = useMemo(
() => ({ characterName: state.characterName, scene: state.scene}),
[state.characterName, state.scene],
);
const segments = useMemo(() => splitScript(state.script, state.route), [state.script, state.route]);
const usedCreditsNumber = Number.parseInt(state.usedCredits, 10) || 0;
const estimate = useMemo(
() =>
estimatePlan({
segmentCount: segments.length,
route: state.route,
tierId: state.tierId,
usedCredits: usedCreditsNumber,
}),
[segments.length, state.route, state.tierId, usedCreditsNumber],
);
const routeMeta = getRouteMeta(state.route);
const portraitPrompt = useMemo(() => buildPortraitPrompt(brief), [brief]);
const segmentPrompts = useMemo(
() =>
segments.map((segment, index) =>
buildFlowSegmentPrompt({
route: state.route,
brief,
segmentText: segment,
index,
total: segments.length,
}),
),
[segments, state.route, brief],
);
const colabInstruction = useMemo(
() =>
state.route === 'zh-clone'
? buildColabAgentInstruction({ brief, segments, colabUnits: estimate.colabUnits})
: '',
[state.route, brief, segments, estimate.colabUnits],
);
const checklist = useMemo(() => buildChecklist(state.route), [state.route]);
const checkedCount = checklist.filter((step) => state.checkedStepIds.includes(step.id)).length;

const handleCopy = async (key: string, text: string) => {
if (await copyText(text)) {
setCopiedKey(key);
}
};

const handleExportPack = () => {
const markdown = buildProductionPackMarkdown({
brief,
route: state.route,
tierId: state.tierId,
usedCredits: usedCreditsNumber,
script: state.script,
segments,
checkedStepIds: state.checkedStepIds,
});
const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8'});
const url = URL.createObjectURL(blob);
const anchor = document.createElement('a');
const namePart = state.characterName.trim()? `-${state.characterName.trim()}`: '';
anchor.href = url;
anchor.download = `数字人制作包${namePart}.md`;
document.body.appendChild(anchor);
anchor.click();
document.body.removeChild(anchor);
URL.revokeObjectURL(url);
};

const handleSendToVoice = () => {
if (!state.script.trim()) {
return;
}
try {
const raw = window.localStorage.getItem(VOICE_STUDIO_STORAGE_KEY);
const currentVoice = parseVoicePlan(raw ? JSON.parse(raw) : null);
window.localStorage.setItem(
VOICE_STUDIO_STORAGE_KEY,
JSON.stringify(handoffScriptToVoice(state.script, currentVoice)),
);
} catch {
// localStorage 不可用时不跳转，避免台词没送到还假装成功。
return;
}
setSentToVoice(true);
window.setTimeout(() => onSendToVoice?.(), 700);
};

const toggleStep = (stepId: string) => {
setState((prev) => ({
...prev,
checkedStepIds: prev.checkedStepIds.includes(stepId)
? prev.checkedStepIds.filter((item) => item!== stepId)
: [...prev.checkedStepIds, stepId],
}));
};

const stats: Array<{ label: string; value: string; hint: string}> = [
{ label: '段数', value: `${estimate.segmentCount} 段`, hint: `每段约 ${SEGMENT_SECONDS} 秒`},
{ label: '预计时长', value: formatDuration(estimate.durationSeconds), hint: '不含片头片尾'},
{
label: 'Flow 积分',
value: `约 ${estimate.flowCredits}`,
hint: `${routeMeta.flowCreditsPerSegment} 积分/段 · ${routeMeta.flowSpec}`,
},
{
label: 'Colab 单元',
value: estimate.colabUnits > 0? `约 ${estimate.colabUnits}`: '不用',
hint: estimate.colabUnits > 0? '约 2 单元/段': '这条路线不跑 Colab',
},
];

return (
<StudioPage className="studio-page-wide">
<div className="space-y-6">
<div className="flex flex-wrap items-start justify-between gap-4">
<div className="min-w-0 max-w-3xl">
<p className="studio-eyebrow">Digital Human Pipeline</p>
<h1 className="studio-page-title">数字人流水线</h1>
<p className="studio-page-description">
把口播台词拆成 8 秒一段，算清 Flow 积分，生成定妆照提示词、逐段表演提示词和
Colab 换声对口型指令，导出成一个制作包照着做。
</p>
</div>
<div className="flex flex-wrap gap-2">
<button type="button" onClick={onBack} className="studio-button studio-button-secondary">
<ArrowLeft className="h-4 w-4" />
返回导演台
</button>
<button
type="button"
onClick={handleExportPack}
disabled={segments.length === 0}
className="studio-button studio-button-primary disabled:cursor-not-allowed disabled:opacity-50"
>
<FileDown className="h-4 w-4" />
导出制作包.md
</button>
<button
type="button"
onClick={handleSendToVoice}
disabled={segments.length === 0}
className="studio-button studio-button-secondary disabled:cursor-not-allowed disabled:opacity-50"
aria-live="polite"
>
{sentToVoice? <Check className="h-4 w-4" />: <AudioLines className="h-4 w-4" />}
{sentToVoice? '已送到配音，正在打开…': '把台词送到配音'}
</button>
</div>
</div>

<StudioPanel className="p-4" tone="soft">
<div className="flex items-start gap-3">
<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)]">
<ShieldAlert className="h-4 w-4" />
</span>
<div className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
<span className="font-semibold text-[var(--studio-text)]">先说清边界：</span>
有 Google 账号就能先测：Flow 免费档每天 50 积分、不累积（高峰时段无订阅可能暂停生成），中文段约
24 积分/段，一天够测 2 段。想稳定周更再考虑 Pro（约 $20/月，每日 50 之外每月再加 1,000
积分，中文路线一个月约 40 段、5 分钟多；Colab 约 200 单元）。所以是「零边际成本」小测，不是无条件真免费。OneFlow
只负责拆台词、算积分、生成指令包，不冒充直接出片。只用本人或已明确授权的脸和声音，成片发布标注
AI 生成。
</div>
</div>
</StudioPanel>

<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
<div className="min-w-0 space-y-6">
<StudioPanel className="space-y-5 p-5">
<div className="flex items-center gap-2">
<PersonStanding className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">角色与台词</h2>
</div>

<div className="grid gap-4 sm:grid-cols-2">
<label className="block min-w-0">
<span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">角色名</span>
<input
className="studio-input h-11 w-full"
value={state.characterName}
onChange={(event) => setState((prev) => ({...prev, characterName: event.target.value}))}
placeholder="如：Luffy 本人"
/>
</label>
<label className="block min-w-0">
<span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">场景 / 服装</span>
<input
className="studio-input h-11 w-full"
value={state.scene}
onChange={(event) => setState((prev) => ({...prev, scene: event.target.value}))}
placeholder="如：办公室窗边，黑色圆领卫衣"
/>
</label>
</div>

<label className="block">
<span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--studio-muted)]">
台词全文
<span className="font-normal text-[var(--studio-dim)]">
{state.route === 'en-avatar'? '英文按约 20 词拆一段': '中文按标点、约 34 字拆一段'}
</span>
</span>
<textarea
className="studio-input min-h-[11rem] w-full resize-y"
value={state.script}
onChange={(event) => setState((prev) => ({...prev, script: event.target.value}))}
placeholder={
state.route === 'en-avatar'
? 'Paste the full English script here. It will be split into 8-second segments automatically.'
: '把口播稿全文粘进来，会自动按标点拆成约 8 秒一段。'
}
/>
</label>

<div className="flex flex-wrap gap-2">
<button
type="button"
onClick={() => setState((prev) => ({...prev, script: SAMPLE_SCRIPT}))}
className="studio-button studio-button-secondary px-3 py-1.5 text-xs"
>
<Sparkles className="h-3.5 w-3.5" />
填入示例台词
</button>
<button
type="button"
onClick={() => setState((prev) => ({...prev, script: '', checkedStepIds: []}))}
className="studio-button studio-button-secondary px-3 py-1.5 text-xs"
>
<RotateCcw className="h-3.5 w-3.5" />
清空台词与进度
</button>
</div>

<div>
<div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">路线</div>
<div className="space-y-2">
{DIGITAL_HUMAN_ROUTES.map((route) => {
const isActive = state.route === route.id;
return (
<button
key={route.id}
type="button"
onClick={() => setState((prev) => ({...prev, route: route.id}))}
aria-pressed={isActive}
className={cx(
'w-full rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
isActive
? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
: 'border-[var(--studio-border)] bg-transparent hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)]',
)}
>
<span className="flex flex-wrap items-center justify-between gap-2">
<span className="text-sm font-semibold text-[var(--studio-text)]">{route.label}</span>
<span className="rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-dim)]">
{route.flowCreditsPerSegment} 积分/段
{route.colabUnitsPerSegment > 0? ` · Colab 约 ${route.colabUnitsPerSegment} 单元/段`: ''}
</span>
</span>
<span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">
{route.description}
</span>
</button>
);
})}
</div>
</div>

<div>
<div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">Flow 套餐与已用积分</div>
<div className="flex flex-wrap gap-2">
{DIGITAL_HUMAN_PLAN_TIERS.map((tier) => (
<button
key={tier.id}
type="button"
onClick={() => setState((prev) => ({...prev, tierId: tier.id}))}
aria-pressed={state.tierId === tier.id}
className={cx(
'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ease-out',
state.tierId === tier.id
? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
: 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)] hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)] hover:text-[var(--studio-text)]',
)}
>
{tier.label}
</button>
))}
</div>
<label className="mt-3 block max-w-[14rem]">
<span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
{estimate.periodLabel}已用积分
</span>
<input
className="studio-input h-11 w-full"
inputMode="numeric"
min={0}
type="number"
value={state.usedCredits}
onChange={(event) => setState((prev) => ({...prev, usedCredits: event.target.value}))}
placeholder="0"
/>
</label>
</div>
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<ListChecks className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">步骤清单</h2>
</div>
<span className="text-xs font-semibold text-[var(--studio-dim)]">
{checkedCount} / {checklist.length} 已完成
</span>
</div>
<div className="h-1.5 overflow-hidden rounded-full bg-[var(--studio-surface-soft)]">
<motion.div
className="h-full rounded-full bg-[var(--studio-mist)]"
initial={false}
animate={{
width: checklist.length === 0? '0%': `${(checkedCount / checklist.length) * 100}%`,
}}
transition={{ duration: 0.3, ease: 'easeOut'}}
/>
</div>
<div className="space-y-2">
{checklist.map((step, index) => {
const done = state.checkedStepIds.includes(step.id);
return (
<label
key={step.id}
className={cx(
'flex cursor-pointer items-start gap-3 rounded-[0.75rem] border px-3.5 py-3 transition-colors duration-200 ease-out',
done
? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
: 'border-[var(--studio-border)] bg-transparent hover:bg-[var(--studio-surface-soft)]',
)}
>
<input
type="checkbox"
checked={done}
onChange={() => toggleStep(step.id)}
className="mt-0.5 h-4 w-4 shrink-0 accent-white"
/>
<span className="min-w-0">
<span
className={cx(
'block text-sm font-semibold text-[var(--studio-text)]',
done && 'line-through opacity-60',
)}
>
{index + 1}. {step.title}
</span>
<span className="mt-0.5 block text-xs leading-5 text-[var(--studio-muted)]">
{step.detail}
</span>
</span>
</label>
);
})}
</div>
</StudioPanel>
</div>

<div className="min-w-0 space-y-6">
<div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
{stats.map((stat) => (
<StudioPanel key={stat.label} className="min-w-0 p-4" tone="soft">
<div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--studio-dim)]">
{stat.label}
</div>
<div className="mt-1.5 truncate text-xl font-semibold text-[var(--studio-text)]">{stat.value}</div>
<div className="mt-1 text-[11px] leading-4 text-[var(--studio-dim)]">{stat.hint}</div>
</StudioPanel>
))}
</div>

<StudioPanel className="p-4" tone="soft">
{segments.length === 0? (
<p className="text-sm leading-6 text-[var(--studio-muted)]">
还没有台词。粘贴口播稿后，这里会算出段数、时长和积分够不够，逐段提示词也会自动生成。
</p>
): estimate.enough? (
<p className="text-sm leading-6 text-[var(--studio-muted)]">
<span className="studio-accent-chip-emerald mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
积分够用
</span>
{estimate.periodLabel}剩余 {estimate.remainingCredits} 积分，这条约花 {estimate.flowCredits}，做完还剩{' '}
{estimate.creditsAfter}（未含翻车重抽，建议多留 1–2 段的余量）。
</p>
): (
<p className="text-sm leading-6 text-[var(--studio-muted)]">
<span className="studio-accent-chip-red mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
积分不够
</span>
{estimate.periodLabel}剩余 {estimate.remainingCredits} 积分，这条约需 {estimate.flowCredits}，还差{' '}
{estimate.shortfall}。剩余积分最多做 {estimate.maxSegmentsAffordable}{' '}
段：先缩短台词，或等{estimate.periodLabel === '今日' ? '明天免费积分刷新' : '下月积分重置'}。
</p>
)}
</StudioPanel>

<StudioPanel className="space-y-3 p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<Sparkles className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">定妆照提示词</h2>
</div>
<CopyButton
copyKey="portrait"
copiedKey={copiedKey}
onCopy={(key) => void handleCopy(key, portraitPrompt)}
/>
</div>
<p className="text-xs leading-5 text-[var(--studio-dim)]">
在 Flow / Nano Banana 里配本人参考照生成。闭嘴微笑、手不挡脸、真实皮肤——首帧决定整条视频的脸。
</p>
<PromptBlock text={portraitPrompt} />
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<Clapperboard className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">
逐段 Flow 表演提示词
{segments.length > 0? `（${segments.length} 段）`: ''}
</h2>
</div>
{segments.length > 0? (
<CopyButton
copyKey="all-segments"
copiedKey={copiedKey}
label="复制全部"
onCopy={(key) =>
void handleCopy(
key,
segmentPrompts
.map((prompt, index) => `\n${prompt}`)
.join('\n\n'),
)
}
/>
): null}
</div>
{segments.length === 0? (
<p className="text-sm leading-6 text-[var(--studio-muted)]">
输入台词后自动拆段，每段一条可直接粘进 Flow 的提示词。
</p>
): (
<div className="space-y-4">
{segments.map((segment, index) => {
const measure = measureSegment(segment, state.route);
return (
<motion.div
key={`${index}-${segment}`}
initial={{ opacity: 0, y: 8}}
animate={{ opacity: 1, y: 0}}
transition={{ duration: 0.2, ease: 'easeOut', delay: Math.min(index, 6) * 0.03}}
className="min-w-0 rounded-[0.9rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-4"
>
<div className="flex flex-wrap items-center justify-between gap-2">
<span className="text-sm font-semibold text-[var(--studio-text)]">
第 {index + 1} 段
<span className="ml-2 text-xs font-normal text-[var(--studio-dim)]">
{measure.value} {measure.unit} · 约 {SEGMENT_SECONDS} 秒 ·{' '}
{routeMeta.flowCreditsPerSegment} 积分
</span>
</span>
<CopyButton
copyKey={`segment-${index}`}
copiedKey={copiedKey}
onCopy={(key) => void handleCopy(key, segmentPrompts[index])}
/>
</div>
<p className="mt-2 break-words text-sm leading-6 text-[var(--studio-text)]">{segment}</p>
<div className="mt-3">
<PromptBlock text={segmentPrompts[index]} />
</div>
</motion.div>
);
})}
</div>
)}
</StudioPanel>

{state.route === 'zh-clone'? (
<StudioPanel className="space-y-3 p-5">
<div className="flex flex-wrap items-center justify-between gap-2">
<div className="flex items-center gap-2">
<AudioLines className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">Colab Agent 指令</h2>
</div>
<CopyButton
copyKey="colab"
copiedKey={copiedKey}
onCopy={(key) => void handleCopy(key, colabInstruction)}
/>
</div>
<p className="text-xs leading-5 text-[var(--studio-dim)]">
画面段和 10 秒原声备好后，把这段指令交给 Colab 的 Agent：IndexTTS 克隆声念相同台词，LatentSync
转 25 帧重画嘴型，原始克隆音轨封装，验收后拉回产物并关机。
</p>
<PromptBlock text={colabInstruction} />
</StudioPanel>
): (
<StudioPanel className="p-4" tone="soft">
<p className="text-sm leading-6 text-[var(--studio-muted)]">
{state.route === 'en-avatar'
? '英文路线由 Flow 虚拟形象直接出声，不需要 Colab 换声。注意官方只支持英文，说中文声音就不是本人；中文成片请切回「中文克隆声」。'
: '「只要画面」不处理声音，不需要 Colab。后期配音时注意口型与台词对齐，或切回「中文克隆声」走完整流水线。'}
</p>
</StudioPanel>
)}
</div>
</div>
</div>
</StudioPage>
);
}
