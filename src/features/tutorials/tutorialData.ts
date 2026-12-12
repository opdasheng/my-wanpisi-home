// OneFlow 自有教程数据：文案全部原创，围绕站内真实功能编写。
// 数据驱动：以后新增教程或替换演示视频，只改这个文件即可。
// 封面/展示图只引用站内已有素材路径，不新增二进制文件。

export type TutorialCategory = '快速上手' | '画布与人像' | '视频生成' | '进阶技巧';

export type TutorialStep = {
  title: string;
  body: string;
};

export type TutorialEntry = {
  id: string;
  title: string;
  category: TutorialCategory;
  summary: string;
  cover: string;
  coverAlt: string;
  readingMinutes: number;
  level: '入门' | '进阶';
  intro: string;
  steps: TutorialStep[];
  tips: string[];
};

export const TUTORIAL_CATEGORIES: Array<'全部' | TutorialCategory> = [
  '全部',
  '快速上手',
  '画布与人像',
  '视频生成',
  '进阶技巧',
];

export const TUTORIALS: TutorialEntry[] = [
  {
    id: 'first-project',
    title: '第一次打开 OneFlow：3 分钟跑通第一个项目',
    category: '快速上手',
    summary: '从进入工作台到建好第一个项目，认识四种项目类型分别适合什么活。',
    cover: './assets/hero-poster.jpg',
    coverAlt: '月面起舞主视觉',
    readingMinutes: 3,
    level: '入门',
    intro:
      'OneFlow 是导演工作台，不是单点生成工具：先选对项目类型，后面的流程就顺了。这一篇带你完成第一次进入和建项目。',
    steps: [
      {
        title: '进入工作台',
        body: '打开网站后点「开始创作」进入工作台。左侧栏是主导航：视频制作、图片制作、资产库、人像素材库、任务队列；底部是 API 配置、使用教程和开源视频工具。',
      },
      {
        title: '先看四种项目类型',
        body: '在「视频制作」页顶部有四张建项目卡片：无限画布（自由编排文字、图片、音频、视频节点）、极速视频（Seedance 直出，适合快速验证想法）、编辑视频（换装、换脸、换背景、换字幕）、创意视频（故事→分镜→画面→视频全流程）。拿不准时，先用无限画布或极速视频练手。',
      },
      {
        title: '创建项目',
        body: '点任意一张卡片，填项目名称、选分组方式，点「创建项目」即进入对应编辑器。项目会自动保存在浏览器本地，刷新页面不会丢；项目列表在「视频制作」页可随时重新打开。',
      },
      {
        title: '没有 API Key 也能先逛',
        body: '生成类功能需要模型密钥。暂时没有的话，去左侧栏底部「API 配置」开启 Mock 模式，就能先把界面流程完整走一遍；准备好密钥后再填回去正式生成。',
      },
    ],
    tips: [
      '项目名建议带日期或主题，后期在资产库里找素材会快很多。',
      '四种项目类型互不干扰，可以为同一个创意各建一个对比效果。',
    ],
  },
  {
    id: 'api-config-mock',
    title: 'API 配置与 Mock 模式：没 Key 也能先练流程',
    category: '快速上手',
    summary: '密钥填在哪、默认模型怎么选、Mock 模式能模拟到什么程度，一篇说清。',
    cover: './style-previews/trendy-urban.png',
    coverAlt: '潮流都市风格预览',
    readingMinutes: 4,
    level: '入门',
    intro:
      'OneFlow 本身不卖模型额度，生成调用的是你自己配置的模型服务。先把配置理顺，后面所有生成都会稳很多。',
    steps: [
      {
        title: '打开 API 配置',
        body: '点左侧栏底部的「API 配置」。这里按服务商分组：Gemini、火山引擎 Ark、OpenAI、阿里云百炼、MiniMax、Seedance 等，只填你实际开通的那几家即可，不必全填。',
      },
      {
        title: '填写密钥与模型',
        body: '在对应服务商卡片里填 API Key 和接口地址（Base URL 一般保持默认），再确认文本、生图、视频三个角色分别用哪个模型。提示词语言可选中英文，按你习惯来。',
      },
      {
        title: '设置默认模型',
        body: '配置页里有默认模型设置：文本、生图、视频各选一个默认来源。之后各功能页会默认用它们，也可以在单次生成时临时切换，不用反复改配置。',
      },
      {
        title: '开启 Mock 模式练流程',
        body: '没有密钥或想先熟悉界面时，在 API 配置里开启 Mock 模式。开启后生成请求会走本地模拟，界面流程和真实生成一致，适合培训、演示和排查操作问题；正式出片前记得关掉并填好真实密钥。',
      },
    ],
    tips: [
      '密钥只保存在你自己的浏览器/本地应用里，不要截图发给别人。',
      '生成失败先看任务队列和调用日志，多数是密钥额度或模型名填错。',
    ],
  },
  {
    id: 'infinite-canvas-basics',
    title: '无限画布入门：节点、连线与底部生成器',
    category: '画布与人像',
    summary: '平移缩放、加节点、拖连线、选中节点在底部生成器里出图出视频。',
    cover: './style-previews/guochuang-3d.png',
    coverAlt: '3D国创风格预览',
    readingMinutes: 5,
    level: '入门',
    intro:
      '无限画布是 OneFlow 的编排中枢：文字、图片、音频、视频都是节点，连线决定谁参考谁。这一篇把基本操作一次讲完。',
    steps: [
      {
        title: '建一个画布项目',
        body: '在「视频制作」页点「无限画布」卡片，填名称创建。进入后是深色点阵画布，顶部栏有图片、视频、音频、文字、素材选择和回收站，左下是工具栏与小地图，右下是撤销/重做和快捷键面板。',
      },
      {
        title: '移动与缩放',
        body: '滚轮平移画布，Ctrl/Cmd+滚轮以鼠标为中心缩放；按住空格或切到抓手模式拖背景也能平移。左下工具栏可切换选择/抓手模式、打开小地图定位、复位视口适配全部内容。',
      },
      {
        title: '添加与连接节点',
        body: '点顶部「文字/图片/音频/视频」在画布中央生成对应节点。节点左右边缘有连接手柄和 + 号：点 + 可直接添加上游或下游节点并自动连线，拖动手柄可连到已有节点。连线方向就是参考关系——上游是素材，下游是生成目标。',
      },
      {
        title: '在底部生成器里生成',
        body: '选中单个图片或视频节点，底部会出现创作生成器：上方是参考素材条，中间写提示词，可选模型、比例和参数，点生成即可。生成结果回填到该节点；生成中和失败状态会直接显示在节点上。',
      },
      {
        title: '整理与找回',
        body: '框选可多选节点，Shift+点击增减选择，Ctrl+G 成组、Ctrl+D 复制、Ctrl+Z 撤销。删掉的节点进回收站，可恢复；节点位置、连线和视口都会随项目保存。',
      },
    ],
    tips: [
      '先搭结构再生成：文字节点写清叙事，图片节点定画面，视频节点最后出片。',
      '节点太多时用小地图和「整理画布」快速归位，不要手动一个个拖。',
    ],
  },
  {
    id: 'portrait-library-casting',
    title: '人像素材库选角：3006 个人像筛选并加入画布',
    category: '画布与人像',
    summary: '按性别、年龄、国籍、职业筛人像，一键变成画布参考节点。',
    cover: './portrait-previews/asset-20260224194400-48nsj.webp',
    coverAlt: '人像素材库预览',
    readingMinutes: 4,
    level: '入门',
    intro:
      '选角是导演活的第一步。人像素材库有 3006 个平台公开人像，带结构化标签，现在可以直接在画布里选、直接当参考用。',
    steps: [
      {
        title: '先逛人像库',
        body: '左侧栏「人像素材库」有真人人像、虚拟人像上传、Seedream 生成、平台公开四个页签。平台公开页签可按性别、年龄、国籍、职业筛选，也能搜索国家、职业或描述，点开卡片看大图和简介。',
      },
      {
        title: '在画布里打开素材选择',
        body: '进入任意无限画布项目，点顶部「素材选择」。弹窗顶部有两个页签：「我的素材」是自己资产库的图片/视频和本地上传；切到「人像素材库」就是 3006 个公开人像，筛选和搜索与人像库页一致。',
      },
      {
        title: '点选人像生成节点',
        body: '点一张人像卡片，弹窗关闭，画布中央生成图片节点：图片是该人像，标题带国籍、年龄、职业信息，描述会写进节点内容供下游提示词引用，节点自动处于选中状态。',
      },
      {
        title: '连到下游当参考',
        body: '点人像节点右侧 + 添加下游图片或视频节点，连线自动接上，下游节点的参考素材里会出现这个人像。生成时模型会以它为人物参考，选角就真正参与创作了。若从某个节点的「添加参考」打开弹窗，选中的人像还会自动连到那个节点。',
      },
    ],
    tips: [
      '同一角色跨镜头保持一致：全程连同一个上游人像节点，不要每镜重新选。',
      '筛选先用国籍+年龄段缩小范围，再用职业关键词精筛，找人快得多。',
    ],
  },
  {
    id: 'canvas-mention-reference',
    title: '用 @引用 让下游节点认准参考素材',
    category: '画布与人像',
    summary: '在生成器提示词里 @ 上游节点，明确告诉模型哪张图是人物、哪张是场景。',
    cover: './style-previews/eastern-lightwash.png',
    coverAlt: '东方淡彩风格预览',
    readingMinutes: 4,
    level: '进阶',
    intro:
      '连了线只是把素材递过去，提示词里点名引用，模型才知道每张参考图扮演什么角色。@引用就是干这个的。',
    steps: [
      {
        title: '先连好上游素材',
        body: '把人物、场景、风格等参考节点连到目标生成节点。选中目标节点后，底部生成器上方会出现参考素材条，顺序就是引用顺序。',
      },
      {
        title: '在提示词里输入 @',
        body: '在生成器提示词编辑区输入 @，会弹出可引用的上游素材列表，选中后插入引用标记。标记背后绑定的是节点本身，之后改节点标题或调整顺序，引用不会失效。',
      },
      {
        title: '给每个引用写清角色',
        body: '例如「让 @人物参考 在 @场景参考 的街道上回头微笑，保持 @风格参考 的色调」。角色写得越明确，生成越不容易串脸、串景。图片生成不支持音频/视频类参考，引用前先确认素材类型。',
      },
      {
        title: '切换节点检查参数',
        body: '每个节点的提示词、模型和参数独立保存。来回切换节点时生成器会恢复各自的设置，改一个不会影响另一个，放心逐个调。',
      },
    ],
    tips: [
      '参考图不是越多越好：人物 1 张、场景 1 张、风格 1 张通常足够。',
      '生成不像先查引用顺序和角色描述，再考虑换模型。',
    ],
  },
  {
    id: 'fast-video-seedance',
    title: '极速视频：Seedance 直出的正确打开方式',
    category: '视频生成',
    summary: '一句想法快速验证成片，适合试错、比稿和短视频起号素材。',
    cover: './style-previews/high-energy-cartoon.png',
    coverAlt: '高能动漫卡通风格预览',
    readingMinutes: 4,
    level: '入门',
    intro:
      '极速视频是为速度设计的：少步骤、直出片。先用它验证想法值不值得做，再决定要不要上全流程精修。',
    steps: [
      {
        title: '创建极速视频项目',
        body: '在「视频制作」页点「极速视频」卡片创建。进入后先写清一句话创意和想要的画面，系统会帮你整理成可执行的生成方案。',
      },
      {
        title: '准备参考素材',
        body: '有人物或产品要保持一致时，先加参考图：可以从资产库选、从人像素材库选角，或本地上传。参考越明确，直出结果越稳。',
      },
      {
        title: '确认提示词与参数后提交',
        body: '检查生成的视频提示词、比例和时长，选好模型后提交。任务会进入队列排队执行，在「任务队列」里能看进度；生成完成自动回填到项目。',
      },
      {
        title: '不满意怎么改',
        body: '先改提示词里的动作和镜头描述再重跑，不要一次改全部变量。方向对了但质感不够，再转到创意视频全流程或画布里精修。',
      },
    ],
    tips: [
      '提交前确认 API 配置里 Seedance 相关密钥/执行器可用，没 Key 先用 Mock 模式走流程。',
      '批量试错时用任务队列排队，不要连点提交。',
    ],
  },
  {
    id: 'creative-video-flow',
    title: '创意视频全流程：故事→分镜→画面→视频',
    category: '视频生成',
    summary: '从一句创意到结构化 Brief、一致性资产、分镜首尾帧，再到逐镜生成。',
    cover: './style-previews/romance-2d.png',
    coverAlt: '2D漫剧风格预览',
    readingMinutes: 6,
    level: '进阶',
    intro:
      '创意视频是 OneFlow 的导演全流程：先把故事拆结构，再定资产和分镜，最后逐镜生成。适合正式短片和系列内容。',
    steps: [
      {
        title: '输入创意生成 Brief',
        body: '创建「创意视频」项目，输入一句创意想法，生成结构化 Brief：主题、风格、角色、场景、事件、氛围、时长和画幅。Brief 是全片的纲，后面所有资产和分镜都以它为准，先在这里改到满意。',
      },
      {
        title: '建立一致性资产',
        body: '按 Brief 生成并维护角色、场景、商品等资产，补齐外观描述和参考图。资产定稿后再进分镜，人物和场景跨镜头才不会漂移。',
      },
      {
        title: '生成分镜与提示词',
        body: '系统按 Brief 生成分镜列表：每镜的景别、机位、运镜、主体、动作和时长，并给出首帧/尾帧图像提示词与视频提示词。逐镜检查，改文案比改图便宜。',
      },
      {
        title: '逐镜生成画面与视频',
        body: '先生成每镜首帧（需要时加尾帧），确认画面后再提交视频生成。任务在队列中轮询，完成后回填到对应镜头；转场镜头可单独生成衔接视频。',
      },
    ],
    tips: [
      'Brief 阶段多花五分钟，后面能省半小时返工。',
      '系列内容把资产做成可复用库，下一集直接调用。',
    ],
  },
  {
    id: 'video-edit-tools',
    title: '编辑视频：换装、换脸、换背景、换字幕',
    category: '视频生成',
    summary: '已有素材二次加工：四种编辑能力分别适合什么场景、怎么操作。',
    cover: './style-previews/urban-romance.png',
    coverAlt: '都市言情风格预览',
    readingMinutes: 4,
    level: '进阶',
    intro:
      '编辑视频处理的是现成素材：不重拍、不重生成整段，只改需要改的部分。',
    steps: [
      {
        title: '创建编辑视频项目并导入素材',
        body: '在「视频制作」页点「编辑视频」卡片创建，导入要加工的视频（资产库已有视频可直接选）。先确认原片清晰度和时长，编辑效果上限由原片决定。',
      },
      {
        title: '选择编辑类型',
        body: '换装适合服装展示和电商素材；换脸适合角色替换（请确保你有权使用相关肖像）；换背景适合把人物搬到新场景；换字幕适合多语言版本和文案修正。一次只做一种编辑，结果更可控。',
      },
      {
        title: '填写目标描述并提交',
        body: '按所选类型填写目标服装/人物/背景/字幕文案，必要时加参考图。提交后任务排队执行，在任务队列看进度，完成后回填并可预览对比。',
      },
    ],
    tips: [
      '涉及真人肖像的换脸，务必确认授权，避免侵权和平台审核风险。',
      '字幕替换后逐句核对时间轴，专有名词最容易出错。',
    ],
  },
  {
    id: 'image-creation',
    title: '图片制作：GPT Image 生图与参考图玩法',
    category: '进阶技巧',
    summary: '单图生成、带参考图改图、产物进资产库复用的完整链路。',
    cover: './style-previews/fresh-watercolor-inkline.png',
    coverAlt: '清新水彩墨线风格预览',
    readingMinutes: 4,
    level: '入门',
    intro:
      '图片制作是独立生图工作区，产物能进资产库、能当画布和视频的参考，是素材生产的第一站。',
    steps: [
      {
        title: '进入图片制作',
        body: '点左侧栏「图片制作」。写清画面描述：主体、场景、光线、风格、画幅。描述越具体，抽卡次数越少。',
      },
      {
        title: '带参考图生成',
        body: '需要保持人物或产品一致时，先加参考图（资产库、人像素材库或本地上传），再在描述里说明保留什么、改变什么。只改一处时明确写「其余保持不变」。',
      },
      {
        title: '挑选并保存到资产库',
        body: '生成结果里挑满意的保存进资产库，打好名称。之后在画布素材选择、极速视频参考、创意视频资产里都能直接调用，不用重复生成。',
      },
    ],
    tips: [
      '先小批量试方向，方向对了再放大批量。',
      '好图及时存资产库，散落在记录里很难找回。',
    ],
  },
  {
    id: 'assets-queue-tools',
    title: '资产库、任务队列与开源视频工具',
    category: '进阶技巧',
    summary: '素材统一管理、生成任务排队、外部剪辑工具配合使用的收尾三件套。',
    cover: './style-previews/retro-80s.png',
    coverAlt: '80s年代风格预览',
    readingMinutes: 4,
    level: '进阶',
    intro:
      '生成只是中段，素材管理和任务调度决定产能上限。这一篇把收尾环节一次配齐。',
    steps: [
      {
        title: '资产库统一管素材',
        body: '左侧栏「资产库」汇总所有项目生成的图片与视频。养成习惯：定稿素材保存入库、命名带项目和用途。画布和各生成页选参考时优先从资产库拿，保证全站素材一致。',
      },
      {
        title: '任务队列看进度',
        body: '左侧栏「任务队列」管理本地排队与自动提交：批量生成时任务依次执行，可取消、可清理已完成。生成慢先看队列是不是堵了，再查模型服务状态。',
      },
      {
        title: '开源视频工具配合剪辑',
        body: '左侧栏底部「开源视频工具」收了三个外部工具官网：HyperFrames（AI 视频剪辑）、OpenMontage（视频生成工作流）、LosslessCut（无损快剪）。OneFlow 负责生成和编排，最后的剪辑包装交给它们，分工更顺。点击会在新标签页打开对应官网。',
      },
      {
        title: '帧算比价再下单',
        body: '左侧栏「帧算 · 模型比价」可对比主流视频模型价格与效果。批量生成前先比一轮，选对模型能省不少额度。',
      },
    ],
    tips: [
      '资产命名统一格式：项目-角色/场景-版本，搜索时一击命中。',
      '队列里失败的任务先看错误信息，多为额度或参数问题，改完再重提。',
    ],
  },
];

// 作品展示墙数据：当前为站内现有素材；以后替换为自有演示视频时，
// 把条目换成 { kind: 'video', src, poster, ... } 即可，组件无需改动。
export type ShowcaseItem = {
  id: string;
  kind: 'video' | 'image';
  title: string;
  sourceLabel: string;
  src: string;
  poster?: string;
  alt: string;
};

export const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'showcase-hero-video',
    kind: 'video',
    title: '月面起舞 · 首页主视觉',
    sourceLabel: 'OneFlow 主视觉视频',
    src: './assets/temp.mp4',
    poster: './assets/hero-poster.jpg',
    alt: '人物在月面起舞的主视觉视频',
  },
  {
    id: 'showcase-portrait-1',
    kind: 'image',
    title: '公开人像参考',
    sourceLabel: '人像素材库',
    src: './portrait-previews/asset-20260224194403-ktw7t.webp',
    alt: '人像素材库公开人像预览',
  },
  {
    id: 'showcase-style-guochuang',
    kind: 'image',
    title: '3D国创',
    sourceLabel: '艺术风格',
    src: './style-previews/guochuang-3d.png',
    alt: '3D国创风格预览图',
  },
  {
    id: 'showcase-portrait-2',
    kind: 'image',
    title: '公开人像参考',
    sourceLabel: '人像素材库',
    src: './portrait-previews/asset-20260224194410-lvbwg.webp',
    alt: '人像素材库公开人像预览',
  },
  {
    id: 'showcase-style-romance',
    kind: 'image',
    title: '2D漫剧',
    sourceLabel: '艺术风格',
    src: './style-previews/romance-2d.png',
    alt: '2D漫剧风格预览图',
  },
  {
    id: 'showcase-portrait-3',
    kind: 'image',
    title: '公开人像参考',
    sourceLabel: '人像素材库',
    src: './portrait-previews/asset-20260224194416-d8d7v.webp',
    alt: '人像素材库公开人像预览',
  },
  {
    id: 'showcase-style-watercolor',
    kind: 'image',
    title: '清新水彩墨线',
    sourceLabel: '艺术风格',
    src: './style-previews/fresh-watercolor-inkline.png',
    alt: '清新水彩墨线风格预览图',
  },
  {
    id: 'showcase-style-urban',
    kind: 'image',
    title: '都市言情',
    sourceLabel: '艺术风格',
    src: './style-previews/urban-romance.png',
    alt: '都市言情风格预览图',
  },
  {
    id: 'showcase-portrait-4',
    kind: 'image',
    title: '公开人像参考',
    sourceLabel: '人像素材库',
    src: './portrait-previews/asset-20260224194421-6hh2n.webp',
    alt: '人像素材库公开人像预览',
  },
];
