import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, FileDown, Music, Search, ShieldCheck, Sparkles, Star } from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import { BGM_CATALOG, BGM_CATEGORIES, type BgmCategory } from '../data/bgmCatalog.ts';
import {
  buildUsageCsv,
  filterTracks,
  formatDuration,
  recommendTracks,
  type DurationFilter,
} from '../utils/bgmLogic.ts';

// 成片台接线: FinalCutWorkspace 的「从 BGM 素材库选」按钮经 App 视图切换跳到本页；
// 本页只做元数据展示与外链，音频由用户在 Pixabay 原页下载后自行上传。

type Marks = Record<string, { favorite?: boolean; downloaded?: boolean }>;

const STORAGE_KEY = 'oneflow-bgm-library-v1';

function loadMarks(): Marks {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Marks) : {};
  } catch {
    return {};
  }
}

const DURATION_OPTIONS: Array<{ value: DurationFilter; label: string }> = [
  { value: 'all', label: '全部时长' },
  { value: 'under60', label: '1分钟内' },
  { value: '60to120', label: '1-2分钟' },
  { value: 'over120', label: '2分钟以上' },
];

export default function BgmLibraryWorkspace({ onBack }: { onBack: () => void }) {
  const [category, setCategory] = useState<BgmCategory | '全部'>('全部');
  const [query, setQuery] = useState('');
  const [duration, setDuration] = useState<DurationFilter>('all');
  const [marks, setMarks] = useState<Marks>(loadMarks);
  const [purpose, setPurpose] = useState<BgmCategory>('带货开场');
  const [hasVoiceover, setHasVoiceover] = useState(false);
  const [isAdOrClient, setIsAdOrClient] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(marks));
    } catch {
      // localStorage 不可用时静默降级，收藏只在本次会话有效。
    }
  }, [marks]);

  const visible = useMemo(
    () => filterTracks(BGM_CATALOG, { category, query, duration }),
    [category, query, duration],
  );
  const recommendations = useMemo(
    () => recommendTracks(BGM_CATALOG, { purpose, hasVoiceover, isAdOrClient }),
    [purpose, hasVoiceover, isAdOrClient],
  );
  const markedCount = BGM_CATALOG.filter((t) => marks[t.id]?.favorite || marks[t.id]?.downloaded).length;

  const toggleMark = (id: string, key: 'favorite' | 'downloaded') =>
    setMarks((prev) => ({ ...prev, [id]: { ...prev[id], [key]: !prev[id]?.[key] } }));

  const exportCsv = () => {
    const csv = buildUsageCsv(BGM_CATALOG, marks);
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'OneFlow-BGM使用记录.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <StudioPage className="studio-page-wide">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="studio-eyebrow">BGM Library</p>
          <h1 className="studio-page-title">BGM 素材库</h1>
          <p className="studio-page-description">
            60 首已核查无 Content ID 盾牌的 Pixabay 曲目，6 类各 10 首。选好后去原页试听下载，再到成片台上传使用。
          </p>
        </div>
        <button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
          <ArrowLeft size={16} /> 返回导演台
        </button>
      </div>

      <StudioPanel tone="soft" className="mt-4 flex items-start gap-3 p-4">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
        <p className="text-sm leading-6 text-[var(--studio-muted)]">
          授权口径：Pixabay 授权可商用（限视频内使用），不可单独分发音频文件；本站不托管、不播放音频，试听与下载均跳转
          Pixabay 原页。无 Content ID 盾牌不等于永不被 claim，发布前请保存下载记录与授权证据。
        </p>
      </StudioPanel>

      <StudioPanel className="mt-4 p-4">
        <div className="flex items-center gap-2">
          <Sparkles size={18} />
          <h2 className="text-base font-bold text-[var(--studio-text)]">帮我选</h2>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {BGM_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPurpose(item)}
              className={cx(
                'min-h-10 rounded-full border px-4 text-sm transition-colors',
                purpose === item
                  ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                  : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
              )}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-sm text-[var(--studio-muted)]">
          <label className="flex min-h-10 items-center gap-2">
            <input type="checkbox" checked={hasVoiceover} onChange={(e) => setHasVoiceover(e.target.checked)} className="h-5 w-5" />
            有口播（优先垫底低能量）
          </label>
          <label className="flex min-h-10 items-center gap-2">
            <input type="checkbox" checked={isAdOrClient} onChange={(e) => setIsAdOrClient(e.target.checked)} className="h-5 w-5" />
            投广告 / 客户发布
          </label>
        </div>
        {isAdOrClient ? (
          <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
            提醒：广告与客户发布前，请再次确认该曲目在 Pixabay 原页的授权范围，并保存授权证据；无盾牌不等于永不被 claim。
          </p>
        ) : null}
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {recommendations.map(({ slot, track, reasons }) => (
            <div key={track.id} className="rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3">
              <div className="text-xs font-bold tracking-[0.2em] text-[var(--studio-dim)]">{slot}</div>
              <div className="mt-1 font-semibold text-[var(--studio-text)]">{track.title}</div>
              <div className="mt-1 text-sm text-[var(--studio-muted)]">
                {track.author} · {formatDuration(track.durationSec)} · {track.category}
              </div>
              <div className="mt-1 text-sm text-[var(--studio-muted)]">{reasons.join('；')}</div>
              <a
                href={track.url}
                target="_blank"
                rel="noreferrer"
                className="studio-button studio-button-secondary mt-3 inline-flex min-h-10 items-center gap-2"
              >
                去 Pixabay 试听/下载 <ExternalLink size={14} />
              </a>
            </div>
          ))}
        </div>
      </StudioPanel>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(['全部', ...BGM_CATEGORIES] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={cx(
              'min-h-10 rounded-full border px-4 text-sm transition-colors',
              category === item
                ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                : 'border-[var(--studio-border)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
            )}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-[0.75rem] border border-[var(--studio-border)] px-3" style={{ minWidth: '12rem' }}>
          <Search size={16} className="shrink-0 text-[var(--studio-dim)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索曲名或作者"
            className="min-h-10 w-full bg-transparent text-sm text-[var(--studio-text)] outline-none"
          />
        </label>
        <select
          value={duration}
          onChange={(e) => setDuration(e.target.value as DurationFilter)}
          className="min-h-11 rounded-[0.75rem] border border-[var(--studio-border)] bg-transparent px-3 text-sm text-[var(--studio-text)]"
          aria-label="时长筛选"
        >
          {DURATION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={exportCsv}
          disabled={markedCount === 0}
          className="studio-button studio-button-secondary inline-flex min-h-11 items-center gap-2 disabled:opacity-40"
        >
          <FileDown size={16} /> 导出使用记录 CSV（{markedCount}）
        </button>
      </div>

      <p className="mt-3 text-sm text-[var(--studio-muted)]">共 {visible.length} 首</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((track) => {
          const mark = marks[track.id] ?? {};
          return (
            <StudioPanel key={track.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold tracking-[0.15em] text-[var(--studio-dim)]">
                  <Music size={14} /> {track.id} · {track.category}
                </div>
                <button
                  type="button"
                  onClick={() => toggleMark(track.id, 'favorite')}
                  aria-label={mark.favorite ? '取消收藏' : '收藏'}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--studio-border)]"
                >
                  <Star size={16} fill={mark.favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="mt-2 font-semibold leading-6 text-[var(--studio-text)]">{track.title}</div>
              <div className="mt-1 text-sm text-[var(--studio-muted)]">
                {track.author} · {formatDuration(track.durationSec)} · 情绪 {track.mood} · 能量 {track.energy}/5
              </div>
              <div className="mt-2 inline-flex w-fit items-center gap-1 rounded-full border border-[var(--studio-border)] px-2 py-1 text-xs text-[var(--studio-muted)]">
                <ShieldCheck size={12} /> 无 Content ID 盾牌 · {track.verifiedAt} 核查
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={track.url}
                  target="_blank"
                  rel="noreferrer"
                  className="studio-button studio-button-secondary inline-flex min-h-10 items-center gap-2"
                >
                  去 Pixabay 试听/下载 <ExternalLink size={14} />
                </a>
                <button
                  type="button"
                  onClick={() => toggleMark(track.id, 'downloaded')}
                  aria-pressed={Boolean(mark.downloaded)}
                  className={cx(
                    'inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm',
                    mark.downloaded
                      ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                      : 'border-[var(--studio-border)] text-[var(--studio-muted)]',
                  )}
                >
                  <Check size={14} /> 已下载
                </button>
              </div>
            </StudioPanel>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <p className="mt-6 text-center text-sm text-[var(--studio-muted)]">没有符合条件的曲目，换个筛选试试。</p>
      ) : null}
    </StudioPage>
  );
}
