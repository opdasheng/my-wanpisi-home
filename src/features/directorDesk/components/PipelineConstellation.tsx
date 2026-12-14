import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { TechIcon, type TechIconComponent } from '../../../components/studio/TechIcons.tsx';

import { cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  CONSTELLATION_VIEWBOX,
  STAGE_HUES,
  adaptiveParticleCount,
  constellationNodes,
  constellationPath,
  currentStageIndex,
  lerp,
  pointAlongConstellation,
  tiltFromPointer,
} from '../utils/constellation.ts';
import type { PipelineStageId, PipelineStageStatus, PipelineTargetView } from '../utils/pipelinePlan.ts';
import {
  achievementsFor,
  editionNo,
  moonOrbit,
  orbitEnergy,
  orbitStars,
  planetForStage,
  stageEnergy,
} from '../utils/cosmos.ts';
import { TRAIL_STATUS_LABEL, type TrailStageStatus } from '../utils/agentTrail.ts';

export type ConstellationStage = {
  id: PipelineStageId;
  label: string;
  description: string;
  target: PipelineTargetView;
  icon: TechIconComponent;
  status: PipelineStageStatus;
  trailStatus: TrailStageStatus;
  detail: string;
  blocker?: string | null;
};

type Props = {
  stages: ConstellationStage[];
  onNavigate: (view: PipelineTargetView) => void;
};

/**
 * V12 星球轨道地图：六阶段是六颗星球（环/纹理/卫星，CSS 渐变球零图片），
 * 点星球飞入展开主线任务卡；能量/星级/成就由真实状态推导。
 * V10 流水线星图：六阶段是活的节点图，不是静态虚线。
 * 光粒子沿连线流动（rAF 直写 DOM，不触发 React 重渲染），
 * 节点呼吸发光、点/悬停展开详情卡并可跳转，当前阶段脉冲，
 * 背景极光跟随指针（lerp 拖尾），详情卡 3D 倾斜+镜面高光。
 */
export function PipelineConstellation({ stages, onNavigate }: Props) {
  const reduceMotion = useReducedMotion();
  const nodes = useMemo(() => constellationNodes(stages.length), [stages.length]);
  const path = useMemo(() => constellationPath(nodes), [nodes]);
  const currentIdx = currentStageIndex(stages.map((s) => s.status));
  const [selected, setSelected] = useState(currentIdx);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const particleRefs = useRef<Array<SVGCircleElement | null>>([]);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const pointerTarget = useRef({ x: 0.5, y: 0.4 });
  const pointerCurrent = useRef({ x: 0.5, y: 0.4 });

  const particleCount = useMemo(
    () =>
      adaptiveParticleCount({
        viewportWidth: typeof window === 'undefined' ? 1200 : window.innerWidth,
        hardwareConcurrency:
          typeof navigator === 'undefined' ? undefined : navigator.hardwareConcurrency,
        saveData:
          typeof navigator !== 'undefined' &&
          'connection' in navigator &&
          Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData),
        reducedMotion: Boolean(reduceMotion),
      }),
    [reduceMotion],
  );

  // 光粒子沿连线流动 + 极光跟随指针：一条 rAF 循环直写 DOM。
  useEffect(() => {
    if (reduceMotion) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      particleRefs.current.forEach((el, i) => {
        if (!el) return;
        const speed = 0.045 + (i % 5) * 0.008;
        const progress = (elapsed * speed + i / Math.max(1, particleCount)) % 1;
        const p = pointAlongConstellation(nodes, progress);
        el.setAttribute('cx', p.x.toFixed(1));
        el.setAttribute('cy', p.y.toFixed(1));
        el.setAttribute('opacity', String(0.35 + 0.65 * Math.sin(progress * Math.PI)));
      });
      pointerCurrent.current.x = lerp(pointerCurrent.current.x, pointerTarget.current.x, 0.06);
      pointerCurrent.current.y = lerp(pointerCurrent.current.y, pointerTarget.current.y, 0.06);
      if (glowRef.current) {
        glowRef.current.style.transform = `translate(${(pointerCurrent.current.x * 100).toFixed(2)}%, ${(pointerCurrent.current.y * 100).toFixed(2)}%) translate(-50%, -50%)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [nodes, particleCount, reduceMotion]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointerTarget.current = {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const stage = stages[selected];
  const [hueA, hueB] = STAGE_HUES[selected % STAGE_HUES.length];
  const doneCount = stages.filter((s) => s.status === 'done').length;
  const statuses = stages.map((s) => s.status);
  const energy = orbitEnergy(statuses);
  const stars = orbitStars(statuses);
  const achievements = achievementsFor(statuses);

  const handleCardTilt = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const { rotateX, rotateY } = tiltFromPointer(
      (event.clientX - rect.left) / rect.width - 0.5,
      (event.clientY - rect.top) / rect.height - 0.5,
      5,
    );
    event.currentTarget.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  };
  const resetCardTilt = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.transform = '';
  };

  return (
    <div
      ref={wrapRef}
      className="constellation"
      onPointerMove={handlePointerMove}
      role="group"
      aria-label={`流水线星图：六个阶段中 ${doneCount} 个已就绪，当前在${stages[currentIdx]?.label ?? ''}阶段。点任意节点看详情。`}
    >
      <div ref={glowRef} aria-hidden="true" className="constellation-pointer-glow" />
      <div aria-hidden="true" className="constellation-depth constellation-depth-far" />
      <div aria-hidden="true" className="constellation-depth constellation-depth-near" />
      <div aria-hidden="true" className="cosmos-comet" />
      <div className="cosmos-hud">
        <div className="cosmos-hud-left">
          <p className="cosmos-eyebrow">ORBIT MAP · 星球轨道</p>
          <p className="cosmos-hud-title">六颗星球，一条轨道</p>
        </div>
        <div className="cosmos-hud-right">
          <div className="cosmos-energy" role="img" aria-label={`轨道能量 ${energy}%，星级 ${stars} 星`}>
            <span className="cosmos-energy-label">轨道能量</span>
            <span className="cosmos-energy-track"><span className="cosmos-energy-fill" style={{ width: `${energy}%` }} /></span>
            <span className="cosmos-energy-num">{energy}%</span>
            <span className="cosmos-stars" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <span key={i} className={i < stars ? 'cosmos-star cosmos-star-on' : 'cosmos-star'}>★</span>
              ))}
            </span>
          </div>
          <div className="cosmos-achievements">
            {achievements.map((a) => (
              <span key={a.id} className={a.unlocked ? 'cosmos-badge cosmos-badge-on' : 'cosmos-badge'}>
                {a.unlocked ? '✦' : '◇'} {a.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="constellation-stage">
        <svg
          viewBox={`0 0 ${CONSTELLATION_VIEWBOX.width} ${CONSTELLATION_VIEWBOX.height}`}
          className="constellation-svg"
          aria-hidden="true"
          focusable="false"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="constellation-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7C3AED" />
              <stop offset="22%" stopColor="#DB2777" />
              <stop offset="45%" stopColor="#EA580C" />
              <stop offset="68%" stopColor="#0891B2" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <filter id="constellation-blur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>
          {/* 连线辉光层 + 本体 + 流动虚线 */}
          <path d={path} fill="none" stroke="url(#constellation-line)" strokeWidth="9" strokeLinecap="round" opacity="0.28" filter="url(#constellation-blur)" />
          <path d={path} fill="none" stroke="url(#constellation-line)" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          <path d={path} fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="1 14" className="constellation-flow-dash" opacity="0.9" />
          {/* 已完成段点亮覆盖 */}
          {doneCount > 1 ? (
            <path
              d={constellationPath(nodes.slice(0, doneCount))}
              fill="none"
              stroke="#FFB800"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.9"
            />
          ) : null}
          {Array.from({ length: particleCount }, (_, i) => (
            <circle
              key={i}
              ref={(el) => {
                particleRefs.current[i] = el;
              }}
              r={i % 4 === 0 ? 5 : 3.2}
              fill={STAGE_HUES[i % STAGE_HUES.length][0]}
              opacity="0.8"
            />
          ))}
        </svg>

        {stages.map((item, index) => {
          const node = nodes[index];
          const Icon = item.icon;
          const [a, b] = STAGE_HUES[index % STAGE_HUES.length];
          const isSelected = index === selected;
          const isCurrent = index === currentIdx && item.status !== 'done';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(index)}
              onMouseEnter={() => setSelected(index)}
              onFocus={() => setSelected(index)}
              aria-pressed={isSelected}
              aria-label={`${item.label}阶段，${TRAIL_STATUS_LABEL[item.trailStatus]}${isCurrent ? '，当前阶段' : ''}`}
              className={cx(
                'constellation-node',
                isSelected && 'constellation-node-selected',
                isCurrent && 'constellation-node-current',
                item.status === 'done' && 'constellation-node-done',
              )}
              style={{
                left: `${(node.x / CONSTELLATION_VIEWBOX.width) * 100}%`,
                top: `${(node.y / CONSTELLATION_VIEWBOX.height) * 100}%`,
                ['--node-a' as string]: a,
                ['--node-b' as string]: b,
                animationDelay: `${index * 0.45}s`,
              }}
            >
              <span aria-hidden="true" className="constellation-node-ring" />
              <span
                aria-hidden="true"
                className={cx('planet-orb', item.status === 'done' && 'planet-orb-lit', item.status === 'empty' && 'planet-orb-dim')}
                style={{
                  ['--planet-a' as string]: planetForStage(index).body[0],
                  ['--planet-b' as string]: planetForStage(index).body[1],
                  ['--planet-c' as string]: planetForStage(index).body[2],
                  ['--planet-ring' as string]: planetForStage(index).ring,
                  ['--planet-tilt' as string]: `${planetForStage(index).ringTilt}deg`,
                  width: planetForStage(index).size,
                  height: planetForStage(index).size,
                }}
              >
                <span className="planet-bands" />
                <span className="planet-ring" />
                {Array.from({ length: planetForStage(index).moons }, (_, m) => {
                  const pos = moonOrbit(m, planetForStage(index).moons);
                  return (
                    <span
                      key={m}
                      className="planet-moon"
                      style={{ left: `calc(50% + ${pos.x}%)`, top: `calc(50% + ${pos.y}%)`, animationDelay: `${m * 0.7 + index * 0.3}s` }}
                    />
                  );
                })}
                <span className="planet-icon">
                  {item.status === 'done' ? <TechIcon name="checkHex" className="h-6 w-6" strokeWidth={1.9} orbit active /> : <Icon className="h-6 w-6" strokeWidth={1.7} orbit frame active={isSelected || isCurrent} />}
                </span>
              </span>
              <span className="constellation-node-label">
                {item.label}
                <small>{editionNo(index)} · {planetForStage(index).nameEn}</small>
                <small>{TRAIL_STATUS_LABEL[item.trailStatus]}{isCurrent ? ' · 当前星球' : ''} · 能量 {stageEnergy(item.status)}%</small>
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stage.id}
          initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -14, scale: 0.96 }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 26, mass: 0.9 }}
          className="constellation-detail studio-spotlight cosmos-quest"
          style={{ ['--node-a' as string]: hueA, ['--node-b' as string]: hueB }}
          onPointerMove={handleCardTilt}
          onPointerLeave={resetCardTilt}
        >
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.3em]" style={{ color: hueA }}>
              {editionNo(selected)} · {planetForStage(selected).nameEn} · 主线任务 · {TRAIL_STATUS_LABEL[stage.trailStatus]}
              {selected === currentIdx && stage.status !== 'done' ? ' · 当前星球' : ''} · 能量 {stageEnergy(stage.status)}%
            </p>
            <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[var(--studio-text)]">
              {stage.label}
            </h3>
            <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">{stage.description}</p>
            <p className="mt-2 text-xs font-semibold leading-5 text-[var(--studio-text)]">{stage.detail}</p>
            {stage.blocker ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-[#B91C1C]">
                <TechIcon name="alertScan" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {stage.blocker}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onNavigate(stage.target)}
            className="constellation-cta"
            style={{ background: `linear-gradient(120deg, ${hueA}, ${hueB})` }}
          >
            去{stage.label}
            <TechIcon name="arrowEast" className="h-4 w-4" />
          </button>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
