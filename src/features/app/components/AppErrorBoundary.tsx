import { Component, type ErrorInfo, type ReactNode } from 'react';

import { clearChunkReloadGuard } from '../utils/lazyWithRetry.ts';

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

/**
 * 顶层错误边界：渲染崩溃（常见于发版后旧标签页引用失效 chunk）时
 * 显示中文兜底页并提供刷新按钮，不再整页黑屏。
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  // 项目未装 @types/react，显式声明 props 以通过类型检查。
  declare props: AppErrorBoundaryProps;

  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AppErrorBoundary] 页面渲染崩溃，已显示兜底页:', error, errorInfo);
  }

  private handleReload = () => {
    clearChunkReloadGuard();
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'var(--studio-bg)',
          color: 'var(--studio-text)',
          fontFamily: 'var(--font-sans)',
        }}
      >
        <div
          style={{
            maxWidth: '420px',
            width: '100%',
            textAlign: 'center',
            padding: '36px 32px',
            borderRadius: '16px',
            background: 'var(--studio-surface)',
            border: '1px solid var(--studio-border)',
            boxShadow: 'var(--studio-panel-shadow)',
          }}
        >
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '12px' }}>
            页面加载出了点问题
          </div>
          <p
            style={{
              margin: '0 0 24px',
              fontSize: '14px',
              lineHeight: 1.7,
              color: 'var(--studio-muted)',
            }}
          >
            可能是网站刚更新了版本，当前页面引用的旧资源已失效。
            刷新页面即可恢复，你的项目数据保存在本地，不会丢失。
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              padding: '10px 28px',
              borderRadius: '999px',
              border: '1px solid var(--studio-accent-emerald-border)',
              background: 'var(--studio-accent-emerald-bg)',
              color: 'var(--studio-accent-emerald-text)',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            刷新页面
          </button>
        </div>
      </div>
    );
  }
}
