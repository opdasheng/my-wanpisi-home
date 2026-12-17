import { setMarket } from './brief.js';
import {$, $$, reduce, icon} from './shared.js';
import {createSpace} from './space.js';

// Three chapters share one clock. Manual selection always hands control back to the visitor.
export function setupOrbit(data,zones,labels) {
  const host=$('#voyage'),directory=$('#directory');
  const names=new Intl.DisplayNames('zh-CN',{type:'region'});
  const english=new Intl.DisplayNames('en',{type:'region'});
  const lookup=new Map(data.nodes.map(n=>[n.iso,n]));
  const countries=new Map(data.nodes.map(n=>[n.iso,names.of(n.iso)]));
  const timeZones=new Map(zones.map(z=>[z.city,z.timeZone]));
  const display=n=>n.name||countries.get(n.iso);
  let chapter=0, cityIndex=0, group=-1, chosen=null, playing=false, elapsed=0;
  let filter=-1, locked=reduce, transition=false;
  const times=[.3,21,19.2];
  const modes=[
    ['AI GLOBAL MARKETING','让世界看见','用 AI 创作多语种短视频，','让 TikTok 账号矩阵把品牌带到当地。','探索六座城市','LYRA','天琴座 · 启航点'],
    ['CITY SPOTLIGHT','六城接力','','','查看当地排期','EARTH','点击城市 · 观看片段'],
    ['GLOBAL NETWORK','全球网络','转动地球，寻找下一个市场。','选择大洲，或点亮一个国家或地区。','查找目的地','EARTH','拖动地球 · 点选光点']
  ];
  const scenes=data.reels.map((v,index)=>({...lookup.get(v.iso),...v,index,name:v.cn}));
  const space=createSpace(host,data,{name:display,advance,hold,pick});
  function button(text,action,pressed){
    const b=document.createElement('button');
    b.textContent=text;b.onclick=action;
    if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
    return b;
  }
  function sync() {
    $('#runTrip').innerHTML=icon(playing?'pause':'play');
    $('#runTrip').setAttribute('aria-label',playing?'暂停巡航':'自动巡航');
    $('#runTrip').title=playing?'暂停巡航':'自动巡航';
  }
  function hold(){
    playing=false;sync();
  }
  function track(){
    const buttons=$$('#track button'),b=buttons[chapter];
    const f=playing?Math.min(1,elapsed/times[chapter]):0;
    const center=a=>a.offsetLeft+a.offsetWidth/2;
    const x=center(b)*(1-f)+center(buttons[Math.min(2,chapter+1)])*f;
    $('#track').style.setProperty('--traveled',x+'px');
  }
  function advance(dt,travel){
    if(transition){
      const dim=travel>.09&&travel<.71;
      $('#narrative').style.opacity=dim?'0':'1';
      if(travel>=1)transition=false;
    }
    if(!playing||travel<1)return;
    const before=Math.floor(elapsed*10);
    elapsed+=dt;
    if(before!==Math.floor(elapsed*10))track();
    if(elapsed>=times[chapter]){
      if(chapter===2){hold();group=-1;chosen=null;show();return}
      jump(chapter+1,true);
      return;
    }
    if(chapter===1){
      const i=Math.floor(elapsed/3.5);
      if(i!==cityIndex){cityIndex=i;show()}
    }
    if(chapter===2){
      const i=Math.floor(elapsed/2.4)-1;
      if(i!==group && i>=0 && i<7){
        group=i;chosen=lookup.get(data.regions[group].hub);show();
      }
    }
  }
  function clock(){
    if(!chosen)return;
    const zone=timeZones.get(chosen.city);
    $('#localClock').textContent=zone?new Intl.DateTimeFormat('zh-CN',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()):'';
  }
  function pick(n){
    hold();
    if(Number.isInteger(n.index)){cityIndex=n.index;show();return;}
    chapter=2;chosen=n;group=n.region;show();
  }
  function show(launch=false){
    const [tag,title,first,second,cta,code,hint]=modes[chapter];
    const stations=$('#stations'),isCity=chapter===1;
    host.dataset.stop=String(chapter);
    stations.replaceChildren();stations.hidden=chapter===0;
    if(isCity){
      chosen=scenes[cityIndex];
      scenes.forEach((scene,i)=>{
        const tile=button('',()=>{hold();cityIndex=i;show()},i===cityIndex);
        tile.setAttribute('aria-label',scene.cn+' · '+scene.category);
        tile.style.setProperty('--frame','url("'+new URL('../assets/images/relay'+Math.floor(scene.asset/3)+'.webp',import.meta.url).href+'")');
        tile.style.setProperty('--pos',[1,50,99][scene.asset%3]+'%');
        tile.textContent=scene.cn;
        stations.append(tile);
      });
    }else if(chapter===2){
      data.regions.forEach(({name,hub},i)=>stations.append(button(name,()=>{
        hold();group=i;chosen=lookup.get(hub);show();
      },group===i)));
    }
    if(chosen&&!playing) setMarket(isCity?chosen.cn:display(chosen),isCity?chosen:null);
    const zone=chosen&&timeZones.has(chosen.city);
    const local=chosen&&(labels[chosen.city]||chosen.city);
    const focus=chapter===2&&chosen;
    $('#chapter').textContent=isCity?chosen.title+'   /   0'+(cityIndex+1):tag;
    $('#chapterName').textContent=isCity?chosen.cn:title;
    const line=$('#chapterText');
    if(isCity){
      const quote=document.createElement('b');
      quote.dir='auto';quote.textContent=chosen.hook;
      line.replaceChildren(quote,document.createElement('br'),chosen.category+' · '+chosen.meaning);
    }else{
      line.replaceChildren(focus?display(chosen)+' · '+local:first,document.createElement('br'),
      focus?(zone?'按当地时间规划下一次发布。':'此处仅展示地理位置。'):second);
    }
    $('#go span').textContent=focus&&zone?'查看当地排期':cta;
    const play=$('#watchOrbit');
    play.dataset.orbit8=isCity?chosen.start:0;
    play.innerHTML=icon('play')+(isCity?'播放此段':'互动短片 <small>46.5 秒</small>');
    $('#scope').hidden=chapter!==2;
    $('#scope').textContent='249 个地理节点仅作位置示意，实际服务依当地政策而定。';
    $('#readout').hidden=!chosen;
    $('#placeLabel').textContent=chosen?chosen.iso:'';
    clock();
    $('#beacon').textContent=code;$('#hint').textContent=hint;
    $$('#track button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===chapter)));
    track();sync();
    transition=launch&&!locked;
    $('#narrative').style.opacity=transition?'0':'1';
    space.scene(chapter,chosen,group,transition);
  }
  function jump(n,play=false){
    const launch=chapter===0&&n===1;
    chapter=n;cityIndex=0;group=-1;chosen=null;elapsed=0;
    playing=play;show(launch);
  }
  function auto(){
    if(playing){
      hold();space.freeze(true);locked=true;
    }else{
      locked=false;space.freeze(false);
      if(chapter===0||chapter===2&&elapsed>=times[2])jump(1,true);
      else{playing=true;elapsed=(chapter===1)?cityIndex*3.5:elapsed;sync()}
    }
  }
  const sphere=$('#universe');
  sphere.addEventListener('click',()=>{if(chapter===0)$('#go').click()});
  sphere.addEventListener('keydown',e=>{if(chapter===0&&e.key==='Enter')$('#go').click()});
  document.addEventListener('orbit:hold',hold);
  $('#runTrip').onclick=auto;
  $('#watchOrbit').addEventListener('click',hold);
  $$('#track button').forEach(b=>b.onclick=()=>{
    locked=reduce;space.freeze(locked);jump(+b.dataset.page);
    // 章节导航在屏幕下沿。切换后让新城市和球体同时进入视野。
    host.scrollIntoView({block:'start',behavior:'instant'});
  });
  $('#go').onclick=()=>{
    if(!chapter){space.freeze(reduce);locked=reduce;jump(1,!reduce)}

    else if(chosen&&timeZones.has(chosen.city)){
      hold();document.dispatchEvent(new CustomEvent('orbit:choose',{detail:{city:chosen.city, route:chapter===1?'reels':undefined}}));
    }else openDirectory();
  };
  const input=$('#countryQuery'),list=$('#placeList');
  const sorted=[...data.nodes].sort((a,b)=>display(a).localeCompare(display(b),'zh-CN'));
  function results(){
    const q=input.value.trim().toLowerCase();
    list.replaceChildren();
    for(const n of sorted){
      if(filter>=0&&n.region!==filter) continue;
      const key=[display(n),english.of(n.iso),n.iso,n.city,labels[n.city]].join(' ').toLowerCase();
      if(!key.includes(q))continue;
      const b=button(display(n),()=>{
        directory.close();pick(n);host.scrollIntoView({block:'start'});
      });
      const code=document.createElement('small');code.textContent=n.iso;
      b.prepend(code);list.append(b);
    }
    if(!list.childElementCount)list.textContent='未找到目的地，请换一个名称。';
    list.scrollTop=0;
  }
  function filters(){
    const regionBar=$('#continents');regionBar.replaceChildren();
    ['全部',...data.regions.map(r=>r.name)].forEach((name,i)=>{
      regionBar.append(button(name,()=>{filter=i-1;filters()},filter===i-1));
    });
    results();
  }
  function openDirectory(){
    hold();filter=-1;input.value='';filters();directory.showModal();input.focus();
  }
  input.oninput=results;
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();list.querySelector('button')?.click()}};
  $('#findCountry').onclick=openDirectory;
  data.reels.forEach(item=>{
    const cell=document.createElement('div');
    const tile=button('',null);tile.className='cut';tile.dataset.orbit8=item.start;
    tile.setAttribute('aria-label',item.cn+'，从第 '+item.start+' 秒播放');
    tile.style.setProperty('--grid', 'url("' + new URL('../assets/images/relay' + Math.floor(item.asset / 3) + '.webp', import.meta.url).href + '")');
    tile.style.setProperty('--pos',[1,50,99][item.asset%3]+'%');
    tile.innerHTML=icon('play')+'<strong></strong><small></small>';
    tile.querySelector('strong').textContent=item.cn;
    tile.querySelector('small').textContent=item.category;
    const clockButton=button('查看当地排期',()=>document.dispatchEvent(new CustomEvent('orbit:choose',{detail:{city:item.city, route:'reels'}})));
    clockButton.className='localLink';clockButton.setAttribute('aria-label',item.cn+'当地排期');
    cell.append(tile,clockButton);$('#filmstrip').append(cell);
  });
  show();setInterval(clock,15000);addEventListener('resize',track);
}
