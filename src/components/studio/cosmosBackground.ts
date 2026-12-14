/**
 * 动态宇宙背景纯逻辑：星生成（种子确定性）、星数自适应、视差、彗星周期。
 * 组件层只负责把这些算出来的东西画到 Canvas 上。
 */

export interface CosmosStar {
  /** 0..1 归一化坐标 */
  x: number;
  y: number;
  /** 半径 px（绘制时再乘 DPR 上限） */
  r: number;
  /** 0 远 / 1 中 / 2 近，决定视差与漂移速度 */
  layer: 0 | 1 | 2;
  /** 闪烁相位与速度 */
  phase: number;
  twinkle: number;
  /** 星色：白金 / 紫 / 青 / 品红 / 金 */
  hue: string;
}

const STAR_HUES = ['#FFF7E0', '#E9D5FF', '#A5F3FC', '#FBCFE8', '#FDE68A', '#FFFFFF'] as const;

/** 确定性伪随机（mulberry32），同种子同星图，测试可复现 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 星数自适应：按面积给密度，手机少、桌面多；省流/低核再砍。
 * 上限封顶保证低端机 rAF 不掉帧。
 */
export function starCountFor(width: number, height: number, cores: number, saveData: boolean): number {
  const area = Math.max(0, width) * Math.max(0, height);
  let count = Math.round(area / 6500); // 约每 6500px² 一颗
  if (width < 640) count = Math.round(count * 0.72);
  if (cores > 0 && cores <= 4) count = Math.round(count * 0.7);
  if (saveData) count = Math.round(count * 0.45);
  return Math.min(420, Math.max(60, count));
}

export function generateStars(count: number, seed = 20261215): CosmosStar[] {
  const rand = seededRandom(seed);
  const stars: CosmosStar[] = [];
  for (let i = 0; i < count; i++) {
    const roll = rand();
    const layer = (roll < 0.55 ? 0 : roll < 0.85 ? 1 : 2) as 0 | 1 | 2;
    stars.push({
      x: rand(),
      y: rand(),
      r: layer === 0 ? 0.6 + rand() * 0.8 : layer === 1 ? 1 + rand() * 1.1 : 1.6 + rand() * 1.6,
      layer,
      phase: rand() * Math.PI * 2,
      twinkle: 0.6 + rand() * 1.8,
      hue: STAR_HUES[Math.floor(rand() * STAR_HUES.length)],
    });
  }
  return stars;
}

/** 每层视差系数：近层跟手多，远层几乎不动 */
export const PARALLAX_BY_LAYER = [4, 11, 22] as const;
/** 每层漂移速度 px/s（横向缓漂，营造宇宙流动） */
export const DRIFT_BY_LAYER = [1.6, 3.4, 6.2] as const;

export function starPosition(
  star: CosmosStar,
  width: number,
  height: number,
  timeSec: number,
  pointer: { x: number; y: number },
): { x: number; y: number; alpha: number } {
  const drift = (timeSec * DRIFT_BY_LAYER[star.layer]) % (width + 40);
  let x = star.x * width + drift;
  if (x > width + 20) x -= width + 40;
  const par = PARALLAX_BY_LAYER[star.layer];
  x += (pointer.x - 0.5) * par;
  const y = star.y * height + Math.sin(timeSec * 0.24 + star.phase) * (2 + star.layer * 2)
    + (pointer.y - 0.5) * par * 0.7;
  const alpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * star.twinkle + star.phase));
  return { x, y, alpha };
}

/** 星座连线：只连近层星里距离够近的对，数量封顶 */
export function constellationLinks(
  stars: CosmosStar[],
  width: number,
  height: number,
  maxDist = 150,
  maxLinks = 26,
): Array<[number, number]> {
  const near = stars.map((s, i) => ({ s, i })).filter(({ s }) => s.layer === 2);
  const links: Array<[number, number]> = [];
  for (let a = 0; a < near.length && links.length < maxLinks; a++) {
    for (let b = a + 1; b < near.length && links.length < maxLinks; b++) {
      const dx = (near[a].s.x - near[b].s.x) * width;
      const dy = (near[a].s.y - near[b].s.y) * height;
      if (dx * dx + dy * dy <= maxDist * maxDist) links.push([near[a].i, near[b].i]);
    }
  }
  return links;
}

/** 彗星：周期出现，返回 0..1 进度，-1 表示不在场 */
export function cometProgress(timeSec: number, periodSec = 9, flightSec = 2.6): number {
  const t = ((timeSec % periodSec) + periodSec) % periodSec;
  return t < flightSec ? t / flightSec : -1;
}

export interface NebulaBlob {
  x: number; y: number; r: number; color: string; speed: number; phase: number;
}

/** 星云光雾：紫/品红/金/青四团，缓慢呼吸漂移 */
export const NEBULA_BLOBS: NebulaBlob[] = [
  { x: 0.16, y: 0.1, r: 0.52, color: '124,58,237', speed: 0.05, phase: 0 },
  { x: 0.88, y: 0.18, r: 0.46, color: '225,29,143', speed: 0.04, phase: 2.1 },
  { x: 0.72, y: 0.92, r: 0.5, color: '234,179,8', speed: 0.035, phase: 4.0 },
  { x: 0.08, y: 0.86, r: 0.44, color: '8,145,178', speed: 0.045, phase: 1.2 },
  { x: 0.5, y: 0.45, r: 0.6, color: '192,38,211', speed: 0.03, phase: 5.3 },
];

export function nebulaCenter(blob: NebulaBlob, width: number, height: number, timeSec: number) {
  return {
    x: (blob.x + Math.sin(timeSec * blob.speed + blob.phase) * 0.045) * width,
    y: (blob.y + Math.cos(timeSec * blob.speed * 0.8 + blob.phase) * 0.04) * height,
    r: blob.r * Math.max(width, height) * (1 + Math.sin(timeSec * 0.11 + blob.phase) * 0.07),
  };
}
