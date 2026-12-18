import { useEffect, useMemo, useState } from 'react';

import { StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  FINAL_QC_ITEMS,
  SCRIPT_DURATIONS,
  UGC_DISCIPLINE_STORAGE_KEY,
  VARIABLE_KINDS,
  outlierMultiple,
  parseUgcDiscipline,
  scriptBudget,
  sortByOutlier,
  toggleVariable,
  type ScriptDurationSec,
  type UgcDisciplineState,
  type VariableKind,
} from '../utils/remakeLogic.ts';

// 生产纪律面板（2026-12-18 RUX 增量）：台词字数预算 + 超常倍数参考榜 +
// 只测一个变量 + 发布前质检三项。全部本地手填、localStorage 刷新保留，
// 不抓取数据、不触发任何生成。

function loadPersistedState(): UgcDisciplineState {
  if (typeof window === 'undefined') return parseUgcDiscipline(null);
  try {
    const raw = window.localStorage.getItem(UGC_DISCIPLINE_STORAGE_KEY);
    return parseUgcDiscipline(raw ? JSON.parse(raw) : null);
  } catch {
    return parseUgcDiscipline(null);
  }
}

export default function ProductionDisciplinePanel() {
  const [state, setState] = useState<UgcDisciplineState>(loadPersistedState);
  const [variableNotice, setVariableNotice] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(UGC_DISCIPLINE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage 不可用时静默跳过。
    }
  }, [state]);

  const budget = useMemo(
    () => scriptBudget(state.scriptText, state.scriptDurationSec),
    [state.scriptText, state.scriptDurationSec],
  );
  const shownRefs = useMemo(
    () => (state.sortByMultiple ? sortByOutlier(state.references) : state.references),
    [state.references, state.sortByMultiple],
  );
  const finalQcDone = FINAL_QC_ITEMS.filter((item) => state.finalQc[item.id]).length;

  const setRef = (id: string, patch: Partial<{ title: string; views: number; usualViews: number }>) =>
    setState((prev) => ({
      ...prev,
      references: prev.references.map((ref) => (ref.id === id ? { ...ref, ...patch } : ref)),
    }));

  const addRef = () =>
    setState((prev) => ({
      ...prev,
      references: [
        ...prev.references,
        { id: `ref-${Date.now()}`, title: '', views: 0, usualViews: 0 },
      ].slice(0, 12),
    }));

  const removeRef = (id: string) =>
    setState((prev) => ({
      ...prev,
      references: prev.references.length > 1 ? prev.references.filter((ref) => ref.id !== id) : prev.references,
    }));

  const handleVariable = (kind: VariableKind) => {
    const result = toggleVariable(state.variables, kind);
    setState((prev) => ({ ...prev, variables: result.selected }));
    setVariableNotice(result.notice);
  };

  return (
    <StudioPanel className="mt-4 space-y-6 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="studio-eyebrow">Production Discipline</p>
        <h2 className="text-base font-bold text-[var(--studio-text)]">
          生产纪律：字数预算 · 超常倍数 · 单变量 · 发布质检
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-[var(--studio-muted)]">
          生成前先算台词、选参考先看倍数、变体一次只改一个、发布前多过三关。
          全部手填存本机，刷新不丢；不抓取平台数据，不触发任何生成。
        </p>
      </div>

      <section aria-label="台词字数预算" className="min-w-0">
        <h3 className="text-sm font-bold text-[var(--studio-text)]">1 · 台词字数预算（先算再生成）</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {SCRIPT_DURATIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              aria-pressed={state.scriptDurationSec === sec}
              onClick={() =>
                setState((prev) => ({ ...prev, scriptDurationSec: sec as ScriptDurationSec }))
              }
              className={cx(
                'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors',
                state.scriptDurationSec === sec
                  ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#9D8EF3] text-white'
                  : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
              )}
            >
              {sec} 秒
            </button>
          ))}
        </div>
        <label className="mt-3 block min-w-0">
          <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
            口播台词（像给朋友发语音条：短句、不用广告腔）
          </span>
          <textarea
            className="studio-input w-full px-3 py-2.5 text-sm leading-6"
            rows={3}
            value={state.scriptText}
            onChange={(event) => setState((prev) => ({ ...prev, scriptText: event.target.value }))}
            placeholder="如：别再一帧一帧抄爆款了，拆一条要我半天。"
            aria-label="口播台词"
          />
        </label>
        <p
          role={budget.overBudget ? 'alert' : 'status'}
          className={cx(
            'mt-2 text-sm font-semibold leading-6',
            budget.overBudget ? 'text-[#E11D63]' : 'text-[var(--studio-text)]',
          )}
        >
          {budget.summary}
        </p>
      </section>

      <section aria-label="超常倍数参考榜" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--studio-text)]">2 · 超常倍数参考榜（选结构不看播放量）</h3>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={state.sortByMultiple}
              onClick={() => setState((prev) => ({ ...prev, sortByMultiple: !prev.sortByMultiple }))}
              className={cx(
                'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors',
                state.sortByMultiple
                  ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#9D8EF3] text-white'
                  : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
              )}
            >
              按超常倍数排序
            </button>
            <button
              type="button"
              onClick={addRef}
              className="studio-button studio-button-secondary min-h-[44px] px-4 text-sm"
            >
              加一条参考
            </button>
          </div>
        </div>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          倍数 = 本条播放 ÷ 作者平时播放。倍数高的结构才值得拆，原始播放高可能只是大号。
          数字手填，只存本机。
        </p>
        <div className="mt-3 space-y-2">
          {shownRefs.map((ref) => {
            const multiple = outlierMultiple(ref);
            return (
              <div
                key={ref.id}
                className="grid min-w-0 gap-2 rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3 sm:grid-cols-[1fr_8rem_8rem_6rem_auto]"
              >
                <input
                  className="studio-input h-11 w-full text-sm"
                  value={ref.title}
                  onChange={(event) => setRef(ref.id, { title: event.target.value })}
                  placeholder="参考视频标题/作者（手填）"
                  aria-label="参考视频标题"
                />
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className="studio-input h-11 w-full text-sm"
                  value={ref.views || ''}
                  onChange={(event) => setRef(ref.id, { views: Number(event.target.value) || 0 })}
                  placeholder="本条播放"
                  aria-label="本条播放"
                />
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className="studio-input h-11 w-full text-sm"
                  value={ref.usualViews || ''}
                  onChange={(event) => setRef(ref.id, { usualViews: Number(event.target.value) || 0 })}
                  placeholder="平时播放"
                  aria-label="作者平时播放"
                />
                <span
                  role="status"
                  className="flex min-h-[44px] items-center justify-center rounded-[0.6rem] bg-[var(--studio-surface-soft)] px-2 text-sm font-bold text-[var(--studio-text)]"
                >
                  {multiple === null ? '待填' : `${multiple} 倍`}
                </span>
                <button
                  type="button"
                  onClick={() => removeRef(ref.id)}
                  className="min-h-[44px] rounded-[0.6rem] border border-[var(--studio-border)] px-3 text-sm font-semibold text-[var(--studio-muted)]"
                  aria-label="删除这条参考"
                >
                  删除
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="只测一个变量" className="min-w-0">
        <h3 className="text-sm font-bold text-[var(--studio-text)]">3 · 只测一个变量</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
          同一演示、同一结尾，只换下面一个变量比数据。选第二项会自动切换并提醒。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {VARIABLE_KINDS.map((item) => {
            const checked = state.variables.includes(item.kind);
            return (
              <button
                key={item.kind}
                type="button"
                aria-pressed={checked}
                onClick={() => handleVariable(item.kind)}
                className={cx(
                  'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors',
                  checked
                    ? 'border-transparent bg-gradient-to-r from-[#7438FF] to-[#E11D63] text-white'
                    : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)]',
                )}
              >
                {checked ? '✓ ' : ''}{item.label}
              </button>
            );
          })}
        </div>
        {variableNotice ? (
          <p role="alert" className="mt-2 text-sm font-semibold leading-6 text-[#E11D63]">
            {variableNotice}
          </p>
        ) : (
          <p role="status" className="mt-2 text-xs leading-5 text-[var(--studio-muted)]">
            {state.variables.length === 1
              ? `本轮只测「${VARIABLE_KINDS.find((i) => i.kind === state.variables[0])?.label}」，其余锁死。`
              : '还没选本轮要测的变量。'}
          </p>
        )}
      </section>

      <section aria-label="发布前质检" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--studio-text)]">4 · 发布前质检（新增三项）</h3>
          <span role="status" className="text-xs font-semibold text-[var(--studio-muted)]">
            {finalQcDone}/{FINAL_QC_ITEMS.length} 已过
            {finalQcDone === FINAL_QC_ITEMS.length ? '，可以进发布包' : '，没过完先别发'}
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {FINAL_QC_ITEMS.map((item) => (
            <label
              key={item.id}
              className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3"
            >
              <input
                type="checkbox"
                checked={state.finalQc[item.id]}
                onChange={(event) =>
                  setState((prev) => ({
                    ...prev,
                    finalQc: { ...prev.finalQc, [item.id]: event.target.checked },
                  }))
                }
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--studio-signal)]"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--studio-text)]">{item.label}</span>
                <span className="mt-0.5 block text-xs leading-5 text-[var(--studio-muted)]">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </section>
    </StudioPanel>
  );
}
