import { useEffect, useMemo, useState} from 'react';
import {
ArrowLeft,
Camera,
Check,
Copy,
FileDown,
Heart,
ListChecks,
Megaphone,
ShieldCheck,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx} from '../../../components/studio/StudioPrimitives.tsx';
import {
WEDDING_ACCEPTANCE_CHECKLIST,
WEDDING_ASPECT_RATIOS,
WEDDING_POSES,
WEDDING_SERIES,
buildWeddingPackMarkdown,
buildWeddingPrompts,
buildWeddingPublishPack,
estimateWeddingCost,
type WeddingAspectRatio,
type WeddingInputMode,
} from '../utils/weddingPlan.ts';

type WeddingPhotoWorkspaceProps = {
onBack: () => void;
};

type PersistedState = {
inputMode: WeddingInputMode;
swapRoles: boolean;
aspectRatio: WeddingAspectRatio;
seriesIds: string[];
poseIds: string[];
unitCost: string;
checkedIds: string[];
};

const STORAGE_KEY = 'oneflow-wedding-photo-v1';

const DEFAULT_STATE: PersistedState = {
inputMode: 'pair',
swapRoles: false,
aspectRatio: '3:4',
seriesIds: ['chinese-xijia', 'korean-minimal', 'seaside-sunset'],
poseIds: ['standing-formal', 'forehead-touch', 'hand-in-hand-walk'],
unitCost: '1',
checkedIds: [],
};

function validIds(value: unknown, allowed: string[], fallback: string[]): string[] {
if (!Array.isArray(value)) return fallback;
const ids = value.filter((item): item is string => typeof item === 'string' && allowed.includes(item));
return [...new Set(ids)];
}

function loadPersistedState(): PersistedState {
if (typeof window === 'undefined') return DEFAULT_STATE;
try {
const raw = window.localStorage.getItem(STORAGE_KEY);
if (!raw) return DEFAULT_STATE;
const parsed = JSON.parse(raw) as Partial<PersistedState>;
return {
inputMode: parsed.inputMode === 'singles'? 'singles': 'pair',
swapRoles: parsed.swapRoles === true,
aspectRatio: WEDDING_ASPECT_RATIOS.includes(parsed.aspectRatio as WeddingAspectRatio)
? (parsed.aspectRatio as WeddingAspectRatio)
: DEFAULT_STATE.aspectRatio,
seriesIds: validIds(parsed.seriesIds, WEDDING_SERIES.map((item) => item.id), DEFAULT_STATE.seriesIds),
poseIds: validIds(parsed.poseIds, WEDDING_POSES.map((item) => item.id), DEFAULT_STATE.poseIds),
unitCost: typeof parsed.unitCost === 'string'? parsed.unitCost: DEFAULT_STATE.unitCost,
checkedIds: validIds(parsed.checkedIds, WEDDING_ACCEPTANCE_CHECKLIST.map((item) => item.id), []),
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

function downloadTextFile(filename: string, text: string) {
const blob = new Blob([text], { type: 'text/markdown;charset=utf-8'});
const url = URL.createObjectURL(blob);
const anchor = document.createElement('a');
anchor.href = url;
anchor.download = filename;
document.body.appendChild(anchor);
anchor.click();
document.body.removeChild(anchor);
URL.revokeObjectURL(url);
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
aria-live="polite"
className={cx(
'studio-button studio-button-secondary min-h-11 shrink-0 px-3 py-1.5 text-xs',
copied && 'border-white/[0.16] bg-white/[0.08] text-[var(--studio-text)]',
)}
>
{copied? <Check className="h-3.5 w-3.5" />: <Copy className="h-3.5 w-3.5" />}
{copied? '已复制': label}
</button>
);
}

function SectionTitle({ icon: Icon, title, hint}: { icon: typeof Heart; title: string; hint?: string}) {
return (
<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
<span className="flex items-center gap-2">
<Icon className="h-4 w-4 text-[var(--studio-dim)]" />
<h2 className="text-base font-semibold text-[var(--studio-text)]">{title}</h2>
</span>
{hint? <span className="text-xs text-[var(--studio-dim)]">{hint}</span>: null}
</div>
);
}

export default function WeddingPhotoWorkspace({ onBack}: WeddingPhotoWorkspaceProps) {
const [state, setState] = useState<PersistedState>(loadPersistedState);
const [copiedKey, setCopiedKey] = useState<string | null>(null);

useEffect(() => {
try {
window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
} catch {
// localStorage 不可用时静默跳过，工具本身照常工作。这里只存计划选择，不存照片。
}
}, [state]);

useEffect(() => {
if (!copiedKey) return;
const timer = window.setTimeout(() => setCopiedKey(null), 1800);
return () => window.clearTimeout(timer);
}, [copiedKey]);

const plan = useMemo(
() => ({
inputMode: state.inputMode,
swapRoles: state.swapRoles,
aspectRatio: state.aspectRatio,
seriesIds: state.seriesIds,
poseIds: state.poseIds,
}),
[state],
);
const prompts = useMemo(() => buildWeddingPrompts(plan), [plan]);
const publish = useMemo(() => buildWeddingPublishPack(state.seriesIds), [state.seriesIds]);
const unitCost = Number.parseFloat(state.unitCost) || 0;
const totalCost = estimateWeddingCost(prompts.length, unitCost);
const packMarkdown = useMemo(
() => buildWeddingPackMarkdown({ plan, prompts, unitCost}),
[plan, prompts, unitCost],
);
const checkedCount = state.checkedIds.length;

const handleCopy = async (key: string, text: string) => {
if (await copyText(text)) setCopiedKey(key);
};

const toggleInList = (key: 'seriesIds' | 'poseIds' | 'checkedIds', id: string) => {
setState((prev) => ({
...prev,
[key]: prev[key].includes(id)? prev[key].filter((item) => item!== id): [...prev[key], id],
}));
};

const publishCopyText = [
'',
...publish.douyinTitles,
'',
'',
...publish.xiaohongshuTitles,
'',
'',
...publish.storyboard16s,
'',
'',
publish.caption,
'',
'',
publish.hashtags.join(' '),
'',
'',
...publish.commentGuide,
].join('\n');

return (
<StudioPage className="studio-page-wide">
<div className="space-y-6">
<div className="flex flex-wrap items-start justify-between gap-4">
<div className="min-w-0 max-w-3xl">
<p className="studio-eyebrow">AI Wedding Photo</p>
<h1 className="studio-page-title">AI 婚纱照</h1>
<p className="studio-page-description">
一张双人合照（或两张单人照），选系列和姿势，OneFlow 组合出整组中文提示词。
把提示词连同照片带到生图工具逐张生成，再拼 16 秒合集发布。
</p>
</div>
<div className="flex flex-wrap gap-2">
<button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
<ArrowLeft className="h-4 w-4" />
返回导演台
</button>
<button
type="button"
onClick={() => downloadTextFile('AI婚纱照制作包.md', packMarkdown)}
disabled={prompts.length === 0}
className="studio-button studio-button-primary min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
>
<FileDown className="h-4 w-4" />
导出制作包.md
</button>
</div>
</div>

<StudioPanel className="p-4" tone="soft">
<div className="flex items-start gap-3">
<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[var(--studio-dim)]">
<ShieldCheck className="h-4 w-4" />
</span>
<p className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
<span className="studio-accent-chip-amber mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
诚实边界
</span>
OneFlow 不上传照片、不直接出图，也不在这里保存你的照片。提示词要连同你有权使用的双人照片，
带到支持参考图的生图工具（GPT Image / 即梦 / Nano Banana 等）逐张生成，额度按那个工具算。
成片是 AI 生成，不冒充真实影楼拍摄；发布时标注 AI 生成。
</p>
</div>
</StudioPanel>

<div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
<div className="min-w-0 space-y-6">
<StudioPanel className="space-y-5 p-5">
<SectionTitle icon={Camera} title="照片与角色" hint="计划自动存在本机浏览器" />

<div>
<div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">输入模式</div>
<div className="grid grid-cols-2 gap-2" role="group" aria-label="输入模式">
{(
[
{ id: 'pair', label: '双人合照', hint: '左 A · 右 B'},
{ id: 'singles', label: '两张单人照', hint: '第 1 张 A · 第 2 张 B'},
] as Array<{ id: WeddingInputMode; label: string; hint: string}>
).map((item) => {
const isActive = state.inputMode === item.id;
return (
<button
key={item.id}
type="button"
aria-pressed={isActive}
onClick={() => setState((prev) => ({...prev, inputMode: item.id}))}
className={cx(
'min-h-11 rounded-[0.75rem] border px-3 py-2.5 text-left transition-colors duration-200 ease-out',
isActive
? 'border-white/[0.16] bg-white/[0.06]'
: 'border-white/[0.08] bg-transparent hover:border-white/10 hover:bg-white/[0.04]',
)}
>
<span className="block text-sm font-semibold text-[var(--studio-text)]">{item.label}</span>
<span className="mt-0.5 block text-[11px] text-[var(--studio-dim)]">{item.hint}</span>
</button>
);
})}
</div>
</div>

<button
type="button"
aria-pressed={state.swapRoles}
onClick={() => setState((prev) => ({...prev, swapRoles:!prev.swapRoles}))}
className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[0.75rem] border border-white/[0.08] px-3.5 py-3 text-left transition-colors hover:border-white/10 hover:bg-white/[0.04]"
>
<span>
<span className="block text-sm font-semibold text-[var(--studio-text)]">A / B 角色互换</span>
<span className="mt-0.5 block text-[11px] leading-5 text-[var(--studio-dim)]">
{state.swapRoles? '现在：A 穿西装、B 穿婚纱': '默认：A 穿婚纱、B 穿西装'}
</span>
</span>
<span
className={cx(
'inline-flex h-6 w-11 shrink-0 items-center rounded-full border px-0.5 transition-colors',
state.swapRoles? 'justify-end border-white/[0.16] bg-white/[0.14]': 'justify-start border-white/10 bg-white/[0.04]',
)}
aria-hidden="true"
>
<span className="h-4.5 w-4.5 rounded-full bg-[var(--studio-text)]" style={{ height: 18, width: 18}} />
</span>
</button>

<div>
<div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">画幅</div>
<div className="grid grid-cols-4 gap-2" role="group" aria-label="画幅">
{WEDDING_ASPECT_RATIOS.map((ratio) => {
const isActive = state.aspectRatio === ratio;
return (
<button
key={ratio}
type="button"
aria-pressed={isActive}
onClick={() => setState((prev) => ({...prev, aspectRatio: ratio}))}
className={cx(
'min-h-11 rounded-[0.75rem] border px-2 py-2.5 text-sm font-semibold transition-colors duration-200 ease-out',
isActive
? 'border-white/[0.16] bg-white/[0.06] text-[var(--studio-text)]'
: 'border-white/[0.08] bg-transparent text-[var(--studio-muted)] hover:border-white/10 hover:bg-white/[0.04]',
)}
>
{ratio}
</button>
);
})}
</div>
<p className="mt-2 text-[11px] leading-5 text-[var(--studio-dim)]">
相册/小红书常用 3:4，抖音竖屏合集用 9:16，横屏大景用 16:9。
</p>
</div>

<label className="block">
<span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
单张成本（元，按你的生图工具填）
</span>
<input
type="number"
inputMode="decimal"
min="0"
step="0.1"
value={state.unitCost}
onChange={(event) => setState((prev) => ({...prev, unitCost: event.target.value}))}
className="min-h-11 w-full rounded-[0.75rem] border border-white/[0.08] bg-black/20 px-3.5 py-2.5 text-sm text-[var(--studio-text)] outline-none focus:border-white/[0.2]"
aria-label="单张成本（元）"
/>
</label>

<div className="grid grid-cols-3 gap-2 text-center">
{[
{ label: '系列', value: `${state.seriesIds.length} 个`},
{ label: '总张数', value: `${prompts.length} 张`},
{ label: '成本估算', value: `¥${totalCost.toFixed(2)}`},
].map((stat) => (
<div key={stat.label} className="rounded-[0.75rem] border border-white/[0.08] bg-white/[0.03] px-2 py-3">
<div className="text-base font-bold text-[var(--studio-text)]">{stat.value}</div>
<div className="mt-0.5 text-[11px] text-[var(--studio-dim)]">{stat.label}</div>
</div>
))}
</div>
{prompts.length === 0? (
<p className="text-xs leading-5 text-[var(--studio-muted)]">
还没选齐：至少选 1 个系列和 1 种姿势，提示词才会生成。
</p>
): null}
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<SectionTitle icon={Heart} title="选系列" hint="可多选，10 个系列" />
<div className="grid gap-2 sm:grid-cols-2">
{WEDDING_SERIES.map((series) => {
const isActive = state.seriesIds.includes(series.id);
return (
<button
key={series.id}
type="button"
aria-pressed={isActive}
onClick={() => toggleInList('seriesIds', series.id)}
className={cx(
'min-h-11 rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
isActive
? 'border-white/[0.16] bg-white/[0.06]'
: 'border-white/[0.08] bg-transparent hover:border-white/10 hover:bg-white/[0.04]',
)}
>
<span className="flex items-center justify-between gap-2">
<span className="text-sm font-semibold text-[var(--studio-text)]">{series.label}</span>
{isActive? <Check className="h-4 w-4 shrink-0 text-[var(--studio-text)]" />: null}
</span>
<span className="mt-1 block text-[11px] leading-5 text-[var(--studio-dim)]">{series.tagline}</span>
</button>
);
})}
</div>
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<SectionTitle icon={Camera} title="选姿势构图" hint="可多选，每系列套用所选姿势" />
<div className="grid gap-2 sm:grid-cols-2">
{WEDDING_POSES.map((pose) => {
const isActive = state.poseIds.includes(pose.id);
return (
<button
key={pose.id}
type="button"
aria-pressed={isActive}
onClick={() => toggleInList('poseIds', pose.id)}
className={cx(
'min-h-11 rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
isActive
? 'border-white/[0.16] bg-white/[0.06]'
: 'border-white/[0.08] bg-transparent hover:border-white/10 hover:bg-white/[0.04]',
)}
>
<span className="flex items-center justify-between gap-2">
<span className="text-sm font-semibold text-[var(--studio-text)]">{pose.label}</span>
{isActive? <Check className="h-4 w-4 shrink-0 text-[var(--studio-text)]" />: null}
</span>
</button>
);
})}
</div>
<p className="text-[11px] leading-5 text-[var(--studio-dim)]">
全选就是 10 系列 × 6 姿势 = 60 张。先小批量试风格，脸像了再扩整组，别一次烧完额度。
</p>
</StudioPanel>
</div>

<div className="min-w-0 space-y-6">
<StudioPanel className="space-y-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<SectionTitle icon={Heart} title="提示词清单" hint={`${prompts.length} 条，一条对应一张`} />
<CopyButton
copyKey="all-prompts"
copiedKey={copiedKey}
label="复制全部"
onCopy={(key) =>
void handleCopy(
key,
prompts.map((item, index) => `${index + 1}. ${item.title}\n${item.prompt}`).join('\n\n'),
)
}
/>
</div>
{prompts.length === 0? (
<p className="text-sm leading-6 text-[var(--studio-muted)]">
左边选好系列和姿势，这里实时生成提示词。每条都带身份保持指令：保留两人长相、年龄、发型和眼镜，不美化换脸。
</p>
): (
<div className="space-y-3">
{prompts.map((item, index) => (
<div key={item.id} className="rounded-[0.75rem] border border-white/[0.08] bg-white/[0.02] p-3.5">
<div className="flex items-center justify-between gap-3">
<div className="min-w-0 text-sm font-semibold text-[var(--studio-text)]">
{index + 1}. {item.title}
</div>
<CopyButton
copyKey={item.id}
copiedKey={copiedKey}
onCopy={(key) => void handleCopy(key, item.prompt)}
/>
</div>
<pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-[0.5rem] border border-white/[0.06] bg-black/20 p-3 font-mono text-[12px] leading-6 text-[var(--studio-muted)]">
{item.prompt}
</pre>
</div>
))}
</div>
)}
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<SectionTitle icon={Megaphone} title="发布包" hint="按所选系列生成" />
<CopyButton
copyKey="publish-pack"
copiedKey={copiedKey}
label="复制发布包"
onCopy={(key) => void handleCopy(key, publishCopyText)}
/>
</div>
<div className="space-y-4 text-sm leading-6 text-[var(--studio-muted)]">
<div>
<div className="mb-1 text-xs font-semibold text-[var(--studio-text)]">抖音标题（三选一）</div>
<ul className="list-disc space-y-1 pl-5">
{publish.douyinTitles.map((title) => (
<li key={title}>{title}</li>
))}
</ul>
</div>
<div>
<div className="mb-1 text-xs font-semibold text-[var(--studio-text)]">小红书标题（三选一）</div>
<ul className="list-disc space-y-1 pl-5">
{publish.xiaohongshuTitles.map((title) => (
<li key={title}>{title}</li>
))}
</ul>
</div>
<div>
<div className="mb-1 text-xs font-semibold text-[var(--studio-text)]">16 秒合集分镜顺序</div>
<ul className="list-disc space-y-1 pl-5">
{publish.storyboard16s.map((line) => (
<li key={line}>{line}</li>
))}
</ul>
</div>
<div>
<div className="mb-1 text-xs font-semibold text-[var(--studio-text)]">文案</div>
<p>{publish.caption}</p>
<p className="mt-1 text-[var(--studio-dim)]">{publish.hashtags.join(' ')}</p>
</div>
<div>
<div className="mb-1 text-xs font-semibold text-[var(--studio-text)]">评论区引导</div>
<ul className="list-disc space-y-1 pl-5">
{publish.commentGuide.map((line) => (
<li key={line}>{line}</li>
))}
</ul>
</div>
</div>
</StudioPanel>

<StudioPanel className="space-y-4 p-5">
<SectionTitle
icon={ListChecks}
title="验收清单"
hint={`已确认 ${checkedCount} / ${WEDDING_ACCEPTANCE_CHECKLIST.length}`}
/>
<div className="space-y-2">
{WEDDING_ACCEPTANCE_CHECKLIST.map((item) => {
const isChecked = state.checkedIds.includes(item.id);
return (
<button
key={item.id}
type="button"
aria-pressed={isChecked}
onClick={() => toggleInList('checkedIds', item.id)}
className={cx(
'flex min-h-11 w-full items-start gap-3 rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
isChecked
? 'border-white/[0.16] bg-white/[0.06]'
: 'border-white/[0.08] bg-transparent hover:border-white/10 hover:bg-white/[0.04]',
)}
>
<span
className={cx(
'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
isChecked
? 'border-white/[0.2] bg-white/[0.12] text-[var(--studio-text)]'
: 'border-white/15 text-transparent',
)}
aria-hidden="true"
>
<Check className="h-3.5 w-3.5" />
</span>
<span className="min-w-0">
<span className="block text-sm font-semibold text-[var(--studio-text)]">{item.label}</span>
<span className="mt-0.5 block text-[11px] leading-5 text-[var(--studio-dim)]">{item.detail}</span>
</span>
</button>
);
})}
</div>
</StudioPanel>
</div>
</div>

<p className="text-[11px] leading-5 text-[var(--studio-dim)]">
灵感来源：开源项目{' '}
<a
href="https://github.com/10291124jcjc-dotcom/guiji-wedding-photo"
target="_blank"
rel="noreferrer"
className="underline decoration-white/20 underline-offset-2 hover:text-[var(--studio-muted)]"
>
guiji-wedding-photo
</a>{' '}
（MIT 协议）。本页系列与提示词为 OneFlow 原创组合实现。
</p>
</div>
</StudioPage>
);
}
