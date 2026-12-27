import {StrictMode, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AppErrorBoundary} from './features/app/components/AppErrorBoundary.tsx';
import {BrandFilmDock, MoonDanceSplash} from './features/app/components/StartupSplash.tsx';
// V8 主页为独立静态站 public/brand/，全屏 iframe 嵌入；工作台链接 ?stage=app 直达。
import {importWithRetry, lazyWithRetry} from './features/app/utils/lazyWithRetry.ts';
import './index.css';

/**
 * 首屏拆分：入口只装开屏页（StartupSplash + React），整个工作台（App 及其
 * 全部服务/视图）拆成独立 chunk，在开屏显示期间后台预加载，加载完挂到
 * 开屏层底下。用户点「开始创作」时工作台已经就绪，退出动画照常揭开它；
 * 首屏要下载/解析的 JS 因此从「整个应用」降到「开屏页」。
 * 预加载走 importWithRetry：发版后旧 chunk 失效会在开屏阶段就自动重试/
 * 刷新恢复，而不是等用户点击时才没反应。
 */

// 与 App.tsx 内的 STARTUP_SPLASH_SESSION_KEY 保持一致：App 靠它决定自己
// 还要不要再显示一层开屏。改这里必须同步改 App.tsx，反之亦然。
const STARTUP_SPLASH_SESSION_KEY = 'tapdance-startup-dismissed';

function shouldShowStartupSplash(): boolean {
  try {
    return window.sessionStorage.getItem(STARTUP_SPLASH_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function setSplashDismissedFlag(dismissed: boolean) {
  try {
    if (dismissed) {
      window.sessionStorage.setItem(STARTUP_SPLASH_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(STARTUP_SPLASH_SESSION_KEY);
    }
  } catch {
    // Ignore session storage failures and continue into the app.
  }
}

function Root() {
  // V18.8 三段流程 (用户 2026-12-15): 月球跳舞开屏 -> NOP AI 主页 -> 工作台。
  // 每次打开先跳舞, 进入主页按钮一键进不卡死; 返回官网回主页不再跳舞。
  const [stage, setStage] = useState<'dance' | 'home' | 'app'>(() => {
    try {
      const s = new URLSearchParams(window.location.search).get('stage');
      if (s === 'app' || s === 'home') return s;
    } catch { /* ignore */ }
    return 'dance';
  });
  const showSplash = stage !== 'app';
  const [mountApp, setMountApp] = useState(false);
  const [homeLoaded, setHomeLoaded] = useState(false);
  const [lang, setLang] = useState<'zh'|'en'>(() => { try { return (new URLSearchParams(window.location.search).get('lang') || window.localStorage.getItem('nop-lang')) === 'en' ? 'en' : 'zh'; } catch { return 'zh'; } });
  useEffect(() => { const on = (e: StorageEvent) => { if (e.key === 'nop-lang') setLang(e.newValue === 'en' ? 'en' : 'zh'); }; window.addEventListener('storage', on); return () => window.removeEventListener('storage', on); }, []);
  // 工作台挂载尝试序号：崩溃后点「开始创作」递增，换一个新的 lazy
  // 组件重新导入/挂载（React.lazy 会缓存失败结果，不换组件重试无效）。
  const [attempt, setAttempt] = useState(0);
  // 工作台在开屏底下挂载崩溃：开屏保持可用，不整页替换成兜底页。
  const [appCrashed, setAppCrashed] = useState(false);
  const showSplashRef = useRef(true);
  showSplashRef.current = stage !== 'app';

  const App = useMemo(
    () => lazyWithRetry(() => import('./App.tsx')),
    // attempt 变化时必须换新 lazy 组件，见上方注释。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [attempt],
  );

  useEffect(() => {
    // 开屏/主页期间后台预加载工作台, 点进工作台时已就绪。
    let cancelled = false;
    // 预加载失败不刷新、不弹窗、不禁用按钮：开屏照常可点，
    // 用户点进入时 lazy 导入会再试一次。旧逻辑预加载走自动刷新，
    // chunk 持续失败时会「刷新→弹窗→刷新」循环且进不了工作台。
    const startPreload = () => void importWithRetry(() => import('./App.tsx'), {reloadOnFailure: false})
      .then(() => {
        if (cancelled) {
          return;
        }
        // 先置位再挂 App，App 读到已看过开屏就不会再叠一层自己的开屏；
        // 挂载后若用户还没点进入就撤掉置位，保持「没点进入、刷新还要看
        // 开屏」的原有语义。用户点进入时 onEnter 会重新置位。
        setSplashDismissedFlag(true);
        setMountApp(true);
        window.setTimeout(() => {
          if (showSplashRef.current) {
            setSplashDismissedFlag(false);
          }
        }, 0);
      })
      .catch(() => {
        // 预加载失败保持开屏可点，进入时重试；不在此打扰用户。
      });
    // 延后到空闲再预加载工作台, 先让开屏视频+主页 iframe 抢到带宽, 防主页黑屏慢。
    const idle = (window as any).requestIdleCallback as ((cb: () => void, opts?: object) => number) | undefined;
    const timer = idle ? idle(startPreload, {timeout: 4000}) : window.setTimeout(startPreload, 2500);
    return () => {
      cancelled = true;
      if (idle && (window as any).cancelIdleCallback) (window as any).cancelIdleCallback(timer);
      else window.clearTimeout(timer);
    };
    // 只在首挂时预加载一次；showSplash 的后续变化由 onEnter 处理。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEnter = () => {
    setSplashDismissedFlag(true);
    setStage('app');
    if (appCrashed) {
      // 底下预挂载的工作台崩过：换新 lazy 组件重新挂载，而不是
      // 把用户送进已经崩掉的树或兜底页。
      setAppCrashed(false);
      setAttempt((value) => value + 1);
    }
    setMountApp(true);
  };

  return (
    <>
      {mountApp ? (
        <AppErrorBoundary
          resetKey={attempt}
          onRetry={() => setAttempt((value) => value + 1)}
          onError={() => {
            if (showSplashRef.current) {
              setAppCrashed(true);
            }
          }}
          fallback={
            showSplash
              ? // 开屏还在：工作台崩溃不替换开屏，按钮照常可点重试。
                () => null
              : undefined
          }
        >
          <Suspense fallback={<div style={{background: 'linear-gradient(180deg,#FFFFFF,#F3EEFF)', minHeight: '100vh'}} />}>
            <App />
          </Suspense>
        </AppErrorBoundary>
      ) : null}
      {stage === 'dance' ? <MoonDanceSplash onEnterHome={() => setStage('home')} /> : null}
      {stage !== 'app' ? (
        <div style={{position: 'fixed', inset: 0, zIndex: stage === 'home' ? 60 : -1, visibility: stage === 'home' ? 'visible' : 'hidden', background: 'linear-gradient(180deg,#130E2B,#402E8A)'}} aria-hidden={stage !== 'home'}>
          {!homeLoaded && stage === 'home' ? (
            <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', zIndex: 0, textAlign: 'center', padding: 24}}>
              <div><img src="/assets/hero-poster.jpg" alt="" style={{width: 'min(72vw,320px)', borderRadius: 20, marginBottom: 16}} /><div style={{fontSize: 18, fontWeight: 700}}>{lang === 'en' ? 'Let the World See You' : '让世界看见'}</div><div style={{opacity: .85, marginTop: 6}}>{lang === 'en' ? 'Loading home…' : '主页加载中…'}</div></div>
            </div>
          ) : null}
          <iframe title="NOP AI 让世界看见" src="/brand/" onLoad={() => setHomeLoaded(true)} style={{width: '100%', height: '100%', border: 0, display: 'block', opacity: 1, position: 'relative', zIndex: 1}} />
          <button type="button" onClick={handleEnter} style={{position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom))', zIndex: 61, padding: '12px 20px', borderRadius: 999, border: 0, background: 'linear-gradient(135deg,#6040DF,#815AFF)', color: '#fff', fontSize: 15, fontWeight: 700, boxShadow: '0 8px 28px rgba(96,64,223,.45)', cursor: 'pointer'}}>{lang === 'en' ? 'Enter Studio →' : '进入工作台 →'}</button>
        </div>
      ) : null}
      {stage === 'app' && mountApp ? (
        <BrandFilmDock
          onReturn={() => {
            setSplashDismissedFlag(false);
            setStage('home');
          }}
        />
      ) : null}
      {!mountApp && stage === 'app' ? (
        // 极慢网络下用户已点进入、工作台 chunk 还没到：深色底等待，
        // 与开屏背景同色，不闪白、不黑屏。
        <div style={{background: 'linear-gradient(180deg,#FFFFFF,#F3EEFF)', minHeight: '100vh'}} />
      ) : null}
    </>
  );
}

async function init() {
  if (typeof window !== 'undefined' && window.electronAPI?.isElectron) {
    try {
      const bridgeUrl = await window.electronAPI.getBridgeUrl();
      (window as any).__ELECTRON_BRIDGE_URL__ = bridgeUrl;
      console.log('[Electron] Bridge URL set to:', bridgeUrl);
    } catch (err) {
      console.error('Failed to get Electron bridge URL:', err);
    }
  } else {
    console.log('[Electron] Not in Electron environment, electronAPI:', typeof window !== 'undefined' ? (window as any).electronAPI : 'N/A');
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppErrorBoundary>
        <Root />
      </AppErrorBoundary>
    </StrictMode>,
  );
}

void init();
