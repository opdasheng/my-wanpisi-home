import { Component, type ErrorInfo, type ReactNode } from 'react';

import { isChunkLoadError, markChunkReloadGuard } from '../utils/lazyWithRetry.ts';

type AppErrorBoundaryProps = {
  children: ReactNode;
  /**
   * 自定义兜底渲染。开屏阶段工作台在底下预挂载时传 () => null，
   * 让开屏页保持可用（按钮可点、点击重试），而不是整页被兜底页替换。
   */
  fallback?: (error: Error, retry: () => void) => ReactNode;
  /** 捕获到错误时通知父级（如标记工作台挂载失败，进入时重试）。 */
  onError?: (error: Error) => void;
  /** 用户点「重新加载工作台」时通知父级换新 lazy 组件重挂。 */
  onRetry?: () => void;
  /** 父级重试时递增此值，边界随之重置。 */
  resetKey?: number;
};

type AppErrorBoundaryState = {
  error: Error | null;
  resetKey?: number;
};

/**
 * 顶层错误边界：渲染崩溃时显示中文兜底页并提供出口，不再整页黑屏。
 * 文案区分 chunk 失效（旧资源，刷新可恢复）与普通渲染崩溃
 * （刷新未必有用，给「重新加载工作台」原地重试 + 刷新两个出口），
 * 不再把所有崩溃都误报为旧资源失效导致刷新循环。
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  // 项目未装 @types/react，显式声明 props 以通过类型检查。
  declare props: AppErrorBoundaryProps;
  declare setState: (partial: Partial<AppErrorBoundaryState>) => void;

  state: AppErrorBoundaryState = { error: null, resetKey: undefined };

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: AppErrorBoundaryProps,
    state: AppErrorBoundaryState,
  ): Partial<AppErrorBoundaryState> | null {
    if (props.resetKey !== state.resetKey) {
      return { error: null, resetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[AppErrorBoundary] 页面渲染崩溃，已显示兜底页:', error, errorInfo);
    this.props.onError?.(error);
  }

  private handleRetry = () => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  private handleReload = () => {
    // 打防循环标记而非清标记：刷新后预加载再失败也不立刻自动刷一轮。
    markChunkReloadGuard();
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback(error, this.handleRetry);
    }

    const isChunkError = isChunkLoadError(error);

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: 'var(--studio-bg, #0F1F2E)',
          color: 'var(--studio-text, #EDF3F7)',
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
            background: 'var(--studio-surface, #16283A)',
            border: '1px solid var(--studio-border, rgba(163,190,208,0.2))',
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
              color: 'var(--studio-muted, #A3BED0)',
            }}
          >
            {isChunkError
              ? '可能是网站刚更新了版本，当前页面引用的旧资源已失效。刷新页面即可恢复，你的项目数据保存在本地，不会丢失。'
              : '工作台刚才没能顺利打开，你的项目数据保存在本地，不会丢失。可以先原地重新加载，还不行再刷新页面。'}
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {!isChunkError ? (
              <button
                type="button"
                onClick={this.handleRetry}
                style={{
                  padding: '10px 28px',
                  borderRadius: '999px',
                  border: '1px solid rgba(157,142,243,0.5)',
                  background: '#9D8EF3',
                  color: '#0F1F2E',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                重新加载工作台
              </button>
            ) : null}
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                padding: '10px 28px',
                borderRadius: '999px',
                border: '1px solid var(--studio-accent-emerald-border, rgba(163,190,208,0.35))',
                background: 'var(--studio-accent-emerald-bg, transparent)',
                color: 'var(--studio-accent-emerald-text, #EDF3F7)',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              刷新页面
            </button>
          </div>
        </div>
      </div>
    );
  }
}
