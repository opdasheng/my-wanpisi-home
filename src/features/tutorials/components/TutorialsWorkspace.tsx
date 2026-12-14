import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, BookOpen, Clock3, Lightbulb, Pause, Play, Volume2, VolumeX } from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  SHOWCASE_ITEMS,
  TUTORIALS,
  TUTORIAL_CATEGORIES,
  type ShowcaseItem,
  type TutorialCategory,
  type TutorialEntry,
} from '../tutorialData.ts';

type TutorialsWorkspaceProps = {
  onBack: () => void;
};

type TutorialTab = '全部' | TutorialCategory | '作品展示';

const TABS: TutorialTab[] = [...TUTORIAL_CATEGORIES, '作品展示'];

function ShowcaseVideoCard({ item }: { item: ShowcaseItem }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  // 滚动到附近才加载视频，poster 先行，不拖慢首屏。
  useEffect(() => {
    const node = containerRef.current;
    if (!node || shouldLoad) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoad) {
      return;
    }
    video.muted = isMuted;
    void video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
  }, [shouldLoad, isMuted]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) {
      setShouldLoad(true);
      return;
    }
    if (video.paused) {
      void video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div ref={containerRef} className="group relative overflow-hidden rounded-[1.25rem] border border-[var(--studio-border)] bg-black/30">
      <div className="relative aspect-video w-full">
        {shouldLoad ? (
          <video
            ref={videoRef}
            src={item.src}
            poster={item.poster}
            muted={isMuted}
            loop
            playsInline
            preload="metadata"
            aria-label={item.alt}
            className="h-full w-full object-cover"
            onClick={togglePlay}
          />
        ) : (
          <img
            src={item.poster}
            alt={item.alt}
            decoding="async"
            className="h-full w-full object-cover"
            onClick={() => setShouldLoad(true)}
          />
        )}
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? '暂停视频' : '播放视频'}
          className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--studio-border)] bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/75"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isPlaying ? '暂停' : '播放'}
        </button>
        <button
          type="button"
          onClick={() => setIsMuted((prev) => !prev)}
          aria-label={isMuted ? '开启视频声音' : '关闭视频声音'}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--studio-border)] bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/75"
        >
          {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          {isMuted ? '声音关闭' : '声音开启'}
        </button>
      </div>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--studio-text)]">{item.title}</div>
          <div className="mt-0.5 text-[11px] text-[var(--studio-dim)]">{item.sourceLabel}</div>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-muted)]">
          VIDEO
        </span>
      </div>
    </div>
  );
}

function ShowcaseWall() {
  const videoItems = SHOWCASE_ITEMS.filter((item) => item.kind === 'video');
  const imageItems = SHOWCASE_ITEMS.filter((item) => item.kind === 'image');

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-[var(--studio-muted)]">
        这里陈列 OneFlow 站内素材：主视觉视频、人像素材库公开人像与艺术风格预览。后续会替换为更多自有演示作品。
      </p>
      {videoItems.map((item) => (
        <Fragment key={item.id}>
          <ShowcaseVideoCard item={item} />
        </Fragment>
      ))}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {imageItems.map((item, index) => (
          <motion.figure
            key={item.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: index * 0.04, ease: 'easeOut' }}
            className="group overflow-hidden rounded-[1.25rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)]"
          >
            <div className="aspect-[3/4] w-full overflow-hidden">
              <img
                src={item.src}
                alt={item.alt}
                decoding="async"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
              />
            </div>
            <figcaption className="px-3 py-2.5">
              <div className="truncate text-[13px] font-semibold text-[var(--studio-text)]">{item.title}</div>
              <div className="mt-0.5 text-[11px] text-[var(--studio-dim)]">{item.sourceLabel}</div>
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </div>
  );
}

function TutorialDetail({ entry, onBackToList }: { entry: TutorialEntry; onBackToList: () => void }) {
  return (
    <motion.article
      key={entry.id}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: 'easeOut' }}
      className="space-y-5"
    >
      <button type="button" onClick={onBackToList} className="studio-button studio-button-secondary">
        <ArrowLeft className="h-4 w-4" />
        返回教程列表
      </button>

      <div className="overflow-hidden rounded-[1.5rem] border border-[var(--studio-border)]">
        <div className="relative aspect-[21/9] w-full">
          <img src={entry.cover} alt={entry.coverAlt} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/85">
              <span className="rounded-full border border-[var(--studio-border)] bg-black/45 px-2.5 py-1">{entry.category}</span>
              <span className="rounded-full border border-[var(--studio-border)] bg-black/45 px-2.5 py-1">{entry.level}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--studio-border)] bg-black/45 px-2.5 py-1">
                <Clock3 className="h-3 w-3" />
                约 {entry.readingMinutes} 分钟
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white">{entry.title}</h2>
          </div>
        </div>
      </div>

      <p className="text-[15px] leading-7 text-[var(--studio-muted)]">{entry.intro}</p>

      <ol className="space-y-4">
        {entry.steps.map((step, index) => (
          <li key={step.title}>
            <StudioPanel className="flex gap-4 p-5" tone="soft">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cyan-300/25 bg-cyan-400/10 text-sm font-bold text-cyan-100">
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-[var(--studio-text)]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-[var(--studio-muted)]">{step.body}</p>
              </div>
            </StudioPanel>
          </li>
        ))}
      </ol>

      {entry.tips.length > 0 ? (
        <StudioPanel className="p-5" tone="contrast">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
            <Lightbulb className="h-4 w-4 text-[var(--studio-signal)]" />
            实操提示
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--studio-muted)]">
            {entry.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </StudioPanel>
      ) : null}
    </motion.article>
  );
}

export function TutorialsWorkspace({ onBack }: TutorialsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TutorialTab>('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visibleTutorials = useMemo(
    () => (activeTab === '全部' || activeTab === '作品展示'
      ? TUTORIALS
      : TUTORIALS.filter((entry) => entry.category === activeTab)),
    [activeTab],
  );
  const selectedEntry = selectedId ? TUTORIALS.find((entry) => entry.id === selectedId) ?? null : null;

  const handleSelectTab = (tab: TutorialTab) => {
    setActiveTab(tab);
    setSelectedId(null);
  };

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="studio-eyebrow">OneFlow Guide</p>
            <h1 className="studio-page-title">使用教程</h1>
            <p className="studio-page-description">
              OneFlow AI 导演工作台自有教程：从第一次建项目，到无限画布编排、人像选角与视频生成，
              每篇都写清点哪里、填什么、注意什么。先看作品展示找灵感，再按分类学操作。
            </p>
          </div>
          <button type="button" onClick={onBack} className="studio-button studio-button-secondary shrink-0">
            <ArrowLeft className="h-4 w-4" />
            返回工作台
          </button>
        </div>

        <div className="studio-segmented flex-wrap" role="tablist" aria-label="教程分类">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => handleSelectTab(tab)}
              className={cx('studio-segmented-button', activeTab === tab && 'active')}
            >
              {tab}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {selectedEntry ? (
            <motion.div
              key={selectedEntry.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <TutorialDetail entry={selectedEntry} onBackToList={() => setSelectedId(null)} />
            </motion.div>
          ) : activeTab === '作品展示' ? (
            <motion.div
              key="showcase"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              <ShowcaseWall />
            </motion.div>
          ) : (
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="space-y-8"
            >
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleTutorials.map((entry, index) => (
                  <motion.button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: index * 0.04, ease: 'easeOut' }}
                    whileHover={{ y: -3 }}
                    className="group overflow-hidden rounded-[1.25rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-left transition-colors hover:border-cyan-300/25"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden">
                      <img
                        src={entry.cover}
                        alt={entry.coverAlt}
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                      />
                      <span className="absolute left-3 top-3 rounded-full border border-[var(--studio-border)] bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white">
                        {entry.category}
                      </span>
                    </div>
                    <div className="space-y-2 px-4 py-4">
                      <h2 className="text-[15px] font-semibold leading-6 text-[var(--studio-text)]">{entry.title}</h2>
                      <p className="line-clamp-2 text-[13px] leading-5 text-[var(--studio-muted)]">{entry.summary}</p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-[var(--studio-dim)]">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" />
                          {entry.level}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          约 {entry.readingMinutes} 分钟
                        </span>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>

              {activeTab === '全部' ? (
                <section className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-[var(--studio-text)]">作品展示</h2>
                    <p className="mt-1 text-sm text-[var(--studio-muted)]">
                      主视觉视频与站内素材预览，滚动到才加载，不拖慢打开速度。
                    </p>
                  </div>
                  <ShowcaseWall />
                </section>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>

        <section className="mt-10 rounded-[var(--studio-radius-card,16px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-5">
          <p className="flowline-eyebrow">Open Source Credits</p>
          <h2 className="mt-2 text-base font-semibold text-[var(--studio-text)]">开源致谢</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
            OneFlow 基于开源项目 Tapdance 二次开发。成片台本地剪辑使用 mediabunny（MPL-2.0），
            配音波形使用 wavesurfer.js（BSD-3-Clause），制作包 ZIP 使用 fflate（MIT）。
            这些库都在你的浏览器本地运行，感谢开源作者。
          </p>
          <p className="mt-3 text-xs leading-5 text-[var(--studio-dim)]">
            OneFlow 的颜色：水为海、火为光、土为金——深海打底，暮紫过渡，火与金只点在主动作上。
          </p>
        </section>
      </div>
    </StudioPage>
  );
}

export default TutorialsWorkspace;
