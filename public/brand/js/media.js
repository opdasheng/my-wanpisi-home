import { $, $$ } from './shared.js';
const __videoCache={};
async function videoUrl(name){
  if(__videoCache[name]) return __videoCache[name];
  const counts={cases:36,'orbit7-mobile':32,orbit7:34};
  const parts=await Promise.all(Array.from({length:counts[name]},(_,i)=>fetch('./video-b64/'+name+'-'+i+'.txt').then(r=>r.text())));
  const bin=atob(parts.join('')); const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  return __videoCache[name]=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
}

// 案例长片始终横屏。每次打开都重算屏幕方向，旋转后无需刷新。
export function initMedia({
  pauseAuto,
  pauseStudio
}) {
  const video = $('#film video');

  function modal(id) {
    pauseStudio();
    $(id).showModal();
  }

  // 只有复盘影片固定横屏。六城封面会把对应秒数传给播放器。
  function openPlayer(isCase, start = 0) {
    const phone = matchMedia('(max-width:750px) and (orientation:portrait)').matches;
    const name = isCase ? 'cases' : phone ? 'orbit7-mobile' : 'orbit7';
    $('#film').classList.toggle('cases', isCase);
    video.removeAttribute('src'); videoUrl(name).then(u=>{video.src=u; video.currentTime=start; video.play().catch(()=>{});});
    video.poster = window.__IMG[(isCase ? 'orbit7' : name) + '.jpg'];
    $('#film').setAttribute('aria-label', isCase ? '五组项目复盘' : '让世界看见');
    modal('#film');
    video.currentTime = start;
    video.play().catch(error => {
      if (error.name !== 'AbortError') console.warn('请从播放器手动播放', error);
    });
  }
  $('#caseFilm').onclick = () => openPlayer(true);
  document.addEventListener('click',event => {
    const link = event.target.closest('[data-orbit7]');
    if (link) openPlayer(false, Number(link.dataset.orbit7) || 0);
  });
  const menu = $('.menu');
  menu.onclick = () => menu.setAttribute('aria-expanded', $('#nav').classList.toggle('open'));
  $$('a, [data-contact]').forEach(a => a.addEventListener('click', () => {
    $('#nav').classList.remove('open');
    menu.setAttribute('aria-expanded', false);
    if (a.hash === '#studio') pauseAuto();
  }));
  $$('[data-contact]').forEach(b => b.onclick = () => modal('#talk'));
  $$('dialog').forEach(d => {
    d.querySelector('.x').onclick = () => d.close();
    d.onclick = e => {
      if (e.target === d && e.target.id === 'film') d.close();
    };
  });
  $('#film').onclose = () => {
    video.pause();
    video.currentTime = 0;
  };
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('.wx strong').textContent);
      $('#copynote').textContent = '微信号已复制';
    } catch {
      $('#copynote').textContent = '请长按或选中微信号复制';
    }
  };
  if (matchMedia('(max-width: 750px) and (orientation: portrait)').matches) video.poster = window.__IMG['orbit7-mobile.jpg'];
  const inline=document.querySelector('video[data-inline-film]');
  if(inline){ inline.poster=window.__IMG['orbit7.jpg'];
    inline.addEventListener('play',async()=>{ if(!inline.src){ const phone=matchMedia('(max-width:750px) and (orientation:portrait)').matches; inline.src=await videoUrl(phone?'orbit7-mobile':'orbit7'); inline.play().catch(()=>{}); } },{once:false});
    inline.addEventListener('pointerdown',async()=>{ if(!inline.src){ const phone=matchMedia('(max-width:750px) and (orientation:portrait)').matches; inline.src=await videoUrl(phone?'orbit7-mobile':'orbit7'); } },{once:true});
  }
  return modal;
}
