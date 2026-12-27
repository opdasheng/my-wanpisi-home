// NOP AI 品牌页中英切换：默认中文，?lang=en / localStorage 记忆。只换文案，不动功能逻辑。
const EN = {
  '让世界看见 · NOP AI | 丸霹斯科技':'See the World · NOP AI | Wanpisi Technology',
  '品牌首页':'Home','内容矩阵':'Content Matrix','全球触达':'Global Reach','创作实验室':'Creative Lab','品牌案例':'Brand Stories',
  'OneFlow 工作台':'OneFlow Studio','联系团队':'Contact Us','查找国家':'Find a Country','天琴座 · 启航点':'Lyra · Departure',
  '让世界看见':'Let the World See You','用 AI 创作多语种短视频，':'AI short videos in every language,',
  '让 TikTok 账号矩阵把品牌带到当地。':'delivered locally by our TikTok account matrix.',
  '探索六座城市':'Explore Six Cities','互动短片':'Interactive Film','46.5 秒':'46.5s','让世界为你停一秒':'Make the World Pause for You','40 秒':'40s',
  '海信世界杯项目':'Hisense World Cup Campaign','东南亚六国 · 3,257 万次曝光':'Six Southeast Asian markets · 32.57M impressions',
  '地理节点仅作位置示意':'Locations shown for illustration only','天琴座':'Lyra','六城接力':'Six-City Relay','全球网络':'Global Network',
  '六座城市，六种开场。':'Six cities. Six openings.',
  '看东京的复古闪光灯，听迪拜的巧克力脆响。点选封面，回看这三秒，把喜欢的开场带进合作需求。':'Tokyo flash. Dubai chocolate snap. Tap a cover to replay the three seconds — then bring your favourite opening into your brief.',
  '取材于 TikTok 公开趋势，人物与商品为 AI 创意演绎。':'Inspired by public TikTok trends. People and products are AI-created.',
  '一个品牌，':'One brand,','全球表达。':'every market.','一个品牌，全球表达。':'One brand, every market.',
  '丸霹斯科技用 AI 制作本地化短视频，通过 TikTok 账号矩阵，帮品牌触达全球 150+ 个市场。':'Wanpisi creates localized AI short videos and distributes them through a TikTok account matrix across 150+ markets.',
  '探索全球市场':'Explore Global Markets','品牌片':'Brand Film','拖动切换镜头':'Drag to switch scenes','创意演示':'Creative Demo','夜间精华':'Night Serum',
  'TikTok 全球市场':'TikTok Global Markets','NOP AI 帮你触达 TikTok 开放的 150 多个市场。':'NOP AI helps you reach 150+ markets where TikTok operates.',
  '从当地人熟悉的一句话开始。':'Start with a line locals already know.','试选出海路线':'Plan Your Route',
  '平台数据来源 · TikTok for Business':'Source · TikTok for Business','暂停动效':'Pause Motion',
  '同一刻，世界几点？':'One moment. Every time zone.','选一条路线，按每座城市的当地时间安排首映。生成排期表，一起核对北京时间。':'Pick a route and schedule each premiere in local time. Build the plan and check it against Beijing time.',
  '拖动地球 · 点选城市':'Drag the globe · Tap a city','播放路线':'Play Route','当地时间':'Local Time','当地发布时间':'Local publish time','加入排期':'Add to Schedule',
  '跨时区排期':'Time-Zone Schedule','导出排期':'Export Schedule',
  '文案为创意示例，排期仅在当前页面保存，不会发布内容。时区目录不代表平台开通清单。实际服务以当地政策和平台可用性为准，广告投放与 TikTok Shop 资格需分别确认。':'Copy is illustrative. Schedules stay on this page and nothing is published. Time zones do not imply platform availability; local policy, ad eligibility and TikTok Shop access must be confirmed separately.',
  '同一卖点，九种开场':'One selling point. Nine openings.',
  '点击画面，播放 15 秒无声分镜。切换开场，保留后两个分镜，比较哪种表达更适合你的受众。':'Tap to play the 15-second silent storyboard. Swap openings, keep the last two shots, and compare what fits your audience.',
  '分镜预览':'Storyboard Preview','对比 9 版':'Compare 9','目标市场':'Target Market','开场镜头':'Opening Shot','当前字幕':'Caption','还原':'Reset',
  '导出 9 版分镜':'Export 9 Storyboards','保存当前画面':'Save Frame','五组项目复盘 · 01:06':'Five-Project Review · 01:06','回看海信片段':'Watch the Hisense Cut',
  '查看数据口径':'How we measure','聊聊你的出海计划':'Talk to us about going global','预约矩阵演示':'Book a Matrix Demo',
  '丸霹斯（杭州）科技有限公司 · NOP AI LIMITED':'Wanpisi (Hangzhou) Technology Co., Ltd. · NOP AI LIMITED',
  '伦敦':'London','内罗毕':'Nairobi','里约':'Rio de Janeiro','复古数码':'Retro Tech','彩妆试色':'Beauty Swatches','巧克力试吃':'Chocolate Tasting','街头美食':'Street Food','时尚配饰':'Fashion Accessories','足球装备':'Football Gear','查看当地排期':'View Local Schedule','点击城市 · 观看片段':'Tap a city · Watch the clip','观看品牌片':'Watch Brand Film','选择目的地':'Choose a Destination',
  '地理索引包含国家和地区，实际平台可用性需另行核实。':'The index includes countries and regions; platform availability must be verified separately.',
  '视频加载中…':'Loading video…','重试':'Retry','单独打开视频':'Open video separately','重播本段':'Replay Clip','继续全片':'Continue Film','用这段聊合作':'Use This Clip in My Brief',
  '品牌或产品':'Brand or product','想触达的市场':'Target market','测试创意':'Test Creative','品牌曝光':'Brand Awareness','达人合作':'Creator Partnerships','产品演示':'Product Demo',
  '移除参考片段':'Remove reference clip','复制需求':'Copy Brief','生成创意卡':'Create Brief Card','复制微信号':'Copy WeChat ID',
  '添加 Luffy 的微信，粘贴需求即可。内容只在本机生成。':'Add Luffy on WeChat and paste your brief. Everything is generated locally.',
  '可长按图片保存':'Long-press to save','下载 PNG':'Download PNG','九版开场对比':'Nine Openings Compared','选择画面继续编辑':'Pick a frame to keep editing',
  '展开导航':'Open navigation','让世界看见交互旅程':'Let the World See You — interactive journey',
  '天琴座与地球。拖动可转动地球，点选节点查看目的地。按回车探索六座城市。':'Lyra and Earth. Drag to rotate, tap a node for a destination, press Enter to explore six cities.',
  '搜索国家和地区':'Search countries and regions','自动巡航':'Auto tour','选择旅程章节':'Choose a chapter','六城创意短片':'Six-city creative films',
  '拖动切换创意，也可点击两侧画面':'Drag to switch creative, or tap either side','首屏市场切换':'Market switcher','暂停轮播':'Pause carousel','150 多个市场':'150+ markets',
  '切换出海路线':'Switch route','可拖动的地球，使用左右键切换示例市场':'Draggable globe; use arrow keys to switch markets',
  '搜索国家、地区或时区城市':'Search country, region or time-zone city','搜索目的地':'Search destination','夜间精华 15 秒分镜':'Night Serum 15-second storyboard',
  '播放当前开场':'Play current opening','播放分镜':'Play storyboard','分镜时间':'Storyboard time','分镜市场':'Storyboard market','全球网络示意':'Global network illustration',
  '选择项目':'Choose a project','国家和地区索引':'Country and region index','关闭':'Close','查找国家和地区':'Find countries and regions','搜索国家、地区或城市':'Search country, region or city',
  'NOP AI 让世界看见':'NOP AI — Let the World See You','NOP AI 品牌片，多语言创意演示，内嵌中文字幕':'NOP AI brand film, multilingual creative demo with Chinese subtitles',
  '跳转到章节':'Jump to chapter','联系丸霹斯团队':'Contact the Wanpisi team','如，夜间精华':'e.g. Night Serum','如，日本':'e.g. Japan',
  '合作目标':'Goal','合作需求':'Brief','创意卡预览':'Brief card preview','关闭预览':'Close preview','我的 NOP AI 创意卡':'My NOP AI brief card',
  // 动态内容（案例/城市/状态）
  '世界杯':'World Cup','洗衣机':'Washers','女性消费品':'Women\'s Products','手机':'Phones','消费电子':'Consumer Electronics',
  '女性消费品  /  视频带货':'Women\'s Products / Video Commerce','海信洗衣机  /  东南亚':'Hisense Washers / Southeast Asia',
  '手机品牌  /  海外矩阵':'Phone Brand / Global Matrix','消费电子  /  拉美大促':'Consumer Electronics / LatAm Sale',
  '从赛事热点到家电使用场景，六国账号协同发布。':'From match-day moments to home appliance scenes, published in sync across six markets.',
  '决赛赛果类内容贡献了总曝光的':'Final-match content drove ','。':'. ',
  '累计曝光':'Total Impressions','发布内容（条）':'Posts Published','累计互动':'Total Engagement','万':'×10K','来源为 NOP AI 项目复盘第':'Source: NOP AI project review, p. ','页，历史数据仅供参考。':' Historical data, for reference only.',
  '数字来自 NOP AI 项目复盘，按整个项目周期累计，未作单月折算。':'Figures from the NOP AI project review, cumulative over the full campaign, not monthly.',
  '30 天成交金额':'30-day sales','观看 3,010 万+ 次   ·   售出 2.86 万单':'30.1M+ views · 28,600 orders','短视频挂车，缩短下单路径':'Shoppable short video, shorter path to purchase',
  '月曝光量':'Monthly impressions','60 个垂类账号   ·   累计发布 900+ 条':'60 niche accounts · 900+ posts','从家庭洗衣场景切入，先测试再铺开':'Start with home laundry scenes, test, then scale',
  '项目累计曝光':'Campaign impressions','覆盖 20 国   ·   累计产出 10 万+ 条内容':'20 markets · 100K+ pieces of content','各市场协同安排新品内容和活动档期':'Launch content and campaign timing coordinated per market',
  '活动整体 GMV':'Campaign GMV','3,600 单   ×   平均每单 450 元':'3,600 orders × ¥450 average','活动整体数据，未单独归因于短视频':'Whole-campaign figures, not attributed to short video alone',
  '已复制':'Copied','复制失败':'Copy failed','加载失败':'Failed to load','东京':'Tokyo','迪拜':'Dubai','曼谷':'Bangkok','首尔':'Seoul','新加坡':'Singapore','雅加达':'Jakarta',
  '日本':'Japan','泰国':'Thailand','韩国':'South Korea','印度尼西亚':'Indonesia','马来西亚':'Malaysia','越南':'Vietnam','菲律宾':'Philippines','美国':'United States','英国':'United Kingdom','德国':'Germany','法国':'France','巴西':'Brazil','墨西哥':'Mexico','澳大利亚':'Australia','加拿大':'Canada','印度':'India','阿联酋':'UAE','沙特阿拉伯':'Saudi Arabia','中国':'China',
  // 2026-12-27 残留补全：路线/六城文案/动态状态
  '环球首映':'Global Premiere','亚太':'Asia-Pacific','欧洲':'Europe','中东与非洲':'Middle East & Africa','美洲':'Americas','多品类展映':'Multi-Category Showcase','六城短片':'Six-City Films',
  '创意示例':'Creative Example','目的地规划':'Destination Planning','打开闪光灯。':'Flash on.','打开闪光灯':'Flash on','听这声脆响。':'Hear the snap.','一口尝遍午市。':'Taste the lunch rush.','轻点一下。':'One light tap.','阳光的颜色。':'The colour of sunlight.','把球停住。':'Trap the ball.',
  '亚洲':'Asia','北美洲':'North America','南美洲':'South America','大洋洲':'Oceania','非洲':'Africa','南极洲':'Antarctica',
  '进入工作台':'Enter Studio','主页加载中…':'Loading home…',
  '一抹，红得刚好。':'One swipe, just the right red.','一滴，就够了。':'One drop is enough.','今天，戴一点绿。':'Wear a little green today.','戴上耳机，给城市按下静音。':'Headphones on, city muted.','热吗？加冰！':'Hot? Add ice!','穿好跑鞋，跟我跑。':'Lace up and run with me.',
  '彩妆 · 英语':'Beauty · English','护肤 · 印尼语':'Skincare · Indonesian','数码 · 日语':'Tech · Japanese','穿搭 · 法语':'Fashion · French','运动 · 葡萄牙语':'Sport · Portuguese','饮品 · 西班牙语':'Drinks · Spanish',
  '英语':'English','印尼语':'Indonesian','日语':'Japanese','法语':'French','葡萄牙语':'Portuguese','西班牙语':'Spanish','泰语':'Thai','韩语':'Korean','德语':'German','意大利语':'Italian','阿拉伯语':'Arabic','斯瓦希里语':'Swahili',
  '一杯茶，一本书，一滴精华。':'Tea, a book, one drop of serum.','临睡前的一滴。':'One drop before sleep.','今晚，试试只用一滴。':'Tonight, try just one drop.','从日落到入睡。':'From sunset to sleep.','从海滩回家后的护肤习惯。':'After-beach skincare ritual.','从这一刻开始放松。':'Start unwinding now.','入睡前的最后一步。':'The last step before sleep.','入睡前，只需一滴。':'Before bed, just one drop.','关灯前的最后一步。':'Last step before lights out.','忙碌一天后的护肤习惯。':'Skincare after a busy day.','我每晚护肤的最后一步。':'My last skincare step every night.','我睡前用什么？':'What I use before bed','睡前一滴。':'One drop before bed.','睡前只用一滴。':'Just one drop before bed.','睡前来一滴。':'One drop, then sleep.','睡前的一滴。':'The bedtime drop.','一滴。':'One drop.',
  '上海':'Shanghai','伊斯坦布尔':'Istanbul','利雅得':'Riyadh','吉隆坡':'Kuala Lumpur','圣保罗':'São Paulo','塔什干':'Tashkent','多伦多':'Toronto','巴库':'Baku','巴黎':'Paris','开罗':'Cairo','悉尼':'Sydney','柏林':'Berlin','比雷埃夫斯':'Piraeus','泉州':'Quanzhou','洛杉矶':'Los Angeles','科伦坡':'Colombo','约翰内斯堡':'Johannesburg','纽约':'New York','罗马':'Rome','胡志明市':'Ho Chi Minh City','苏伊士':'Suez','蒙巴萨':'Mombasa','西安':"Xi'an",'阿拉木图':'Almaty','马尼拉':'Manila','马德里':'Madrid','北京':'Beijing','杭州':'Hangzhou','西班牙':'Spain',
  '产品特写':'Product Close-Up','人物出镜':'On-Camera Talent','质地微距':'Texture Macro','人物手持产品，看向镜头':'Talent holds the product, looks at camera','回到瓶身特写，提示查看商品':'Back to bottle close-up, prompt to view product','定格液滴，字幕提示取用量':'Freeze the droplet, caption shows dosage','水花中定格瓶身，拉近银色瓶盖':'Bottle frozen in splash, push in on silver cap','用微距拍摄悬空的精华液滴':'Macro shot of a suspended serum droplet',
  '亿+':'00M+','精华':'Serum','一品三拍':'One Product, Three Openings','同一瓶精华，三种开场':'One serum, three openings','在不同账号上，测试适合当地受众的开场。':'Test openings for local audiences across accounts.','多语言创作':'Multilingual Creation','序幕':'Prologue','想让哪座城市先看见你的产品？':'Which city should see your product first?','聊聊这个方向':'Discuss This Direction','点击播放':'Tap to Play','正在缓冲':'Buffering','重新加载':'Reload','无法读取视频，请核对文件地址和格式。':'Cannot load video. Check the file address and format.','浏览器无法解码视频。':'Browser cannot decode this video.','浏览器需要一次播放确认。':'Browser needs one tap to play.','视频请求中断。':'Video request interrupted.',
  '你好！我想为':'Hi! I want to promote ','做 TikTok 推广，目标是':' on TikTok. My goal is ','方便聊聊首批短视频怎么拍吗？':' Can we talk about the first batch of short videos?','我们的产品':'our product','待定市场':'market TBD','品牌与产品':'Brand & Product','多语种短视频创意':'Multilingual Short-Video Creative','创意卡已生成':'Brief card created','创意方向参考':'Creative Direction','AI 画面演示':'AI Visual Demo','无法保存图片，请复制上方需求':'Cannot save image — copy the brief above','请长按或按复制快捷键复制':'Long-press or use copy shortcut',
  '从第':'Chapter ','全部':'All','拖动地球 · 点选光点':'Drag the globe · Tap a point','播放此段':'Play Clip','暂停巡航':'Pause Tour','暂停巡游':'Pause Tour','未找到目的地，请换一个名称。':'Destination not found — try another name.','查找目的地':'Find Destination','此处仅展示地理位置。':'Location shown for illustration only.','秒播放':'s to play','选择大洲，或点亮一个国家或地区。':'Choose a continent, or light up a country or region.',
  '先选择城市或整条路线。点击排期中的城市，可回看对应开场。':'Pick a city or a full route. Tap a scheduled city to replay its opening.','六城六种品类，比较不同市场的创意。':'Six cities, six categories — compare creative across markets.','备注':'Note','开场文案':'Opening Copy','待定':'TBD','按实际先后排序。':'Sorted by actual time.','排期已更新，仅在本页保存。':'Schedule updated, saved on this page only.','未找到时区，试试国家名或英文城市名。':'Time zone not found — try a country or English city name.','规划示例，未发布':'Planning example, not published','请先选择发布时间。':'Pick a publish time first.','请选择有效时间':'Pick a valid time','已生成':'Generated','已更新':'Updated','已移除':'Removed','更新排期':'Update Schedule','城 · 当地':' cities · Local ','当地':'Local ','个城市的排期表。':'-city schedule.',
  '开始轮播':'Start Carousel','暂停分镜':'Pause Storyboard','暂停当前开场':'Pause Opening','本地字幕':'Local Captions','画面说明':'Frame Notes','画面保存失败，请重新尝试。':'Frame save failed — try again.','分镜缓冲中':'Storyboard buffering','分镜表已生成，含 9 个版本、27 个镜头。':'Storyboard generated: 9 versions, 27 shots.','竖版画面已生成 · 1080':'Vertical frame generated · 1080','个市场':' markets','个开场':' openings','个镜头':' shots','开启动效':'Enable Motion','三市场':'Three Markets',
};
const keys = Object.keys(EN).sort((a,b)=>b.length-a.length);
const originals = new WeakMap();
let lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem('nop-lang') || 'zh';
if (lang !== 'en') lang = 'zh';

function translateText(node){
  if (!originals.has(node)) originals.set(node, node.nodeValue);
  const orig = originals.get(node);
  if (lang === 'zh'){ if (node.nodeValue !== orig) node.nodeValue = orig; return; }
  let out = orig;
  for (const k of keys) if (out.includes(k)) out = out.split(k).join(EN[k]);
  if (node.nodeValue !== out) node.nodeValue = out;
}
function walk(root){
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode:n=>n.parentElement && !['SCRIPT','STYLE'].includes(n.parentElement.tagName) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT});
  const nodes=[]; while(w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(translateText);
  root.querySelectorAll?.('[placeholder],[aria-label],[title],[alt]').forEach(el=>{
    for (const a of ['placeholder','aria-label','title','alt']){
      const v = el.getAttribute(a); if (!v) continue;
      const store = 'data-zh-'+a;
      if (!el.hasAttribute(store)) el.setAttribute(store, v);
      const orig = el.getAttribute(store);
      if (lang==='zh'){ el.setAttribute(a, orig); continue; }
      let out=orig; for (const k of keys) if (out.includes(k)) out=out.split(k).join(EN[k]);
      el.setAttribute(a,out);
    }
  });
}
// 联系弹窗 Telegram（中文微信优先，英文 Telegram 优先）
function ensureTelegram(){
  const talk = document.querySelector('#talk'); if(!talk || talk.querySelector('.tg')) return;
  const wx = talk.querySelector('.wx'); if(!wx) return;
  const tg = document.createElement('div'); tg.className='wx tg';
  tg.innerHTML = '<strong>@luffylucky</strong><a href="https://t.me/luffylucky" target="_blank" rel="noopener" style="color:inherit">Telegram</a>';
  wx.after(tg);
  const note = document.createElement('p'); note.className='tg-note';
  note.textContent = lang==='en' ? 'Prefer Telegram? Message @luffylucky and paste your brief.' : '也可以用 Telegram 联系 @luffylucky，粘贴需求即可。';
  tg.after(note);
}
function apply(){
  document.documentElement.lang = lang==='en' ? 'en' : 'zh-CN';
  document.title = lang==='en' ? EN[document.title] || 'See the World · NOP AI | Wanpisi Technology' : '让世界看见 · NOP AI | 丸霹斯科技';
  ensureTelegram();
  const talk=document.querySelector('#talk');
  if(talk){ const wx=talk.querySelector('.wx:not(.tg)'), tg=talk.querySelector('.tg');
    if(wx&&tg){ if(lang==='en') wx.before(tg); else tg.before(wx); } }
  walk(document.body);
  const btn=document.querySelector('#langToggle');
  if(btn) btn.textContent = lang==='en' ? '中文' : 'EN';
}
function init(){
  const end=document.querySelector('header .end');
  if(end && !document.querySelector('#langToggle')){
    const b=document.createElement('button'); b.id='langToggle'; b.className='contact'; b.type='button';
    b.setAttribute('aria-label','Switch language / 切换语言');
    b.onclick=()=>{ lang = lang==='en'?'zh':'en'; localStorage.setItem('nop-lang',lang);
      const u=new URL(location.href); u.searchParams.set('lang',lang); history.replaceState(null,'',u); apply(); };
    end.prepend(b);
  }
  apply();
  let queued=false;
  new MutationObserver(()=>{ if(queued) return; queued=true; requestAnimationFrame(()=>{queued=false; walk(document.body);}); })
    .observe(document.body,{childList:true,subtree:true,characterData:true});
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
