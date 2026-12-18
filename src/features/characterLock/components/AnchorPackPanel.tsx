import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ShieldCheck } from '../../../components/studio/techIconShim.tsx';

import { StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  ANCHOR_PACK_STORAGE_KEY,
  ANCHOR_RULE,
  ANCHOR_SLOTS,
  FLAW_ITEMS,
  PERFORMANCE_CHECKS,
  QC_ITEMS,
  anchorCompleteness,
  buildAssetLogTemplate,
  buildBeatSkeleton,
  buildCostRecordText,
  estimateCostGate,
  formatUsd,
  parseAnchorPack,
  performanceReady,
  qcVerdict,
  scanBannedPolishWords,
  type AnchorPackState,
  type AnchorSlotId,
  type ClipDurationSec,
  type QcItemId,
  type QcMark,
} from '../utils/anchorPack.ts';

// AI UGC 锚点包 + 首帧四项质检 + 成本门 + 分秒节拍骨架。
// 长在「角色锁定」页里，不新增侧边栏页面。状态存本机 localStorage，刷新不丢。
// OneFlow 不直接生图/生视频：这里只管母版清单、质检结论、成本估算与可复制文本。

function loadPersistedState(): AnchorPackState {
  if (typeof window === 'undefined') return parseAnchorPack(null);
  try {
    const raw = window.localStorage.getItem(ANCHOR_PACK_STORAGE_KEY);
    return parseAnchorPack(raw ? JSON.parse(raw) : null);
  } catch {
    return parseAnchorPack(null);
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
  label,
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string) => void;
  label: string;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey)}
      className="studio-button studio-button-secondary min-h-[44px] shrink-0 px-3 py-1.5 text-xs"
      aria-live="polite"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? '已复制' : label}
    </button>
  );
}

export default function AnchorPackPanel({ characterName }: { characterName: string }) {
  const [state, setState] = useState<AnchorPackState>(loadPersistedState);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANCHOR_PACK_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage 不可用时静默跳过，工具本身照常工作。
    }
  }, [state]);

  useEffect(() => {
    if (!copiedKey) return;
    const timer = window.setTimeout(() => setCopiedKey(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  const completeness = useMemo(() => anchorCompleteness(state), [state]);
  const verdict = useMemo(() => qcVerdict(state.qc), [state.qc]);
  const estimate = useMemo(() => estimateCostGate(state), [state]);
  const costRecord = useMemo(
    () => buildCostRecordText({ characterName, state }),
    [characterName, state],
  );
  const beatSkeleton = useMemo(
    () =>
      buildBeatSkeleton({
        durationSec: state.durationSec,
        actions: state.beatActions,
        characterName,
      }),
    [state.durationSec, state.beatActions, characterName],
  );

  const polishHits = useMemo(() => scanBannedPolishWords(state.realismPrompt), [state.realismPrompt]);
  const perfStatus = useMemo(() => performanceReady(state.performance), [state.performance]);
  const assetTemplate = useMemo(() => buildAssetLogTemplate(characterName), [characterName]);
  const flawCount = FLAW_ITEMS.filter((item) => state.flawChecks[item.id]).length;

  const handleCopy = async (key: string, text: string) => {
    if (await copyText(text)) setCopiedKey(key);
  };

  const setSlot = (id: AnchorSlotId, patch: Partial<{ ready: boolean; fileName: string }>) =>
    setState((prev) => ({
      ...prev,
      slots: { ...prev.slots, [id]: { ...prev.slots[id], ...patch } },
    }));

  const setQc = (id: QcItemId, mark: QcMark) =>
    setState((prev) => ({
      ...prev,
      qc: { ...prev.qc, [id]: prev.qc[id] === mark ? 'pending' : mark },
    }));

  const renderSlots = (group: 'character' | 'product', title: string) => (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-[var(--studio-text)]">{title}</h3>
      <div className="mt-2 space-y-2">
        {ANCHOR_SLOTS.filter((slot) => slot.group === group).map((slot) => {
          const slotState = state.slots[slot.id];
          return (
            <div
              key={slot.id}
              className={cx(
                'rounded-[0.75rem] border px-3.5 py-3',
                slotState.ready
                  ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                  : 'border-[var(--studio-border)] bg-transparent',
              )}
            >
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={slotState.ready}
                  onChange={(event) => setSlot(slot.id, { ready: event.target.checked })}
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--studio-signal)]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--studio-text)]">
                    {slot.label}
                    {slot.optional ? (
                      <span className="ml-2 text-[11px] font-semibold text-[var(--studio-dim)]">可选</span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-[var(--studio-muted)]">
                    {slot.detail}
                  </span>
                </span>
              </label>
              <input
                className="studio-input mt-2 h-11 w-full text-sm"
                value={slotState.fileName}
                onChange={(event) => setSlot(slot.id, { fileName: event.target.value })}
                placeholder="母版文件名（可填，如 小满-正面-v1.png）"
                aria-label={`${slot.label}文件名`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <StudioPanel className="space-y-6 p-5">
      <div className="min-w-0">
        <p className="studio-eyebrow">Anchor Pack · QC · Cost Gate</p>
        <h2 className="text-lg font-semibold text-[var(--studio-text)]">
          AI UGC 锚点包 + 首帧质检 + 成本门
        </h2>
        <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">
          锁完角色卡，再把母版、质检和花钱顺序管起来。OneFlow 不直接生图、不直接生视频，
          这里只做清单、结论和可复制文本；生成仍在你选的工具里完成。状态存在本机浏览器，刷新不丢。
        </p>
        <p className="mt-2 rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3.5 py-3 text-sm font-semibold leading-6 text-[var(--studio-text)]">
          铁律：{ANCHOR_RULE}
        </p>
      </div>

      <section aria-label="锚点包母版槽位" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--studio-text)]">1 · 锚点包母版</h3>
          <span
            className={cx(
              'rounded-full border border-[var(--studio-border)] px-2.5 py-1 text-xs font-semibold',
              completeness.canStart
                ? 'bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                : 'text-[var(--studio-muted)]',
            )}
            role="status"
          >
            {completeness.summary}
          </span>
        </div>
        <div className="mt-3 grid items-start gap-4 md:grid-cols-2">
          {renderSlots('character', '角色母版（3–4 张）')}
          {renderSlots('product', '产品母版（可选，带货时备）')}
        </div>
      </section>

      <section aria-label="首帧四项质检" className="min-w-0">
        <h3 className="text-base font-semibold text-[var(--studio-text)]">2 · 首帧四项质检</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          场景首帧生成后，对着母版逐项判。通过/不过再点一次可撤销。任一不过就重抽首帧，不花视频钱硬救。
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {QC_ITEMS.map((item) => {
            const mark = state.qc[item.id];
            return (
              <div
                key={item.id}
                className="min-w-0 rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3"
              >
                <div className="text-sm font-semibold text-[var(--studio-text)]">{item.label}</div>
                <p className="mt-0.5 text-xs leading-5 text-[var(--studio-muted)]">{item.detail}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    aria-pressed={mark === 'pass'}
                    onClick={() => setQc(item.id, 'pass')}
                    className={cx(
                      'min-h-[44px] flex-1 rounded-[0.6rem] border px-3 text-sm font-semibold transition-colors',
                      mark === 'pass'
                        ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#9D8EF3] text-white'
                        : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
                    )}
                  >
                    通过
                  </button>
                  <button
                    type="button"
                    aria-pressed={mark === 'fail'}
                    onClick={() => setQc(item.id, 'fail')}
                    className={cx(
                      'min-h-[44px] flex-1 rounded-[0.6rem] border px-3 text-sm font-semibold transition-colors',
                      mark === 'fail'
                        ? 'border-transparent bg-gradient-to-r from-[#E11D63] to-[#7438FF] text-white'
                        : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
                    )}
                  >
                    不过
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div
          role="status"
          className="mt-3 flex items-start gap-3 rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3.5 py-3"
        >
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#7438FF]" />
          <div className="min-w-0 text-sm leading-6">
            <span className="font-semibold text-[var(--studio-text)]">结论：{verdict.headline}</span>
            <span className="block text-[var(--studio-muted)]">{verdict.detail}</span>
          </div>
        </div>
      </section>

      <section aria-label="成本门" className="min-w-0">
        <h3 className="text-base font-semibold text-[var(--studio-text)]">3 · 成本门</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          先便宜试、赢家才高清：480p 草稿看动作和手部，只把赢家重跑 1080p，时长写死不用自动时长。
          下面是参考价估算（HappyWan API 480p $0.05/秒、1080p $0.20/秒），不是实扣，
          另加生图成本，下单前以平台页面报价为准。不宣称 $0。
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
              480p 草稿条数
            </span>
            <input
              type="number"
              min={0}
              max={99}
              inputMode="numeric"
              className="studio-input h-11 w-full"
              value={state.draftCount}
              onChange={(event) =>
                setState((prev) => ({ ...prev, draftCount: Number(event.target.value) || 0 }))
              }
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
              1080p 赢家条数
            </span>
            <input
              type="number"
              min={0}
              max={99}
              inputMode="numeric"
              className="studio-input h-11 w-full"
              value={state.winnerCount}
              onChange={(event) =>
                setState((prev) => ({ ...prev, winnerCount: Number(event.target.value) || 0 }))
              }
            />
          </label>
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
              每条时长（写死）
            </span>
            <div className="flex gap-2">
              {([8, 10] as ClipDurationSec[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  aria-pressed={state.durationSec === sec}
                  onClick={() => setState((prev) => ({ ...prev, durationSec: sec }))}
                  className={cx(
                    'min-h-[44px] flex-1 rounded-[0.6rem] border px-3 text-sm font-semibold transition-colors',
                    state.durationSec === sec
                      ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#9D8EF3] text-white'
                      : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
                  )}
                >
                  {sec} 秒
                </button>
              ))}
            </div>
          </div>
        </div>
        <div
          role="status"
          className="mt-3 grid gap-2 text-sm sm:grid-cols-3"
        >
          <div className="rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3">
            <span className="block text-xs text-[var(--studio-muted)]">
              草稿 {estimate.draftCount} 条 × {estimate.durationSec} 秒 · 480p
            </span>
            <span className="mt-1 block text-lg font-semibold text-[var(--studio-text)]">
              {formatUsd(estimate.draftUsd)}
            </span>
          </div>
          <div className="rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3">
            <span className="block text-xs text-[var(--studio-muted)]">
              赢家 {estimate.winnerCount} 条 × {estimate.durationSec} 秒 · 1080p
            </span>
            <span className="mt-1 block text-lg font-semibold text-[var(--studio-text)]">
              {formatUsd(estimate.finalUsd)}
            </span>
          </div>
          <div className="rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3.5 py-3">
            <span className="block text-xs text-[var(--studio-muted)]">合计估算（参考价）</span>
            <span className="mt-1 block text-lg font-semibold text-[var(--studio-text)]">
              {formatUsd(estimate.totalUsd)}
            </span>
          </div>
        </div>
        {state.winnerCount > state.draftCount ? (
          <p className="mt-2 text-xs leading-5 text-[var(--studio-muted)]" role="status">
            赢家条数不能超过草稿条数，估算已按草稿条数封顶。
          </p>
        ) : null}
        <label className="mt-3 block min-w-0">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
            提示词 / 文件备注（进成本记录）
          </span>
          <input
            className="studio-input h-11 w-full text-sm"
            value={state.recordNote}
            onChange={(event) => setState((prev) => ({ ...prev, recordNote: event.target.value }))}
            placeholder="如：提示词 v3、首帧 小满-首帧-01.png"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-sans text-[13px] leading-6 text-[var(--studio-muted)]">
            {costRecord}
          </pre>
          <CopyButton
            copyKey="cost-record"
            copiedKey={copiedKey}
            onCopy={(key) => handleCopy(key, costRecord)}
            label="复制成本记录"
          />
        </div>
      </section>

      <section aria-label="分秒节拍提示词骨架" className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[var(--studio-text)]">
              4 · 分秒节拍提示词骨架（{state.durationSec} 秒）
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
              每行填一个动作（共三段），骨架自动带上相机、环境声、排除句和字幕后期加。
              时长在上面成本门里切换。
            </p>
          </div>
          <CopyButton
            copyKey="beat-skeleton"
            copiedKey={copiedKey}
            onCopy={(key) => handleCopy(key, beatSkeleton)}
            label="复制节拍骨架"
          />
        </div>
        <label className="mt-3 block min-w-0">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
            三段动作（每行一个，可留空看占位）
          </span>
          <textarea
            className="studio-input w-full px-3 py-2.5 text-sm leading-6"
            rows={3}
            value={state.beatActions}
            onChange={(event) => setState((prev) => ({ ...prev, beatActions: event.target.value }))}
            placeholder={'如：\n拿起产品对着镜头停一秒\n挤一泵到手背，慢慢抹开\n抬头看镜头，轻轻点头'}
          />
        </label>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-sans text-[13px] leading-6 text-[var(--studio-muted)]">
          {beatSkeleton}
        </pre>
      </section>

      <section aria-label="真实感提示词检查" className="min-w-0">
        <h3 className="text-base font-semibold text-[var(--studio-text)]">5 · 真实感提示词检查</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          真实感靠点名瑕疵，不靠抛光词。勾选要写进提示词的瑕疵，再把提示词粘进来扫一遍：
          beautiful / flawless / cinematic / 8K / studio lighting（美丽/无瑕/电影感/影棚光）
          一出现，画面就变广告。只提示，不自动改写你的词。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {FLAW_ITEMS.map((item) => {
            const checked = state.flawChecks[item.id];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={checked}
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    flawChecks: { ...prev.flawChecks, [item.id]: !prev.flawChecks[item.id] },
                  }))
                }
                className={cx(
                  'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors',
                  checked
                    ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#9D8EF3] text-white'
                    : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
                )}
              >
                {checked ? '✓ ' : ''}{item.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-5 text-[var(--studio-muted)]" role="status">
          {flawCount > 0
            ? `已点名 ${flawCount} 项瑕疵：${FLAW_ITEMS.filter((i) => state.flawChecks[i.id]).map((i) => i.promptHint).join('；')}`
            : '还没点名瑕疵：至少勾两三项写进提示词，别让模型自己磨皮。'}
        </p>
        <label className="mt-3 block min-w-0">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
            待检查的提示词（粘贴进来实时扫描）
          </span>
          <textarea
            className="studio-input w-full px-3 py-2.5 text-sm leading-6"
            rows={3}
            value={state.realismPrompt}
            onChange={(event) => setState((prev) => ({ ...prev, realismPrompt: event.target.value }))}
            placeholder="如：ordinary woman, visible pores, flyaway hairs, phone front camera, flat everyday colours"
            aria-label="待检查的提示词"
          />
        </label>
        {state.realismPrompt.trim() ? (
          polishHits.length > 0 ? (
            <p
              role="alert"
              className="mt-2 rounded-[0.75rem] border border-[#E11D63] px-3.5 py-3 text-sm font-semibold leading-6 text-[#E11D63]"
            >
              命中抛光词：{polishHits.map((hit) => `${hit.label} ×${hit.count}`).join('、')}。
              删掉这些词，换成上面点名的瑕疵，画面才像真人手机拍的。
            </p>
          ) : (
            <p role="status" className="mt-2 text-sm font-semibold leading-6 text-[var(--studio-text)]">
              没命中抛光词，可以用。提示词写短，细节交给母版参考图。
            </p>
          )
        ) : null}
      </section>

      <section aria-label="表演参考槽" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[var(--studio-text)]">6 · 表演参考（只借节奏）</h3>
          <span
            role="status"
            className={cx(
              'rounded-full border border-[var(--studio-border)] px-2.5 py-1 text-xs font-semibold',
              perfStatus.ready
                ? 'bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                : 'text-[var(--studio-muted)]',
            )}
          >
            {perfStatus.ready ? '已就绪' : '未就绪'}
          </span>
        </div>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          附一条 5–15 秒真人对镜头说话的视频，只让模型学节奏、停顿、头脸动作和手持感。
          三项确认勾满才算就绪，未就绪不进生成包。
        </p>
        <label className="mt-3 block min-w-0">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
            表演参考视频文件名
          </span>
          <input
            className="studio-input h-11 w-full text-sm"
            value={state.performance.fileName}
            onChange={(event) =>
              setState((prev) => ({
                ...prev,
                performance: { ...prev.performance, fileName: event.target.value },
              }))
            }
            placeholder="如：表演参考-口播节奏-01.mp4（已静音版）"
            aria-label="表演参考视频文件名"
          />
        </label>
        <div className="mt-3 space-y-2">
          {PERFORMANCE_CHECKS.map((item) => (
            <label
              key={item.id}
              className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3"
            >
              <input
                type="checkbox"
                checked={state.performance[item.id]}
                onChange={(event) =>
                  setState((prev) => ({
                    ...prev,
                    performance: { ...prev.performance, [item.id]: event.target.checked },
                  }))
                }
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--studio-signal)]"
              />
              <span className="min-w-0 text-sm leading-6 text-[var(--studio-text)]">{item.label}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs leading-5 text-[var(--studio-muted)]" role="status">
          {perfStatus.summary}
        </p>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-[var(--studio-text)]">资产六格留痕模板</h4>
            <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
              01 简报 / 02 母版 / 03 首帧 / 04 声音 / 05 片段 / 06 成片，每步记工具、模型、设置、原提示词、成本、质检结论。
            </p>
          </div>
          <CopyButton
            copyKey="asset-log"
            copiedKey={copiedKey}
            onCopy={(key) => handleCopy(key, assetTemplate)}
            label="复制六格模板"
          />
        </div>
        <pre className="mt-2 whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-sans text-[13px] leading-6 text-[var(--studio-muted)]">
          {assetTemplate}
        </pre>
      </section>
    </StudioPanel>
  );
}
