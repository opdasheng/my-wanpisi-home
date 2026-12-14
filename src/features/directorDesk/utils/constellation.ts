// V10 流水线星图纯逻辑：节点布局 / 光粒子路径 / 指针倾斜 / 性能降级。
// 全部可单测真数据；组件只负责把这些数字画出来。

export type ConstellationPoint = { x: number; y: number };

export const CONSTELLATION_VIEWBOX = { width: 1000, height: 380 } as const;

/** 六阶段色域：克制高级的多色跳跃，每阶段一个饱和但不糖果的色。 */
export const STAGE_HUES: Array<[string, string]> = [
  ['#7C3AED', '#2563EB'], // 意图 紫→蓝
  ['#DB2777', '#9333EA'], // 选角 玫红→紫
  ['#EA580C', '#DB2777'], // 画面 橙→玫红
  ['#0891B2', '#7C3AED'], // 声音 青→紫
  ['#DC2626', '#EA580C'], // 成片 红→橙
  ['#059669', '#0891B2'], // 发布 翠→青
];

/**
 * 星图节点布局：一条有起伏的弧线（正弦），节点在弧上等距分布，
 * 两端留白给光晕。count 个节点返回 count 个坐标（viewBox 空间）。
 */
export function constellationNodes(count: number): ConstellationPoint[] {
  const { width, height } = CONSTELLATION_VIEWBOX;
  if (count <= 0) return [];
  if (count === 1) return [{ x: width / 2, y: height / 2 }];
  const marginX = width * 0.09;
  const usable = width - marginX * 2;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return {
      x: marginX + usable * t,
      // 弧线：中段抬高，两端回落，再叠一个小波浪让连线有呼吸感
      y: height * 0.52 - Math.sin(t * Math.PI) * height * 0.2 + Math.sin(t * Math.PI * 3) * height * 0.035,
    };
  });
}

/** 节点间平滑曲线路径（Catmull-Rom → 三次贝塞尔），光粒子沿它流动。 */
export function constellationPath(points: ConstellationPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** 三次贝塞尔上 t 处的点（粒子定位用）。 */
export function cubicPoint(
  p0: ConstellationPoint,
  c1: ConstellationPoint,
  c2: ConstellationPoint,
  p1: ConstellationPoint,
  t: number,
): ConstellationPoint {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/**
 * 沿星图整条曲线采样：progress 0..1 映射到具体坐标。
 * 与 constellationPath 同一套 Catmull-Rom 控制点，保证粒子贴在连线上。
 */
export function pointAlongConstellation(
  points: ConstellationPoint[],
  progress: number,
): ConstellationPoint {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];
  const clamped = Math.min(1, Math.max(0, progress));
  const segments = points.length - 1;
  const scaled = clamped * segments;
  const i = Math.min(segments - 1, Math.floor(scaled));
  const t = scaled - i;
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  return cubicPoint(
    p1,
    { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
    { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
    p2,
    t,
  );
}

/** 线性插值平滑（指针光晕跟随用），factor 越小越拖尾。 */
export function lerp(current: number, target: number, factor: number): number {
  return current + (target - current) * Math.min(1, Math.max(0, factor));
}

/**
 * 卡片 3D 倾斜：指针在卡内相对位置 (-0.5..0.5) → rotateX/rotateY 度数。
 * 指针在右上角时卡片向右上倾（rotateY 正、rotateX 正），幅度封顶 maxDeg。
 */
export function tiltFromPointer(
  relX: number,
  relY: number,
  maxDeg = 7,
): { rotateX: number; rotateY: number } {
  const clamp = (v: number) => Math.min(0.5, Math.max(-0.5, v));
  return {
    rotateX: -clamp(relY) * 2 * maxDeg + 0,
    rotateY: clamp(relX) * 2 * maxDeg,
  };
}

/**
 * 粒子数量自适应：窄屏/低核/省流/减少动效时降级，手机不卡。
 * reducedMotion 直接 0（静态星图，连线仍在）。
 */
export function adaptiveParticleCount(input: {
  viewportWidth: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
  reducedMotion?: boolean;
}): number {
  if (input.reducedMotion || input.saveData) return 0;
  const cores = input.hardwareConcurrency ?? 4;
  if (input.viewportWidth < 480 || cores <= 2) return 6;
  if (input.viewportWidth < 900 || cores <= 4) return 12;
  return 22;
}

/** 当前阶段下标：第一个未完成（ready/empty）阶段；全 done 返回最后一个。 */
export function currentStageIndex(statuses: Array<'empty' | 'ready' | 'done'>): number {
  const idx = statuses.findIndex((s) => s !== 'done');
  return idx === -1 ? statuses.length - 1 : idx;
}
