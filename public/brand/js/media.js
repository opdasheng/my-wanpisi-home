import { $, $$ } from './shared.js';
import { initBrief, setMarket } from './brief.js';
const __videoCache={};
const __videoPending={};
async function fetchPart(url){
  let lastErr;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const r=await fetch(url);
      if(!r.ok) throw new Error('HTTP '+r.status+' '+url);
      return await r.text();
    }catch(e){
      lastErr=e;
      if(attempt<2) await new Promise(res=>setTimeout(res,400*(attempt+1)));
    }
  }
  throw lastErr;
}
function videoUrl(name,onProgress){
  if(__videoCache[name]) return Promise.resolve(__videoCache[name]);
  if(__videoPending[name]) return __videoPending[name];
  const counts={cases:36,'orbit8-mobile':63,orbit8:64};
  const total=counts[name];
  let done=0;
  __videoPending[name]=(async()=>{
    try{
      const parts=await Promise.all(Array.from({length:total},(_,i)=>
        fetchPart('./video-b64/'+name+'-'+i+'.txt').then(t=>{done++;onProgress&&onProgress(done,total);return t;})
      ));
      const bin=atob(parts.join('')); const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      return __videoCache[name]=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
    }finally{
      delete __videoPending[name];
    }
  })();
  return __videoPending[name];
}


// 秒数对应横竖两条母版。点城市单独播放，正常看全片不会在段落之间停顿。
export function initMedia({ reels, pauseAuto, pauseStudio }) {
  const film=$('#film'), video=$('#film video'), rail=$('#chapters');
  const chapters=[
    {start:0,cn:'序幕',hook:'让世界看见',meaning:'从天琴座出发，听六座城市用当地语言开场。'},
    ...reels,
    {start:24,cn:'一品三拍',hook:'同一瓶精华，三种开场',meaning:'美国先看产品，日本跟随人物，西班牙从质地切入。'},
    {start:30,cn:'矩阵',hook:'AI 多语言创作',meaning:'在不同账号上，测试适合当地受众的开场。'},
    {start:33,cn:'海信',hook:'海信世界杯项目',meaning:'东南亚六国，累计曝光 3,257 万次。数据来自历史项目复盘。'},
    {start:39,cn:'全球',hook:'一个品牌，全球表达。',meaning:'想让哪座城市先看见你的产品？'}
  ];
  const stamp=n=>'00:'+String(n).padStart(2,'0');
  let active=null, solo=null, review=false;
  const loading=$('#filmLoading'), loadingText=$('#filmLoadingText'), retryBtn=$('#filmRetry');
  let loadToken=0, retryAction=null;
  function showLoading(text){
    if(!loading)return;
    loading.hidden=false;
    retryBtn.hidden=true;
    loadingText.textContent=text;
  }
  function hideLoading(){ if(loading)loading.hidden=true; }
  function showLoadError(retry){
    if(!loading)return;
    loading.hidden=false;
    loadingText.textContent='视频加载失败，请检查网络后重试';
    retryBtn.hidden=false;
    retryAction=retry;
  }
  if(retryBtn)retryBtn.onclick=()=>{ if(retryAction)retryAction(); };
  video.addEventListener('canplay',hideLoading);
  function loadVideo(name,onReady){
    const token=++loadToken;
    showLoading('视频加载中… 0%');
    videoUrl(name,(done,total)=>{
      if(token===loadToken)showLoading('视频加载中… '+Math.round(done/total*100)+'%');
    }).then(u=>{
      if(token!==loadToken)return;
      video.src=u;
      onReady();
    }).catch(err=>{
      console.warn('video load failed',name,err);
      if(token===loadToken)showLoadError(()=>loadVideo(name,onReady));
    });
  }
  function modal(id) {
    pauseStudio();
    document.dispatchEvent(new Event('orbit:hold'));
    $(id).showModal();
  }
  function display(c) {
    if(!c||active===c)return;
    active=c;
    for(const b of rail.children) b.setAttribute('aria-pressed',String(b.chapter===c));
    $('#mark').textContent=stamp(c.start);
    $('#cue').textContent=c.hook;
    $('#lens').textContent=(c.category?c.category+' · ':'')+c.meaning;
    $('#pitch').textContent=c.city?'用'+c.cn+'这段聊合作':'聊聊这个方向';
  }
  function play(){
    video.play().catch(e=>{if(e.name!=='AbortError') video.controls=true});
  }
  function seek(c,isolated){
    solo=isolated?c:null;
    display(c);
    video.currentTime=c.start;
    play();
  }
  function follow(){
    if(review||!film.open||video.seeking)return;
    const t=video.currentTime;
    if(solo){
      const end=chapters[chapters.indexOf(solo)+1]?.start??46.5;
      if(t>=end-.055){
        video.pause();
        video.currentTime=end-.18;
        solo=null;
        return;
      }
    }
    display(chapters.filter(s=>s.start<=t+.01).pop());
  }
  // 逐帧计时只在播放时运行。原生拖动进度条随时退出单段模式。
  let tick;
  video.onplay=()=>{
    cancelAnimationFrame(tick);
    function frame(){follow();if(!video.paused)tick=requestAnimationFrame(frame)}
    tick=requestAnimationFrame(frame);
  };
  video.onseeking=()=>{if(solo&&Math.abs(video.currentTime-solo.start)>.12)solo=null};
  video.onseeked=follow;
  video.ontimeupdate=follow;
  for(const c of chapters){
    const b=document.createElement('button');
    b.chapter=c;
    b.textContent=c.cn;
    b.title=stamp(c.start)+' · '+c.hook;
    b.onclick=()=>seek(c,true);
    rail.append(b);
  }
  function openPlayer(start=0) {
    review=false;
    const portrait=matchMedia('(max-width:750px) and (orientation:portrait)').matches;
    const name=portrait?'orbit8-mobile':'orbit8';
    film.classList.toggle('portrait',portrait);
    film.setAttribute('aria-label','让世界看见');
    video.poster=window.__IMG[name+'.jpg'];
    video.removeAttribute('src'); loadVideo(name,()=>seek(chapters.find(c=>c.start===start)||chapters[0],start>0));
    video.setAttribute('aria-label','让世界看见，内嵌中文字幕');
    modal('#film');
  }
  $('#again').onclick=()=>seek(active,true);
  $('#continue').onclick=()=>{solo=null;play()};
  $('#pitch').onclick=()=>{
    video.pause();
    const c=active;
    film.close();
    setMarket(c.city?c.cn:'',c);
    openBrief(false);
  };
  $('#caseFilm').onclick=()=>openPlayer(33);
  // V7 六国复盘长片原位保留（66 秒），与 V8 海信片段入口并排。
  $('#caseReview').onclick=()=>{
    review=true; solo=null;
    film.classList.remove('portrait');
    film.setAttribute('aria-label','五组项目复盘');
    video.poster=window.__IMG['orbit8.jpg'];
    video.removeAttribute('src');
    loadVideo('cases',()=>{video.currentTime=0; play();});
    video.setAttribute('aria-label','五组项目复盘，66 秒');
    modal('#film');
  };
  document.addEventListener('click',e=>{
    const link=e.target.closest('[data-orbit8]');
    if(link)openPlayer(Number(link.dataset.orbit8)||0);
  });
  const menu = $('.menu');
  menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
  $$('a, [data-contact]').forEach(a => a.addEventListener('click', () => {
    $('#nav').classList.remove('open');
    menu.setAttribute('aria-expanded', false);
    if (a.hash === '#studio') pauseAuto();
  }));
  const openBrief=initBrief(modal);
  $$('[data-contact]').forEach(b=>b.onclick=()=>openBrief(b.classList.contains('primary')));
  $$('dialog').forEach(d=>{
    d.querySelector('.x').onclick=()=>d.close();
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
    });
  });
  film.onclose=()=>{video.pause();solo=null;cancelAnimationFrame(tick);hideLoading()};
  // 桌面端空闲预取横版分片，点卡即播；手机竖屏不预取省流量。
  const prefetchName=()=>matchMedia('(max-width:750px) and (orientation:portrait)').matches?null:'orbit8';
  const prefetch=()=>{const n=prefetchName(); if(n)videoUrl(n).catch(()=>{});};
  if('requestIdleCallback' in window)requestIdleCallback(prefetch,{timeout:5000});
  else setTimeout(prefetch,3000);
  document.addEventListener('pointerover',e=>{
    if(e.target.closest&&e.target.closest('[data-orbit8]'))prefetch();
  },{once:true});
  return modal;
}
