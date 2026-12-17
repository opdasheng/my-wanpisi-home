// 只在站点文档内查找元素。用独立路由或 iframe 挂载整个站点。
export const $ = selector => document.querySelector(selector);
export const $$ = selector => Array.from(document.querySelectorAll(selector));
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const icon = id => '<svg><use href="#' + id + '"/></svg>';
export const source = new Image();
source.fetchPriority='low';
source.src = new URL('../assets/images/campaign.png', import.meta.url).href;

// 下载不用服务端。稍后释放对象 URL，给浏览器足够的读取时间。
export function save(blob, file) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);
}
