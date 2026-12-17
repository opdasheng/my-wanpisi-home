import { useEffect, useMemo, useRef } from 'react';
import { V5_CSS, V5_HTML, V5_JS } from './v5Content.ts';
import { V5_IMAGES } from './v5Images.ts';
import { PROMO_POSTER } from '../nopPromoPoster.ts';

/**
 * V5 丸霹斯全球营销官网（GPT《一滴，全球》，用户 2026-12-16 批准部署）。
 *
 * 接法：iframe srcDoc 隔离运行 V5 静态源码，CSS/JS/全局变量不污染工作台；
 * 离开主页进工作台时 iframe 卸载，canvas 动画与视频声音随之停止。
 * 图片走压缩 WebP data URI；视频点击后才动态加载 base64 分片拼 blob，
 * 经 postMessage 交给 iframe（母版保留在 GPT 原包）。
 * V5 内的「OneFlow 工作台」链接改为 postMessage 触发 onEnter，不循环回官网。
 * 海信案例数据与微信号按用户资料上（2026-12-16 用户确认）；
 * 页面自带诚实标注（文案示例/排期仅本地演示）原样保留。
 */

type V5HomeProps = {
  onEnter: () => void;
};

type V5VideoName = 'orbit' | 'orbit-mobile' | 'cases';

const videoCache = new Map<V5VideoName, Promise<string>>();

function loadV5Video(name: V5VideoName): Promise<string> {
  const cached = videoCache.get(name);
  if (cached) return cached;
  const loaders: Record<V5VideoName, () => Promise<string[]>> = {
    // 主宣传片统一《让世界，为你停一秒》40秒（2026-12-17 助手决定）：
    // 桌面 1920x1080 / 手机 720x1280 双版本，与工作台同一分片；
    // 原 V5《一滴，全球》48秒下架留档（v5Orbit* 文件保留不引用）。
    orbit: async () =>
      (await Promise.all([import('../nopPromoDesktop1.ts'), import('../nopPromoDesktop2.ts'), import('../nopPromoDesktop3.ts'), import('../nopPromoDesktop4.ts')])).map((m) => m.PART),
    'orbit-mobile': async () =>
      (await Promise.all([import('../nopPromoMobile1.ts'), import('../nopPromoMobile2.ts')])).map((m) => m.PART),
    cases: async () =>
      (await Promise.all([import('./v5Cases1.ts'), import('./v5Cases2.ts'), import('./v5Cases3.ts')])).map((m) => m.PART),
  };
  const promise = loaders[name]().then((parts) => {
    const bytes = Uint8Array.from(atob(parts.join('')), (c) => c.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
  });
  videoCache.set(name, promise);
  return promise;
}

function buildSrcDoc(): string {
  // 替换值含 $ 等字符, 必须用函数式替换避免 $'/$& 特殊模式损坏内容
  const css = V5_CSS
    .replaceAll('__V5_CAMPAIGN__', () => V5_IMAGES.campaign)
    .replaceAll('__V5_ARTISTS__', () => V5_IMAGES.artists)
    .replaceAll('__V5_NOP__', () => V5_IMAGES.nop);
  const bridge = `
    window.__V5_ASSETS = ${JSON.stringify(V5_IMAGES)};
    window.__PROMO_POSTER = ${JSON.stringify(PROMO_POSTER)};
    window.__v5Video = (name) => new Promise((resolve) => {
      const onMessage = (event) => {
        if (event.data && event.data.type === 'v5-video-url' && event.data.name === name) {
          window.removeEventListener('message', onMessage);
          resolve(event.data.url);
        }
      };
      window.addEventListener('message', onMessage);
      window.parent.postMessage({ type: 'v5-video', name }, '*');
    });
    // iOS 品牌片修复（2026-12-17 用户 iPhone 问「手机版本的宣传片是不是没换」）：
    // 选版本来正确（手机 orbit-mobile 竖版 720x1280），但 V5 的 showFilm
    // 异步加载分片后才开弹窗并带声 play()，iOS 丢手势被拦，点了像没反应。
    // 修：点击立刻开弹窗显海报+加载提示，静音首播，播起后试出声，
    // 被拦留「点出声」按钮（同 V18.10 FilmDialog 已验证做法）。
    const filmDialog = document.getElementById('film');
    const filmVideo = filmDialog ? filmDialog.querySelector('video') : null;
    if (filmDialog && filmVideo) {
      const nativeShowModal = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function () {
        if (!this.open) nativeShowModal.call(this);
      };
      const hint = document.createElement('button');
      hint.type = 'button';
      hint.id = 'v5-film-hint';
      hint.style.cssText = 'position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:5;min-height:48px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:linear-gradient(135deg,#7B5AE9,#523F9D);color:#fff;font-size:16px;font-weight:600;display:none';
      filmDialog.appendChild(hint);
      let soundTried = false;
      const showHint = (text, clickable) => {
        hint.textContent = text;
        hint.style.display = 'block';
        hint.disabled = !clickable;
      };
      const hideHint = () => { hint.style.display = 'none'; };
      hint.addEventListener('click', () => {
        filmVideo.muted = false;
        filmVideo.play().then(hideHint).catch(() => {
          filmVideo.muted = true;
          filmVideo.play().catch(() => {});
        });
      });
      filmVideo.addEventListener('playing', () => {
        if (soundTried) {
          if (!filmVideo.muted) hideHint();
          return;
        }
        soundTried = true;
        filmVideo.muted = false;
        filmVideo.play().then(hideHint).catch(() => {
          filmVideo.muted = true;
          filmVideo.play().catch(() => {});
          showHint('🔇 点出声', true);
        });
      });
      document.addEventListener('click', (event) => {
        const filmBtn = event.target.closest('[data-film], #caseFilm');
        if (!filmBtn) return;
        soundTried = false;
        const isCase = filmBtn.id === 'caseFilm';
        const phone = matchMedia('(max-width:719px)').matches;
        filmVideo.poster = isCase ? window.__V5_ASSETS.orbit : window.__PROMO_POSTER;
        filmVideo.muted = true;
        filmVideo.playsInline = true;
        filmDialog.classList.toggle('cases', isCase);
        showHint('宣传片加载中…', false);
        if (!filmDialog.open) filmDialog.showModal();
      }, true);
      filmDialog.addEventListener('close', hideHint);
    }
    document.addEventListener('click', (event) => {
      const link = event.target.closest('[data-v5-enter]');
      if (link) {
        event.preventDefault();
        window.parent.postMessage({ type: 'v5-enter' }, '*');
        return;
      }
      // srcDoc 内锚点默认跳转会把父页带回开屏, 改成 iframe 内滚动
      const anchor = event.target.closest('a[href^="#"]');
      if (anchor) {
        const id = anchor.getAttribute('href').slice(1);
        const target = id && document.getElementById(id);
        if (target) {
          event.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  `;
  return V5_HTML
    .replace('__V5_GLOBE__', () => V5_IMAGES.globe)
    .replace('</head>', () => `<style>${css}</style></head>`)
    .replace('</body>', () => `<script>${bridge}</script><script>${V5_JS}</script></body>`);
}

export function V5Home({ onEnter }: V5HomeProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const srcDoc = useMemo(buildSrcDoc, []);

  // 主页空闲时预加载本机版本品牌片分片（手机竖版/桌面横版），
  // 点「品牌片」时 blob 已就绪，不再等几秒下载（2026-12-17 iPhone 反馈）。
  useEffect(() => {
    const name: V5VideoName = window.matchMedia('(max-width: 719px)').matches
      ? 'orbit-mobile'
      : 'orbit';
    const preload = () => {
      void loadV5Video(name).catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; name?: V5VideoName } | null;
      if (!data) return;
      if (data.type === 'v5-enter') {
        onEnter();
      } else if (data.type === 'v5-video' && data.name) {
        void loadV5Video(data.name).then((url) => {
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'v5-video-url', name: data.name, url },
            '*',
          );
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onEnter]);

  return (
    <>
      <iframe
        ref={iframeRef}
        title="NOP AI 丸霹斯全球营销官网"
        srcDoc={srcDoc}
        className="fixed inset-0 z-50 h-[100dvh] w-full border-0"
        style={{ background: '#05050B' }}
      />
      {/*
        父层悬浮「进入工作台」：V5 移动端 CSS 把顶栏工作台链接隐藏
        （≤900px .link{display:none}）、另一个只在汉堡菜单里，用户
        2026-12-16 iPhone 实测首屏找不到工作台按钮。按钮放父层绕开
        iframe 内 fixed 失效与 iOS Safari 安全区问题，首屏常驻可点。
      */}
      <button
        type="button"
        onClick={onEnter}
        aria-label="进入 OneFlow 工作台"
        data-testid="v5-enter-workbench"
        className="fixed z-[60] flex min-h-[52px] items-center gap-2 rounded-full px-6 text-[16px] font-semibold text-white shadow-[0_12px_32px_rgba(82,63,157,0.55)] transition-transform active:scale-95"
        style={{
          right: 'max(16px, env(safe-area-inset-right))',
          bottom: 'calc(16px + env(safe-area-inset-bottom))',
          background: 'linear-gradient(135deg,#7B5AE9,#523F9D)',
          border: '1px solid rgba(255,255,255,0.35)',
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        进入工作台
        <span aria-hidden="true">→</span>
      </button>
    </>
  );
}
