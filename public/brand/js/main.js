import { setupOrbit } from './voyage.js';
import { initStudio } from './studio.js';
import { initWorld } from './world.js';
import { initVortex } from './vortex.js';
import { showCase } from './cases.js';

// 以模块地址为基准，兼容 /、/brand/、/oneflow/marketing/ 等静态前缀。
async function load(key) {
  const url = new URL('../data/' + key + '.json', import.meta.url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(key + '.json HTTP ' + response.status);
  return response.json();
}

function report(error) {
  console.error('NOP AI Orbit', error);
  const notice = document.getElementById('load-error');
  notice.hidden = false;
  notice.textContent = '部分内容暂时无法加载，请刷新页面重试。';
}

// 三组数据独立加载。地球数据异常时仍能看视频、联系团队和编辑分镜。
load('studio').then(initStudio).catch(report);
load('cases').then(showCase).catch(report);
const keys = ['cities', 'categories', 'routes', 'timezones', 'city-labels', 'land', 'orbit'];
Promise.all(keys.map(async key => [key, await load(key)]))
  .then(entries => initWorld(Object.fromEntries(entries)))
  .catch(report);
initVortex();
Promise.all([load('orbit'), load('timezones'), load('city-labels')])
  .then(args => setupOrbit(...args)).catch(report);
