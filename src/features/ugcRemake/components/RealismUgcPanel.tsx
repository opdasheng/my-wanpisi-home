import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ListChecks,
  ScanFace,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  REALISM_DEFAULT_INPUT,
  REALISM_STORAGE_KEY,
  buildRealismUgcPlan,
  normalizeRealismInput,
  type RealismDurationSec,
  type RealismUgcInput,
} from '../utils/realismUgcTemplate.ts';

// 真实感 UGC 模板：拍反应不拍演示，10 模块骨架 + 设定图/产品特写 + 房间声。
// 2026-12-24 测试成片经 Luffy 手机验收「过关」后进站为标准模板，与问答式模板并列。
// 文案与提示词全部 OneFlow 原创，只借机制。填空与勾选 localStorage 保存，刷新不丢。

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

type StoredState = {
  input: RealismUgcInput;
  checked: Record<string, boolean>;
};

function loadStored(): StoredState {
  try {
    const raw = window.localStorage.getItem(REALISM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      return {
        input: normalizeRealismInput(parsed.input),
        checked: parsed.checked && typeof parsed.checked === 'object' ? parsed.checked : {},
      };
    }
  } catch {
    // localStorage 不可用时用默认示例。
  }
  return { input: REALISM_DEFAULT_INPUT, checked: {} };
}

const FIELDS: Array<{ key: keyof RealismUgcInput; label: string; wide?: boolean }> = [
  { key: 'city', label: '城市' },
  { key: 'space', label: '具体空间' },
  { key: 'when', label: '星期几 + 时段' },
  { key: 'name', label: '人物名字' },
  { key: 'age', label: '年龄' },
  { key: 'filmer', label: '谁在拍（画外）' },
  { key: 'outfit', label: '衣服（与设定图同一套）', wide: true },
  { key: 'wornDetails', label: 'worn 细节（碎发 / 起球 / 痣）', wide: true },
  { key: 'product', label: '产品', wide: true },
  { key: 'productDetail', label: '小细节（要原样保留的）', wide: true },
  { key: 'light', label: '普通光源' },
  { key: 'clutter', label: '生活杂物（背景保持活着）', wide: true },
  { key: 'sounds', label: '房间的声音（3–4 个具体环境声）', wide: true },
  { key: 'line1', label: '台词 1（她，第一段）' },
  { key: 'line2', label: '台词 2（拍摄者回一句）' },
  { key: 'line3', label: '台词 3（她，安静下来）' },
  { key: 'line4', label: '台词 4（她，笑出声）' },
];

type RealismUgcPanelProps = {
  onNotice: (message: string) => void;
};

export default function RealismUgcPanel({ onNotice }: RealismUgcPanelProps) {
  const [stored, setStored] = useState<StoredState>(() => loadStored());
  const [copiedKind, setCopiedKind] = useState('');
  const { input, checked } = stored;

  useEffect(() => {
    try {
      window.localStorage.setItem(REALISM_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // localStorage 不可用时静默跳过。
    }
  }, [stored]);

  const plan = useMemo(() => buildRealismUgcPlan(input), [input]);

  const setField = (key: keyof RealismUgcInput, value: string) => {
    setStored((prev) => ({ ...prev, input: { ...prev.input, [key]: value } }));
  };

  const toggleChecked = (id: string, value: boolean) => {
    setStored((prev) => ({ ...prev, checked: { ...prev.checked, [id]: value } }));
  };

  const promptBlocks = [
    { kind: 'sheet', label: '人物设定图', zh: plan.prompts.characterSheetZh, en: plan.prompts.characterSheetEn },
    { kind: 'product', label: '产品参考图（含小细节特写）', zh: plan.prompts.productRefZh, en: plan.prompts.productRefEn },
    { kind: 'video', label: `视频提示词（${plan.cost.durationSec} 秒）`, zh: plan.prompts.videoZh, en: plan.prompts.videoEn },
  ];

  const handleCopy = async (kind: string, label: string, text: string) => {
    const ok = await copyText(text);
    setCopiedKind(ok ? kind : '');
    onNotice(
      ok
        ? `「${label}」已复制（中英对照），英文直接粘贴生成，中文对照看意思。`
        : '复制失败：浏览器不允许访问剪贴板，请用「导出真实感制作包」代替。',
    );
  };

  const handleExport = () => {
    downloadText(`真实感UGC制作包-${plan.input.product}.md`, plan.markdown);
    onNotice('真实感 UGC 制作包已导出（.md）：含 10 模块、3 组中英提示词、成本门、检查清单和验收四项。');
  };

  const renderChecklist = (title: string, items: string[], prefix: string) => (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--studio-text)]">
        <ListChecks size={17} className="text-[#7B5AE9]" /> {title}
      </h3>
      <ul className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[var(--studio-muted)]">
        {items.map((item, index) => {
          const id = `${prefix}-${index}`;
          return (
            <li key={id}>
              <label className="flex min-h-10 cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--studio-surface)]">
                <input
                  type="checkbox"
                  checked={checked[id] === true}
                  onChange={(event) => toggleChecked(id, event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#7B5AE9]"
                />
                <span className={checked[id] ? 'line-through opacity-70' : undefined}>{item}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <StudioPanel className="mt-4 overflow-hidden p-4 sm:p-5">
      <div
        className="rounded-2xl p-4 text-white sm:p-5"
        style={{ backgroundImage: 'linear-gradient(125deg, #130E2B 0%, #402E8A 46%, #523F9D 72%, #7B5AE9 100%)' }}
      >
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#9284E1]">
          Realism UGC Template · 已过关标准模板
        </p>
        <h2 className="mt-1 flex items-center gap-2 text-lg font-extrabold leading-tight" style={{ color: '#FFFFFF' }}>
          <Camera size={20} /> 真实感 UGC 模板
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-white/90">
          不拍一张漂亮的图，拍一个真实生活瞬间：画外的人随手拍她拆东西的反应，产品是被发现的，不是被介绍的。
          10 模块骨架一次填空，中英提示词直接复制。
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-bold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">拍反应，不拍演示</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">镜头瑕疵写具体</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">声音是房间的声音</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">
            成本门：{plan.cost.durationSec} 秒单条 ${plan.cost.promoPerClipUsd.toFixed(2)}–$
            {plan.cost.listPerClipUsd.toFixed(2)}，上限 {plan.cost.tries} 次
          </span>
        </div>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {plan.modules.map((item) => (
          <li
            key={item.step}
            className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#523F9D] to-[#7B5AE9] text-sm font-extrabold text-white">
              {item.step}
            </span>
            <span className="mt-2 block text-sm font-bold text-[var(--studio-text)]">{item.title}</span>
            <span className="mt-1 block text-[13px] leading-5 text-[var(--studio-muted)]">{item.body}</span>
          </li>
        ))}
      </ol>

      <p className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-3 text-[13px] leading-5 text-[var(--studio-muted)]">
        <ScanFace size={16} className="mt-0.5 shrink-0 text-[#7B5AE9]" />
        <span>
          红线：真实中国脸不精修，发布标注 AI 生成，不冒充真人测评或真人购买。示例预填的是已过关的杭州陶瓷杯测试，改成你的产品即可，填空自动保存。
        </span>
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((field) => (
          <label key={field.key} className={cx('block', field.wide ? 'sm:col-span-2 lg:col-span-3' : undefined)}>
            <span className="mb-1.5 block text-[13px] font-bold text-[var(--studio-text)]">{field.label}</span>
            <input
              value={String(input[field.key])}
              onChange={(event) => setField(field.key, event.target.value)}
              className="studio-input h-11 w-full"
            />
          </label>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-bold text-[var(--studio-text)]">时长</span>
        {([10, 15] as RealismDurationSec[]).map((sec) => (
          <button
            key={sec}
            type="button"
            aria-pressed={input.durationSec === sec}
            onClick={() => setStored((prev) => ({ ...prev, input: { ...prev.input, durationSec: sec } }))}
            className={cx(
              'min-h-10 rounded-full px-4 text-sm font-bold transition active:scale-95',
              input.durationSec === sec
                ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
            )}
          >
            {sec} 秒
          </button>
        ))}
        <span className="ml-2 text-[13px] font-bold text-[var(--studio-text)]">重抽上限</span>
        {[1, 2, 3, 5].map((tries) => (
          <button
            key={tries}
            type="button"
            aria-pressed={input.tries === tries}
            onClick={() => setStored((prev) => ({ ...prev, input: { ...prev.input, tries } }))}
            className={cx(
              'min-h-10 rounded-full px-4 text-sm font-bold transition active:scale-95',
              input.tries === tries
                ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
            )}
          >
            {tries} 次
          </button>
        ))}
        <span className="text-[12px] leading-5 text-[var(--studio-muted)]">
          总预算参考：促销 ${plan.cost.promoBudgetUsd.toFixed(2)} / 标价 ${plan.cost.listBudgetUsd.toFixed(2)}
          （参考价，生成前以平台当日报价为准），超了就停
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {promptBlocks.map((block) => (
          <div
            key={block.kind}
            className="flex flex-col rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-3.5"
          >
            <p className="text-[13px] font-extrabold text-[var(--studio-text)]">{block.label}</p>
            <p className="mt-1.5 flex-1 text-[13px] leading-5 text-[var(--studio-muted)]">{block.zh}</p>
            <p className="mt-1.5 text-xs leading-5 text-[var(--studio-muted)]">EN: {block.en}</p>
            <button
              type="button"
              onClick={() => handleCopy(block.kind, block.label, `${block.zh}\nEN: ${block.en}`)}
              className={cx(
                'studio-button mt-3 min-h-11 w-full',
                copiedKind === block.kind ? 'studio-button-primary' : 'studio-button-secondary',
              )}
            >
              {copiedKind === block.kind ? <Check size={16} /> : <Copy size={16} />}
              {copiedKind === block.kind ? '已复制' : '复制这一组提示词'}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {renderChecklist('生成前检查清单（逐项打勾再生成）', plan.preChecklist, 'pre')}
        {renderChecklist('验收四项（手机上看 / 听）', plan.acceptance, 'accept')}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handleCopy('all', '真实感 UGC 全文', plan.copyText)}
          className={cx(
            'studio-button min-h-12 px-5',
            copiedKind === 'all' ? 'studio-button-primary' : 'studio-button-secondary',
          )}
        >
          {copiedKind === 'all' ? <Check size={17} /> : <Copy size={17} />}
          {copiedKind === 'all' ? '已复制全文' : '一键复制全文（中英）'}
        </button>
        <button type="button" onClick={handleExport} className="studio-button studio-button-secondary min-h-12 px-5">
          <Download size={17} /> 导出真实感制作包 (.md)
        </button>
        <button
          type="button"
          onClick={() => {
            setStored({ input: REALISM_DEFAULT_INPUT, checked: {} });
            onNotice('已恢复杭州陶瓷杯示例（已过关的那一版填空）。');
          }}
          className="studio-button studio-button-secondary min-h-12 px-5"
        >
          恢复过关示例
        </button>
      </div>
    </StudioPanel>
  );
}
