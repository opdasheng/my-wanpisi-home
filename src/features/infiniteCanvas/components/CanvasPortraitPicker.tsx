import { useEffect, useMemo, useState } from 'react';
import { Search, Users } from '../../../components/studio/techIconShim.tsx';
import { StudioSelect } from '../../../components/studio/StudioPrimitives.tsx';
import {
  EMPTY_PUBLIC_PORTRAIT_FILTERS,
  filterPublicPortraits,
  loadPublicPortraitCatalog,
  publicPortraitFilterOptions,
  resolvePublicPortraitImageUrl,
  type PublicPortraitFilters,
  type PublicPortraitItem,
} from '../../../services/portraitLibrary.ts';

const PAGE_SIZE = 30;

type Props = {
  onSelect: (item: PublicPortraitItem, imageUrl: string) => void;
};

export function CanvasPortraitPicker({ onSelect }: Props) {
  const [items, setItems] = useState<PublicPortraitItem[] | null>(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<PublicPortraitFilters>(EMPTY_PUBLIC_PORTRAIT_FILTERS);
  const [page, setPage] = useState(1);
  const [missingImages, setMissingImages] = useState<Set<string>>(new Set());
  const [failedPreviews, setFailedPreviews] = useState<Set<string>>(new Set());

  useEffect(() => {
    let isMounted = true;
    setItems(null);
    setError('');
    loadPublicPortraitCatalog()
      .then((catalog) => {
        if (isMounted) setItems(catalog);
      })
      .catch((loadError: any) => {
        if (isMounted) setError(loadError?.message || '加载人像素材库失败');
      });
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  const filterOptions = useMemo(
    () => publicPortraitFilterOptions(items || []),
    [items],
  );
  const filteredItems = useMemo(
    () => filterPublicPortraits(items || [], filters, query),
    [items, filters, query],
  );
  const visibleItems = filteredItems.slice(0, page * PAGE_SIZE);
  const hasMore = visibleItems.length < filteredItems.length;
  const hasActiveFilters = query.trim() !== ''
    || filters.gender !== 'all'
    || filters.age !== 'all'
    || filters.country !== 'all'
    || filters.occupation !== 'all';

  const handleFilterChange = (key: keyof PublicPortraitFilters, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-[14rem] flex-1 items-center gap-2 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--studio-dim)]" />
          <input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            placeholder="搜索国籍、职业或人像描述"
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--studio-text)] outline-none placeholder:text-[var(--studio-dim)]"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap text-sm font-medium text-[var(--studio-muted)]">性别</span>
          <StudioSelect value={filters.gender} onChange={(event) => handleFilterChange('gender', event.target.value)} className="studio-select min-w-[96px]">
            <option value="all">不限</option>
            <option value="女">女</option>
            <option value="男">男</option>
          </StudioSelect>
        </label>
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap text-sm font-medium text-[var(--studio-muted)]">年龄</span>
          <StudioSelect value={filters.age} onChange={(event) => handleFilterChange('age', event.target.value)} className="studio-select min-w-[120px]">
            <option value="all">不限</option>
            <option value="18-">18岁及以下</option>
            <option value="19-25">19 - 25岁</option>
            <option value="26-35">26 - 35岁</option>
            <option value="36-50">36 - 50岁</option>
            <option value="51+">51岁及以上</option>
          </StudioSelect>
        </label>
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap text-sm font-medium text-[var(--studio-muted)]">国籍</span>
          <StudioSelect value={filters.country} onChange={(event) => handleFilterChange('country', event.target.value)} className="studio-select min-w-[120px]">
            <option value="all">不限</option>
            {filterOptions.countries.map((country) => <option key={country} value={country}>{country}</option>)}
          </StudioSelect>
        </label>
        <label className="flex items-center gap-2">
          <span className="whitespace-nowrap text-sm font-medium text-[var(--studio-muted)]">职业</span>
          <StudioSelect value={filters.occupation} onChange={(event) => handleFilterChange('occupation', event.target.value)} className="studio-select min-w-[140px]">
            <option value="all">不限</option>
            {filterOptions.occupations.map((occupation) => <option key={occupation} value={occupation}>{occupation}</option>)}
          </StudioSelect>
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => { setQuery(''); setFilters(EMPTY_PUBLIC_PORTRAIT_FILTERS); setPage(1); }}
            className="text-sm font-medium text-[var(--studio-accent-cyan-text,var(--studio-muted))] transition-colors hover:text-[var(--studio-text)]"
          >
            重置条件
          </button>
        )}
      </div>

      {items !== null && !error && (
        <p className="mt-3 text-xs text-[var(--studio-dim)]">
          平台公开人像共 {filteredItems.length} 人{hasMore ? `，已显示 ${visibleItems.length} 人` : ''}。点选一张人像即可加入画布，成为可连接的参考节点。
        </p>
      )}

      <div className="mt-4">
        {error ? (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-6 text-center">
            <Users className="h-8 w-8 text-[var(--studio-dim)]" />
            <div className="mt-4 text-sm font-medium text-[var(--studio-text)]">人像素材库加载失败</div>
            <p className="mt-2 text-xs text-[var(--studio-muted)]">{error}，请检查网络后重试。</p>
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="studio-button studio-button-secondary mt-5 px-4 py-2 text-xs">重新加载</button>
          </div>
        ) : items === null ? (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-6 text-center">
            <Users className="h-8 w-8 animate-pulse text-[var(--studio-dim)]" />
            <div className="mt-4 text-sm font-medium text-[var(--studio-text)]">正在加载人像素材库…</div>
            <p className="mt-2 text-xs text-[var(--studio-muted)]">首次打开需要拉取平台公开人像索引，请稍候。</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-6 text-center">
            <Users className="h-8 w-8 text-[var(--studio-dim)]" />
            <div className="mt-4 text-sm font-medium text-[var(--studio-text)]">没有找到匹配的人像</div>
            <p className="mt-2 text-xs text-[var(--studio-muted)]">尝试放宽搜索或筛选条件。</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {visibleItems.map((item) => {
                const sourceUrl = item.AssetGroup?.Content?.Image?.[0]?.URL;
                const resolvedUrl = resolvePublicPortraitImageUrl(sourceUrl);
                const previewFailed = Boolean(resolvedUrl && failedPreviews.has(resolvedUrl));
                const candidateUrl = previewFailed && sourceUrl ? sourceUrl : resolvedUrl;
                const imageUrl = candidateUrl && !missingImages.has(candidateUrl) ? candidateUrl : '';
                const title = item.AssetGroup?.Title || '平台公开人像';
                return (
                  <button
                    key={item.AssetGroup.SID}
                    type="button"
                    disabled={!imageUrl}
                    onClick={() => onSelect(item, imageUrl)}
                    className="group relative block aspect-[3/4] w-full appearance-none overflow-hidden rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-contrast)] text-left transition-colors enabled:hover:border-[var(--studio-accent-cyan-border)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {imageUrl ? (
                      // Absolutely positioned so visibility never depends on
                      // percentage-height resolution inside a <button> (iOS
                      // in-app browsers collapse that to a black card), and no
                      // transform/opacity gate: the image is visible by default.
                      <img
                        src={imageUrl}
                        onError={() => {
                          if (!previewFailed && sourceUrl && sourceUrl !== imageUrl) {
                            setFailedPreviews((previous) => new Set(previous).add(imageUrl));
                          } else {
                            setMissingImages((previous) => new Set(previous).add(imageUrl));
                          }
                        }}
                        alt={title}
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center px-3 text-center text-xs text-[var(--studio-muted)]">人像图暂不可用</div>
                    )}
                    {/* Gradient only over the bottom text zone, never a
                        full-card overlay layer above the image. */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3">
                      <div className="line-clamp-1 text-sm font-bold text-[rgba(255,255,255,0.96)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{title}</div>
                      {item.AssetGroup?.Description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-[rgba(255,255,255,0.85)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">{item.AssetGroup.Description}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            {hasMore && (
              <div className="mt-6 flex justify-center">
                <button type="button" onClick={() => setPage((current) => current + 1)} className="studio-button studio-button-primary px-8 py-2 text-sm">
                  加载更多
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
