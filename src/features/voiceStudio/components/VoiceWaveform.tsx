// 配音波形时间轴：wavesurfer.js 懒加载（dynamic import），不进主包。
// 句段 regions 按 voicePlan 估算的 start/end 标注（真实时长以导入音频为准，
// 超出真实时长的句段会被裁到音频末尾）。点 region / 分段表只播这一句。
// wavesurfer 加载或解码失败时降级为原生 audio 试听，句段跳转照常可用。
// 永不自动播放（autoplay: false），reduced-motion 下同样如此。

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Pause, Play } from '../../../components/studio/techIconShim.tsx';
import type WaveSurfer from 'wavesurfer.js';
import type RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.js';
import type { Region } from 'wavesurfer.js/dist/plugins/regions.js';

import { cx } from '../../../components/studio/StudioPrimitives.tsx';
import { formatClock, type VoiceSegment } from '../utils/voicePlan.ts';

export type VoiceWaveformHandle = {
  /** 跳到第 index 句并只播这一句（波形还没就绪时会排队，就绪后自动播）。 */
  playSegment: (index: number) => void;
};

type VoiceWaveformProps = {
  /** 导入音频的 object URL（由父组件创建与回收，这里只读不释放）。 */
  url: string;
  segments: VoiceSegment[];
  onDurationChange?: (durationSeconds: number) => void;
  onActiveSegmentChange?: (index: number | null) => void;
};

type Status = 'loading' | 'ready' | 'error';

const RATES = [0.75, 1, 1.25, 1.5] as const;

/** 句段底色：峡湾蓝与信号琥珀低透明交替，正在播的那句加深。 */
function regionColor(index: number, active: boolean): string {
  if (index % 2 === 0) {
    return active ? 'rgba(58, 97, 126, 0.42)' : 'rgba(58, 97, 126, 0.20)';
  }
  return active ? 'rgba(255, 180, 84, 0.30)' : 'rgba(255, 180, 84, 0.12)';
}

function cssVar(element: HTMLElement, name: string, fallback: string): string {
  const value = window.getComputedStyle(element).getPropertyValue(name).trim();
  return value || fallback;
}

const VoiceWaveform = forwardRef<VoiceWaveformHandle, VoiceWaveformProps>(function VoiceWaveform(
  { url, segments, onDurationChange, onActiveSegmentChange },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const waveSurferRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const regionByIndexRef = useRef(new Map<number, Region>());

  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const callbacksRef = useRef({ onDurationChange, onActiveSegmentChange });
  callbacksRef.current = { onDurationChange, onActiveSegmentChange };
  const durationRef = useRef(0);
  const rateRef = useRef(1);
  const statusRef = useRef<Status>('loading');
  const activeIndexRef = useRef<number | null>(null);
  const pendingSegmentRef = useRef<number | null>(null);
  const fallbackStopAtRef = useRef<number | null>(null);
  const lastShownTimeRef = useRef(-1);

  const [status, setStatus] = useState<Status>('loading');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const setStatusBoth = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const applyActiveIndex = useCallback((next: number | null) => {
    if (activeIndexRef.current === next) {
      return;
    }
    const previous = activeIndexRef.current;
    activeIndexRef.current = next;
    setActiveIndex(next);
    callbacksRef.current.onActiveSegmentChange?.(next);
    if (previous !== null) {
      regionByIndexRef.current.get(previous)?.setOptions({ color: regionColor(previous, false) });
    }
    if (next !== null) {
      regionByIndexRef.current.get(next)?.setOptions({ color: regionColor(next, true) });
    }
  }, []);

  const syncTime = useCallback(
    (time: number) => {
      // 界面时钟只显示到 0.1 秒，避免每帧重渲染。
      if (Math.abs(time - lastShownTimeRef.current) >= 0.05) {
        lastShownTimeRef.current = time;
        setCurrentTime(time);
      }
      const list = segmentsRef.current;
      const found = list.findIndex(
        (segment, index) =>
          time >= segment.startSeconds &&
          (time < segment.endSeconds || (index === list.length - 1 && time <= segment.endSeconds)),
      );
      applyActiveIndex(found >= 0 ? found : null);
    },
    [applyActiveIndex],
  );

  const drawRegions = useCallback(() => {
    const plugin = regionsRef.current;
    const total = durationRef.current;
    if (!plugin || total <= 0) {
      return;
    }
    plugin.clearRegions();
    regionByIndexRef.current.clear();
    for (const segment of segmentsRef.current) {
      if (segment.startSeconds >= total) {
        continue;
      }
      const label = document.createElement('span');
      label.textContent = String(segment.index + 1);
      label.style.cssText = [
        'display:inline-block',
        'padding:2px 4px',
        'font-size:10px',
        'line-height:1',
        'font-variant-numeric:tabular-nums',
        'color:var(--studio-muted)',
        'pointer-events:none',
        'user-select:none',
      ].join(';');
      const region = plugin.addRegion({
        id: `voice-segment-${segment.index}`,
        start: segment.startSeconds,
        end: Math.min(segment.endSeconds, total),
        drag: false,
        resize: false,
        avoidOverlapping: false,
        color: regionColor(segment.index, segment.index === activeIndexRef.current),
        content: label,
      });
      regionByIndexRef.current.set(segment.index, region);
    }
  }, []);

  const playSegment = useCallback((index: number) => {
    const segment = segmentsRef.current[index];
    if (!segment) {
      return;
    }
    const total = durationRef.current;
    const start = total > 0 ? Math.min(segment.startSeconds, Math.max(0, total - 0.05)) : segment.startSeconds;
    const end = total > 0 ? Math.min(segment.endSeconds, total) : segment.endSeconds;

    const waveSurfer = waveSurferRef.current;
    if (statusRef.current === 'ready' && waveSurfer) {
      void waveSurfer.play(start, end > start ? end : undefined).catch(() => undefined);
      return;
    }
    const fallback = fallbackAudioRef.current;
    if (statusRef.current === 'error' && fallback) {
      fallbackStopAtRef.current = end > start ? end : null;
      fallback.currentTime = start;
      void fallback.play().catch(() => undefined);
      return;
    }
    // 波形还在加载：先记下，就绪后自动跳播这一句。
    pendingSegmentRef.current = index;
  }, []);

  useImperativeHandle(ref, () => ({ playSegment }), [playSegment]);

  // 文案/语速变了句段时间就变，波形就绪时重画 regions。
  useEffect(() => {
    if (status === 'ready') {
      drawRegions();
    }
  }, [segments, status, drawRegions]);

  useEffect(() => {
    let cancelled = false;
    let waveSurfer: WaveSurfer | null = null;

    setStatusBoth('loading');
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    durationRef.current = 0;
    lastShownTimeRef.current = -1;
    fallbackStopAtRef.current = null;
    applyActiveIndex(null);

    void (async () => {
      try {
        const [{ default: WaveSurferCtor }, { default: RegionsPluginCtor }] = await Promise.all([
          import('wavesurfer.js'),
          import('wavesurfer.js/dist/plugins/regions.js'),
        ]);
        const container = containerRef.current;
        if (cancelled || !container) {
          return;
        }
        const regions = RegionsPluginCtor.create();
        waveSurfer = WaveSurferCtor.create({
          container,
          url,
          height: 72,
          waveColor: cssVar(container, '--studio-fjord', '#3A617E'),
          progressColor: cssVar(container, '--studio-signal', '#FFB454'),
          cursorColor: cssVar(container, '--studio-text', '#EDF3F7'),
          cursorWidth: 2,
          barWidth: 2,
          barGap: 1,
          barRadius: 2,
          normalize: true,
          dragToSeek: true,
          autoplay: false,
          plugins: [regions],
        });
        waveSurferRef.current = waveSurfer;
        regionsRef.current = regions;

        regions.on('region-clicked', (region, event) => {
          event.stopPropagation();
          const index = Number(region.id.replace('voice-segment-', ''));
          if (Number.isInteger(index)) {
            playSegment(index);
          }
        });
        waveSurfer.on('ready', (readyDuration) => {
          if (cancelled) {
            return;
          }
          durationRef.current = readyDuration;
          setDuration(readyDuration);
          callbacksRef.current.onDurationChange?.(readyDuration);
          waveSurfer?.setPlaybackRate(rateRef.current);
          setStatusBoth('ready');
          drawRegions();
          const pending = pendingSegmentRef.current;
          pendingSegmentRef.current = null;
          if (pending !== null) {
            playSegment(pending);
          }
        });
        waveSurfer.on('timeupdate', syncTime);
        waveSurfer.on('seeking', syncTime);
        waveSurfer.on('play', () => setPlaying(true));
        waveSurfer.on('pause', () => setPlaying(false));
        waveSurfer.on('finish', () => {
          setPlaying(false);
          syncTime(durationRef.current);
        });
        waveSurfer.on('error', () => {
          if (cancelled) {
            return;
          }
          // 解码失败：销毁波形，降级原生 audio 试听。
          if (waveSurferRef.current === waveSurfer) {
            waveSurferRef.current = null;
            regionsRef.current = null;
            regionByIndexRef.current.clear();
          }
          try {
            waveSurfer?.destroy();
          } catch {
            // 已销毁则忽略。
          }
          waveSurfer = null;
          setPlaying(false);
          setStatusBoth('error');
        });
      } catch {
        if (!cancelled) {
          setPlaying(false);
          setStatusBoth('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      pendingSegmentRef.current = null;
      if (waveSurferRef.current === waveSurfer) {
        waveSurferRef.current = null;
        regionsRef.current = null;
        regionByIndexRef.current.clear();
      }
      try {
        waveSurfer?.destroy();
      } catch {
        // 已销毁则忽略。
      }
      waveSurfer = null;
    };
  }, [url, applyActiveIndex, drawRegions, playSegment, setStatusBoth, syncTime]);

  const togglePlay = () => {
    const waveSurfer = waveSurferRef.current;
    if (status === 'ready' && waveSurfer) {
      if (waveSurfer.isPlaying()) {
        waveSurfer.pause();
      } else if (durationRef.current > 0 && waveSurfer.getCurrentTime() >= durationRef.current - 0.05) {
        void waveSurfer.play(0).catch(() => undefined);
      } else {
        void waveSurfer.play().catch(() => undefined);
      }
      return;
    }
    const fallback = fallbackAudioRef.current;
    if (status === 'error' && fallback) {
      if (fallback.paused) {
        fallbackStopAtRef.current = null;
        if (durationRef.current > 0 && fallback.currentTime >= durationRef.current - 0.05) {
          fallback.currentTime = 0;
        }
        void fallback.play().catch(() => undefined);
      } else {
        fallback.pause();
      }
    }
  };

  const changeRate = (nextRate: number) => {
    rateRef.current = nextRate;
    setRate(nextRate);
    waveSurferRef.current?.setPlaybackRate(nextRate);
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.playbackRate = nextRate;
    }
  };

  return (
    <div className="min-w-0 space-y-3">
      <div
        className={cx(
          'relative min-w-0 overflow-hidden rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-2',
          status === 'error' && 'hidden',
        )}
      >
        <div ref={containerRef} className="min-h-[72px] w-full min-w-0" aria-label="配音波形时间轴" />
        {status === 'loading' ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[var(--studio-dim)]">
            波形加载中…
          </div>
        ) : null}
      </div>

      {status === 'error' ? (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-[var(--studio-accent-amber-text)]">
            波形加载失败，已切换为普通播放器试听；点分段表里的句子仍可跳转播放。
          </p>
          <audio
            ref={fallbackAudioRef}
            controls
            preload="metadata"
            src={url}
            className="w-full min-w-0"
            onLoadedMetadata={(event) => {
              const audio = event.currentTarget;
              audio.playbackRate = rateRef.current;
              if (Number.isFinite(audio.duration) && audio.duration > 0) {
                durationRef.current = audio.duration;
                setDuration(audio.duration);
                callbacksRef.current.onDurationChange?.(audio.duration);
              }
              const pending = pendingSegmentRef.current;
              pendingSegmentRef.current = null;
              if (pending !== null) {
                playSegment(pending);
              }
            }}
            onTimeUpdate={(event) => {
              const audio = event.currentTarget;
              syncTime(audio.currentTime);
              if (fallbackStopAtRef.current !== null && audio.currentTime >= fallbackStopAtRef.current) {
                fallbackStopAtRef.current = null;
                audio.pause();
              }
            }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          disabled={status === 'loading'}
          aria-label={playing ? '暂停' : '播放'}
          className="studio-button studio-button-secondary min-h-11 min-w-11 shrink-0 px-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? '暂停' : '播放'}
        </button>
        <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--studio-muted)]" aria-live="off">
          {formatClock(currentTime)} / {duration > 0 ? formatClock(duration) : '--:--.-'}
          {activeIndex !== null ? <span className="ml-2 text-[var(--studio-accent-amber-text)]">第 {activeIndex + 1} 句</span> : null}
        </span>
        <div className="ml-auto flex shrink-0 flex-wrap gap-1.5" role="group" aria-label="播放倍速">
          {RATES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeRate(item)}
              aria-pressed={rate === item}
              className={cx(
                'min-h-11 min-w-11 rounded-full border px-2 text-xs font-semibold tabular-nums transition-colors duration-200 ease-out',
                rate === item
                  ? 'border-[var(--studio-accent-amber-border)] bg-[var(--studio-accent-amber-bg)] text-[var(--studio-accent-amber-text)]'
                  : 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)] hover:text-[var(--studio-text)]',
              )}
            >
              {item}x
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] leading-5 text-[var(--studio-dim)]">
        {segments.length > 0
          ? '点波形任意位置跳转；点带句号的彩色句段、或右侧分段表里的句子，只播这一句。句段按估算时间标注，真实时长以音频为准。'
          : '还没有分段：先在左边填文案，波形上会按句标注，点句段就能只播这一句。'}
      </p>
    </div>
  );
});

export default VoiceWaveform;
