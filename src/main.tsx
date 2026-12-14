import {StrictMode, Suspense, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AppErrorBoundary} from './features/app/components/AppErrorBoundary.tsx';
import {StartupSplash} from './features/app/components/StartupSplash.tsx';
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
const App = lazyWithRetry(() => import('./App.tsx'));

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
  const [showSplash, setShowSplash] = useState(shouldShowStartupSplash);
  // 本会话已看过开屏：直接挂工作台；否则等预加载完成再挂到开屏底下。
  const [mountApp, setMountApp] = useState(() => !shouldShowStartupSplash());
  const showSplashRef = useRef(showSplash);
  showSplashRef.current = showSplash;

  useEffect(() => {
    if (!showSplashRef.current) {
      return;
    }
    let cancelled = false;
    void importWithRetry(() => import('./App.tsx')).then(() => {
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
    });
    return () => {
      cancelled = true;
    };
    // 只在首挂时预加载一次；showSplash 的后续变化由 onEnter 处理。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEnter = () => {
    setSplashDismissedFlag(true);
    setShowSplash(false);
    setMountApp(true);
  };

  return (
    <>
      {mountApp ? (
        <Suspense fallback={<div style={{background: '#0F1F2E', minHeight: '100vh'}} />}>
          <App />
        </Suspense>
      ) : null}
      {showSplash ? <StartupSplash onEnter={handleEnter} /> : null}
      {!mountApp && !showSplash ? (
        // 极慢网络下用户已点进入、工作台 chunk 还没到：深色底等待，
        // 与开屏背景同色，不闪白、不黑屏。
        <div style={{background: '#0F1F2E', minHeight: '100vh'}} />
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
