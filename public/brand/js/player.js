import { $, $$ } from './shared.js';
import { initBrief, setMarket } from './brief.js';

// 使用完整同源 MP4。用户点击时同步 play，避免在网络请求后失去移动端手势授权。
export function initMedia() {
  const film=$('#film'), video=$('#film video'), rail=$('#chapters');
  const notice=$('#filmLoading'), retry=$('#filmRetry'), direct=$('#filmDirect');
  let active=null, solo=null, review=false, promo=false, generation=0, tick=0, timeout=0;
  let pending=null, currentURL='', mode='idle', chapters=[];
  const stamp=n=>'00:'+String(n).padStart(2,'0');
  function modal(id) {
    document.dispatchEvent(new Event('studio:pause'));
    document.dispatchEvent(new Event('orbit:hold'));
    $(id).showModal();
  }
  function display(c) {
    if(!c||active===c)return;
    active=c;
    for(const b of rail.children)b.setAttribute('aria-pressed',String(b.chapter===c));
    $('#mark').textContent=stamp(c.start);
    $('#cue').textContent=c.hook;
    $('#lens').textContent=(c.category?c.category+' · ':'')+c.meaning;
    $('#pitch').textContent=c.city?'用'+c.cn+'这段聊合作':'聊聊这个方向';
  }
  function setReels(reels) {
    chapters=[
      {start:0,cn:'序幕',hook:'让世界看见',meaning:'从天琴座出发，听六座城市用当地语言开场。'},
      ...reels,
      {start:24,cn:'一品三拍',hook:'同一瓶精华，三种开场',meaning:'美国先看产品，日本跟随人物，西班牙从质地切入。'},
      {start:30,cn:'矩阵',hook:'AI 多语言创作',meaning:'在不同账号上，测试适合当地受众的开场。'},
      {start:33,cn:'海信',hook:'海信世界杯项目',meaning:'东南亚六国，累计曝光 3,257 万次。数据来自历史项目复盘。'},
      {start:39,cn:'全球',hook:'一个品牌，全球表达。',meaning:'想让哪座城市先看见你的产品？'}
    ];
    rail.replaceChildren();
    for(const c of chapters){
      const b=document.createElement('button');
      b.chapter=c;
      b.textContent=c.cn;
      b.title=stamp(c.start)+' · '+c.hook;
      b.onclick=()=>seek(c,true);
      rail.append(b);
    }
    active=null;
    if(solo)solo=chapters.find(c=>c.start===solo.start);
    if(film.open&&!review)display(chapterAt(pending??video.currentTime));
  }
  setReels([]);
  function chapterAt(t){return chapters.filter(s=>s.start<=t+.01).pop()||chapters[0]}
  function clear(){
    clearTimeout(timeout);
    notice.hidden=true;
    mode='idle';
  }
  function message(text,action='wait'){
    mode=action;
    notice.hidden=false;
    $('#filmLoadingText').textContent=text;
    retry.hidden=direct.hidden=action==='wait';
    retry.textContent=action==='gesture'?'点击播放':'重新加载';
    direct.href=currentURL;
  }
  function watch(){
    if(!film.open||mode!=='idle')return;
    message('正在缓冲…');
    const epoch=generation;
    timeout=setTimeout(()=>{
      if(epoch===generation&&film.open&&mode==='wait')message('加载时间较长，请重试或单独打开。','retry');
    },9500);
  }
  function fault(reason){
    clear();
    const text={2:'视频请求中断。',3:'浏览器无法解码视频。',4:'无法读取视频，请核对文件地址和格式。'};
    if(reason?.name==='NotAllowedError')message('浏览器需要一次播放确认。','gesture');
    else message(text[video.error?.code]||'视频加载失败。','retry');
  }
  function play(){
    const epoch=++generation;
    clear();
    watch();
    video.play()?.then(()=>{
      if(epoch===generation&&film.open&&!video.paused)clear();
    }).catch(error=>{
      if(epoch===generation&&film.open&&error.name!=='AbortError')fault(error);
    });
  }
  function follow(){
    if(review||promo||!film.open||video.seeking||pending!==null||video.readyState<2)return;
    const t=video.currentTime;
    if(solo){
      const end=chapters[chapters.indexOf(solo)+1]?.start??46.5;
      if(t>=end-.055){
        solo=null;
        video.pause();
        video.currentTime=end-.18;
        return;
      }
    }
    display(chapterAt(t));
  }
  function frame(){
    follow();
    if(film.open&&!review&&!promo&&!video.paused)tick=requestAnimationFrame(frame);
  }
  video.onplaying=()=>{
    if(!film.open){video.pause();return}
    clear();
    cancelAnimationFrame(tick);
    if(!review&&!promo)frame();
  };
  video.onpause=()=>{cancelAnimationFrame(tick);if(mode==='wait'&&video.readyState>=2)clear()};
  video.onwaiting=()=>{if(!video.paused)watch()};
  video.onerror=()=>{if(film.open&&video.error&&video.getAttribute('src'))fault(video.error)};
  video.onseeking=()=>{if(solo&&pending===null&&Math.abs(video.currentTime-solo.start)>.15)solo=null};
  video.onseeked=follow;
  video.ontimeupdate=follow;
  // 到 metadata 之前只记目标。长片不使用短片的计时、停播或章节。
  function position(t){
    pending=t;
    if(video.readyState>=1){
      pending=null;
      if(Math.abs(video.currentTime-t)>.015)video.currentTime=t;
    }
  }
  video.onloadedmetadata=()=>{if(film.open&&pending!==null)position(pending)};
  function seek(c,isolated){
    if(review||promo||!c)return;
    solo=isolated?c:null;
    display(c);
    position(c.start);
    play();
  }
  function load(t){
    generation++;
    video.pause();
    video.src=currentURL;
    video.load();
    position(t);
    play();
  }
  function openPlayer(start=0,isReview=false,isPromo=false){
    review=isReview; promo=isPromo;
    const portrait=matchMedia('(max-width:750px) and (orientation:portrait)').matches;
    const name=review?(portrait?'cases-mobile':'cases'):promo?(portrait?'promo-mobile':'promo'):portrait?'orbit8-mobile':'orbit8';
    currentURL=new URL('../assets/video/'+name+'.mp4',import.meta.url).href;
    film.classList.toggle('portrait',portrait);
    film.classList.toggle('review',review);
    film.classList.toggle('promo',promo);
    film.setAttribute('aria-label',review?'五组项目复盘':promo?'让世界为你停一秒':'让世界看见');
    video.setAttribute('aria-label',review?'五组项目复盘，66 秒':promo?'让世界为你停一秒，40 秒':'让世界看见，内嵌中文字幕');
    video.poster=new URL('../assets/images/'+(review?'orbit8':promo?'promo':name)+'.jpg',import.meta.url).href;
    solo=null;
    if(!review&&!promo){
      display(chapterAt(start));
      if(start>0)solo=active;
    }
    modal('#film');
    film.scrollTop=0;
    load(start);
  }
  retry.onclick=()=>{
    if(mode==='gesture')play();
    else load(pending??(video.currentTime||solo?.start||0));
  };
  $('#again').onclick=()=>seek(active,true);
  $('#continue').onclick=()=>{solo=null;play()};
  $('#pitch').onclick=()=>{
    if(!active||review||promo)return;
    video.pause();
    film.close();
    setMarket(active.city?active.cn:'',active);
    openBrief(false);
  };
  $('#caseReview').onclick=()=>openPlayer(0,true);
  $('#caseFilm').onclick=()=>openPlayer(33);
  $('#watchPromo').onclick=()=>openPlayer(0,false,true);
  document.addEventListener('click',e=>{
    const link=e.target.closest('[data-orbit8]');
    if(link)openPlayer(Number(link.dataset.orbit8)||0);
  });
  const menu = $('.menu');
  menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
  $$('a, [data-contact]').forEach(a => a.addEventListener('click', () => {
    $('#nav').classList.remove('open');
    menu.setAttribute('aria-expanded', false);
    if (a.hash === '#studio') document.dispatchEvent(new Event('studio:manual'));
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
  film.onclose=()=>{
    if(film.open)return;
    generation++;
    clear();
    solo=null;
    pending=null;
    cancelAnimationFrame(tick);
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
  return {modal,setReels};
}
