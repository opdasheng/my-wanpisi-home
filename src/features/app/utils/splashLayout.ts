/**
 * 开屏「开始创作」按钮的手机布局常量。
 *
 * 真机故障（2026-12-15，用户 iPhone 内置浏览器截图）：按钮贴在屏幕最
 * 底部，右半边被内置浏览器底部工具栏（分享/刷新/指南针）盖住，只露
 * 上半截，点不进主页。根因是开屏用 100vh 排版——内置浏览器里 100vh
 * 包含工具栏底下的区域，按钮按 vh 算的下边距落到可视区之外。
 *
 * 修法：容器高度改 dvh（随工具栏伸缩），按钮底部再额外留足间距，
 * 即使 dvh 在某些 WKWebView 里不收缩，按钮也完整落在工具栏上方。
 */

// 按钮距屏幕底部的最小间距（px）：iPhone 内置浏览器底部工具栏约
// 56-64px 高，再加呼吸空间，取 112px。
export const ENTER_BUTTON_BOTTOM_OFFSET_PX = 112;
// 按钮高度（px）：原 36px 远低于触摸目标下限，取 56px。
export const ENTER_BUTTON_HEIGHT_PX = 56;
// 按钮最小宽度（px），拇指好点中。
export const ENTER_BUTTON_MIN_WIDTH_PX = 196;

/**
 * 按钮容器的下边距 CSS：桌面端保留原来的 12vh 呼吸感，但不小于
 * 手机安全偏移；手机端固定安全偏移 + 系统安全区（Home 指示条）。
 */
export function enterButtonMarginBottom(isDesktop: boolean): string {
  if (isDesktop) {
    return `max(12dvh, ${ENTER_BUTTON_BOTTOM_OFFSET_PX}px)`;
  }
  return `calc(${ENTER_BUTTON_BOTTOM_OFFSET_PX}px + env(safe-area-inset-bottom, 0px))`;
}
