import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
ArrowLeft,
Check,
Clapperboard,
Copy,
CupSoda,
Download,
Dumbbell,
Flame,
Home,
Lock,
Play,
ShieldCheck,
Shirt,
Smartphone,
Sparkles,
Wand2,
type LucideIcon,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import QaUgcPanel from './QaUgcPanel.tsx';
import RealismUgcPanel from './RealismUgcPanel.tsx';
import SelfieUgcPanel from './SelfieUgcPanel.tsx';
import ProductionDisciplinePanel from './ProductionDisciplinePanel.tsx';
import {
UGC_CATEGORIES,
UGC_SCENE_TEMPLATES,
getSceneTemplate,
type UgcCategory,
type UgcSceneTemplate,
} from '../data/sceneTemplates.ts';
import {
COMPLIANCE_CHECKLIST,
UGC_PLATFORMS,
buildHookVariants,
buildProductionPackMarkdown,
filterScenes,
normalizeProductInput,
type HookVariant,
type UgcPlatform,
type UgcProductInput,
} from '../utils/remakeLogic.ts';

// 爆款复刻台：选已验证场景 → 锁死分镜 → 只换钩子测 3 版。
// 墙面是程序化动画的场景模板预览（明确标注，非真实成片，不标播放量）；
// 场景/分镜/文案均为 OneFlow 原创，只学方法结构，不抄任何第三方素材。

const CATEGORY_ICONS: Record<UgcCategory, LucideIcon> = {
'美妆': Sparkles,
'食品': CupSoda,
'健身': Dumbbell,
'App': Smartphone,
'家居': Home,
'服饰': Shirt,
};

const WALL_CSS = `
@keyframes ugc-scroll-up { from { transform: translateY(0); } to { transform: translateY(-50%); } }
@keyframes ugc-scroll-down { from { transform: translateY(-50%); } to { transform: translateY(0); } }
@keyframes ugc-progress { from { width: 0%; } to { width: 100%; } }
@keyframes ugc-gradient { 0%,100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
@keyframes ugc-beat { 0%,100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }
@keyframes ugc-sheen { from { transform: translateX(-140%) skewX(-18deg); } to { transform: translateX(240%) skewX(-18deg); } }
.ugc-marquee-track { animation: ugc-scroll-up var(--ugc-dur, 46s) linear infinite; will-change: transform; }
.ugc-marquee-down { animation-name: ugc-scroll-down; }
.ugc-wall:hover .ugc-marquee-track,
.ugc-wall:focus-within .ugc-marquee-track { animation-play-state: paused; }
.ugc-card-bg { background-size: 220% 220%; animation: ugc-gradient 9s ease-in-out infinite; }
.ugc-progress { animation: ugc-progress linear infinite; }
.ugc-beat { transform-origin: bottom; animation: ugc-beat 0.9s ease-in-out infinite; }
.ugc-card .ugc-sheen { opacity: 0; }
.ugc-card:hover .ugc-sheen, .ugc-card:focus-visible .ugc-sheen { opacity: 1; animation: ugc-sheen 0.9s ease; }
@media (prefers-reduced-motion: reduce) {
.ugc-marquee-track, .ugc-card-bg, .ugc-progress, .ugc-beat, .ugc-card .ugc-sheen { animation: none !important; }
}
`;

function downloadText(filename: string, text: string) {
const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
const url = URL.createObjectURL(blob);
const anchor = document.createElement('a');
anchor.href = url;
anchor.download = filename;
document.body.appendChild(anchor);
anchor.click();
document.body.removeChild(anchor);
URL.revokeObjectURL(url);
}

async function copyText(text: string): Promise<boolean> {
try {
await navigator.clipboard.writeText(text);
return true;
} catch {
try {
const area = document.createElement('textarea');
area.value = text;
area.style.position = 'fixed';
area.style.opacity = '0';
document.body.appendChild(area);
area.select();
const ok = document.execCommand('copy');
document.body.removeChild(area);
return ok;
} catch {
return false;
}
}
}

type SceneCardProps = {
key?: string;
scene: UgcSceneTemplate;
selected: boolean;
tick: number;
reduceMotion: boolean;
duplicate?: boolean;
onSelect: (scene: UgcSceneTemplate) => void;
};

function SceneCard({ scene, selected, tick, reduceMotion, duplicate, onSelect }: SceneCardProps) {
const Icon = CATEGORY_ICONS[scene.category];
const subtitle = scene.subtitleLines[tick % scene.subtitleLines.length];
const shotIndex = tick % scene.shots.length;
const [c1, c2, c3] = scene.gradient;
return (
<button
type="button"
tabIndex={duplicate ? -1 : 0}
aria-hidden={duplicate || undefined}
aria-pressed={selected}
onClick={() => onSelect(scene)}
className={cx(
'ugc-card group relative block aspect-[9/16] w-full overflow-hidden rounded-2xl text-left text-white shadow-[0_18px_40px_rgba(2,10,24,0.45)] transition duration-300 hover:-rotate-1 hover:scale-[1.025] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#9D8EF3]',
selected && 'ring-4 ring-[#9D8EF3]',
)}
>
<span
aria-hidden="true"
className="ugc-card-bg absolute inset-0"
style={{ backgroundImage: `linear-gradient(160deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)` }}
/>
<span aria-hidden="true" className="absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/25 blur-2xl" />
<span aria-hidden="true" className="absolute -bottom-12 -right-8 h-36 w-36 rounded-full bg-black/25 blur-2xl" />
<span aria-hidden="true" className="ugc-sheen absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
<span className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
<span className="rounded-full bg-black/40 px-2 py-1 text-[10px] font-bold tracking-wide backdrop-blur">
{scene.category} · 模板预览
</span>
<span className="rounded-full bg-black/40 px-2 py-1 font-mono text-[10px] font-bold backdrop-blur">
镜头 {shotIndex + 1}/{scene.shots.length}
</span>
</span>
{selected ? (
<span className="absolute right-2.5 top-11 flex items-center gap-1 rounded-full bg-[#9D8EF3] px-2 py-1 text-[10px] font-extrabold text-[#231300]">
<Check size={12} strokeWidth={3.5} /> 已选
</span>
) : null}
<span className="absolute inset-x-0 top-[24%] flex flex-col items-center gap-2 px-3">
<span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/40 bg-white/20 shadow-inner backdrop-blur-md">
<Icon size={28} strokeWidth={1.8} />
</span>
<motion.span
animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
className="flex items-center gap-1.5 rounded-xl border border-white/35 bg-black/35 px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-md"
>
<Play size={11} fill="currentColor" /> {scene.productTag}
</motion.span>
<span aria-hidden="true" className="flex h-4 items-end gap-[3px]">
{[0, 1, 2, 3, 4].map((bar) => (
<span
key={bar}
className="ugc-beat w-[3px] rounded-full bg-white/85"
style={{ height: '100%', animationDelay: `${bar * 0.13}s` }}
/>
))}
</span>
</span>
<span className="absolute inset-x-2.5 bottom-[30%] flex justify-center">
<AnimatePresence mode="wait" initial={false}>
<motion.span
key={subtitle}
initial={reduceMotion ? false : { opacity: 0, y: 6 }}
animate={{ opacity: 1, y: 0 }}
exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
transition={{ duration: 0.25 }}
className="max-w-full truncate rounded-lg bg-black/55 px-2.5 py-1.5 text-center text-[12px] font-extrabold leading-tight backdrop-blur"
>
{subtitle}
</motion.span>
</AnimatePresence>
</span>
<span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 pt-8">
<span className="block text-[15px] font-extrabold leading-tight">{scene.name}</span>
<span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-white/85">「{scene.hookExample}」</span>
<span className="mt-1.5 block text-[10px] font-semibold text-white/70">
{scene.durationSec} 秒 · {scene.shots.length} 镜头 · {scene.fitFor}
</span>
</span>
<span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
<span
className="ugc-progress block h-full bg-[#9D8EF3]"
style={{ animationDuration: `${scene.durationSec}s` }}
/>
</span>
</button>
);
}

type UgcRemakeWorkspaceProps = {
onBack: () => void;
};

export default function UgcRemakeWorkspace({ onBack }: UgcRemakeWorkspaceProps) {
const reduceMotion = useReducedMotion() ?? false;
const [category, setCategory] = useState<'全部' | UgcCategory>('全部');
const [selectedId, setSelectedId] = useState(UGC_SCENE_TEMPLATES[0].id);
const [form, setForm] = useState<UgcProductInput>({
name: '',
sellingPoint: '',
price: '',
audience: '',
platform: '抖音',
});
const [tick, setTick] = useState(0);
const [touchPaused, setTouchPaused] = useState(false);
const [notice, setNotice] = useState('');
const [copiedKind, setCopiedKind] = useState('');
const workspaceRef = useRef<HTMLDivElement>(null);
const variantsRef = useRef<HTMLDivElement>(null);
const qaRef = useRef<HTMLDivElement>(null);
const realismRef = useRef<HTMLDivElement>(null);
const selfieRef = useRef<HTMLDivElement>(null);

const scene = getSceneTemplate(selectedId);
const { product, exampleFields } = useMemo(() => normalizeProductInput(form), [form]);
const variants = useMemo(() => buildHookVariants(scene, form), [scene, form]);
const [generatedKey, setGeneratedKey] = useState(() => `${scene.id}|example`);
const currentKey = `${scene.id}|${form.name}|${form.sellingPoint}|${form.price}|${form.audience}|${form.platform}`;
const isStale = generatedKey !== currentKey && generatedKey !== `${scene.id}|example`;

useEffect(() => {
if (reduceMotion) return undefined;
const timer = window.setInterval(() => setTick((value) => value + 1), 2400);
return () => window.clearInterval(timer);
}, [reduceMotion]);

const columns = useMemo(() => {
const scenes = filterScenes(category);
const columnCount = 3;
const cols: UgcSceneTemplate[][] = Array.from({ length: columnCount }, () => []);
scenes.forEach((item, index) => cols[index % columnCount].push(item));
// 每列至少 6 张，marquee 才够高能无缝循环（筛选后场景少时重复模板卡）。
return cols.map((col) => {
if (col.length === 0) return col;
const filled = [...col];
while (filled.length < 6) filled.push(...col);
return filled.slice(0, Math.max(6, col.length));
});
}, [category]);

const handleSelectScene = (next: UgcSceneTemplate) => {
setSelectedId(next.id);
setNotice(`已选「${next.name}」场景，分镜已锁定，去下面填产品生成 3 个钩子版。`);
window.setTimeout(() => {
workspaceRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}, 60);
};

const handleGenerate = () => {
setGeneratedKey(currentKey);
setNotice(`已生成 3 个钩子变体：分镜完全一致，只换钩子。分别发出去测完播，赢的再放大。`);
window.setTimeout(() => {
variantsRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}, 60);
};

const handleCopyVariant = async (variant: HookVariant) => {
const ok = await copyText(variant.copyText);
setCopiedKind(ok ? variant.kind : '');
setNotice(ok ? `「${variant.label}」全文已复制，可以粘贴到视频模型或数字人里。` : '复制失败：浏览器不允许访问剪贴板，请用「导出制作包」代替。');
};

const handleExport = () => {
const pack = buildProductionPackMarkdown(scene, form, variants);
downloadText(`爆款复刻制作包-${scene.name}-${product.name}.md`, pack);
setNotice('制作包已导出（.md）：含锁定分镜表、3 个变体提示词和合规清单。');
};

const setField = (key: keyof UgcProductInput, value: string) => {
setForm((prev) => ({ ...prev, [key]: value }));
};

return (
<StudioPage className="studio-page-wide">
<style>{WALL_CSS}</style>
<div className="flex flex-wrap items-start justify-between gap-3">
<div className="max-w-3xl">
<p className="studio-eyebrow">UGC Remake Desk</p>
<h1 className="studio-page-title flex items-center gap-2">
<Flame className="text-[#7438FF]" size={30} /> 爆款复刻台
</h1>
<p className="studio-page-description">
不从零想广告：选一个已被验证能留住人的场景，锁死分镜，只换钩子，一次测 3 版。
学的是结构，不是抄别人的片子。
</p>
<button
type="button"
onClick={() => qaRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })}
className="mt-3 min-h-11 rounded-full bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] px-5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(123,90,233,0.4)] transition active:scale-95"
>
问答式 UGC 模板 ↓ 提问 + 回答两段成片
</button>
<button
type="button"
onClick={() => realismRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })}
className="ml-2 mt-3 min-h-11 rounded-full bg-gradient-to-r from-[#402E8A] to-[#523F9D] px-5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(82,63,157,0.4)] transition active:scale-95"
>
真实感 UGC 模板 ↓ 拍反应不拍演示
</button>
<button
type="button"
onClick={() => selfieRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })}
className="ml-2 mt-3 min-h-11 rounded-full bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] px-5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(123,90,233,0.4)] transition active:scale-95"
>
自拍口播 UGC 模板 ↓ 本人自拍两段成片
</button>
</div>
<button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
<ArrowLeft size={16} /> 回导演台
</button>
</div>

<div className="mt-4 grid gap-3 sm:grid-cols-3">
{[
{ step: '1', title: '选场景', body: '反应、实测、演示——先选不用解释就能看懂好处的场景。' },
{ step: '2', title: '锁分镜', body: '人物、场景、产品位置、镜头顺序锁死，一次只改一个变量。' },
{ step: '3', title: '换钩子', body: '痛点 / 结果 / 演示 3 版同分镜，测哪版留人，赢的再放大。' },
].map((item) => (
<StudioPanel key={item.step} tone="soft" className="flex items-start gap-3 p-4">
<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7438FF] to-[#E11D63] text-base font-extrabold text-white">
{item.step}
</span>
<span>
<span className="block text-sm font-bold text-[var(--studio-text)]">{item.title}</span>
<span className="mt-0.5 block text-[13px] leading-5 text-[var(--studio-muted)]">{item.body}</span>
</span>
</StudioPanel>
))}
</div>

{notice ? (
<p role="status" className="mt-4 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-3 text-sm leading-6 text-[var(--studio-text)]">
{notice}
</p>
) : null}

<StudioPanel className="mt-4 overflow-hidden p-4 sm:p-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<div>
<h2 className="flex items-center gap-2 text-base font-bold text-[var(--studio-text)]">
<Clapperboard size={18} className="text-[#7438FF]" /> 动态带货场景墙
</h2>
<p className="mt-1 text-[13px] leading-5 text-[var(--studio-muted)]">
程序化动画的场景模板预览（不是真实成片，不标播放量）。点一张卡，选中它进复刻区；悬停或按住暂停滚动。
</p>
</div>
<span className="studio-chip">{UGC_SCENE_TEMPLATES.length} 个原创场景模板</span>
</div>
<div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="按品类筛选场景">
{UGC_CATEGORIES.map((item) => (
<button
key={item}
type="button"
role="tab"
aria-selected={category === item}
onClick={() => setCategory(item)}
className={cx(
'min-h-10 rounded-full px-4 text-sm font-bold transition active:scale-95',
category === item
? 'bg-gradient-to-r from-[#7438FF] to-[#E11D63] text-white shadow-[0_8px_20px_rgba(225,29,99,0.35)]'
: 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
)}
>
{item}
</button>
))}
</div>
<div
className="ugc-wall relative mt-4 grid h-[540px] grid-cols-2 gap-3 overflow-hidden sm:h-[620px] lg:grid-cols-3"
onTouchStart={() => setTouchPaused(true)}
onTouchEnd={() => setTouchPaused(false)}
style={{
maskImage: 'linear-gradient(to bottom, transparent, black 6%, black 94%, transparent)',
WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 6%, black 94%, transparent)',
}}
>
{columns.map((col, colIndex) => (
<div key={colIndex} className={cx('min-w-0', colIndex === 2 && 'hidden lg:block')}>
<div
className={cx('ugc-marquee-track flex flex-col gap-3', colIndex % 2 === 1 && 'ugc-marquee-down')}
style={{
['--ugc-dur' as string]: `${44 + colIndex * 7}s`,
animationPlayState: touchPaused ? 'paused' : undefined,
}}
>
{[...col, ...col].map((item, index) => (
<SceneCard
key={`${item.id}-${index}`}
scene={item}
selected={item.id === selectedId}
tick={tick + index}
reduceMotion={reduceMotion}
duplicate={index >= col.length}
onSelect={handleSelectScene}
/>
))}
</div>
</div>
))}
</div>
</StudioPanel>

<div ref={workspaceRef} className="scroll-mt-4">
<StudioPanel className="mt-4 p-4 sm:p-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<h2 className="flex items-center gap-2 text-base font-bold text-[var(--studio-text)]">
<Lock size={18} className="text-[#9D8EF3]" /> 复刻工作区 · {scene.name}
</h2>
<span className="studio-chip">
{scene.category} · {scene.durationSec} 秒 · {scene.shots.length} 镜头
</span>
</div>
{exampleFields.length > 0 ? (
<p className="mt-2 text-[13px] leading-5 text-[var(--studio-muted)]">
还没填产品，先用示例「{product.name}」演示整条流程；填上你的产品，3 个变体会跟着换。
</p>
) : null}
<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
<label className="block">
<span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">产品名</span>
<input
value={form.name}
onChange={(event) => setField('name', event.target.value)}
placeholder="例：云朵洁面慕斯"
className="studio-input h-11 w-full"
/>
</label>
<label className="block">
<span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">一句话卖点</span>
<input
value={form.sellingPoint}
onChange={(event) => setField('sellingPoint', event.target.value)}
placeholder="例：按压出泡，洗完不紧绷"
className="studio-input h-11 w-full"
/>
</label>
<label className="block">
<span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">价格（元，可选）</span>
<input
value={form.price}
onChange={(event) => setField('price', event.target.value)}
placeholder="不填就不出现在文案里"
inputMode="decimal"
className="studio-input h-11 w-full"
/>
</label>
<label className="block">
<span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">目标人群</span>
<input
value={form.audience}
onChange={(event) => setField('audience', event.target.value)}
placeholder="例：熬夜赶工的年轻人"
className="studio-input h-11 w-full"
/>
</label>
<div className="sm:col-span-2">
<span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">发布平台</span>
<div className="flex flex-wrap gap-2">
{UGC_PLATFORMS.map((platform) => (
<button
key={platform}
type="button"
aria-pressed={form.platform === platform}
onClick={() => setForm((prev) => ({ ...prev, platform: platform as UgcPlatform }))}
className={cx(
'min-h-11 rounded-full px-4 text-sm font-bold transition active:scale-95',
form.platform === platform
? 'bg-gradient-to-r from-[#7C3AED] to-[#E11D63] text-white'
: 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
)}
>
{platform}
</button>
))}
</div>
</div>
</div>

<div className="mt-5 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-4">
<div className="flex flex-wrap items-center gap-2 text-[13px] leading-5 text-[var(--studio-muted)]">
<span className="flex items-center gap-1 font-bold text-[var(--studio-text)]">
<Lock size={14} className="text-[#9D8EF3]" /> 锁死：
</span>
<span>人物「{scene.character}」· 场景「{scene.setting}」· 产品「{scene.productPlacement}」· 镜头顺序与时长</span>
</div>
<div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] leading-5 text-[var(--studio-muted)]">
<span className="flex items-center gap-1 font-bold text-[var(--studio-text)]">
<Wand2 size={14} className="text-[#E11D63]" /> 可变：
</span>
<span>只有开场钩子台词 + 演示镜头文案。一次只测一个变量，才知道是哪句留住了人。</span>
</div>
<ol className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
{scene.shots.map((shot, index) => (
<li key={shot.id} className="relative rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg-secondary)] p-3.5">
<span className="flex items-center justify-between gap-2">
<span className="rounded-full bg-gradient-to-r from-[#7438FF] to-[#E11D63] px-2 py-0.5 font-mono text-[11px] font-extrabold text-white">
{shot.startSec}-{shot.endSec}s
</span>
<span className="text-[11px] font-bold text-[var(--studio-muted)]">
镜头 {index + 1} · {shot.role === 'hook' ? '钩子' : shot.role === 'demo' ? '演示' : shot.role === 'proof' ? '证明' : '收尾'}
</span>
</span>
<p className="mt-2 text-[13px] font-semibold leading-5 text-[var(--studio-text)]">
{shot.visual.split('{product}').join(product.name)}
</p>
<p className="mt-1.5 text-xs leading-5 text-[var(--studio-muted)]">机位：{shot.camera}</p>
<p className="text-xs leading-5 text-[var(--studio-muted)]">台词位：{shot.lineSlot}</p>
</li>
))}
</ol>
</div>

<div className="mt-5 flex flex-wrap gap-3">
<button
type="button"
onClick={handleGenerate}
className="studio-button studio-button-primary min-h-12 px-6 text-base"
>
<Flame size={18} /> 一键生成 3 个钩子变体
</button>
<button type="button" onClick={handleExport} className="studio-button studio-button-secondary min-h-12 px-5">
<Download size={17} /> 导出制作包 (.md)
</button>
{isStale ? (
<span className="flex items-center text-[13px] font-semibold text-[#9D8EF3]">产品或场景已改，点「一键生成」刷新 3 版。</span>
) : null}
</div>
</StudioPanel>
</div>

<div ref={variantsRef} className="scroll-mt-4">
<div className="mt-4 grid gap-4 lg:grid-cols-3">
{variants.map((variant, variantIndex) => (
<StudioPanel key={variant.kind} className="flex flex-col p-4 sm:p-5">
<div
className="rounded-xl p-3.5 text-white"
style={{
backgroundImage: `linear-gradient(120deg, ${scene.gradient[variantIndex % 3]}, ${scene.gradient[(variantIndex + 1) % 3]})`,
}}
>
<p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/85">
Variant {variantIndex + 1} · {variant.hint}
</p>
<h3 className="mt-1 text-lg font-extrabold leading-tight">{variant.label}</h3>
<p className="mt-1.5 text-sm font-semibold leading-6">「{variant.openingLine}」</p>
</div>
<ol className="mt-4 flex flex-1 flex-col gap-3">
{variant.shots.map((shot, index) => (
<li key={shot.shotId} className="rounded-xl border border-[var(--studio-border)] p-3">
<p className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--studio-muted)]">
<span>镜头 {index + 1} · {shot.startSec}-{shot.endSec}s</span>
<span>{shot.camera}</span>
</p>
<p className="mt-1.5 text-[13px] font-semibold leading-5 text-[var(--studio-text)]">台词：{shot.line}</p>
<p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">画面提示词：{shot.promptZh}</p>
<p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">EN: {shot.promptEn}</p>
<p className="mt-1.5 inline-block rounded-md bg-[var(--studio-surface)] px-2 py-1 text-xs font-bold text-[var(--studio-text)]">
字幕：{shot.subtitle}
</p>
</li>
))}
</ol>
<p className="mt-3 text-xs leading-5 text-[var(--studio-muted)]">
字幕稿：{variant.subtitleScript.join(' / ')}
</p>
<button
type="button"
onClick={() => handleCopyVariant(variant)}
className={cx(
'studio-button mt-4 min-h-11 w-full',
copiedKind === variant.kind ? 'studio-button-primary' : 'studio-button-secondary',
)}
>
{copiedKind === variant.kind ? <Check size={16} /> : <Copy size={16} />}
{copiedKind === variant.kind ? '已复制全文' : '复制这一版全文'}
</button>
</StudioPanel>
))}
</div>
</div>

<ProductionDisciplinePanel />

<div ref={qaRef} className="scroll-mt-4">
<QaUgcPanel form={form} onNotice={setNotice} />
</div>

<div ref={realismRef} className="scroll-mt-4">
<RealismUgcPanel onNotice={setNotice} />
</div>

<div ref={selfieRef} className="scroll-mt-4">
<SelfieUgcPanel onNotice={setNotice} />
</div>

<StudioPanel tone="soft" className="mt-4 flex items-start gap-3 p-4 sm:p-5">
<ShieldCheck size={20} className="mt-0.5 shrink-0 text-[#9D8EF3]" />
<div>
<h2 className="text-sm font-bold text-[var(--studio-text)]">合规清单（发布前逐项过一遍）</h2>
<ul className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[var(--studio-muted)] sm:grid-cols-2">
{COMPLIANCE_CHECKLIST.map((item) => (
<li key={item} className="flex gap-2">
<Check size={14} className="mt-1 shrink-0 text-[#7438FF]" />
<span>{item}</span>
</li>
))}
</ul>
</div>
</StudioPanel>
</StudioPage>
);
}
