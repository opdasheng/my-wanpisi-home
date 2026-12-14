import { lazy, type ComponentType } from 'react';

/**
 * 懒加载 chunk 失效兜底。
 *
 * 发版后，旧标签页引用的旧哈希 chunk 已被新部署替换，动态导入会 404。
 * 这里先自动重试一次（覆盖瞬时网络抖动）；仍失败且确认是 chunk 加载
 * 错误时整页刷新一次拿新资源。用 sessionStorage 记录上次自动刷新时间，
 * 30 秒内只自动刷一次，防止刷新死循环；超过防循环窗口仍失败时把错误
 * 抛给顶层错误边界，显示中文兜底页手动刷新。
 *
 * 注意：只有 chunk 加载错误才自动刷新。渲染崩溃、模块顶层抛错等非
 * chunk 错误刷新也治不好，自动刷新只会造成「弹窗→刷新→弹窗」循环
 * （2026-12-15 导航 hue 缺失渲染崩溃被误报为旧资源失效即此例），
 * 这类错误直接抛给错误边界，并由边界区分文案。
 */

const CHUNK_RELOAD_STORAGE_KEY = 'oneflow:chunk-reload-at';
export const CHUNK_RELOAD_GUARD_MS = 30_000;
const RETRY_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /loading chunk [\w-]+ failed/i,
  /chunkloaderror/i,
  /failed to load module script/i,
];

/** 是否为动态导入 chunk 失效类错误（旧哈希资源 404 / 部署切换）。 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) {
    return false;
  }
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(name) || pattern.test(message));
}

/**
 * 是否应该为这次失败自动整页刷新：必须是 chunk 错误，且距上次自动
 * 刷新已超过防循环窗口。纯函数，便于测试死锁防护。
 */
export function shouldAutoReload(
  error: unknown,
  lastReloadAt: number,
  now: number,
): boolean {
  if (!isChunkLoadError(error)) {
    return false;
  }
  if (Number.isFinite(lastReloadAt) && lastReloadAt > 0 && now - lastReloadAt < CHUNK_RELOAD_GUARD_MS) {
    return false;
  }
  return true;
}

/** 是否允许本次自动刷新；允许时顺手记录时间戳。存储不可用时不自动刷，避免死循环。 */
function claimAutoReload(error: unknown): boolean {
  try {
    const lastReloadAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || 0);
    const now = Date.now();
    if (!shouldAutoReload(error, lastReloadAt, now)) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

/**
 * 手动刷新前打上防循环标记：刷新后若预加载仍失败，不再立刻自动
 * 刷新一轮（旧逻辑是清标记，导致手动刷新→自动刷新→弹窗的循环）。
 */
export function markChunkReloadGuard(): void {
  try {
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
  } catch {
    // 存储不可用时忽略，手动刷新本身不受影响。
  }
}

/** @deprecated 旧逻辑清标记会造成刷新循环，保留导出兼容，改为打标记。 */
export function clearChunkReloadGuard(): void {
  markChunkReloadGuard();
}

export type ImportWithRetryOptions = {
  /**
   * 重试仍失败时是否整页刷新拿新资源。视图类懒加载默认刷新；
   * 生成/上传等服务类动态导入传 false，避免打断进行中的操作，改为抛中文错误。
   * 开屏预加载也传 false：预加载失败不能劫持落地页，用户点进入时再重试。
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
      if (
        options.reloadOnFailure !== false &&
        typeof window !== 'undefined' &&
        claimAutoReload(retryError)
      ) {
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

/** React.lazy 的带兜底版本：导入失败自动重试一次，chunk 失效自动刷新一次拿新版本资源。 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(() => importWithRetry(factory));
}
