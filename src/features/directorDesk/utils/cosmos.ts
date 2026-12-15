// V12 星球宇宙纯逻辑：六阶段 = 六颗星球。
// 能量 / 星级 / 成就全部由真实阶段状态推导（只读 localStorage 汇总），
// 不编造进度：empty=未点亮，ready=轨道运行中，done=星球点亮。

import type { PipelineStageStatus } from './pipelinePlan.ts';

export type PlanetSpec = {
  /** 英文小字（时装编辑式点缀，配中文阶段名） */
  nameEn: string;
  /** 星球本体渐变（亮部 → 暗部），先锋时装色 */
  body: [string, string, string];
  /** 星环颜色 */
  ring: string;
  /** 卫星数量 */
  moons: number;
  /** 星球直径 px（桌面基准，移动端 CSS 缩放） */
  size: number;
  /** 环倾角 deg */
  ringTilt: number;
};

/** 六颗星球：意图电光紫 / 选角品红 / 画面火橙 / 声音钴蓝青 / 成片酸性柠檬金 / 发布薄荷翡翠 */
export const PLANETS: PlanetSpec[] = [
  { nameEn: 'INTENT', body: ['#C4B5FD', '#7C3AED', '#4C1D95'], ring: '#D8B45A', moons: 1, size: 62, ringTilt: -18 },
  { nameEn: 'CASTING', body: ['#FBCFE8', '#E11D8F', '#831843'], ring: '#F5D67B', moons: 2, size: 56, ringTilt: 14 },
  { nameEn: 'VISUAL', body: ['#E4DEFF', '#7438FF', '#2E1065'], ring: '#CFC4FF', moons: 1, size: 66, ringTilt: -24 },
  { nameEn: 'VOICE', body: ['#BAE6FD', '#0284C7', '#1E3A8A'], ring: '#A5F3FC', moons: 3, size: 54, ringTilt: 20 },
  { nameEn: 'FINAL CUT', body: ['#FEF08A', '#EAB308', '#854D0E'], ring: '#FDE68A', moons: 1, size: 60, ringTilt: -12 },
  { nameEn: 'RELEASE', body: ['#A7F3D0', '#059669', '#064E3B'], ring: '#D8B45A', moons: 2, size: 58, ringTilt: 16 },
];

export function planetForStage(index: number): PlanetSpec {
  return PLANETS[((index % PLANETS.length) + PLANETS.length) % PLANETS.length];
}

/** 单阶段能量：done 满格，ready 运行中，empty 只有星尘底光。 */
export function stageEnergy(status: PipelineStageStatus): number {
  if (status === 'done') return 100;
  if (status === 'ready') return 55;
  return 12;
}

/** 轨道总能量 0..100：六阶段能量均值（真实状态推导）。 */
export function orbitEnergy(statuses: PipelineStageStatus[]): number {
  if (statuses.length === 0) return 0;
  const total = statuses.reduce((sum, s) => sum + stageEnergy(s), 0);
  return Math.round(total / statuses.length);
}

/** 星级 0..5：每点亮一颗星球 +1 星，全亮 5 星封顶。 */
export function orbitStars(statuses: PipelineStageStatus[]): number {
  const done = statuses.filter((s) => s === 'done').length;
  return Math.min(5, done);
}

export type Achievement = { id: string; label: string; unlocked: boolean };

/** 成就徽章：只由真实状态解锁，未解锁的如实显示锁定态。 */
export function achievementsFor(statuses: PipelineStageStatus[]): Achievement[] {
  const done = statuses.filter((s) => s === 'done').length;
  const anyReady = statuses.some((s) => s === 'ready');
  return [
    { id: 'first-light', label: '首星点亮', unlocked: done >= 1 },
    { id: 'orbit-run', label: '轨道运行', unlocked: anyReady || done >= 1 },
    { id: 'half-galaxy', label: '半程星系', unlocked: done >= 3 },
    { id: 'full-orbit', label: '全轨道贯通', unlocked: statuses.length > 0 && done === statuses.length },
  ];
}

/** 奢侈品编号陈列：NO.01 … NO.06 */
export function editionNo(index: number): string {
  return `NO.${String(index + 1).padStart(2, '0')}`;
}

/** 卫星轨道位置（相对星球中心，百分比偏移），确定性分布可测。 */
export function moonOrbit(moonIndex: number, moonCount: number): { x: number; y: number } {
  if (moonCount <= 0) return { x: 0, y: 0 };
  const angle = (moonIndex / moonCount) * Math.PI * 2 - Math.PI / 3;
  return {
    x: Math.round(Math.cos(angle) * 78),
    y: Math.round(Math.sin(angle) * 34),
  };
}
