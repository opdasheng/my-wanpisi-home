// NOP AI / canvas planet renderer. Forward hemisphere and altitude are evaluated separately.
const rad=Math.PI/180, tau=Math.PI*2;
const clamp=x=>Math.min(1, Math.max(0,x));
const smooth=x=>{const q=clamp(x);return q*q*(3-2*q)};
const vector=(lng,lat)=>[Math.cos(lat*rad)*Math.sin(lng*rad),Math.sin(lat*rad),Math.cos(lat*rad)*Math.cos(lng*rad)];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// Cache great-circle samples once. The small arc height lets light cross above the horizon.
function route(a,b,height,steps){
  const angle=Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0))));
  const sin=Math.sin(angle)||1;
  let path=[];
  for(let i=0;i<=steps;i++){
    const f=i/steps, left=Math.sin((1-f)*angle)/sin,right=Math.sin(f*angle)/sin;
    path.push(a.map((x,j)=>(left*x+right*b[j])*(1+Math.sin(Math.PI*f)*height)));
  }
  return path;
}

function texture(){
  const img=new Image(), map=document.createElement('canvas'), layer=document.createElement('canvas');
  const ctx=layer.getContext('2d'), pixels=map.getContext('2d',{willReadFrequently:true});
  let input,frame,n=0,prevLat,prevLon,indices,light,clock=-90;
  img.onload=()=>{
    map.width=img.width;map.height=img.height;
    pixels.drawImage(img,0,0);
    input=pixels.getImageData(0,0,map.width,map.height).data;
  };
  img.src=new URL('../assets/images/nocturne.webp',import.meta.url).href;
  // The camera rotates around a textured sphere. Reuse UV coordinates when only longitude changes.
  return function paint(g,cx,cy,r,lon,lat,time,dragging){
    if(!input)return;
    const size=Math.min(910,Math.ceil(r*2.12/16)*16);
    if(n!==size){
      n=size;layer.width=layer.height=n;
      frame=ctx.createImageData(n,n);indices=new Int32Array(n*n);light=new Float32Array(n*n);
      prevLat=prevLon=undefined;
    }
    const tilt=Math.round(lat*6)/6;
    const xOffset=(Math.round((lon/360)*map.width)%map.width+map.width)%map.width;
    if((tilt!==prevLat||prevLon!==xOffset)&&(prevLat===undefined||time-clock>(dragging?30:49))){
      if(tilt!==prevLat){
        const s=Math.sin(tilt*rad),c=Math.cos(tilt*rad);
        for(let j=0,p=0;j<n;j++){
          const y=1-(2*j+1)/n;
          for(let i=0;i<n;i++,p++){
            const x=(2*i+1)/n-1,d=1-x*x-y*y;
            if(d<=0){indices[p]=-1;continue}
            const z=Math.sqrt(d),v=y*c+z*s;
            const u=Math.min(map.width-1,Math.floor(map.width*(.5+Math.atan2(x,z*c-y*s)/tau)));
            const row=Math.min(map.height-1,Math.floor((.5-Math.asin(v)/Math.PI)*map.height));
            indices[p]=row*map.width+u;
            light[p]=.54+.4*z+.23*y-.21*x;
            frame.data[p*4+3]=255;
          }
        }
        prevLat=tilt;
      }
      const arr=frame.data;
      for(let i=0;i<indices.length;i++){
        const index=indices[i]; if(index<0) continue;
        const off=4*(index+xOffset-(index%map.width+xOffset>=map.width?map.width:0));
        const k=4*i,q=light[i];
        arr[k]=input[off]*q;arr[k+1]=input[off+1]*q;arr[k+2]=input[off+2]*q;
      }
      ctx.putImageData(frame,0,0);prevLon=xOffset;clock=time;
    }
    g.drawImage(layer,cx-r,cy-r,2*r,2*r);
  };
}

export function createSpace(root,data,control){
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),gas=root.querySelector('#gas');
  const paint=texture(),byId=new Map(data.nodes.map(n=>[n.iso,n]));
  for(const n of data.nodes)n.xyz=vector(n.lon,n.lat);
  const world=data.links.map(([from,to],i)=>{
    const a=byId.get(from),b=byId.get(to);
    return {from,to,region:b.region,path:route(a.xyz,b.xyz,.04+.095*distance(a.xyz,b.xyz),48)};
  });
  // 六位创作者共享地球坐标系，点选头像和球面热区的结果一致。
  const cast=data.reels.map((v,index)=>({...byId.get(v.iso),...v,name:v.cn,index}));
  let w,h,r,cx,cy,phone,lon=104,lat=23,lTarget=104,bTarget=23;
  let pointer=null,visible=true,px=0,py=0,mx=0,my=0,time=0,last=-10,warp=-1,stop=0,focus=null,region=-1,spots=[];
  let pause=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drift=true,zoom=1,zoomGoal=1;
  const random=Array.from({length:1350},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  function size(){
    w=root.clientWidth;h=root.clientHeight;phone=w<=750;
    let dpr=Math.min(devicePixelRatio||1,phone?2:1.52);
    canvas.width=w*dpr;canvas.height=h*dpr;g.setTransform(dpr,0,0,dpr,0,0);
    cx=w*(phone?.5:.71);cy=h*(phone?(stop===0?.26:.238):.43);
    r=phone?Math.min(w*.377,h*.188):Math.min(w*.234,h*.369);
    root.style.setProperty('--gaswidth',((phone?r*.86:r)*3800/646)+'px');
  }
  size();new ResizeObserver(size).observe(root);
  new IntersectionObserver(([entry])=>visible=entry.isIntersecting).observe(root);
  function halo(x,y,rgb,s,a=1){
    const m=g.createRadialGradient(x,y,0,x,y,s);
    m.addColorStop(0,'rgba('+rgb+','+a+')');m.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=m;g.fillRect(x-s,y-s,2*s,2*s);
  }
  function dot(x,y,r,col){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=col;g.fill()}
  function ringed(t,k){
    const scale=1+2.79*k;
    const dx=mx*18+r*k*.89,dy=my*14+Math.sin(t*.53)*5+r*k*.34;
    const tilt=Math.sin(t*.18)*.031+.22*k;
    gas.style.transform='translate(-50%,-50%) translate('+dx+'px,'+dy+'px) rotate('+tilt+'rad) scale('+scale+')';
    gas.style.opacity=1-k;
    g.save();g.translate(cx+dx,cy+dy);g.rotate(-.473+tilt);
    g.scale(scale,scale);
    const rr=r*(phone?.86:1);
    for(let j=0;j<random.length;j++){
      const [a,b,v,e]=random[j],ell=(1.26+b*1.45),f=a*tau+t*(.12+.22*v);
      const x=Math.cos(f)*ell,y=Math.sin(f)*ell*.196+(e-.5)*.21;
      if(y<0 && x*x+y*y<1)continue;
      g.globalAlpha=(1-k)*(.21+v*.7);
      dot(x*rr,y*rr,.34+e*.78,j%5?'#ffecfa':'#8deaff');
      if(j%89===0){
        halo(x*rr,y*rr,'185,145,255',11,.67);
        dot(x*rr,y*rr,1.9,'white');
      }
    }
    g.restore();
  }
  function sphere(t,tick){
    const cl=Math.cos(lon*rad),sl=Math.sin(lon*rad),ca=Math.cos(lat*rad),sa=Math.sin(lat*rad),R=r*zoom;
    const project=([x,y,z])=>{
      const q=x*sl+z*cl;
      return [cx+R*(x*cl-z*sl),cy-R*(y*ca-q*sa),q*ca+y*sa];
    };
    const sky=g.createRadialGradient(cx,cy,R*.82,cx,cy,R*1.27);
    [[0,'#15174b'],[.39,'#7256fd'],[.43,'#6648f189'],[.62,'#6f29ff35'],[1,'#22004e00']].forEach(([f,c])=>sky.addColorStop(f,c));
    dot(cx,cy,R*1.27,sky);
    paint(g,cx,cy,R,lon,lat,tick,pointer);
    const edge=g.createRadialGradient(cx,cy,0,cx,cy,R*1.022);
    [[0,'#060a1c00'],[.72,'#10146513'],[.92,'#7342f74a'],[.97,'#a585ffd6'],[.978,'#fff'],[.985,'#8863ffa0'],[1,'#5318ee00']].forEach(([f,c])=>edge.addColorStop(f,c));
    dot(cx,cy,1.022*R,edge);
    halo(cx-.56*R,cy-.83*R,'168,151,255',R*.25,.6);
    const feature=stop===1, tint='#d5c6ff';
    // 同一组空间轨道随镜头缓慢倾斜。把位于球体背面的星尘遮掉。
    const roll=-.38+.088*Math.sin(t*.24);
    const cr=Math.cos(roll),sr=Math.sin(roll);
    function orbit(a,radius,delta){
      const x=radius*Math.cos(a), y=radius*Math.sin(a)*(.177+delta);
      return [cx+R*(x*cr-y*sr),cy+R*(x*sr+y*cr),Math.sin(a)<0 && x*x+y*y<1];
    }
    g.save();g.globalCompositeOperation='lighter';
    for(let i=0;i<18;i++){
      const r0=1.075+i*.009,delta=.01*Math.sin(i*.5)+.038*Math.cos(i*.15);
      let pen=false;g.beginPath();
      for(let j=0;j<=180;j++){
        const [x,y,hidden]=orbit(tau*j/180,r0,delta);
        if(hidden){pen=false;continue}
        if(pen)g.lineTo(x,y);else g.moveTo(x,y);
        pen=true;
      }
      g.lineWidth=i%7===0?1.25:.46;g.strokeStyle=i%7===0?'#b998ff99':'#a285ff54';g.stroke();
    }
    for(let i=0;i<random.length;i++){
      const [a,b,c,d]=random[i], angle=a*tau+t*(.16+.24*c);
      const [x,y,hidden]=orbit(angle,1.06+b*.18,.049*(d-.44));
      if(hidden)continue;
      g.globalAlpha=.16+.63*c*c;
      dot(x,y,.35+1.02*c,c>.88?'#fff':'#bdb2ff');
      if(i%49===0)halo(x,y,'154,134,250',11,.65);
    }
    // 网络层只显示有运动的短光尾。点击洲或国家时收拢到对应连接。
    if(!feature) for (let i=0;i<world.length;i++){
      const link=world[i],chosen=focus && (focus.iso===link.from||focus.iso===link.to);
      if(!chosen && (region>=0 && link.region!==region || i%2))continue;
      const f=(t*.24+i*.379)%1, count=chosen?18:9;
      for(let m=0;m<count;m++){
        const a=f-m*.008;if(a<0)break;
        const n=a*(link.path.length-1),p=link.path[n|0],q=link.path[(n|0)+1];
        const [x,y,z]=project(p.map((b,j)=>b+(q[j]-b)*(n%1)));
        if(z<0 && (x-cx)**2+(y-cy)**2<R*R)continue;
        g.globalAlpha=(chosen?.9:.39)*(1-m/count);
        dot(x,y,chosen?1.61:1.09,chosen?'#f2dfff':'#a598ff');
      }
    }
    g.restore();g.globalAlpha=1;spots=[];
    const points=feature?cast:data.nodes;
    for(const p of points){
      const [x,y,z]=project(p.xyz);
      if(z<.012)continue;
      const active=p.iso===focus?.iso;
      spots.push({x,y,p});
      if(active || feature){
        halo(x,y,'172,129,255',active?39:17,.91);
        if(active){
          for(let i=0;i<2;i++){
            const f=(t*.53+i*.5)%1;
            g.globalAlpha=(1-f)*.95;g.lineWidth=1.6;g.strokeStyle='#ede7ff';
            g.beginPath();g.arc(x,y,6+33*f,0,tau);g.stroke();
          }
          g.globalAlpha=1;
        }
        dot(x,y,active?5:3.3,'white');
      }else{
        g.globalAlpha=(region===-1||region===p.region)?.92:.25;
        dot(x,y,1.82,'#fafaff');g.globalAlpha=1;
      }
      if(active){
        const name=p.name||control.name(p);
        g.font='600 15px sans-serif';let width=g.measureText(name).width+28;
        const left=Math.max(5,Math.min(w-width-5,x-width/2));
        const y0=y<70?y+15:y-53;
        g.fillStyle='#09061eea';g.strokeStyle=tint;g.lineWidth=1;
        g.beginPath();g.roundRect(left,y0,width,33,17);g.fill();g.stroke();
        g.fillStyle='white';g.fillText(name,left+14,y0+22);
      }
    }
  }
  function draw(now){
    requestAnimationFrame(draw);
    if(!visible||document.hidden||document.querySelector('dialog[open]')){last=now;return}
    if(now-last<31)return;
    const dt=Math.min(115,now-last)/1000;last=now;
    if(!pause)time+=dt;
    mx+=.08*(px-mx);my+=.08*(py-my);
    g.clearRect(0,0,w,h);
    const u=warp<0?1:Math.min(1,(now-warp)/2650);
    if(u>=1)warp=-1;
    const drive=Math.sin(u*Math.PI)**5;
    for(const [a,b,c,v] of random){
      const x=(a-.5)*w*1.2-mx*c*43, y=(b-.5)*h*1.2-my*c*35;
      const k=1+drive*v*2;
      g.globalAlpha=.22+.59*c;
      if(drive>.008){
        g.strokeStyle=v>.75?'#abfaff':'#d0baff';g.lineWidth=.2+c*1.3;
        g.beginPath();g.moveTo(w/2+x*k,h/2+y*k);g.lineTo(w/2+x*(k+drive*v),h/2+y*(k+drive*v));g.stroke();
      }else{
        g.fillStyle='#fff';const r0=(.4+v*.75)*(.9+.3*Math.cos(a*191+time*1.51));
        g.fillRect(w/2+x,h/2+y,r0,r0);
      }
    }
    g.globalAlpha=1;
    if(stop===0||u<.51)ringed(time,smooth((u-.04)/.49)*(stop!==0));
    else{
      gas.style.opacity=0;
      if(drift&&!pointer&&!pause)lTarget-=dt*3.5;
      lon+=(((lTarget-lon)%360+540)%360-180)*(pause?1:.11);lat+=(bTarget-lat)*(pause?1:.11);
      zoom+=(zoomGoal-zoom)*(pause?1:.12);
      g.save();if(u<1){
        const mag=1+3*(1-smooth((u-.51)/.49));
        g.translate(cx,cy);g.scale(mag,mag);g.translate(-cx,-cy);
      }
      sphere(time,now);g.restore();
    }
    if(u<1)halo(w*.52,h*.5,'230,215,255',w*1.58,Math.exp(-(((u-.51)*12)**2)));
    control.advance(dt,u);
  }
  canvas.onpointerdown=e=>{
    if(stop===0)return;
    control.hold();drift=false;
    pointer={x:e.clientX,y:e.clientY,lon,lat};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    const rect=canvas.getBoundingClientRect();
    px=(e.clientX-rect.left)/w-.5;py=(e.clientY-rect.top)/h-.5;
    if(pointer){
      lon=lTarget=pointer.lon-(e.clientX-pointer.x)*65/r;
      lat=bTarget=Math.max(-86,Math.min(86,pointer.lat+(e.clientY-pointer.y)*59/r));
    }
  };
  canvas.onpointerup=e=>{
    const start=pointer;pointer=null;
    if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)return;
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    let match=spots.map(o=>({...o,d:Math.hypot(x-o.x,y-o.y)})).sort((a,b)=>a.d-b.d)[0];
    if(match?.d<29)control.pick(match.p);
  };
  canvas.onpointercancel=()=>pointer=null;
  canvas.onkeydown=e=>{
    if(stop&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
      control.hold();drift=false;e.preventDefault();
      if(e.key.endsWith('Right'))lTarget+=20;
      if(e.key.endsWith('Left'))lTarget-=20;
      if(e.key.endsWith('Up'))bTarget=Math.min(85,bTarget+15);
      if(e.key.endsWith('Down'))bTarget=Math.max(-85,bTarget-15);
    }
  };
  requestAnimationFrame(draw);
  return {
    scene(next,selected,group,launch){
      stop=next;focus=selected;region=group;drift=!selected;pointer=null;
      zoomGoal=phone?.91:.95;
      if(selected){
        lTarget=selected.lon;bTarget=selected.lat;
        if(stop===1){lTarget-=10;bTarget-=6;}
      }else{lTarget=105;bTarget=23}
      if(launch&&!pause)warp=performance.now();
      if(!launch)warp=-1;
      size();
    },
    freeze(value){pause=value}
  };
}
