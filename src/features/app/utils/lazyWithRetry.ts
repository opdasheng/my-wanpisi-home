import { lazy, type ComponentType } from 'react';

/**
 * 懒加载 chunk 失效兜底。
 *
 * 发版后，旧标签页引用的旧哈希 chunk 已被新部署替换，动态导入会 404。
 * 这里先自动重试一次（覆盖瞬时网络抖动）；仍失败则整页刷新一次拿新资源。
 * 用 sessionStorage 记录上次自动刷新时间，30 秒内只自动刷一次，防止刷新死循环；
 * 超过防循环窗口仍失败时把错误抛给顶层错误边界，显示中文兜底页手动刷新。
 */

const CHUNK_RELOAD_STORAGE_KEY = 'oneflow:chunk-reload-at';
const CHUNK_RELOAD_GUARD_MS = 30_000;
const RETRY_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** 是否允许本次自动刷新；允许时顺手记录时间戳。存储不可用时不自动刷，避免死循环。 */
function claimAutoReload(): boolean {
  try {
    const lastReloadAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || 0);
    const now = Date.now();
    if (Number.isFinite(lastReloadAt) && now - lastReloadAt < CHUNK_RELOAD_GUARD_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

/** 手动刷新前清掉防循环标记，让刷新后的页面还能再享受一次自动恢复。 */
export function clearChunkReloadGuard(): void {
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    // 存储不可用时忽略，手动刷新本身不受影响。
  }
}

export type ImportWithRetryOptions = {
  /**
   * 重试仍失败时是否整页刷新拿新资源。视图类懒加载默认刷新；
   * 生成/上传等服务类动态导入传 false，避免打断进行中的操作，改为抛中文错误。
   */
  reloadOnFailure?: boolean;
  /** 不刷新时抛出的可理解中文错误文案。 */
  failureMessage?: string;
};

export async function importWithRetry<T>(
  factory: () => Promise<T>,
  options: ImportWithRetryOptions = {},
): Promise<T> {
  try {
    return await factory();
  } catch {
    // 第一次失败可能是瞬时网络抖动，稍等后重试一次。
    await sleep(RETRY_DELAY_MS);
    try {
      return await factory();
    } catch (retryError) {
      if (options.reloadOnFailure !== false && typeof window !== 'undefined' && claimAutoReload()) {
        window.location.reload();
        // 页面正在刷新，返回一个永不落定的 Promise，避免刷新前闪现错误界面。
        return new Promise<T>(() => {});
      }
      if (options.failureMessage) {
        throw new Error(options.failureMessage);
      }
      throw retryError;
    }
  }
}

/** React.lazy 的带兜底版本：导入失败自动重试一次，仍失败自动刷新一次拿新版本资源。 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(() => importWithRetry(factory));
}
