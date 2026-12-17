import { setupOrbit } from './voyage.js';
import { initStudio } from './timeline.js';
import { initMedia } from './player.js';
import { initWorld } from './world.js';
import { initVortex } from './vortex.js';
import { showCase } from './cases.js';

// 以模块地址为基准，兼容 /、/brand/、/oneflow/marketing/ 等静态前缀。
if(window.top!==window.self)document.documentElement.classList.add('embedded');
const cache = new Map();
function load(key){
  if(!cache.has(key)){
    const p=readJSON(key).catch(error=>{
      if(cache.get(key)===p)cache.delete(key);
      throw error;
    });
    cache.set(key,p);
  }
  return cache.get(key);
}
async function readJSON(key) {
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
// 播放器绑定不等待地球和创作台。局部数据请求失败时复盘与品牌仍可打开。
const player=initMedia();
load('orbit').then(data=>player.setReels(data.reels)).catch(report);
load('studio').then(studio=>initStudio(studio,player.modal)).catch(report);
load('cases').then(showCase).catch(report);
// 地球数据(land 160K)+漩涡画布都在首屏下方:延后到空闲/首次滚动再初始化,
// 首屏文字与品牌片入口先出,不等它们。播放器/复盘/六城旅程保持立即绑定。
const keys = ['cities', 'categories', 'routes', 'timezones', 'city-labels', 'land', 'orbit'];
let worldTask, wanted, vortexStarted=false;
function ensureWorld(){
  if(!worldTask){
    worldTask=Promise.all(keys.map(async key => [key, await load(key)]))
      .then(entries => initWorld(Object.fromEntries(entries)))
      .catch(error=>{ worldTask=undefined; throw error; });
  }
  return worldTask;
}
function startHeavy(){
  ensureWorld().catch(report);
  if(!vortexStarted){ vortexStarted=true; try{initVortex();}catch(e){vortexStarted=false;report(e);} }
}
// 同步注册:首次点击「查看当地排期」时地球可能还没初始化,
// 先记住最后一次选择,初始化完成后立即执行,不丢事件;失败可再次点击重试。
document.addEventListener('orbit:choose', async ({detail}) => {
  wanted=detail;
  try{
    const selectCity=await ensureWorld();
    if(wanted===detail){ wanted=undefined; selectCity(detail); }
  }catch(error){ report(error); }
});
addEventListener('scroll',startHeavy,{once:true,passive:true});
if(window.requestIdleCallback)requestIdleCallback(startHeavy,{timeout:2500});
else setTimeout(startHeavy,1200);
Promise.all([load('orbit'), load('timezones'), load('city-labels')])
  .then(args => setupOrbit(...args)).catch(report);
