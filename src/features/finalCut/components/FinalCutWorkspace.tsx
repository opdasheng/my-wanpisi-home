import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  AudioLines,
  Check,
  CircleAlert,
  Clapperboard,
  Download,
  Film,
  GripVertical,
  ImageDown,
  Loader2,
  Music,
  Scissors,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
  X,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  buildExportPlan,
  clampVolumePercent,
  formatDuration,
  moveSegment,
  moveSegmentBy,
  parseTrimInput,
  segmentEffectiveDuration,
  trimNumber,
  validateTrim,
} from '../utils/finalCutPlan.ts';
import {
  FinalCutExportError,
  exportFinalCutMp4,
  isWebCodecsExportSupported,
  type FinalCutExportSegment,
} from '../utils/finalCutExport.ts';

type FinalCutWorkspaceProps = {
  onBack?: () => void;
  onOpenBgmLibrary?: () => void;
};

type Clip = {
  id: string;
  file: File;
  name: string;
  url: string;
  durationSeconds: number;
  width: number;
  height: number;
  sizeBytes: number;
  /** 输入框原文（秒），parseTrimInput 转数字；空串 = 0。 */
  trimStartText: string;
  trimEndText: string;
};

type ExtraAudio = {
  file: File;
  name: string;
  url: string;
  durationSeconds: number | null;
};

type ExportResult = {
  url: string;
  sizeBytes: number;
  width: number;
  height: number;
  totalDurationSeconds: number;
  hasAudio: boolean;
  warnings: string[];
};

let clipSeq = 0;
function nextClipId(): string {
  clipSeq += 1;
  return `clip-${Date.now()}-${clipSeq}`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 MB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isProbablyVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) {
    return true;
  }
  return /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name);
}

function isProbablyAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) {
    return true;
  }
  return /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name);
}

/** 用 video 元素探测时长/尺寸。webm 等 duration=Infinity 时 seek 到尾部逼出真实时长。 */
function probeVideo(url: string): Promise<{ durationSeconds: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('probe-timeout'));
      }
    }, 15000);
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
    };
    const finish = () => {
      if (settled) {
        return;
      }
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0 || video.videoWidth <= 0) {
        settled = true;
        cleanup();
        reject(new Error('probe-invalid'));
        return;
      }
      settled = true;
      const result = {
        durationSeconds: duration,
        width: video.videoWidth,
        height: video.videoHeight,
      };
      cleanup();
      resolve(result);
    };
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        finish();
      } else {
        // 部分录屏 webm 时长是 Infinity：跳到超大时间点触发 durationchange。
        video.ondurationchange = () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            finish();
          }
        };
        try {
          video.currentTime = Number.MAX_SAFE_INTEGER;
        } catch {
          finish();
        }
      }
    };
    video.onerror = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('probe-error'));
      }
    };
    video.src = url;
  });
}

function probeAudioDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const timer = window.setTimeout(() => resolve(null), 10000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      resolve(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    audio.src = url;
  });
}

function downloadUrl(url: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  downloadUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** 从第一段 trim 起点后 0.5 秒截封面 JPG（video + canvas，本地完成）。 */
async function captureCoverJpeg(clip: Clip): Promise<Blob> {
  const trimStart = parseTrimInput(clip.trimStartText);
  const seekTo = Math.min(
    Math.max(0, Number.isFinite(trimStart) ? trimStart : 0) + 0.5,
    Math.max(0, clip.durationSeconds - 0.05),
  );
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = clip.url;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('cover-timeout')), 15000);
      const done = (fn: () => void) => () => {
        window.clearTimeout(timer);
        fn();
      };
      video.onloadedmetadata = done(() => {
        video.onseeked = done(resolve);
        video.onerror = done(() => reject(new Error('cover-error')));
        try {
          video.currentTime = seekTo;
        } catch {
          reject(new Error('cover-seek'));
        }
      });
      video.onerror = done(() => reject(new Error('cover-error')));
    });
    const sourceWidth = video.videoWidth || clip.width;
    const sourceHeight = video.videoHeight || clip.height;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      throw new Error('cover-no-frame');
    }
    const scale = sourceWidth > 1280 ? 1280 / sourceWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.round(sourceWidth * scale));
    canvas.height = Math.max(2, Math.round(sourceHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('cover-no-canvas');
    }
    ctx.fillStyle = '#0F1F2E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!blob) {
      throw new Error('cover-encode');
    }
    return blob;
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}

export default function FinalCutWorkspace({ onBack, onOpenBgmLibrary }: FinalCutWorkspaceProps) {
  const [clips, setClips] = useState<Clip[]>([]);
  const [extraAudio, setExtraAudio] = useState<ExtraAudio | null>(null);
  const [originalVolumePercent, setOriginalVolumePercent] = useState(100);
  const [extraVolumePercent, setExtraVolumePercent] = useState(80);
  const [notices, setNotices] = useState<string[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProbing, setIsProbing] = useState(false);
  const [draggingClipId, setDraggingClipId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportPhase, setExportPhase] = useState('');
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef<{ cancelled: boolean; cancelOutput: (() => Promise<void>) | null }>({
    cancelled: false,
    cancelOutput: null,
  });

  // objectURL 释放：卸载时回收全部（删除/替换时在各自 handler 里先回收）。
  const urlsRef = useRef<{ clips: Clip[]; extraAudio: ExtraAudio | null; result: ExportResult | null }>({
    clips: [],
    extraAudio: null,
    result: null,
  });
  urlsRef.current = { clips, extraAudio, result: exportResult };
  useEffect(
    () => () => {
      urlsRef.current.clips.forEach((clip) => URL.revokeObjectURL(clip.url));
      if (urlsRef.current.extraAudio) {
        URL.revokeObjectURL(urlsRef.current.extraAudio.url);
      }
      if (urlsRef.current.result) {
        URL.revokeObjectURL(urlsRef.current.result.url);
      }
    },
    [],
  );

  const plan = useMemo(
    () =>
      buildExportPlan(
        clips.map((clip) => ({
          id: clip.id,
          name: clip.name,
          durationSeconds: clip.durationSeconds,
          trimStartSeconds: parseTrimInput(clip.trimStartText),
          trimEndSeconds: parseTrimInput(clip.trimEndText),
          width: clip.width,
          height: clip.height,
        })),
      ),
    [clips],
  );
  const webCodecsSupported = useMemo(() => isWebCodecsExportSupported(), []);
  const canExport = clips.length > 0 && plan.errors.length === 0 && !exporting && !isProbing;

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) {
      return;
    }
    const videoFiles = files.filter(isProbablyVideoFile);
    const rejected = files.filter((file) => !isProbablyVideoFile(file));
    const newNotices: string[] = rejected.map(
      (file) => `「${file.name}」不是视频文件，已跳过。片段请放 MP4 / MOV / WebM 视频。`,
    );
    setIsProbing(true);
    try {
      for (const file of videoFiles) {
        const url = URL.createObjectURL(file);
        try {
          const meta = await probeVideo(url);
          setClips((prev) => [
            ...prev,
            {
              id: nextClipId(),
              file,
              name: file.name,
              url,
              durationSeconds: meta.durationSeconds,
              width: meta.width,
              height: meta.height,
              sizeBytes: file.size,
              trimStartText: '0',
              trimEndText: '0',
            },
          ]);
        } catch {
          URL.revokeObjectURL(url);
          newNotices.push(
            `「${file.name}」读不出来，已跳过：文件可能损坏，或浏览器不支持它的编码（常见于 HEVC/MKV）。请先转成 MP4（H.264）再拖进来。`,
          );
        }
      }
    } finally {
      setIsProbing(false);
      if (newNotices.length > 0) {
        setNotices((prev) => [...newNotices, ...prev].slice(0, 6));
      }
    }
  };

  const removeClip = (id: string) => {
    setClips((prev) => {
      const target = prev.find((clip) => clip.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((clip) => clip.id !== id);
    });
  };

  const updateClip = (id: string, patch: Partial<Clip>) => {
    setClips((prev) => prev.map((clip) => (clip.id === id ? { ...clip, ...patch } : clip)));
  };

  const handleExtraAudioFile = async (file: File | null) => {
    if (!file) {
      return;
    }
    if (!isProbablyAudioFile(file)) {
      setNotices((prev) =>
        [`「${file.name}」不是音频文件。配音/BGM 请放 MP3 / WAV / M4A。`, ...prev].slice(0, 6),
      );
      return;
    }
    const url = URL.createObjectURL(file);
    const durationSeconds = await probeAudioDuration(url);
    setExtraAudio((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev.url);
      }
      return { file, name: file.name, url, durationSeconds };
    });
  };

  const removeExtraAudio = () => {
    setExtraAudio((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  };

  const handleExport = async () => {
    if (!canExport) {
      return;
    }
    const snapshot: FinalCutExportSegment[] = clips.map((clip) => ({
      file: clip.file,
      name: clip.name,
      durationSeconds: clip.durationSeconds,
      trimStartSeconds: parseTrimInput(clip.trimStartText),
      trimEndSeconds: parseTrimInput(clip.trimEndText),
      width: clip.width,
      height: clip.height,
    }));
    cancelRef.current = { cancelled: false, cancelOutput: null };
    setExporting(true);
    setExportError(null);
    setExportProgress(0);
    setExportPhase('准备导出…');
    setExportResult((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
    try {
      const result = await exportFinalCutMp4(snapshot, {
        originalVolume: clampVolumePercent(originalVolumePercent) / 100,
        extraAudioFile: extraAudio?.file ?? null,
        extraAudioVolume: clampVolumePercent(extraVolumePercent) / 100,
        isCancelled: () => cancelRef.current.cancelled,
        onOutputReady: (cancelOutput) => {
          cancelRef.current.cancelOutput = cancelOutput;
          if (cancelRef.current.cancelled) {
            void cancelOutput();
          }
        },
        onPhase: setExportPhase,
        onProgress: (ratio) => setExportProgress(Math.min(1, Math.max(0, ratio))),
      });
      setExportResult({
        url: URL.createObjectURL(result.blob),
        sizeBytes: result.blob.size,
        width: result.width,
        height: result.height,
        totalDurationSeconds: result.totalDurationSeconds,
        hasAudio: result.hasAudio,
        warnings: result.warnings,
      });
      setExportPhase('导出完成');
      setExportProgress(1);
    } catch (error) {
      if (error instanceof FinalCutExportError) {
        setExportError(error.message);
      } else {
        setExportError(
          `导出失败：${error instanceof Error ? error.message : '未知错误'}。请刷新页面后重试，长片建议分段导出。`,
        );
      }
      setExportPhase('');
    } finally {
      setExporting(false);
    }
  };

  const handleCancelExport = () => {
    cancelRef.current.cancelled = true;
    setExportPhase('正在取消…');
    if (cancelRef.current.cancelOutput) {
      void cancelRef.current.cancelOutput();
    }
  };

  const handleCaptureCover = async () => {
    const first = clips[0];
    if (!first || coverBusy) {
      return;
    }
    setCoverBusy(true);
    setCoverError(null);
    try {
      const blob = await captureCoverJpeg(first);
      downloadBlob(blob, 'OneFlow封面.jpg');
    } catch {
      setCoverError('封面截取失败：第一段画面读不出来。请确认第一段能正常播放，或换一段放第一位再截。');
    } finally {
      setCoverBusy(false);
    }
  };

  const progressPercent = Math.round(exportProgress * 100);

  return (
    <StudioPage className="studio-page-wide">
      <div className="min-w-0 space-y-6">
        {/* 页头 */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <p className="flowline-eyebrow">FINAL CUT · 成片台</p>
            <h1 className="studio-page-title">片段进来，成片出去。</h1>
            <p className="studio-page-description">
              把几段视频拖进来，排好顺序、掐头去尾、铺上配音或 BGM，一键合并导出 MP4。
              全程在你自己的浏览器里本地处理，不上传服务器；导出是重编码（H.264 + AAC），
              长片耗时与片长、分辨率和设备性能相关，导出时请保持页面在前台。
            </p>
          </div>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="studio-button studio-button-secondary min-h-11 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              返回导演台
            </button>
          ) : null}
        </div>

        <StudioPanel className="p-4" tone="soft">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-signal)]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <p className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
              <span className="font-semibold text-[var(--studio-text)]">本地剪辑，不上传。</span>
              片段只在当前页面里解码、混音、编码，关掉页面即释放。输出尺寸以第一段为准（宽上限
              1080、等比缩小），不同尺寸的段会完整放进画面、四周留深海底色，不裁切不拉伸。
              {!webCodecsSupported ? (
                <span className="mt-1 block font-semibold text-[var(--studio-signal)]">
                  注意：当前浏览器不支持 WebCodecs 本地编码，可以先排片段、截封面；导出 MP4 请换新版
                  Chrome / Edge 打开本页。
                </span>
              ) : null}
            </p>
          </div>
        </StudioPanel>

        {notices.length > 0 ? (
          <StudioPanel className="space-y-2 p-4" tone="soft">
            {notices.map((notice, index) => (
              <div key={`${notice}-${index}`} className="flex items-start gap-2 text-sm leading-6 text-[var(--studio-muted)]">
                <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-[var(--studio-signal)]" />
                <span className="min-w-0 break-words">{notice}</span>
                <button
                  type="button"
                  aria-label="关闭提示"
                  onClick={() => setNotices((prev) => prev.filter((_, i) => i !== index))}
                  className="ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--studio-dim)] hover:text-[var(--studio-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </StudioPanel>
        ) : null}

        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* 左：片段区 */}
          <div className="min-w-0 space-y-6">
            <StudioPanel className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">
                    片段{clips.length > 0 ? `（${clips.length} 段）` : ''}
                  </h2>
                </div>
                {clips.length > 0 ? (
                  <span className="text-xs text-[var(--studio-dim)]">
                    成片总时长{' '}
                    <span className="font-mono text-sm font-semibold text-[var(--studio-text)]">
                      {formatDuration(plan.totalDurationSeconds)}
                    </span>
                    （{trimNumber(plan.totalDurationSeconds)} 秒）
                  </span>
                ) : null}
              </div>

              <input
                ref={videoInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.m4v,.webm,.mkv"
                multiple
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) {
                    void addFiles(event.target.files);
                  }
                  event.target.value = '';
                }}
              />
              <div
                role="button"
                tabIndex={0}
                aria-label="添加视频片段：点击选择或拖拽文件到这里"
                onClick={() => !exporting && videoInputRef.current?.click()}
                onKeyDown={(event) => {
                  if ((event.key === 'Enter' || event.key === ' ') && !exporting) {
                    event.preventDefault();
                    videoInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragOver(false);
                  if (!exporting) {
                    void addFiles(event.dataTransfer.files);
                  }
                }}
                className={cx(
                  'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--studio-radius-card,16px)] border border-dashed px-4 py-6 text-center transition-colors duration-200',
                  isDragOver
                    ? 'border-[var(--studio-signal)] bg-[color-mix(in_srgb,var(--studio-signal)_10%,transparent)]'
                    : 'border-[var(--studio-border-strong)] bg-[var(--studio-surface-soft)] hover:border-[var(--studio-mist)]',
                  exporting && 'pointer-events-none opacity-50',
                )}
              >
                {isProbing ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[var(--studio-signal)]" />
                ) : (
                  <Upload className="h-6 w-6 text-[var(--studio-signal)]" />
                )}
                <span className="text-sm font-semibold text-[var(--studio-text)]">
                  {isProbing ? '正在读取片段信息…' : '拖入视频片段，或点这里选择（可多选）'}
                </span>
                <span className="text-xs leading-5 text-[var(--studio-dim)]">
                  MP4 / MOV / WebM 都行，H.264 编码最稳。文件只在本页处理，不上传。
                </span>
              </div>

              {clips.length === 0 ? (
                <div className="space-y-3 rounded-[var(--studio-radius-card,16px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
                    <Clapperboard className="h-4 w-4 text-[var(--studio-signal)]" />
                    四步出成片
                  </div>
                  <ol className="grid gap-2 text-sm leading-6 text-[var(--studio-muted)] sm:grid-cols-2">
                    <li>1. 拖入几段视频（生成好的镜头、实拍片段都行）</li>
                    <li>2. 用上/下按钮或拖拽排序，每段填掐头、去尾秒数</li>
                    <li>3. 需要的话加一条配音 / BGM，调好两个音量</li>
                    <li>4. 点「合并导出 MP4」，在页面里等它编码完下载</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  {clips.map((clip, index) => {
                    const trimStart = parseTrimInput(clip.trimStartText);
                    const trimEnd = parseTrimInput(clip.trimEndText);
                    const trimErrors = validateTrim(
                      clip.durationSeconds,
                      trimStart,
                      trimEnd,
                      '这一段',
                    );
                    const effective = segmentEffectiveDuration({
                      durationSeconds: clip.durationSeconds,
                      trimStartSeconds: trimStart,
                      trimEndSeconds: trimEnd,
                    });
                    return (
                      <motion.div
                        key={clip.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        draggable={draggingClipId === clip.id && !exporting}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', clip.id);
                        }}
                        onDragOver={(event) => {
                          if (draggingClipId && draggingClipId !== clip.id) {
                            event.preventDefault();
                            setDropTargetId(clip.id);
                          }
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const draggedId =
                            draggingClipId || event.dataTransfer.getData('text/plain');
                          const fromIndex = clips.findIndex((item) => item.id === draggedId);
                          if (fromIndex >= 0 && fromIndex !== index) {
                            setClips((prev) => moveSegment(prev, fromIndex, index));
                          }
                          setDraggingClipId(null);
                          setDropTargetId(null);
                        }}
                        onDragEnd={() => {
                          setDraggingClipId(null);
                          setDropTargetId(null);
                        }}
                        className={cx(
                          'min-w-0 rounded-[var(--studio-radius-card,16px)] border bg-[var(--studio-surface-soft)] p-3.5 transition-colors duration-200',
                          dropTargetId === clip.id
                            ? 'border-[var(--studio-signal)]'
                            : 'border-[var(--studio-border)]',
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--studio-signal)] text-xs font-bold text-[var(--studio-signal-ink)]">
                            {index + 1}
                          </span>
                          <video
                            src={clip.url}
                            preload="metadata"
                            muted
                            playsInline
                            className="aspect-video w-24 shrink-0 rounded-[var(--studio-radius-control,10px)] bg-[#0F1F2E] object-cover sm:w-32"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="break-all text-sm font-semibold leading-5 text-[var(--studio-text)]">
                              {clip.name}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--studio-dim)]">
                              <span>
                                时长{' '}
                                <span className="font-mono text-[var(--studio-muted)]">
                                  {formatDuration(clip.durationSeconds)}
                                </span>
                                （{trimNumber(clip.durationSeconds)} 秒）
                              </span>
                              <span className="font-mono">
                                {clip.width}×{clip.height}
                              </span>
                              <span>{formatBytes(clip.sizeBytes)}</span>
                              <span>
                                剪后{' '}
                                <span className="font-mono font-semibold text-[var(--studio-signal)]">
                                  {formatDuration(effective)}
                                </span>
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              aria-label={`第 ${index + 1} 段上移`}
                              disabled={exporting || index === 0}
                              onClick={() => setClips((prev) => moveSegmentBy(prev, index, -1))}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--studio-border)] text-[var(--studio-muted)] transition-colors hover:text-[var(--studio-text)] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`第 ${index + 1} 段下移`}
                              disabled={exporting || index === clips.length - 1}
                              onClick={() => setClips((prev) => moveSegmentBy(prev, index, 1))}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--studio-border)] text-[var(--studio-muted)] transition-colors hover:text-[var(--studio-text)] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex min-w-0 flex-wrap items-end gap-3">
                          <span
                            role="button"
                            aria-label={`拖拽调整第 ${index + 1} 段顺序（电脑端）`}
                            title="按住拖拽排序（电脑端）；手机请用上/下按钮"
                            onPointerDown={() => !exporting && setDraggingClipId(clip.id)}
                            onPointerUp={() => {
                              if (draggingClipId === clip.id) {
                                window.setTimeout(() => setDraggingClipId(null), 0);
                              }
                            }}
                            className="inline-flex h-11 w-10 shrink-0 cursor-grab items-center justify-center rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] text-[var(--studio-dim)] active:cursor-grabbing"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <label className="min-w-28 flex-1">
                            <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[var(--studio-muted)]">
                              <Scissors className="h-3.5 w-3.5" />
                              掐头（秒）
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step={0.1}
                              disabled={exporting}
                              value={clip.trimStartText}
                              onChange={(event) =>
                                updateClip(clip.id, { trimStartText: event.target.value })
                              }
                              className="studio-input h-11 w-full font-mono text-sm"
                              aria-label={`第 ${index + 1} 段掐头秒数`}
                            />
                          </label>
                          <label className="min-w-28 flex-1">
                            <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-[var(--studio-muted)]">
                              <Scissors className="h-3.5 w-3.5" />
                              去尾（秒）
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step={0.1}
                              disabled={exporting}
                              value={clip.trimEndText}
                              onChange={(event) =>
                                updateClip(clip.id, { trimEndText: event.target.value })
                              }
                              className="studio-input h-11 w-full font-mono text-sm"
                              aria-label={`第 ${index + 1} 段去尾秒数`}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={exporting}
                            onClick={() => removeClip(clip.id)}
                            className="studio-button studio-button-secondary min-h-11 shrink-0 px-3 text-xs disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            删除
                          </button>
                        </div>
                        {trimErrors.length > 0 ? (
                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-[var(--studio-signal)]">
                            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span className="min-w-0">{trimErrors.join(' ')}</span>
                          </p>
                        ) : (
                          <p className="mt-2 text-xs leading-5 text-[var(--studio-dim)]">
                            用原片 {trimNumber(trimStart)}s →{' '}
                            {trimNumber(clip.durationSeconds - trimEnd)}s，共{' '}
                            {trimNumber(effective)} 秒进成片。
                          </p>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </StudioPanel>
          </div>

          {/* 右：声音 + 导出 */}
          <div className="min-w-0 space-y-6 lg:sticky lg:top-4">
            <StudioPanel className="space-y-5 p-5">
              <div className="flex items-center gap-2">
                <AudioLines className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">声音</h2>
              </div>

              <label className="block">
                <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--studio-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5" />
                    原片音量
                  </span>
                  <span className="font-mono text-[var(--studio-text)]">
                    {clampVolumePercent(originalVolumePercent)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={exporting}
                  value={originalVolumePercent}
                  onChange={(event) =>
                    setOriginalVolumePercent(clampVolumePercent(Number(event.target.value)))
                  }
                  className="h-11 w-full accent-[var(--studio-signal)]"
                  aria-label="原片音量"
                />
                <span className="text-xs leading-5 text-[var(--studio-dim)]">
                  拉到 0% 就不要原声（配音台配好的声音从下面加）。
                </span>
              </label>

              <div className="space-y-3 border-t border-[var(--studio-border)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--studio-muted)]">
                    <Music className="h-3.5 w-3.5" />
                    配音 / BGM 音轨（可选一条）
                  </span>
                  {extraAudio ? (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={removeExtraAudio}
                      className="studio-button studio-button-secondary min-h-10 px-3 py-1 text-xs disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      移除音轨
                    </button>
                  ) : null}
                </div>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
                  className="hidden"
                  onChange={(event) => {
                    void handleExtraAudioFile(event.target.files?.[0] ?? null);
                    event.target.value = '';
                  }}
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => audioInputRef.current?.click()}
                    className="studio-button studio-button-secondary min-h-11 flex-1 justify-center disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    {extraAudio ? '换一条音轨' : '选择配音 / BGM 文件（MP3 / WAV）'}
                  </button>
                  {onOpenBgmLibrary ? (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={onOpenBgmLibrary}
                      className="studio-button studio-button-secondary min-h-11 flex-1 justify-center disabled:opacity-50"
                    >
                      <Music className="h-4 w-4" />
                      从 BGM 素材库选（60 首无盾牌）
                    </button>
                  ) : null}
                </div>
                <p className="text-xs leading-5 text-[var(--studio-dim)]">
                  素材库选好后去 Pixabay 原页下载，再回这里上传铺轨。
                </p>
                {extraAudio ? (
                  <div className="min-w-0 space-y-2 rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--studio-muted)]">
                      <span className="min-w-0 break-all font-semibold text-[var(--studio-text)]">
                        {extraAudio.name}
                      </span>
                      <span className="shrink-0">
                        {extraAudio.durationSeconds !== null
                          ? `时长 ${formatDuration(extraAudio.durationSeconds)}`
                          : '时长读取中…'}
                      </span>
                    </div>
                    <audio controls src={extraAudio.url} className="w-full" />
                    <p className="text-xs leading-5 text-[var(--studio-dim)]">
                      从成片 0 秒开始铺，比成片长会自动截断；比成片短，后面就只有原声。
                    </p>
                  </div>
                ) : null}
                <label className="block">
                  <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--studio-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5" />
                      配音 / BGM 音量
                    </span>
                    <span className="font-mono text-[var(--studio-text)]">
                      {clampVolumePercent(extraVolumePercent)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    disabled={exporting || !extraAudio}
                    value={extraVolumePercent}
                    onChange={(event) =>
                      setExtraVolumePercent(clampVolumePercent(Number(event.target.value)))
                    }
                    className="h-11 w-full accent-[var(--studio-signal)] disabled:opacity-40"
                    aria-label="配音或 BGM 音量"
                  />
                  <span className="text-xs leading-5 text-[var(--studio-dim)]">
                    铺 BGM 时建议把原片音量拉低（比如 20%），人声才压得住音乐。
                  </span>
                </label>
              </div>
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <Clapperboard className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">导出成片</h2>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: '段数', value: `${clips.length} 段` },
                  { label: '总时长', value: formatDuration(plan.totalDurationSeconds) },
                  {
                    label: '输出尺寸',
                    value:
                      plan.targetSize.width > 0
                        ? `${plan.targetSize.width}×${plan.targetSize.height}`
                        : '—',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="min-w-0 rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-3"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--studio-dim)]">
                      {stat.label}
                    </div>
                    <div className="mt-1 truncate font-mono text-base font-semibold text-[var(--studio-text)]">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {clips.length > 0 && plan.errors.length > 0 ? (
                <div className="space-y-1.5 rounded-[var(--studio-radius-control,10px)] border border-[color-mix(in_srgb,var(--studio-signal)_35%,transparent)] bg-[color-mix(in_srgb,var(--studio-signal)_8%,transparent)] p-3.5">
                  {plan.errors.map((error) => (
                    <p key={error} className="flex items-start gap-1.5 text-xs leading-5 text-[var(--studio-muted)]">
                      <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--studio-signal)]" />
                      <span className="min-w-0 break-words">{error}</span>
                    </p>
                  ))}
                </div>
              ) : null}

              {exporting || exportPhase ? (
                <div className="space-y-2" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--studio-muted)]">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      {exporting ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--studio-signal)]" />
                      ) : (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--studio-signal)]" />
                      )}
                      <span className="min-w-0">{exportPhase}</span>
                    </span>
                    <span className="font-mono font-semibold text-[var(--studio-text)]">
                      {progressPercent}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent}
                    aria-label="导出进度"
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--studio-surface-soft)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--studio-signal)] transition-[width] duration-300 ease-out"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs leading-5 text-[var(--studio-dim)]">
                    进度按已编码画面时长算。重编码吃性能：长片可能要等几分钟，保持页面在前台、别锁屏。
                  </p>
                </div>
              ) : null}

              {exportError ? (
                <p className="flex items-start gap-1.5 whitespace-pre-line rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3.5 text-sm leading-6 text-[var(--studio-muted)]">
                  <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-[var(--studio-signal)]" />
                  <span className="min-w-0 break-words">{exportError}</span>
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                {exporting ? (
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="studio-button studio-button-secondary min-h-11 flex-1 justify-center"
                  >
                    <X className="h-4 w-4" />
                    取消导出
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canExport}
                    onClick={() => void handleExport()}
                    className="studio-button studio-button-primary min-h-11 flex-1 justify-center disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    合并导出 MP4
                  </button>
                )}
                <button
                  type="button"
                  disabled={clips.length === 0 || coverBusy || exporting}
                  onClick={() => void handleCaptureCover()}
                  className="studio-button studio-button-secondary min-h-11 flex-1 justify-center disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {coverBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImageDown className="h-4 w-4" />
                  )}
                  截取封面图 JPG
                </button>
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                封面取第一段掐头后 0.5 秒的画面。想换封面，把想要的那段排到第一位再截。
              </p>
              {coverError ? (
                <p className="flex items-start gap-1.5 text-xs leading-5 text-[var(--studio-signal)]">
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0">{coverError}</span>
                </p>
              ) : null}

              {exportResult ? (
                <div className="min-w-0 space-y-3 border-t border-[var(--studio-border)] pt-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
                    <Check className="h-4 w-4 text-[var(--studio-signal)]" />
                    成片好了，先看一眼再下载
                  </div>
                  <video
                    controls
                    playsInline
                    src={exportResult.url}
                    className="aspect-video w-full rounded-[var(--studio-radius-card,16px)] bg-[#0F1F2E] object-contain"
                  />
                  <p className="text-xs leading-5 text-[var(--studio-dim)]">
                    {exportResult.width}×{exportResult.height} · 时长{' '}
                    {formatDuration(exportResult.totalDurationSeconds)} ·{' '}
                    {formatBytes(exportResult.sizeBytes)} ·{' '}
                    {exportResult.hasAudio ? '带声音（AAC）' : '无声音'} · H.264 MP4
                  </p>
                  {exportResult.warnings.length > 0 ? (
                    <div className="space-y-1.5">
                      {exportResult.warnings.map((warning) => (
                        <p
                          key={warning}
                          className="flex items-start gap-1.5 text-xs leading-5 text-[var(--studio-muted)]"
                        >
                          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--studio-signal)]" />
                          <span className="min-w-0 break-words">{warning}</span>
                        </p>
                      ))}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      downloadUrl(
                        exportResult.url,
                        `OneFlow成片-${new Date().toISOString().slice(0, 10)}.mp4`,
                      )
                    }
                    className="studio-button studio-button-primary min-h-11 w-full justify-center"
                  >
                    <Download className="h-4 w-4" />
                    下载成片 MP4（{formatBytes(exportResult.sizeBytes)}）
                  </button>
                </div>
              ) : null}
            </StudioPanel>
          </div>
        </div>
      </div>
    </StudioPage>
  );
}
