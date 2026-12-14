// AI 婚纱照：纯逻辑（系列/姿势模板组合出原创中文提示词、成本估算、发布包、制作包导出）。
// OneFlow 不上传照片、不直接出图：用户把「提示词 + 自己有权使用的双人照片」
// 带到生图工具（GPT Image / 即梦 / Nano Banana 等支持参考图的工具）逐张生成。
// 灵感来源：开源项目 guiji-wedding-photo（MIT）
// https://github.com/10291124jcjc-dotcom/guiji-wedding-photo
// 本文件的系列与提示词为 OneFlow 原创组合实现，未照抄其提示词全文。

export type WeddingInputMode = 'pair' | 'singles';
export type WeddingAspectRatio = '3:4' | '4:3' | '9:16' | '16:9';

export const WEDDING_ASPECT_RATIOS: WeddingAspectRatio[] = ['3:4', '4:3', '9:16', '16:9'];

export type WeddingSeries = {
  id: string;
  label: string;
  tagline: string;
  scene: string;
  brideOutfit: string;
  groomOutfit: string;
  lighting: string;
  mood: string;
};

export const WEDDING_SERIES: WeddingSeries[] = [
  {
    id: 'korean-minimal',
    label: '韩系极简',
    tagline: '干净留白，高级感最稳',
    scene: '纯白极简摄影棚，浅灰无缝背景纸，地面有一道柔和的弧形光影，一把透明亚克力椅和一束白色郁金香作极少点缀',
    brideOutfit: '缎面一字肩主纱，裙身干净无繁复蕾丝，低盘发配细珍珠耳钉',
    groomOutfit: '合身黑色西装配白衬衫，不打领带，领口微敞',
    lighting: '大面积柔光箱漫射光，皮肤通透，阴影极淡',
    mood: '克制、清透、像杂志内页',
  },
  {
    id: 'chinese-xijia',
    label: '中式喜嫁',
    tagline: '红底金丝秀禾，传播力最强',
    scene: '正红色纯色背景，中式雕花屏风一角与一对红色灯笼虚化在后景，地面铺深色木纹',
    brideOutfit: '红底金线刺绣秀禾服，立领盘扣，裙摆绣团花，配金色步摇与红色绣花鞋',
    groomOutfit: '黑色立领中山装式礼服，胸前别一朵红色胸花',
    lighting: '影楼三点布光，面部明亮均匀，红色饱和但不过曝',
    mood: '喜庆、端庄、长辈也喜欢',
  },
  {
    id: 'french-vintage',
    label: '法式复古',
    tagline: '油画感暖调，氛围拉满',
    scene: '老洋房室内，奶油色墙面、雕花石膏线、复古钢琴与黄铜烛台，窗边垂着亚麻纱帘',
    brideOutfit: '蕾丝长袖鱼尾纱，头纱轻覆发髻，手捧干花花束',
    groomOutfit: '深棕色三件套西装配复古领结',
    lighting: '午后窗光斜射，暖黄色调，轻微胶片颗粒',
    mood: '浪漫、慵懒、像老电影剧照',
  },
  {
    id: 'seaside-sunset',
    label: '海边日落',
    tagline: '逆光剪影，情侣感最强',
    scene: '海边沙滩，落日沉到海平面附近，浪花刚漫过脚边，天空是橙粉渐变',
    brideOutfit: '轻盈雪纺拖尾纱，裙摆被海风轻轻吹起，赤脚踩在湿沙上',
    groomOutfit: '米白色休闲西装，裤脚微卷，同样赤脚',
    lighting: '日落逆光加面部弱补光，发丝边缘有金色轮廓光',
    mood: '自由、温柔、像旅行大片',
  },
  {
    id: 'forest-lawn',
    label: '森系草坪',
    tagline: '清新自然，户外婚礼感',
    scene: '绿草坪与白色鲜花拱门，远处是虚化的树林，草地上散落白色花瓣',
    brideOutfit: '轻纱蓬蓬裙配花环头饰，手捧野花花束',
    groomOutfit: '浅灰色西装配浅粉色领结',
    lighting: '多云天漫射光，绿色清透，肤色自然',
    mood: '清新、治愈、像户外婚礼现场',
  },
  {
    id: 'bw-classic',
    label: '高级黑白',
    tagline: '黑白大片，耐看不过时',
    scene: '深灰色背景，画面只保留人物与一束白色马蹄莲，其余全部留白',
    brideOutfit: '极简缎面吊带纱，珍珠项链，头发利落盘起',
    groomOutfit: '黑色燕尾服配白色领结',
    lighting: '侧逆光塑造面部轮廓，高对比黑白影调，保留皮肤纹理',
    mood: '经典、冷峻、像大师肖像',
  },
  {
    id: 'oil-painting',
    label: '复古油画',
    tagline: '古典油画质感，收藏感强',
    scene: '古典油画式深色背景，墨绿与暗金交织，背景有若隐若现的拱门与垂幔',
    brideOutfit: '宫廷风蓬裙婚纱，蕾丝手套，珍珠发饰',
    groomOutfit: '深色丝绒礼服配金色刺绣领口',
    lighting: '伦勃朗式单侧光，暗部厚重，高光落在面部与裙摆',
    mood: '华贵、静谧、像博物馆藏画',
  },
  {
    id: 'city-night',
    label: '城市夜景',
    tagline: '霓虹夜色，年轻感最强',
    scene: '城市天台或街道夜景，远处高楼灯火与车流光轨虚化成光斑',
    brideOutfit: '亮片修身鱼尾纱，在灯光下细闪',
    groomOutfit: '深藏青西装配黑色衬衫',
    lighting: '环境霓虹加面部柔光补光，冷暖光交织但肤色准确',
    mood: '摩登、微醺、像都市爱情片',
  },
  {
    id: 'snow-mountain',
    label: '雪山旅拍',
    tagline: '雪山大景，震撼感最强',
    scene: '雪山脚下开阔草甸，远处雪峰与云海，近处有经幡或木栅栏一角',
    brideOutfit: '大拖尾主纱配白色披肩，头纱在风中飘起',
    groomOutfit: '深灰色大衣式西装配围巾',
    lighting: '高原强日光加反光板补光，天空湛蓝，雪面不过曝',
    mood: '辽阔、纯净、像旅拍大片',
  },
  {
    id: 'cinematic',
    label: '电影纪实',
    tagline: '抓拍感最强，像真实记录',
    scene: '老街或火车站月台，带一点生活气息的真实环境，背景行人虚化',
    brideOutfit: '简约轻纱配帆布鞋，手里拎着小行李箱',
    groomOutfit: '卡其色风衣内搭西装，手捧一束向日葵',
    lighting: '自然光纪实感，轻微青橙色调，像电影截图',
    mood: '真实、生动、像爱情电影海报',
  },
];

export function getWeddingSeries(seriesId: string): WeddingSeries {
  return WEDDING_SERIES.find((item) => item.id === seriesId) ?? WEDDING_SERIES[0];
}

export type WeddingPose = {
  id: string;
  label: string;
  composition: string;
};

export const WEDDING_POSES: WeddingPose[] = [
  {
    id: 'standing-formal',
    label: '并肩站立正片',
    composition: '两人并肩站立、身体微向彼此倾斜，正面看向镜头，膝盖以上构图，头顶留白适中，这是整组的主图',
  },
  {
    id: 'forehead-touch',
    label: '额头相抵特写',
    composition: '两人额头轻轻相抵、闭眼微笑，胸口以上近景，浅景深，背景完全虚化',
  },
  {
    id: 'hand-in-hand-walk',
    label: '牵手走向镜头',
    composition: '两人牵手向镜头走来，步伐自然，裙摆与衣角带一点动感，全身构图，脚下留出地面空间',
  },
  {
    id: 'back-hug',
    label: '背后环抱',
    composition: '一人从背后轻轻环抱另一人，下巴轻靠肩侧，两人一起看向镜头侧前方，腰部以上构图',
  },
  {
    id: 'seated-side-by-side',
    label: '并肩坐姿',
    composition: '两人并肩坐在场景中的座椅或台阶上，膝盖靠拢，手自然交叠放在膝上，画面下缘到小腿',
  },
  {
    id: 'looking-back',
    label: '回眸一瞬',
    composition: '两人牵手背对镜头走远，其中一人回头看向镜头微笑，人物占画面下半部，上半部留给场景大景',
  },
];

export function getWeddingPose(poseId: string): WeddingPose {
  return WEDDING_POSES.find((item) => item.id === poseId) ?? WEDDING_POSES[0];
}

export type WeddingPlanInput = {
  inputMode: WeddingInputMode;
  /** 默认 A 穿婚纱、B 穿西装；true 时互换。 */
  swapRoles: boolean;
  aspectRatio: WeddingAspectRatio;
  seriesIds: string[];
  poseIds: string[];
};

export type WeddingPromptItem = {
  id: string;
  seriesId: string;
  seriesLabel: string;
  poseId: string;
  poseLabel: string;
  title: string;
  prompt: string;
};

function roleAssignmentText(input: WeddingPlanInput, series: WeddingSeries): string {
  const aOutfit = input.swapRoles ? series.groomOutfit : series.brideOutfit;
  const bOutfit = input.swapRoles ? series.brideOutfit : series.groomOutfit;
  if (input.inputMode === 'pair') {
    return `参考图是一张双人合照：画面左侧的人是 A，右侧的人是 B。A 穿：${aOutfit}。B 穿：${bOutfit}。`;
  }
  return `参考图是两张单人照：第 1 张是 A，第 2 张是 B。A 穿：${aOutfit}。B 穿：${bOutfit}。`;
}

const IDENTITY_RULES =
  '身份保持（最重要）：严格保留参考图中两个人的真实长相、年龄、脸型、五官比例、发型与发色；' +
  '参考图里戴眼镜的人继续戴同样的眼镜，不戴的不加。不要美化换脸，不要把两个人生成成同一个人，' +
  '不要互换两人的身份与左右位置。两人都是成年人，画面里只有这两个人。' +
  '手部自然，手指数量与关节正常，不出现多余手指或融合的手。' +
  '真实皮肤质感，保留毛孔与细小表情纹，不过度磨皮，不出现塑料感。' +
  '画面中不要出现任何文字、字幕、边框、水印、日期或拼图痕迹。';

export function buildWeddingPrompt(
  input: WeddingPlanInput,
  series: WeddingSeries,
  pose: WeddingPose,
): string {
  const inputHint =
    input.inputMode === 'pair'
      ? '请以随附的双人合照为人物参考，生成一张新的婚纱照。'
      : '请以随附的两张单人照为人物参考，把两个人自然地合成到同一画面，生成一张新的婚纱照。';
  return [
    inputHint,
    roleAssignmentText(input, series),
    `系列「${series.label}」：场景是${series.scene}。`,
    `构图姿势「${pose.label}」：${pose.composition}。`,
    `光线与氛围：${series.lighting}；整体气质${series.mood}。`,
    `画幅比例 ${input.aspectRatio}，高清写实摄影质感，像专业影楼的精修成片，但人物必须是参考图里的本人。`,
    IDENTITY_RULES,
  ].join('\n');
}

/** 按「系列 × 姿势」组合生成全部提示词；未知 id 忽略，重复 id 去重，保持选择顺序。 */
export function buildWeddingPrompts(input: WeddingPlanInput): WeddingPromptItem[] {
  const seriesList = [...new Set(input.seriesIds)]
    .filter((id) => WEDDING_SERIES.some((item) => item.id === id))
    .map(getWeddingSeries);
  const poseList = [...new Set(input.poseIds)]
    .filter((id) => WEDDING_POSES.some((item) => item.id === id))
    .map(getWeddingPose);
  const items: WeddingPromptItem[] = [];
  for (const series of seriesList) {
    for (const pose of poseList) {
      items.push({
        id: `${series.id}__${pose.id}`,
        seriesId: series.id,
        seriesLabel: series.label,
        poseId: pose.id,
        poseLabel: pose.label,
        title: `${series.label} · ${pose.label}`,
        prompt: buildWeddingPrompt(input, series, pose),
      });
    }
  }
  return items;
}

/** 总成本估算：张数 × 单张成本，负数/NaN 按 0 处理，保留两位小数。 */
export function estimateWeddingCost(imageCount: number, unitCost: number): number {
  const count = Number.isFinite(imageCount) ? Math.max(0, Math.floor(imageCount)) : 0;
  const unit = Number.isFinite(unitCost) ? Math.max(0, unitCost) : 0;
  return Math.round(count * unit * 100) / 100;
}

export const WEDDING_ACCEPTANCE_CHECKLIST: Array<{ id: string; label: string; detail: string }> = [
  {
    id: 'consent',
    label: '双方同意使用照片',
    detail: '合照或两张单人照都已取得本人同意；帮客户做时先确认授权再开工，照片不进公开仓库、不外传。',
  },
  {
    id: 'face-check',
    label: '逐张核脸像不像',
    detail: '每张对照原图看长相、年龄、发型、眼镜；不像的单独重跑，不要整组将就。',
  },
  {
    id: 'hands-identity',
    label: '手指正常、身份没互换',
    detail: '数手指、看关节；确认 A/B 两人没被换脸、没左右互换、服装穿对人。',
  },
  {
    id: 'ai-label',
    label: '发布标注 AI 生成',
    detail: '抖音/小红书发布时勾选或声明 AI 生成内容，文案里也明说这是 AI 婚纱照。',
  },
  {
    id: 'no-fake-studio',
    label: '不冒充真实影楼拍摄',
    detail: '不拿 AI 成片冒充实拍客片招揽生意；接单时说清是 AI 生成、交付的是电子成片。',
  },
];

// ---- 发布包 ----

export type WeddingPublishPack = {
  douyinTitles: string[];
  xiaohongshuTitles: string[];
  storyboard16s: string[];
  caption: string;
  hashtags: string[];
  commentGuide: string[];
};

export function buildWeddingPublishPack(seriesIds: string[]): WeddingPublishPack {
  const labels = [...new Set(seriesIds)]
    .filter((id) => WEDDING_SERIES.some((item) => item.id === id))
    .map((id) => getWeddingSeries(id).label);
  const shown = labels.length > 0 ? labels : ['中式喜嫁', '韩系极简', '海边日落'];
  const first = shown[0];
  const seriesText = shown.join('、');

  // 16 秒合集：8 个镜头 × 2 秒，按所选系列轮转，首尾用传播力最强的正片。
  const storyboard16s = Array.from({ length: 8 }, (_, index) => {
    const label = shown[index % shown.length];
    const pose = WEDDING_POSES[index % WEDDING_POSES.length];
    const start = index * 2;
    const note =
      index === 0
        ? '钩子镜头：最抓眼的一张先上，字幕直接点题'
        : index === 7
          ? '收尾镜头：停留稍久，字幕引导评论区'
          : '卡点切换，轻微推近（Ken Burns）';
    return `${start}-${start + 2} 秒：${label} · ${pose.label}（${note}）`;
  });

  return {
    douyinTitles: [
      `社恐福音：不用去影楼，一张合照出${first}大片`,
      `一万块的婚纱照，我用 AI 先试了${shown.length}种风格`,
      `备婚姐妹看过来：${seriesText}，你最喜欢哪套？`,
    ],
    xiaohongshuTitles: [
      `AI 婚纱照试风格｜${seriesText}一次看完`,
      '不用去影楼排队，合照直接换婚纱风格（附方法）',
      `备婚前先用 AI 试妆试风格，${first}也太出片了`,
    ],
    storyboard16s,
    caption:
      `一张日常合照，AI 帮我们试了${shown.length}种婚纱风格：${seriesText}。` +
      '不用去影楼排队、不用社恐面对镜头，先看自己适合哪种再决定拍不拍实景。' +
      '（AI 生成示意，人物为虚构/已授权，发布已标注 AI 生成）你最喜欢哪一套？评论区告诉我。',
    hashtags: ['#AI婚纱照', '#备婚日记', '#婚纱照风格', '#秀禾服', '#备婚攻略', '#情侣写真'],
    commentGuide: [
      '置顶评论：想试同款的评论区扣「婚纱」，我把方法发你（先说清是 AI 生成、需要双方同意用照片）。',
      '有人问价格：先回「先免费看风格适不适合，再决定要不要做整套」，不夸大效果、不承诺和实拍一模一样。',
      '有人质疑真假：大方承认 AI 生成，展示原合照与成片对比（用虚构或已授权素材）。',
    ],
  };
}

// ---- 制作包导出 ----

export function buildWeddingPackMarkdown(input: {
  plan: WeddingPlanInput;
  prompts: WeddingPromptItem[];
  unitCost: number;
}): string {
  const { plan, prompts } = input;
  const publish = buildWeddingPublishPack(plan.seriesIds);
  const totalCost = estimateWeddingCost(prompts.length, input.unitCost);
  const modeText = plan.inputMode === 'pair' ? '双人合照（左 A 右 B）' : '两张单人照（第 1 张 A、第 2 张 B）';
  const roleText = plan.swapRoles ? 'A 穿西装、B 穿婚纱（已互换）' : 'A 穿婚纱、B 穿西装';
  const parts: string[] = [
    '# AI 婚纱照制作包 · OneFlow',
    '',
    `- 输入模式：${modeText}`,
    `- 角色分配：${roleText}`,
    `- 画幅：${plan.aspectRatio} · 共 ${prompts.length} 张（${new Set(prompts.map((item) => item.seriesId)).size} 个系列 × ${new Set(prompts.map((item) => item.poseId)).size} 种姿势）`,
    `- 成本估算：单张 ¥${estimateWeddingCost(1, input.unitCost).toFixed(2)} × ${prompts.length} 张 = ¥${totalCost.toFixed(2)}（按你填的单张成本估算，实际以生图工具扣费为准）`,
    '',
    '> 诚实边界：OneFlow 不上传照片、不直接出图。这个制作包是提示词清单；' +
      '请把每条提示词连同你有权使用的双人照片，带到支持参考图的生图工具逐张生成。' +
      '成片是 AI 生成，不冒充真实影楼拍摄；发布时标注 AI 生成。',
    '',
    '## 使用步骤',
    '',
    '1. 准备照片：双人合照一张（两张脸都清楚、不互相遮挡），或两张清晰单人照；先取得双方同意。',
    '2. 打开生图工具（GPT Image / 即梦 / Nano Banana 等支持参考图的工具），上传参考照片。',
    '3. 逐条复制下面的提示词生成，一条对应一张；换姿势时继续附上最初的参考照片，不要拿生成图当参考滚雪球。',
    '4. 每张按验收清单核对（脸、手指、身份、服装），不合格的单独重跑。',
    '5. 挑出最好的 8 张，按发布包的 16 秒分镜顺序拼成竖屏合集，标注 AI 生成后发布。',
    '',
    '## 验收清单',
    '',
    ...WEDDING_ACCEPTANCE_CHECKLIST.map((item) => `- [ ] **${item.label}**：${item.detail}`),
    '',
    '## 提示词清单',
    '',
  ];
  if (prompts.length === 0) {
    parts.push('（还没选系列和姿势，先回 OneFlow 勾选再导出。）', '');
  }
  prompts.forEach((item, index) => {
    parts.push(`### ${index + 1}. ${item.title}`, '', '```text', item.prompt, '```', '');
  });
  parts.push(
    '## 发布包（抖音 / 小红书）',
    '',
    '### 抖音标题（三选一）',
    ...publish.douyinTitles.map((title) => `- ${title}`),
    '',
    '### 小红书标题（三选一）',
    ...publish.xiaohongshuTitles.map((title) => `- ${title}`),
    '',
    '### 16 秒合集分镜顺序',
    ...publish.storyboard16s.map((line) => `- ${line}`),
    '',
    '### 文案',
    publish.caption,
    '',
    `### 话题标签`,
    publish.hashtags.join(' '),
    '',
    '### 评论区引导',
    ...publish.commentGuide.map((line) => `- ${line}`),
    '',
    '---',
    '灵感来源：开源项目 guiji-wedding-photo（MIT 协议）https://github.com/10291124jcjc-dotcom/guiji-wedding-photo 。' +
      '本制作包的提示词为 OneFlow 原创组合实现。',
    '',
  );
  return parts.join('\n');
}
