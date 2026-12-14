import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

import {
  NEBULA_BLOBS,
  cometProgress,
  constellationLinks,
  generateStars,
  nebulaCenter,
  starCountFor,
  starPosition,
  type CosmosStar,
} from './cosmosBackground.ts';

/**
 * 动态宇宙背景（用户 2026-12-15 点名）：Canvas 真动态——
 * 多层星尘视差漂移+闪烁、紫/品红/金/青星云光雾流动、
 * 星座连线、轨道环、彗星周期划过、远景星球漂移自转光影、
 * 指针/手指视差跟随。rAF 绘制、星数自适应、不可见暂停、
 * reduced-motion 静止一帧。pointer-events none，不挡操作。
 */
export function CosmosBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let stars: CosmosStar[] = [];
    let links: Array<[number, number]> = [];
    let raf = 0;
    let running = true;
    const pointer = { x: 0.5, y: 0.42 };
    const pointerTarget = { x: 0.5, y: 0.42 };
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
      const count = starCountFor(width, height, nav.hardwareConcurrency || 8, Boolean(nav.connection?.saveData));
      stars = generateStars(count);
      links = constellationLinks(stars, width, height);
    };

    const drawPlanet = (cx: number, cy: number, r: number, t: number, c1: string, c2: string, ring: boolean) => {
      const g = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.1, cx, cy, r * 1.15);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.32, c1);
      g.addColorStop(0.78, c2);
      g.addColorStop(1, 'rgba(24,8,48,0.92)');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      // 纹理带（自转感：带纹横向缓移）
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#FFFFFF';
      for (let i = -2; i <= 2; i++) {
        const yy = cy + i * r * 0.34 + Math.sin(t * 0.3 + i) * 2;
        ctx.fillRect(cx - r, yy, r * 2, r * 0.13);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      if (ring) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.24 + Math.sin(t * 0.12) * 0.03);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.72, r * 0.46, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(232,207,138,0.75)';
        ctx.lineWidth = Math.max(1.2, r * 0.045);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.95, r * 0.54, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(232,207,138,0.28)';
        ctx.stroke();
        ctx.restore();
      }
    };

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      pointer.x += (pointerTarget.x - pointer.x) * 0.045;
      pointer.y += (pointerTarget.y - pointer.y) * 0.045;

      // 深邃宇宙底：紫罗兰星云夜空（非死蓝黑平底，多色光雾叠加）
      const base = ctx.createLinearGradient(0, 0, width * 0.3, height);
      base.addColorStop(0, '#2A0A4A');
      base.addColorStop(0.42, '#3B0F5E');
      base.addColorStop(0.74, '#57124F');
      base.addColorStop(1, '#1E2A6E');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      // 星云光雾流动
      ctx.globalCompositeOperation = 'lighter';
      for (const blob of NEBULA_BLOBS) {
        const c = nebulaCenter(blob, width, height, t);
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
        g.addColorStop(0, `rgba(${blob.color},0.34)`);
        g.addColorStop(0.55, `rgba(${blob.color},0.13)`);
        g.addColorStop(1, `rgba(${blob.color},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      }

      // 远景星球：右上品红环星球、左下金色小星球，缓漂
      const driftX = Math.sin(t * 0.05) * 14 + (pointer.x - 0.5) * -18;
      const driftY = Math.cos(t * 0.04) * 10 + (pointer.y - 0.5) * -12;
      drawPlanet(width * 0.9 + driftX, height * 0.14 + driftY, Math.min(74, width * 0.09), t, '#F9A8D4', '#BE185D', true);
      drawPlanet(width * 0.06 - driftX * 0.7, height * 0.9 - driftY * 0.7, Math.min(46, width * 0.06), t, '#FDE68A', '#D97706', false);

      // 轨道环（大椭圆缓转）
      ctx.save();
      ctx.translate(width * 0.5, height * 0.52);
      ctx.rotate(Math.sin(t * 0.03) * 0.05 - 0.18);
      for (const [rx, alpha] of [[0.62, 0.16], [0.8, 0.1]] as const) {
        ctx.beginPath();
        ctx.ellipse(0, 0, width * rx, height * rx * 0.52, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232,207,138,${alpha})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 9]);
        ctx.lineDashOffset = -t * 14;
        ctx.stroke();
      }
      ctx.restore();
      ctx.setLineDash([]);

      // 星尘三层视差漂移 + 闪烁
      const pos = stars.map((s) => starPosition(s, width, height, t, pointer));
      // 星座连线
      ctx.lineWidth = 0.7;
      for (const [a, b] of links) {
        ctx.beginPath();
        ctx.moveTo(pos[a].x, pos[a].y);
        ctx.lineTo(pos[b].x, pos[b].y);
        ctx.strokeStyle = 'rgba(196,181,253,0.22)';
        ctx.stroke();
      }
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const p = pos[i];
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = s.hue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.layer === 2) { // 近层星十字辉光
          ctx.globalAlpha = p.alpha * 0.5;
          ctx.strokeStyle = s.hue;
          ctx.lineWidth = 0.8;
          const len = s.r * 4.2;
          ctx.beginPath();
          ctx.moveTo(p.x - len, p.y); ctx.lineTo(p.x + len, p.y);
          ctx.moveTo(p.x, p.y - len); ctx.lineTo(p.x, p.y + len);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 彗星周期划过（两颗错峰）
      for (const offset of [0, 4.5]) {
        const prog = cometProgress(t + offset);
        if (prog < 0) continue;
        const cx = width * (1.08 - prog * 1.25);
        const cy = height * (0.06 + prog * 0.5);
        const tail = 150;
        const grad = ctx.createLinearGradient(cx, cy, cx + tail, cy - tail * 0.42);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.25, 'rgba(165,243,252,0.55)');
        grad.addColorStop(1, 'rgba(165,243,252,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + tail, cy - tail * 0.42);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    const loop = (now: number) => {
      if (!running) return;
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const onPointer = (e: PointerEvent) => {
      pointerTarget.x = e.clientX / Math.max(1, width);
      pointerTarget.y = e.clientY / Math.max(1, height);
    };
    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!reduceMotion && !running) {
        running = true;
        raf = requestAnimationFrame(loop);
      }
    };

    resize();
    if (reduceMotion) {
      draw(start + 1200); // 静止一帧，仍是宇宙
    } else {
      raf = requestAnimationFrame(loop);
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);
    }
    window.addEventListener('resize', resize);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduceMotion]);

  return <canvas ref={canvasRef} aria-hidden="true" className="cosmos-bg-canvas" data-cosmos-bg="dynamic" />;
}
