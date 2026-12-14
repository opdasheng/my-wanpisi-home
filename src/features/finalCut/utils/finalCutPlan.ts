// 成片台（Final Cut）：纯逻辑 —— 排序 / 掐头去尾校验 / 总时长 / 目标尺寸 / 导出计划。
// 不碰 DOM、不碰 mediabunny，方便单测；真导出在 finalCutExport.ts（浏览器本地重编码）。

export type FinalCutSegmentInput = {
  id?: string;
  name?: string;
  /** 原片时长（秒），来自 video metadata 探测。 */
  durationSeconds: number;
  /** 掐头秒数：从原片第几秒开始用。 */
  trimStartSeconds: number;
  /** 去尾秒数：原片尾部砍掉几秒。 */
  trimEndSeconds: number;
  width?: number;
  height?: number;
};

export type PlannedSegment = FinalCutSegmentInput & {
  index: number;
  /** 在原片里实际使用的区间 [sourceStartSeconds, sourceEndSeconds)。 */
  sourceStartSeconds: number;
  sourceEndSeconds: number;
  /** 这一段在成片里的时长。 */
  effectiveDurationSeconds: number;
  /** 这一段在成片时间轴上的起点（前面所有段有效时长之和）。 */
  startOffsetSeconds: number;
};

export type TargetSize = { width: number; height: number };

export type ExportPlan = {
  errors: string[];
  segments: PlannedSegment[];
  totalDurationSeconds: number;
  targetSize: TargetSize;
};

/** 输出宽度上限：超过 1080 宽等比缩小（竖屏 1080×1920 正好压线不缩）。 */
export const MAX_OUTPUT_WIDTH = 1080;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 把一段移到新位置，返回新数组（不改原数组）；下标非法时原样返回副本。 */
export function moveSegment<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  const next = [...items];
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= next.length ||
    toIndex < 0 ||
    toIndex >= next.length ||
    fromIndex === toIndex
  ) {
    return next;
  }
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/** 上移 / 下移一段（delta = -1 / +1），越界时原样返回副本。 */
export function moveSegmentBy<T>(items: readonly T[], index: number, delta: number): T[] {
  return moveSegment(items, index, index + delta);
}

/**
 * 校验一段的掐头 / 去尾。规则：0 ≤ trim < duration，且掐头+去尾 < duration
 * （至少要剩下一点画面）。返回中文错误列表，空数组 = 合法。
 */
export function validateTrim(
  durationSeconds: number,
  trimStartSeconds: number,
  trimEndSeconds: number,
  label = '这一段',
): string[] {
  const errors: string[] = [];
  if (!isFiniteNumber(durationSeconds) || durationSeconds <= 0) {
    errors.push(`${label}读不到时长，文件可能损坏或浏览器不支持这个格式，请换一段试试。`);
    return errors;
  }
  const checkOne = (value: number, fieldLabel: string) => {
    if (!isFiniteNumber(value)) {
      errors.push(`${label}的${fieldLabel}不是有效数字，请填秒数（比如 0.5）。`);
    } else if (value < 0) {
      errors.push(`${label}的${fieldLabel}不能小于 0 秒。`);
    } else if (value >= durationSeconds) {
      errors.push(
        `${label}的${fieldLabel} ${trimNumber(value)} 秒已经大于等于整段时长 ${trimNumber(durationSeconds)} 秒了。`,
      );
    }
  };
  checkOne(trimStartSeconds, '掐头');
  checkOne(trimEndSeconds, '去尾');
  if (
    errors.length === 0 &&
    trimStartSeconds + trimEndSeconds >= durationSeconds
  ) {
    errors.push(
      `${label}掐头 ${trimNumber(trimStartSeconds)} 秒 + 去尾 ${trimNumber(trimEndSeconds)} 秒，已经把整段 ${trimNumber(durationSeconds)} 秒全剪没了，请留一点画面。`,
    );
  }
  return errors;
}

/** 一段剪完后在成片里的时长；非法输入按 0 算（校验错误由 validateTrim 负责报）。 */
export function segmentEffectiveDuration(segment: FinalCutSegmentInput): number {
  if (
    !isFiniteNumber(segment.durationSeconds) ||
    !isFiniteNumber(segment.trimStartSeconds) ||
    !isFiniteNumber(segment.trimEndSeconds)
  ) {
    return 0;
  }
  return Math.max(
    0,
    segment.durationSeconds - segment.trimStartSeconds - segment.trimEndSeconds,
  );
}

/** 成片总时长（所有段有效时长之和）。 */
export function totalDurationSeconds(segments: readonly FinalCutSegmentInput[]): number {
  return segments.reduce((sum, segment) => sum + segmentEffectiveDuration(segment), 0);
}

function toEven(value: number): number {
  // H.264 要求宽高为偶数：向下取偶（绝不放大、不超宽度上限），最小 2。
  return Math.max(2, Math.floor(value / 2) * 2);
}

/**
 * 目标尺寸：以第一段尺寸为准，宽超过上限（默认 1080）等比缩小，最后宽高偶数化。
 * 输入非法（0 / NaN）返回 {0,0}，由导出计划校验报错。
 */
export function computeTargetSize(
  width: number,
  height: number,
  maxWidth: number = MAX_OUTPUT_WIDTH,
): TargetSize {
  if (!isFiniteNumber(width) || !isFiniteNumber(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const cap = isFiniteNumber(maxWidth) && maxWidth > 0 ? maxWidth : MAX_OUTPUT_WIDTH;
  const scale = width > cap ? cap / width : 1;
  return {
    width: toEven(width * scale),
    height: toEven(height * scale),
  };
}

/**
 * contain 适配矩形：把源画面完整放进目标画布（不裁切、不拉伸），
 * 四周留边由调用方填深海底色（letterbox）。返回 drawImage 用的 x/y/w/h。
 */
export function containRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): { x: number; y: number; width: number; height: number } {
  if (
    !isFiniteNumber(sourceWidth) ||
    !isFiniteNumber(sourceHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0 ||
    targetWidth <= 0 ||
    targetHeight <= 0
  ) {
    return { x: 0, y: 0, width: targetWidth, height: targetHeight };
  }
  const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  return {
    x: (targetWidth - width) / 2,
    y: (targetHeight - height) / 2,
    width,
    height,
  };
}

/** 按像素量估视频码率：约 4 bit/像素（1080p≈8.3Mbps），夹在 1–12 Mbps。 */
export function estimateVideoBitrate(width: number, height: number): number {
  if (!isFiniteNumber(width) || !isFiniteNumber(height) || width <= 0 || height <= 0) {
    return 4_000_000;
  }
  const raw = width * height * 4;
  return Math.round(Math.min(12_000_000, Math.max(1_000_000, raw)));
}

/** 导出计划校验：无段 / trim 非法 / 总时长 0 / 尺寸读不到，返回中文错误列表。 */
export function validateExportPlan(segments: readonly FinalCutSegmentInput[]): string[] {
  if (segments.length === 0) {
    return ['还没有片段：先把视频拖进来，至少放一段才能导出。'];
  }
  const errors: string[] = [];
  segments.forEach((segment, index) => {
    const label = segment.name ? `第 ${index + 1} 段「${segment.name}」` : `第 ${index + 1} 段`;
    errors.push(
      ...validateTrim(segment.durationSeconds, segment.trimStartSeconds, segment.trimEndSeconds, label),
    );
  });
  const first = segments[0];
  if (!isFiniteNumber(first.width) || !isFiniteNumber(first.height) || first.width <= 0 || first.height <= 0) {
    errors.push('第一段读不到画面尺寸，导出尺寸定不下来，请把第一段换成能正常播放的视频。');
  }
  if (errors.length === 0 && totalDurationSeconds(segments) <= 0) {
    errors.push('成片总时长是 0 秒：掐头去尾把画面全剪没了，请留一点。');
  }
  return errors;
}

/** 生成完整导出计划：每段的源区间、成片偏移、总时长、目标尺寸与错误列表。 */
export function buildExportPlan(segments: readonly FinalCutSegmentInput[]): ExportPlan {
  const errors = validateExportPlan(segments);
  let offset = 0;
  const planned: PlannedSegment[] = segments.map((segment, index) => {
    const effective = segmentEffectiveDuration(segment);
    const sourceStart = isFiniteNumber(segment.trimStartSeconds) ? segment.trimStartSeconds : 0;
    const plannedSegment: PlannedSegment = {
      ...segment,
      index,
      sourceStartSeconds: sourceStart,
      sourceEndSeconds: sourceStart + effective,
      effectiveDurationSeconds: effective,
      startOffsetSeconds: offset,
    };
    offset += effective;
    return plannedSegment;
  });
  const first = segments[0];
  return {
    errors,
    segments: planned,
    totalDurationSeconds: offset,
    targetSize: first ? computeTargetSize(first.width ?? 0, first.height ?? 0) : { width: 0, height: 0 },
  };
}

/** 秒 → 「1:23.4」/「0:05」式显示；非法输入显示 0:00。 */
export function formatDuration(seconds: number): string {
  if (!isFiniteNumber(seconds) || seconds <= 0) {
    return '0:00';
  }
  const totalTenths = Math.round(seconds * 10);
  const minutes = Math.floor(totalTenths / 600);
  const restTenths = totalTenths - minutes * 600;
  const wholeSeconds = Math.floor(restTenths / 10);
  const tenths = restTenths - wholeSeconds * 10;
  const secondText = String(wholeSeconds).padStart(2, '0');
  return tenths > 0 ? `${minutes}:${secondText}.${tenths}` : `${minutes}:${secondText}`;
}

/** 数字去掉无意义尾零：2.50 → 2.5，3 → 3。 */
export function trimNumber(value: number): string {
  if (!isFiniteNumber(value)) {
    return '0';
  }
  return String(Math.round(value * 100) / 100);
}

/** 输入框文本 → 秒数：空串按 0，填了非数字返回 NaN（校验会报中文错误）。 */
export function parseTrimInput(text: string): number {
  const trimmed = text.trim();
  if (trimmed === '') {
    return 0;
  }
  return Number(trimmed);
}

/** 音量百分比夹到 0–100 的整数。 */
export function clampVolumePercent(value: number): number {
  if (!isFiniteNumber(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}
