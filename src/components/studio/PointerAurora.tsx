import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

import { lerp } from '../../features/directorDesk/utils/constellation.ts';

/**
 * V10 全局指针极光：两团光晕以不同拖尾速度跟随手指/鼠标，
 * 界面像活的智能系统在感知你。rAF 直写 transform，不重渲染；
 * reduced-motion 时静止。顺带给主按钮磁吸：指针靠近时按钮微微迎上来。
 */
export function PointerAurora() {
  const reduceMotion = useReducedMotion();
  const orbA = useRef<HTMLDivElement | null>(null);
  const orbB = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reduceMotion || typeof window === 'undefined') return;
    const target = { x: window.innerWidth * 0.7, y: window.innerHeight * 0.25 };
    const posA = { ...target };
    const posB = { ...target };
    let raf = 0;
    let magnet: HTMLElement | null = null;

    const onPointerMove = (event: PointerEvent) => {
      target.x = event.clientX;
      target.y = event.clientY;
      // 磁吸：只对主按钮，幅度小（≤6px），离开即回弹
      const el = (event.target as HTMLElement | null)?.closest?.(
        '.studio-button-primary, .constellation-cta',
      ) as HTMLElement | null;
      if (magnet && magnet !== el) {
        magnet.style.transform = '';
        magnet = null;
      }
      if (el && event.pointerType === 'mouse') {
        const rect = el.getBoundingClientRect();
        const dx = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
        const dy = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
        el.style.transform = `translate(${(dx * 6).toFixed(1)}px, ${(dy * 4 - 1).toFixed(1)}px) scale(1.02)`;
        magnet = el;
      }
    };
    const onPointerLeave = () => {
      if (magnet) {
        magnet.style.transform = '';
        magnet = null;
      }
    };

    const tick = () => {
      posA.x = lerp(posA.x, target.x, 0.055);
      posA.y = lerp(posA.y, target.y, 0.055);
      posB.x = lerp(posB.x, target.x, 0.028);
      posB.y = lerp(posB.y, target.y, 0.028);
      if (orbA.current) {
        orbA.current.style.transform = `translate(${posA.x.toFixed(1)}px, ${posA.y.toFixed(1)}px) translate(-50%, -50%)`;
      }
      if (orbB.current) {
        orbB.current.style.transform = `translate(${posB.x.toFixed(1)}px, ${posB.y.toFixed(1)}px) translate(-50%, -50%)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      onPointerLeave();
    };
  }, [reduceMotion]);

  return (
    <div aria-hidden="true" className="pointer-aurora">
      <div ref={orbB} className="pointer-aurora-orb pointer-aurora-orb-b" />
      <div ref={orbA} className="pointer-aurora-orb pointer-aurora-orb-a" />
    </div>
  );
}
