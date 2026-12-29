import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ListChecks,
  ScanFace,
  Video,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  SELFIE_DEFAULT_INPUT,
  SELFIE_HOOKS,
  SELFIE_STORAGE_KEY,
  buildSelfieUgcPlan,
  normalizeSelfieInput,
  type SelfieDurationSec,
  type SelfieHookId,
  type SelfieUgcInput,
} from '../utils/selfieUgcTemplate.ts';

// 自拍口播 UGC 模板（标准件 v0.1）：本人自拍口播，12–15 秒 2 段，每段一个动作。
// 与问答式、真实感模板并列。文案与提示词全部 OneFlow 原创，只借格式机制。
// 示例预填小鱼 + 陶瓷杯；钩子 A 的价格是示例台词，面板与导出都带核价提醒。
// 填空与勾选 localStorage 保存，刷新不丢。本模板只出提示词/制作包，不直接生成视频。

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
  input: SelfieUgcInput;
  checked: Record<string, boolean>;
};

function loadStored(): StoredState {
  try {
    const raw = window.localStorage.getItem(SELFIE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      return {
        input: normalizeSelfieInput(parsed.input),
        checked: parsed.checked && typeof parsed.checked === 'object' ? parsed.checked : {},
      };
    }
  } catch {
    // localStorage 不可用时用默认示例。
  }
  return { input: SELFIE_DEFAULT_INPUT, checked: {} };
}

const FIELDS: Array<{ key: keyof SelfieUgcInput; label: string; wide?: boolean }> = [
  { key: 'name', label: '人物名字' },
  { key: 'age', label: '年龄' },
  { key: 'space', label: '自拍场景' },
  { key: 'outfit', label: '衣服（与锚点包同一套）', wide: true },
  { key: 'wornDetails', label: '标志细节（碎发 / 痣记）', wide: true },
  { key: 'light', label: '普通光源' },
  { key: 'clutter', label: '生活背景（保持活着）', wide: true },
  { key: 'product', label: '产品', wide: true },
  { key: 'productDetail', label: '小细节（要原样保留的）', wide: true },
  { key: 'sellingPoint', label: '一句卖点', wide: true },
  { key: 'proofShot', label: '一个证明镜头（卖点被画面兑现）', wide: true },
  { key: 'cta', label: '一句行动指令' },
  { key: 'lineA', label: '段 A 台词（钩子）', wide: true },
  { key: 'lineB', label: '段 B 台词（好处 + 行动指令）', wide: true },
];

type SelfieUgcPanelProps = {
  onNotice: (message: string) => void;
};

export default function SelfieUgcPanel({ onNotice }: SelfieUgcPanelProps) {
  const [stored, setStored] = useState<StoredState>(() => loadStored());
  const [copiedKind, setCopiedKind] = useState('');
  const { input, checked } = stored;

  useEffect(() => {
    try {
      window.localStorage.setItem(SELFIE_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // localStorage 不可用时静默跳过。
    }
  }, [stored]);

  const plan = useMemo(() => buildSelfieUgcPlan(input), [input]);

  const setField = (key: keyof SelfieUgcInput, value: string) => {
    setStored((prev) => ({ ...prev, input: { ...prev.input, [key]: value } }));
  };

  const selectHook = (hookId: SelfieHookId) => {
    const hook = SELFIE_HOOKS.find((item) => item.id === hookId) ?? SELFIE_HOOKS[0];
    setStored((prev) => ({
      ...prev,
      input: { ...prev.input, hookId: hook.id, lineA: hook.lineA, lineB: hook.lineB, proofShot: hook.proofAction },
    }));
  };

  const toggleChecked = (id: string, value: boolean) => {
    setStored((prev) => ({ ...prev, checked: { ...prev.checked, [id]: value } }));
  };

  const promptBlocks = [
    { kind: 'anchor', label: '角色锚点包（9 宫格定妆）', zh: plan.prompts.anchorSheetZh, en: plan.prompts.anchorSheetEn },
    { kind: 'product', label: '产品母版图（含小细节特写）', zh: plan.prompts.productRefZh, en: plan.prompts.productRefEn },
    { kind: 'segA', label: `段 A 提示词（钩子 · ${plan.hook.label}）`, zh: plan.prompts.segmentAZh, en: plan.prompts.segmentAEn },
    { kind: 'segB', label: '段 B 提示词（好处 + 行动指令）', zh: plan.prompts.segmentBZh, en: plan.prompts.segmentBEn },
  ];

  const handleCopy = async (kind: string, label: string, text: string) => {
    const ok = await copyText(text);
    setCopiedKind(ok ? kind : '');
    onNotice(
      ok
        ? `「${label}」已复制（中英对照），英文直接粘贴生成，中文对照看意思。`
        : '复制失败：浏览器不允许访问剪贴板，请用「导出自拍口播制作包」代替。',
    );
  };

  const handleExport = () => {
    downloadText(`自拍口播UGC制作包-${plan.input.product}.md`, plan.markdown);
    onNotice('自拍口播 UGC 制作包已导出（.md）：含 5 输入、3 条钩子、4 组中英提示词、成本门、三道质检门和 NOP 回执字段。');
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
          Selfie UGC Template · 标准件 v0.1
        </p>
        <h2 className="mt-1 flex items-center gap-2 text-lg font-extrabold leading-tight" style={{ color: '#FFFFFF' }}>
          <Video size={20} /> 自拍口播 UGC 模板
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-white/90">
          本人拿手机自拍口播：段 A 说钩子并指向产品，段 B 说好处加行动指令，产品特写用真实图后期贴。
          5 个输入填完，中英提示词直接复制；矩阵变体只换钩子。
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-bold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">2 段生成，每段一个动作</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">3 条钩子只换开头</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">三道质检门</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">
            成本门：{plan.cost.durationSec} 秒单条 ${plan.cost.promoPerClipUsd.toFixed(2)}–$
            {plan.cost.listPerClipUsd.toFixed(2)}，上限 {plan.cost.rounds} 轮
          </span>
        </div>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {plan.inputs.map((item) => (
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
          红线：真实中国脸不精修，发布标注 AI 生成，不冒充真人测评或真人购买。本模板只出提示词和制作包，不直接生成视频。
          示例预填小鱼 + 陶瓷杯，改成你的产品即可，填空自动保存。{plan.priceWarning}
        </span>
      </p>

      <div className="mt-4">
        <span className="text-[13px] font-bold text-[var(--studio-text)]">选钩子（同一人物同一产品，只换开头）</span>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {SELFIE_HOOKS.map((hook) => (
            <button
              key={hook.id}
              type="button"
              aria-pressed={input.hookId === hook.id}
              onClick={() => selectHook(hook.id)}
              className={cx(
                'min-h-11 rounded-xl px-3.5 py-2.5 text-left transition active:scale-[0.98]',
                input.hookId === hook.id
                  ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                  : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
              )}
            >
              <span className="block text-sm font-extrabold">{hook.label}</span>
              <span className="mt-0.5 block text-[13px] leading-5 opacity-90">「{hook.lineA}」</span>
            </button>
          ))}
        </div>
        {input.hookId === 'A' ? (
          <p className="mt-2 text-[12px] font-bold leading-5 text-[#7B5AE9]">{plan.priceWarning}</p>
        ) : null}
      </div>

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
        {([12, 15] as SelfieDurationSec[]).map((sec) => (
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
        <span className="ml-2 text-[13px] font-bold text-[var(--studio-text)]">轮数上限</span>
        {[1, 2, 3].map((rounds) => (
          <button
            key={rounds}
            type="button"
            aria-pressed={input.rounds === rounds}
            onClick={() => setStored((prev) => ({ ...prev, input: { ...prev.input, rounds } }))}
            className={cx(
              'min-h-10 rounded-full px-4 text-sm font-bold transition active:scale-95',
              input.rounds === rounds
                ? 'bg-gradient-to-r from-[#523F9D] to-[#7B5AE9] text-white'
                : 'border border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
            )}
          >
            {rounds} 轮
          </button>
        ))}
        <span className="text-[12px] leading-5 text-[var(--studio-muted)]">
          3 条钩子一轮 促销 ${plan.cost.promoPerRoundUsd.toFixed(2)} / 标价 ${plan.cost.listPerRoundUsd.toFixed(2)}；
          总预算参考 促销 ${plan.cost.promoBudgetUsd.toFixed(2)} / 标价 ${plan.cost.listBudgetUsd.toFixed(2)}
          （参考价，生成前以平台当日报价为准），超了就停。先做钩子 A，过关再做 B、C。
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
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

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {plan.qcGates.map((gate, index) => (
          <div key={gate.title}>{renderChecklist(gate.title, gate.items, `gate${index}`)}</div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {renderChecklist('验收（手机上看 / 听）', plan.acceptance, 'accept')}
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--studio-text)]">
            <ListChecks size={17} className="text-[#7B5AE9]" /> NOP 回执字段（每条一条）
          </h3>
          <p className="mt-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-3 text-[13px] leading-6 text-[var(--studio-muted)]">
            {plan.receiptFields.join(' / ')}
          </p>
          <p className="mt-2 text-[12px] leading-5 text-[var(--studio-muted)]">
            视频是一次性的，回执数据才是资产：花费、质检分和发布后数据回填，进 NOP-Score。
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handleCopy('all', '自拍口播 UGC 全文', plan.copyText)}
          className={cx(
            'studio-button min-h-12 px-5',
            copiedKind === 'all' ? 'studio-button-primary' : 'studio-button-secondary',
          )}
        >
          {copiedKind === 'all' ? <Check size={17} /> : <Copy size={17} />}
          {copiedKind === 'all' ? '已复制全文' : '一键复制全文（中英）'}
        </button>
        <button type="button" onClick={handleExport} className="studio-button studio-button-secondary min-h-12 px-5">
          <Download size={17} /> 导出自拍口播制作包 (.md)
        </button>
        <button
          type="button"
          onClick={() => {
            setStored({ input: SELFIE_DEFAULT_INPUT, checked: {} });
            onNotice('已恢复小鱼 + 陶瓷杯示例填空。');
          }}
          className="studio-button studio-button-secondary min-h-12 px-5"
        >
          恢复示例
        </button>
      </div>
    </StudioPanel>
  );
}
