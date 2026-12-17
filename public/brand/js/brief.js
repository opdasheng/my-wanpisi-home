import {$,$$} from './shared.js';

// 只在当前页面保留访客主动选择的方向。不经网络，不写本地存储。
let selection={market:'',scene:null};
export function setMarket(market,scene=null){ selection={market,scene} }
export function initBrief(modal){
  const market=$('#targetMarket'),product=$('#productName'),draft=$('#briefText'),status=$('#copynote');
  const goal=()=>$('#goals [aria-pressed=true]').textContent;
  const brand=()=>product.value.trim()||'我们的产品';
  const place=()=>market.value.trim()||'待定市场';
  const reference=()=>selection.scene?selection.scene.cn+' · '+selection.scene.hook:'';
  function update(){
    status.textContent='';
    $('#forget').hidden=!selection.scene;
    draft.value='Luffy 你好！我想为'+brand()+(market.value.trim()?'在'+place():'')+'做 TikTok 推广，目标是'+goal()+'。'+
      (reference()?'喜欢「'+reference()+'」这个方向。':'')+'方便聊聊首批短视频怎么拍吗？';
  }
  function select(b){
    for(const el of $$('#goals button'))el.setAttribute('aria-pressed',String(b===el));
    update();
  }
  for(const b of $$('#goals button'))b.onclick=()=>select(b);
  $('#forget').onclick=()=>{selection.scene=null;update()};
  market.oninput=()=>{selection.market=market.value;update()};
  product.oninput=update;
  async function copy(el,label){
    try{
      await navigator.clipboard.writeText(el.value||el.textContent);
      status.textContent=label+'已复制';
    }catch{
      const range=document.createRange();
      range.selectNodeContents(el);
      const s=getSelection();s.removeAllRanges();s.addRange(range);
      if(el.select)el.select();
      status.textContent='请长按或按复制快捷键复制'+label;
    }
  }
  $('#copy').onclick=()=>copy($('.wx strong'),'微信号');
  $('#copyDraft').onclick=()=>copy(draft,'需求');
  $('#makeCard').onclick=async()=>{
    $('#makeCard').disabled=true;
    status.textContent='正在生成创意卡…';
    try{
      const blob=await poster({brand:brand(),market:place(),goal:goal(),scene:selection.scene});
      if(!$('#talk').open)return;
      const url=URL.createObjectURL(blob);
      $('#getCard').href=url;
      $('#cardPreview').src=url;
      $('#cardView').onclose=()=>URL.revokeObjectURL(url);
      status.textContent='创意卡已生成';
      modal('#cardView');
    }catch{status.textContent='无法保存图片，请复制上方需求'}finally{$('#makeCard').disabled=false}
  };
  return demo=>{
    market.value=selection.market;
    if(demo)select($('#goals button:last-child'));
    update();
    modal('#talk');
    $('#talk').scrollTop=0;
  };
}

// 1080 × 1440 私人创意卡，图片均取自同源素材。生成时固定输入，避免异步读取串场。
async function poster({brand,market,goal,scene}){
  const c=document.createElement('canvas');c.width=1080;c.height=1440;
  const g=c.getContext('2d'),img=new Image(),portrait=scene?.asset!=null;
  img.src=new URL('../assets/images/'+(portrait?'relay'+Math.floor(scene.asset/3)+'.webp':'orbit8.jpg'),import.meta.url);
  await img.decode();
  g.fillStyle='#090818';g.fillRect(0,0,1080,1440);
  if(portrait){
    const w=img.width/3;
    g.drawImage(img,w*(scene.asset%3)+6,6,w-12,w*1.5-14,348,0,732,1090);
  }else g.drawImage(img,0,0,1450,816);
  for(const [x,y,u,v] of [[0,0,930,0],[0,395,0,1030]]){
    const grad=g.createLinearGradient(x,y,u,v);
    grad.addColorStop(0,u?'#090818':'#09081800');
    grad.addColorStop(.38,u?'#090818ec':'#09081844');
    grad.addColorStop(1,u?'#09081800':'#090818');
    g.fillStyle=grad;g.fillRect(0,0,1080,1090);
  }
  function text(s,y,size,weight=500,color='#ffffff'){
    g.fillStyle=color;g.font=weight+' '+size+'px "PingFang SC","Microsoft Yahei",sans-serif';
    g.fillText(s,66,y,948);
  }
  function wrap(s,y){
    let line='';
    g.font='500 43px sans-serif';
    for(const ch of s){
      if(g.measureText(line+ch).width>915){text(line,y,43);line='';y+=58}
      line+=ch;
    }
    text(line,y,43);
  }
  text('NOP AI',102,54,700);text('CREATIVE BRIEF',160,26,500,'#bea8ff');
  text(scene?.cn||'让世界看见',668,98,700);
  text(scene?.hook||'一个品牌，全球表达。',788,65);
  text(scene?.meaning||'多语种短视频创意',856,32,400,'#ddd6ff');
  text('品牌与产品',961,28,500,'#b29aff');wrap(brand,1024);
  text('目标市场    /    '+goal,1143,28,500,'#b29aff');wrap(market,1201);
  text('NOP AI    /    创意方向参考    ·    AI 画面演示',1382,26,400,'#c5bde5');
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(),'image/png'));
}
