// 灵感盲盒数据（全部原创文案）。
// 机制借鉴自公开讨论的单功能小站玩法：一键开局、Keep/Skip 调味、
// 给下一个人留信、礼物包装交付；不抄任何站点文案与素材。
// 本页不生成视频/图片，所有数据只存本机 localStorage。

import type { BgmCategory } from '../../bgmLibrary/data/bgmCatalog.ts';

export type BlindboxTrack =
  | '创始人IP'
  | '带货'
  | '英文出海'
  | '婚纱情感'
  | '科技测评'
  | '搞笑反转';

export const BLINDBOX_TRACKS: BlindboxTrack[] = [
  '创始人IP',
  '带货',
  '英文出海',
  '婚纱情感',
  '科技测评',
  '搞笑反转',
];

export type CreationPack = {
  id: string;
  track: BlindboxTrack;
  title: string;
  /** 3 秒钩子：开口第一句或画面第一帧。 */
  hook: string;
  character: string;
  camera: string;
  bgmCategory: BgmCategory;
  durationSec: number;
  cta: string;
  tags: string[];
};

export const CREATION_PACKS: CreationPack[] = [
  // 创始人IP
  { id: 'pack-founder-01', track: '创始人IP', title: '我把公司最贵的一课讲给你听', hook: '这堂课我交了六位数学费，你用 40 秒听完。', character: '创始人本人，衬衫挽袖，站在白板前', camera: '中景固定机位，白板上只写一个数字，讲到一半推近到面部特写', bgmCategory: '口播垫底', durationSec: 45, cta: '评论区说说你交过最贵的学费是什么', tags: ['口播', '故事', '干货'] },
  { id: 'pack-founder-02', track: '创始人IP', title: '凌晨的办公室长什么样', hook: '凌晨两点，整层楼只剩我们一间还亮着。', character: '创始人背影出镜，不露脸，只拍手和屏幕', camera: '手持跟拍从走廊进办公室，最后停在窗边城市夜景', bgmCategory: '情绪种草', durationSec: 30, cta: '关注我，看一个小团队怎么把事做成', tags: ['故事', '情感', '日常'] },
  { id: 'pack-founder-03', track: '创始人IP', title: '三个我不再做的决定', hook: '创业三年，我砍掉了这三件事，效率反而翻倍。', character: '创始人坐姿口播，桌上放三张写着字的卡片', camera: '俯拍卡片逐张翻开，每翻一张切回面部一句解释', bgmCategory: '口播垫底', durationSec: 60, cta: '收藏这条，下次做决定前看一遍', tags: ['口播', '干货', '清单'] },
  { id: 'pack-founder-04', track: '创始人IP', title: '客户当面说不要的那天', hook: '他把方案推回来，说：我不需要这个。', character: '创始人复述场景，语气平静，不卖惨', camera: '双机位：一台拍人，一台拍桌上的方案纸被推回的特写', bgmCategory: '高端品牌', durationSec: 50, cta: '你被拒绝后改了什么？评论区聊聊', tags: ['故事', '口播', '情感'] },
  // 带货
  { id: 'pack-commerce-01', track: '带货', title: '先别买，看完这 15 秒', hook: '先别下单，这个缺点我必须先说清楚。', character: '主播手持产品，素颜出镜显真实', camera: '产品怼脸特写开场，缺点演示一镜到底不剪辑', bgmCategory: '带货开场', durationSec: 35, cta: '能接受这个缺点再点链接', tags: ['种草', '测评', '反转'] },
  { id: 'pack-commerce-02', track: '带货', title: '一杯奶茶钱的桌面改造', hook: '我的桌面以前长这样，现在长这样。', character: '不出镜，只出现双手和桌面', camera: '改造前定格 1 秒，快速剪辑拼装过程，成品环绕一圈', bgmCategory: '带货开场', durationSec: 25, cta: '同款清单在评论区第一条', tags: ['种草', '教程', '桌面'] },
  { id: 'pack-commerce-03', track: '带货', title: '妈妈用了都说省事', hook: '我妈以前不信这个，用了一周主动让我再买一个。', character: '母女同框，妈妈负责吐槽和真香', camera: '生活化手持拍摄，保留真实对话和笑声', bgmCategory: '情绪种草', durationSec: 40, cta: '给爸妈也备一个，链接在下方', tags: ['情感', '种草', '日常'] },
  { id: 'pack-commerce-04', track: '带货', title: '同价位三选一实测', hook: '同样一百块，这三个到底差在哪？', character: '测评员白大褂造型，桌上三件产品排开', camera: '同一测试动作三连切，结尾三件同框打分牌', bgmCategory: '科技测评', durationSec: 55, cta: '你站哪一个？投票在评论区', tags: ['测评', '清单', '干货'] },
  // 英文出海
  { id: 'pack-global-01', track: '英文出海', title: '中国工厂的隐藏技能', hook: 'This factory makes 10,000 of these every single day.', character: '英文口播出镜，身后是流水线', camera: '开场产品特写，拉远露出整条产线，字幕双语', bgmCategory: '科技测评', durationSec: 30, cta: 'Follow for more factory tours', tags: ['出海', '测评', '故事'] },
  { id: 'pack-global-02', track: '英文出海', title: '一个词教会老外用筷子', hook: 'Stop holding chopsticks like this. Do this instead.', character: '双手特写出镜，不露脸', camera: '错误示范慢动作，正确姿势定格加箭头标注', bgmCategory: '搞笑反转', durationSec: 20, cta: 'Tag a friend who needs this', tags: ['出海', '教程', '搞笑'] },
  { id: 'pack-global-03', track: '英文出海', title: '杭州的清晨五点半', hook: 'This is what 5:30 AM looks like in Hangzhou.', character: '不出镜，城市空镜加环境声', camera: '延时摄影：西湖、早餐摊、地铁口三段拼接', bgmCategory: '情绪种草', durationSec: 35, cta: 'Which city should I film next?', tags: ['出海', '情感', '日常'] },
  { id: 'pack-global-04', track: '英文出海', title: '十美元在中国能买什么', hook: 'Ten dollars in China buys you all of this.', character: '手持钞票出镜，逐样摆上桌', camera: '每买一样切一个镜头，最后全桌俯拍收尾', bgmCategory: '带货开场', durationSec: 40, cta: 'Comment your city, I will compare', tags: ['出海', '清单', '种草'] },
  // 婚纱情感
  { id: 'pack-wedding-01', track: '婚纱情感', title: '他第一次看见她穿婚纱', hook: '门打开的那一秒，他先愣住，然后笑了。', character: '新郎背对镜头，新娘从门后走出', camera: '双机位：一台拍新郎表情，一台拍裙摆和手', bgmCategory: '情绪种草', durationSec: 30, cta: '把这条转给那个会愣住的人', tags: ['情感', '故事', '婚纱'] },
  { id: 'pack-wedding-02', track: '婚纱情感', title: '奶奶的嫁衣，孙女的婚纱', hook: '六十年前的嫁衣，和今天的婚纱放在一起。', character: '祖孙同框，旧嫁衣与新婚纱并排', camera: '慢推镜头从旧衣纹理移到新纱，最后停在两人牵手', bgmCategory: '高端品牌', durationSec: 45, cta: '评论区晒晒你家的老照片', tags: ['情感', '故事', '婚纱'] },
  { id: 'pack-wedding-03', track: '婚纱情感', title: '试纱日记：三套三分钟', hook: '三套婚纱，三种完全不同的人生。', character: '新娘一人分饰三种风格', camera: '同机位换装跳切，每套停留 5 秒转圈', bgmCategory: '带货开场', durationSec: 35, cta: '1、2、3 你选哪套？评论区投票', tags: ['婚纱', '种草', '清单'] },
  { id: 'pack-wedding-04', track: '婚纱情感', title: '写给十年后的我们', hook: '这封信，我们约好十年后一起拆。', character: '两人背影，写信、封信、放进盒子', camera: '特写笔尖和封口，最后盒子合上的声音收尾', bgmCategory: '情绪种草', durationSec: 40, cta: '你会给十年后的自己写什么？', tags: ['情感', '故事', '日常'] },
  // 科技测评
  { id: 'pack-tech-01', track: '科技测评', title: '这个功能藏了三年没人发现', hook: '你手机里有个按钮，按了三年都不知道干嘛的。', character: '手持手机出镜，屏幕录制同步', camera: '真人开场 3 秒，切全屏录屏演示，最后回到真人结论', bgmCategory: '科技测评', durationSec: 40, cta: '收藏起来，换手机也用得上', tags: ['测评', '教程', '干货'] },
  { id: 'pack-tech-02', track: '科技测评', title: 'AI 一分钟做完我一天的活', hook: '以前排版要一整天，现在我只打一句话。', character: '桌面录屏加画外音，不露脸', camera: '左右分屏：左边旧流程快进，右边新流程实时', bgmCategory: '科技测评', durationSec: 50, cta: '想要同款流程，评论区扣 1', tags: ['测评', '教程', '桌面'] },
  { id: 'pack-tech-03', track: '科技测评', title: '百元耳机盲听大赛', hook: '蒙上眼睛，三副耳机我全猜错了。', character: '测评员蒙眼，助手负责换耳机', camera: '固定机位拍表情，猜错时加音效和字幕吐槽', bgmCategory: '搞笑反转', durationSec: 45, cta: '你觉得百元耳机够用吗？', tags: ['测评', '搞笑', '反转'] },
  { id: 'pack-tech-04', track: '科技测评', title: '参数表背后的真话', hook: '商家写的这个数字，其实只在实验室成立。', character: '测评员站白板前，参数表贴墙上', camera: '红笔圈出参数，切实测画面，最后给出真实数值', bgmCategory: '科技测评', durationSec: 60, cta: '关注我，买东西前先看实测', tags: ['测评', '干货', '口播'] },
  // 搞笑反转
  { id: 'pack-funny-01', track: '搞笑反转', title: '老板说随便，我真的随便了', hook: '老板说方案随便做，我就真的随便了。', character: '一人分饰老板和员工，换帽子区分', camera: '固定机位正反打，结尾方案特写引爆笑点', bgmCategory: '搞笑反转', durationSec: 30, cta: '转给那个总说随便的人', tags: ['搞笑', '反转', '日常'] },
  { id: 'pack-funny-02', track: '搞笑反转', title: '健身第一天 vs 第三十天', hook: '第一天：我要练出腹肌。第三十天：腹肌在路上了。', character: '同一人同机位，状态逐日下滑', camera: '日期字幕跳切，动作越来越敷衍，结尾躺平', bgmCategory: '搞笑反转', durationSec: 25, cta: '你坚持最久的一次是几天？', tags: ['搞笑', '日常', '反转'] },
  { id: 'pack-funny-03', track: '搞笑反转', title: '猫才是这个家的导演', hook: '我摆好机位准备拍，导演来了。', character: '猫占满镜头，人只在画外说话', camera: '固定机位不剪辑，保留猫挡镜头的全部过程', bgmCategory: '搞笑反转', durationSec: 20, cta: '评论区交出你家的导演', tags: ['搞笑', '日常', '情感'] },
  { id: 'pack-funny-04', track: '搞笑反转', title: '相亲对象是我的甲方', hook: '她坐下第一句话：方案改好了吗？', character: '两人咖啡馆对坐，气氛从暧昧变会议', camera: '双人中景，笔记本打开的瞬间音乐骤停', bgmCategory: '搞笑反转', durationSec: 40, cta: '下一集想看什么剧情？评论区点菜', tags: ['搞笑', '反转', '故事'] },
];

export type TopicCard = {
  id: string;
  title: string;
  hint: string;
  track: BlindboxTrack;
  tags: string[];
};

/** Keep/Skip 调味卡：选满 5 张生成口味画像，之后盲盒按口味加权抽取。 */
export const TOPIC_CARDS: TopicCard[] = [
  { id: 'card-01', title: '创始人讲一次真实的失败', hint: '不卖惨，只讲学到了什么', track: '创始人IP', tags: ['口播', '故事'] },
  { id: 'card-02', title: '深夜办公室的城市夜景', hint: '氛围感拉满，不露脸也能拍', track: '创始人IP', tags: ['情感', '日常'] },
  { id: 'card-03', title: '三条经验清单口播', hint: '收藏率最高的形态之一', track: '创始人IP', tags: ['干货', '清单'] },
  { id: 'card-04', title: '先说缺点再卖货', hint: '反套路开场，信任感强', track: '带货', tags: ['种草', '反转'] },
  { id: 'card-05', title: '桌面改造前后对比', hint: '视觉冲击强，适合快剪', track: '带货', tags: ['桌面', '教程'] },
  { id: 'card-06', title: '家人真实使用反应', hint: '生活化拍摄，不用演', track: '带货', tags: ['情感', '日常'] },
  { id: 'card-07', title: '同价位产品横向实测', hint: '打分牌收尾，评论区吵起来', track: '带货', tags: ['测评', '清单'] },
  { id: 'card-08', title: '工厂流水线英文解说', hint: '海外观众爱看制造现场', track: '英文出海', tags: ['出海', '故事'] },
  { id: 'card-09', title: '教老外一个中国小技能', hint: '20 秒讲完，适合转发', track: '英文出海', tags: ['出海', '教程'] },
  { id: 'card-10', title: '中国城市清晨延时', hint: '无台词，靠画面和环境声', track: '英文出海', tags: ['出海', '情感'] },
  { id: 'card-11', title: '十美元购买力对比', hint: '清单式摆桌，结尾俯拍', track: '英文出海', tags: ['出海', '清单'] },
  { id: 'card-12', title: '新郎第一次见婚纱', hint: '表情就是全部内容', track: '婚纱情感', tags: ['情感', '婚纱'] },
  { id: 'card-13', title: '祖孙两代嫁衣同框', hint: '旧物和新纱的对照', track: '婚纱情感', tags: ['故事', '婚纱'] },
  { id: 'card-14', title: '三套婚纱换装跳切', hint: '投票互动，评论区选款', track: '婚纱情感', tags: ['婚纱', '清单'] },
  { id: 'card-15', title: '给十年后写一封信', hint: '封信动作做结尾钩子', track: '婚纱情感', tags: ['情感', '日常'] },
  { id: 'card-16', title: '手机隐藏功能演示', hint: '录屏加真人结论', track: '科技测评', tags: ['教程', '干货'] },
  { id: 'card-17', title: 'AI 工具提效实测', hint: '左右分屏对比旧流程', track: '科技测评', tags: ['测评', '桌面'] },
  { id: 'card-18', title: '蒙眼盲测猜价格', hint: '猜错就是笑点', track: '科技测评', tags: ['搞笑', '测评'] },
  { id: 'card-19', title: '拆穿参数表话术', hint: '红笔圈参数，实测打脸', track: '科技测评', tags: ['干货', '口播'] },
  { id: 'card-20', title: '一人分饰两角的职场剧', hint: '换帽子区分角色', track: '搞笑反转', tags: ['搞笑', '反转'] },
  { id: 'card-21', title: '坚持打卡逐日摆烂', hint: '日期字幕跳切', track: '搞笑反转', tags: ['搞笑', '日常'] },
  { id: 'card-22', title: '宠物抢镜不剪辑', hint: '真实感就是流量', track: '搞笑反转', tags: ['搞笑', '情感'] },
  { id: 'card-23', title: '暧昧场景突然变会议', hint: '音乐骤停制造反转', track: '搞笑反转', tags: ['反转', '故事'] },
  { id: 'card-24', title: '创始人的一天跟拍', hint: '从早餐到收工，真实流水账', track: '创始人IP', tags: ['日常', '故事'] },
  { id: 'card-25', title: '开箱先泼冷水', hint: '预期管理反而促下单', track: '带货', tags: ['种草', '测评'] },
  { id: 'card-26', title: '中国夜市英文逛吃', hint: '烟火气加价格字幕', track: '英文出海', tags: ['出海', '日常'] },
  { id: 'card-27', title: '婚纱照幕后花絮', hint: '正片之外的真实笑场', track: '婚纱情感', tags: ['婚纱', '日常'] },
  { id: 'card-28', title: '桌面好物三件套', hint: '只推荐真正天天用的', track: '科技测评', tags: ['桌面', '种草'] },
  { id: 'card-29', title: '把干货讲成段子', hint: '笑点里埋知识点', track: '搞笑反转', tags: ['搞笑', '干货'] },
  { id: 'card-30', title: '品牌故事一分钟', hint: '克制高级，不喊口号', track: '创始人IP', tags: ['故事', '情感'] },
];

export type SeedLetter = {
  id: string;
  theme: string;
  body: string;
  signoff: string;
};

/** 灵感信种子信：原创短句，给卡住的创作者留的话。无真人聊天、无联系方式。 */
export const SEED_LETTERS: SeedLetter[] = [
  { id: 'letter-01', theme: '卡住的时候', body: '不知道拍什么的时候，先拍你今天真实遇到的那件小事。真实比完美先到一步。', signoff: '一个也曾对着空白页发呆的人' },
  { id: 'letter-02', theme: '第一条视频', body: '第一条不用好看，只需要存在。发出去的那一刻，你就从想拍的人变成在拍的人。', signoff: '拍过第一条的人' },
  { id: 'letter-03', theme: '数据不好', body: '播放量低的那条，恰恰教会你观众不要什么。那也是数据，而且是免费的。', signoff: '和数据和解的人' },
  { id: 'letter-04', theme: '怕露脸', body: '不露脸也能讲好故事：一双手、一张桌子、一个真实的声音，就够了。', signoff: '幕后型创作者' },
  { id: 'letter-05', theme: '选题枯竭', body: '把观众问过你的问题列出来，每一个都是一条视频。他们已经替你想好了选题。', signoff: '评论区常客' },
  { id: 'letter-06', theme: '坚持', body: '不用日更，先做到周更不断。节奏比爆发更能留住人。', signoff: '慢跑型选手' },
  { id: 'letter-07', theme: '模仿与原创', body: '可以学结构，不要抄台词。结构是骨架，你的故事才是肉。', signoff: '拆过很多爆款的人' },
  { id: 'letter-08', theme: '设备焦虑', body: '手机加窗边的光，就能打过很多昂贵设备。先拍，再升级。', signoff: '用手机拍了三年的人' },
  { id: 'letter-09', theme: '结尾钩子', body: '结尾留一个问题，评论区就会替你把下一条的选题送上门。', signoff: '爱看评论的人' },
  { id: 'letter-10', theme: '真实感', body: '保留一点小瑕疵。观众相信的是人，不是广告片。', signoff: '删掉过太多完美镜头的人' },
  { id: 'letter-11', theme: '团队协作', body: '把流程写下来，哪怕只有五行。写下来的流程，才能交给第二个人。', signoff: '带过小团队的人' },
  { id: 'letter-12', theme: '给未来的自己', body: '今天随手拍的素材，半年后可能就是你最想留下的东西。先存下来。', signoff: '翻过旧硬盘的人' },
];
