// 长镜头预演 · 镜头意图包（Shot Packet）纯逻辑模块
// 决策背景：预演台是导演台「画面」阶段的子工具（选角/角色锁定 → 预演 → 生成），
// 核心资产是这份结构化 Shot Packet：节拍 / 角色颜色 / 机位 / 分段 / 连续性。
// 同一份包将来可按时长、成本、一致性路由到不同视频模型；本模块不调用任何生成 API。

export type CameraMove =
| 'static'
| 'follow'
| 'tracking-side'
| 'push-in'
| 'pull-out'
| 'pan-left'
| 'pan-right'
| 'orbit';

export const CAMERA_MOVE_LABELS: Record<CameraMove, string> = {
static: '固定机位',
follow: '跟拍',
'tracking-side': '侧面跟拍',
'push-in': '推近',
'pull-out': '拉远',
'pan-left': '左摇',
'pan-right': '右摇',
orbit: '环绕',
};

export const CAMERA_MOVES = Object.keys(CAMERA_MOVE_LABELS) as CameraMove[];

export type PrevisActor = {
id: string;
name: string;
/** 方块颜色 hex，与 colorName 一起构成喂给视频模型的颜色对应表 */
color: string;
colorName: string;
role: string;
/** 外貌锚点占位：提示词里提醒把角色锁定卡的脸/发型/服装写在这里 */
appearanceAnchor: string;
};

export type PrevisProp = {
label: string;
x: number;
z: number;
width: number;
depth: number;
height: number;
color: string;
};

export type PrevisScene = {
id: string;
name: string;
description: string;
props: PrevisProp[];
};

export type PrevisBeat = {
id: string;
startSec: number;
endSec: number;
actorId: string;
sceneId: string;
action: string;
dialogue: string;
emotion: string;
cameraMove: CameraMove;
/** 本节拍角色在地面上的起止站位（米，俯视坐标） */
from: { x: number; z: number};
to: { x: number; z: number};
};

export type ShotPacket = {
version: 1;
id: string;
title: string;
templateId: string;
actors: PrevisActor[];
scenes: PrevisScene[];
beats: PrevisBeat[];
};

export type ShotSegment = {
index: number;
startSec: number;
endSec: number;
durationSec: number;
beatIds: string[];
/** 段首是否落在某个节拍中间（单节拍超过模型上限被迫硬切） */
hardCutStart: boolean;
continuityNote: string;
};

export type VideoModelSpec = {
id: string;
name: string;
/** 单段生成上限（秒），可在界面上改 */
maxSegmentSec: number;
/** 已核查的价格（元/秒）；没有核查过的模型不写价格，绝不编造 */
pricePerSecByResolution?: Record<string, number>;
priceNote: string;
verifiedAt?: string;
};

export const VIDEO_MODEL_REGISTRY: VideoModelSpec[] = [
{
id: 'happywan',
name: 'HappyWan（阿里）',
maxSegmentSec: 45,
pricePerSecByResolution: { '720P': 0.6, '1080P': 1.2},
priceNote: '2026-12-14 核查：单段直出上限 45 秒，标准版 API 720P 0.6 元/秒、1080P 1.2 元/秒。价格以官方为准。',
verifiedAt: '2026-12-14',
},
{
id: 'seedance',
name: 'Seedance（上限自填）',
maxSegmentSec: 15,
priceNote: '占位上限，未核查价格。请按你账号当前实际单段上限修改后再拆段。',
},
{
id: 'flow-veo',
name: 'Flow / Veo（上限自填）',
maxSegmentSec: 8,
priceNote: '占位上限，未核查价格。请按你账号当前实际单段上限修改后再拆段。',
},
{
id: 'kling',
name: '可灵（上限自填）',
maxSegmentSec: 10,
priceNote: '占位上限，未核查价格。请按你账号当前实际单段上限修改后再拆段。',
},
{
id: 'custom',
name: '其他模型（自填）',
maxSegmentSec: 15,
priceNote: '自填单段上限；没有核查过的价格不估算成本。',
},
];

export const ACTOR_COLOR_PALETTE: Array<{ color: string; colorName: string}> = [
{ color: '#E5484D', colorName: '红色'},
{ color: '#3E7CB1', colorName: '蓝色'},
{ color: '#F08C2E', colorName: '橙色'},
{ color: '#3FA46A', colorName: '绿色'},
{ color: '#8B5CF6', colorName: '紫色'},
{ color: '#9AA7B4', colorName: '银灰色'},
{ color: '#EC7FA8', colorName: '粉色'},
{ color: '#2AA198', colorName: '青色'},
];

let idCounter = 0;
export function createPrevisId(prefix: string): string {
idCounter += 1;
return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

/**
* 稳定分配角色颜色：已有合法且不重复的颜色保留不变，
* 新角色按调色板顺序拿第一个未被占用的颜色；同输入永远同输出，
* 追加角色不会改变已有角色的颜色（颜色对应表不能中途漂移）。
*/
export function assignActorColors(actors: PrevisActor[]): PrevisActor[] {
const used = new Set<string>();
const kept = actors.map((actor) => {
const paletteEntry = ACTOR_COLOR_PALETTE.find(
(entry) => entry.color.toLowerCase() === (actor.color || '').toLowerCase(),
);
if (paletteEntry &&!used.has(paletteEntry.color)) {
used.add(paletteEntry.color);
return {...actor, color: paletteEntry.color, colorName: paletteEntry.colorName};
}
return {...actor, color: '', colorName: ''};
});
return kept.map((actor) => {
if (actor.color) return actor;
const next =
ACTOR_COLOR_PALETTE.find((entry) =>!used.has(entry.color))??
ACTOR_COLOR_PALETTE[used.size % ACTOR_COLOR_PALETTE.length];
used.add(next.color);
return {...actor, color: next.color, colorName: next.colorName};
});
}

function actor(id: string, name: string, role: string, appearanceAnchor: string): PrevisActor {
return { id, name, role, appearanceAnchor, color: '', colorName: ''};
}

function beat(
id: string,
startSec: number,
endSec: number,
actorId: string,
sceneId: string,
action: string,
dialogue: string,
emotion: string,
cameraMove: CameraMove,
from: { x: number; z: number},
to: { x: number; z: number},
): PrevisBeat {
return { id, startSec, endSec, actorId, sceneId, action, dialogue, emotion, cameraMove, from, to};
}

export type PrevisTemplate = {
id: string;
name: string;
description: string;
build: () => ShotPacket;
};

// 三个原创模板：剧情是我们自己的，不复制任何帖子的古装剧情。
export const PREVIS_TEMPLATES: PrevisTemplate[] = [
{
id: 'commerce-walk',
name: '带货一镜走位',
description: '约 20 秒 · 2 角色 · 主播从货架走到产品台，一镜讲完卖点',
build: () => ({
version: 1,
id: createPrevisId('packet'),
title: '带货一镜走位',
templateId: 'commerce-walk',
actors: assignActorColors([
actor('host', '主播', '主讲', '（填角色锁定卡：脸、发型、服装）'),
actor('assistant', '助理', '递品/配合', '（填角色锁定卡：脸、发型、服装）'),
]),
scenes: [
{
id: 'studio',
name: '直播间',
description: '明亮直播间，左侧货架，右侧产品台，背景干净',
props: [
{ label: '货架', x: -3.4, z: -1.5, width: 1.6, depth: 0.6, height: 2.2, color: '#5B7A93'},
{ label: '产品台', x: 3.2, z: -0.6, width: 1.8, depth: 0.9, height: 1.0, color: '#8FA9BC'},
],
},
],
beats: [
beat('b1', 0, 4, 'host', 'studio', '从货架前转身面向镜头，拿起产品', '这款我自己用了三个月', '热情、笃定', 'push-in', { x: -2.6, z: -0.8}, { x: -1.6, z: 0.2}),
beat('b2', 4, 9, 'host', 'studio', '边走边展示产品侧面，手指轻点瓶身', '你看这个质地，上脸一点不黏', '演示感、亲切', 'tracking-side', { x: -1.6, z: 0.2}, { x: 0.6, z: 0.4}),
beat('b3', 9, 13, 'assistant', 'studio', '从产品台后递上试用装，点头配合', '我上周也换了这个', '自然附和', 'follow', { x: 3.0, z: -1.4}, { x: 2.2, z: -0.2}),
beat('b4', 13, 17, 'host', 'studio', '接过试用装，与正装并排举到镜头前', '现在拍正装，直接送试用装', '强调优惠', 'push-in', { x: 0.6, z: 0.4}, { x: 1.4, z: 0.6}),
beat('b5', 17, 20, 'host', 'studio', '把产品放回台面，抬手指向画面下方', '链接就在下面，库存不多', '收尾、催促但不夸张', 'pull-out', { x: 1.4, z: 0.6}, { x: 1.2, z: 0.4}),
],
}),
},
{
id: 'wedding-entrance',
name: '婚纱入场',
description: '约 30 秒 · 2 角色 · 新娘走过通道与新郎汇合，一镜到底',
build: () => ({
version: 1,
id: createPrevisId('packet'),
title: '婚纱入场',
templateId: 'wedding-entrance',
actors: assignActorColors([
actor('bride', '新娘', '主角', '（填角色锁定卡：脸、发型、婚纱款式）'),
actor('groom', '新郎', '迎接', '（填角色锁定卡：脸、发型、西装款式）'),
]),
scenes: [
{
id: 'aisle',
name: '仪式通道',
description: '白色花艺通道，两侧宾客席虚化，暖光',
props: [
{ label: '花艺拱门', x: 0, z: -4.2, width: 2.6, depth: 0.4, height: 2.8, color: '#C9D6DF'},
{ label: '宾客席左', x: -3.2, z: -0.5, width: 1.8, depth: 3.6, height: 0.9, color: '#6E8CA3'},
{ label: '宾客席右', x: 3.2, z: -0.5, width: 1.8, depth: 3.6, height: 0.9, color: '#6E8CA3'},
],
},
{
id: 'stage',
name: '舞台',
description: '简约舞台背景，柔光，地面有花瓣',
props: [
{ label: '舞台背景', x: 0, z: 4.6, width: 5.2, depth: 0.4, height: 3.0, color: '#A9BFD0'},
],
},
],
beats: [
beat('b1', 0, 6, 'bride', 'aisle', '在拱门下停顿，抬头微笑，轻提裙摆', '', '紧张又幸福', 'push-in', { x: 0, z: -3.6}, { x: 0, z: -2.8}),
beat('b2', 6, 14, 'bride', 'aisle', '沿通道缓步前行，目光望向舞台方向', '', '从容、眼里有光', 'tracking-side', { x: 0, z: -2.8}, { x: 0, z: 0.6}),
beat('b3', 14, 20, 'groom', 'stage', '从舞台侧走下两步，伸出手等待', '', '期待、克制', 'follow', { x: 1.6, z: 3.4}, { x: 0.5, z: 2.2}),
beat('b4', 20, 26, 'bride', 'stage', '走完最后几步，把手放进新郎掌心', '', '安心、含泪微笑', 'orbit', { x: 0, z: 0.6}, { x: -0.3, z: 2.0}),
beat('b5', 26, 30, 'groom', 'stage', '牵着新娘转身面向宾客，微微鞠躬', '', '郑重、喜悦', 'pull-out', { x: 0.5, z: 2.2}, { x: 0.3, z: 2.4}),
],
}),
},
{
id: 'drama-confrontation',
name: '短剧对峙',
description: '约 45 秒 · 3 角色 · 办公室门口到会议室的对峙长镜头',
build: () => ({
version: 1,
id: createPrevisId('packet'),
title: '短剧对峙',
templateId: 'drama-confrontation',
actors: assignActorColors([
actor('lead', '女主', '主角', '（填角色锁定卡：脸、发型、服装）'),
actor('male', '男主', '调停', '（填角色锁定卡：脸、发型、服装）'),
actor('rival', '反派', '施压', '（填角色锁定卡：脸、发型、服装）'),
]),
scenes: [
{
id: 'doorway',
name: '办公室门口',
description: '现代办公室走廊，玻璃门，冷色光',
props: [
{ label: '玻璃门', x: -2.8, z: -2.6, width: 0.3, depth: 2.4, height: 2.6, color: '#7FA3BC'},
{ label: '文件柜', x: 3.4, z: -2.2, width: 1.4, depth: 0.6, height: 1.8, color: '#546E82'},
],
},
{
id: 'meeting',
name: '会议室',
description: '长会议桌，落地窗，傍晚斜光',
props: [
{ label: '会议桌', x: 0.4, z: 2.6, width: 3.6, depth: 1.2, height: 0.8, color: '#8FA9BC'},
{ label: '落地窗', x: 0.4, z: 4.8, width: 5.4, depth: 0.3, height: 3.0, color: '#B9CFDE'},
],
},
],
beats: [
beat('b1', 0, 7, 'lead', 'doorway', '推门而入，脚步不停，文件抱在胸前', '这份报表，谁签的字？', '压着火、直接', 'follow', { x: -2.6, z: -2.2}, { x: -0.8, z: -0.6}),
beat('b2', 7, 14, 'rival', 'doorway', '从文件柜旁转身，慢条斯理合上文件夹', '流程都走完了，你现在问，晚了。', '轻蔑、稳', 'tracking-side', { x: 2.8, z: -1.8}, { x: 1.8, z: -0.4}),
beat('b3', 14, 21, 'lead', 'meeting', '绕过会议桌一端，把文件拍在桌面', '晚不晚，看完这页再说。', '逼近、笃定', 'push-in', { x: -0.8, z: -0.6}, { x: -0.6, z: 1.4}),
beat('b4', 21, 29, 'male', 'meeting', '从窗边走来，抬手示意两人冷静', '先坐下，数字对不上，我们一笔一笔对。', '调停、疲惫', 'pan-right', { x: 2.4, z: 3.8}, { x: 1.2, z: 2.2}),
beat('b5', 29, 37, 'rival', 'meeting', '走到桌对面，俯身看文件，笑意消失', '这页……你从哪拿到的？', '动摇、强撑', 'orbit', { x: 1.8, z: -0.4}, { x: 0.8, z: 1.2}),
beat('b6', 37, 45, 'lead', 'meeting', '直起身，目光扫过两人，最后定在反派脸上', '从你以为没人会看的地方。', '收束、冷静', 'pull-out', { x: -0.6, z: 1.4}, { x: -0.4, z: 1.0}),
],
}),
},
];

export function createBlankPacket(): ShotPacket {
return {
version: 1,
id: createPrevisId('packet'),
title: '未命名长镜头',
templateId: 'blank',
actors: assignActorColors([
actor('actor-1', '角色一', '主角', '（填角色锁定卡：脸、发型、服装）'),
actor('actor-2', '角色二', '配角', '（填角色锁定卡：脸、发型、服装）'),
]),
scenes: [
{
id: 'scene-1',
name: '场景一',
description: '（写清地点、光线、氛围）',
props: [{ label: '道具', x: 2.6, z: -1.2, width: 1.2, depth: 0.8, height: 1.1, color: '#7FA3BC'}],
},
],
beats: [
beat('b1', 0, 6, 'actor-1', 'scene-1', '从画面左侧走入，停在中央', '', '', 'follow', { x: -3, z: 0}, { x: -0.6, z: 0.2}),
beat('b2', 6, 12, 'actor-2', 'scene-1', '从右侧迎上，两人面对面', '', '', 'push-in', { x: 3, z: 0}, { x: 0.8, z: 0.2}),
],
};
}

export function packetDurationSec(packet: ShotPacket): number {
return packet.beats.reduce((max, item) => Math.max(max, item.endSec), 0);
}

export function sortedBeats(packet: ShotPacket): PrevisBeat[] {
return [...packet.beats].sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec);
}

/**
* 按模型单段上限拆段：切点优先落在节拍边界（不切碎一个动作），
* 只有单个节拍本身超过上限时才在节拍中间硬切并标注。
*/
export function splitSegments(packet: ShotPacket, maxSegmentSec: number): ShotSegment[] {
const total = packetDurationSec(packet);
if (total <= 0 || maxSegmentSec <= 0) return [];
const beats = sortedBeats(packet);
const boundaries = Array.from(new Set(beats.map((item) => item.endSec)))
.filter((value) => value > 0 && value < total)
.sort((a, b) => a - b);

const cuts: Array<{ at: number; hard: boolean}> = [];
let segmentStart = 0;
while (total - segmentStart > maxSegmentSec) {
const limit = segmentStart + maxSegmentSec;
const candidates = boundaries.filter((value) => value > segmentStart && value <= limit);
if (candidates.length > 0) {
const at = candidates[candidates.length - 1];
cuts.push({ at, hard: false});
segmentStart = at;
} else {
cuts.push({ at: limit, hard: true});
segmentStart = limit;
}
}

const points = [0,...cuts.map((cut) => cut.at), total];
return points.slice(0, -1).map((startSec, index) => {
const endSec = points[index + 1];
const hardCutStart = index > 0 && cuts[index - 1].hard;
return {
index,
startSec,
endSec,
durationSec: Math.round((endSec - startSec) * 100) / 100,
beatIds: beats
.filter((item) => item.endSec > startSec && item.startSec < endSec)
.map((item) => item.id),
hardCutStart,
continuityNote:
index === 0
? '首段：以角色锁定卡 + 白模预演视频起幅为准。'
: hardCutStart
? '本段段首落在节拍中间：截上一段最后一帧作参考图，动作与机位必须无缝延续。'
: '截上一段最后一帧（关键帧）作本段参考图，锁定场景、站位与光线，再继续生成。',
};
});
}

export type PrevisWorthAssessment = {
recommend: boolean;
reasons: string[];
verdict: string;
};

/** 值不值得预演的闸门：长、多角色、多场景才值得；简单口播明确劝退。 */
export function assessPrevisWorth(packet: ShotPacket): PrevisWorthAssessment {
const duration = packetDurationSec(packet);
const reasons: string[] = [];
if (duration > 20) reasons.push(`时长 ${Math.round(duration)} 秒 > 20 秒，纯文字控机位容易飘`);
if (packet.actors.length >= 3) reasons.push(`${packet.actors.length} 个角色同场，站位关系复杂`);
if (packet.scenes.length >= 2) reasons.push(`${packet.scenes.length} 个场景转换，需要预先排走位`);
if (reasons.length > 0) {
return {
recommend: true,
reasons,
verdict: '推荐先预演：白模排好站位和运镜，再喂视频模型，废片会少很多。',
};
}
return {
recommend: false,
reasons: [`时长 ${Math.round(duration)} 秒、${packet.actors.length} 个角色、${packet.scenes.length} 个场景`],
verdict: '建议跳过预演：简单口播/单人短镜头直接用文字提示词生成，别在预演上浪费时间。',
};
}

export type CostEstimate = {
totalSec: number;
pricePerSec: number;
totalYuan: number;
note: string;
};

/** 只有价格核查过的模型才估算；没核查过返回 null，界面不显示编造数字。 */
export function estimateCost(
segments: ShotSegment[],
model: VideoModelSpec,
resolution: string,
): CostEstimate | null {
const pricePerSec = model.pricePerSecByResolution?.[resolution];
if (pricePerSec === undefined) return null;
const totalSec = segments.reduce((sum, segment) => sum + segment.durationSec, 0);
return {
totalSec: Math.round(totalSec * 100) / 100,
pricePerSec,
totalYuan: Math.round(totalSec * pricePerSec * 100) / 100,
note: '只算成功生成的那一遍，不含废片重试；价格以官方为准。',
};
}

function actorById(packet: ShotPacket, actorId: string): PrevisActor | undefined {
return packet.actors.find((item) => item.id === actorId);
}

function sceneById(packet: ShotPacket, sceneId: string): PrevisScene | undefined {
return packet.scenes.find((item) => item.id === sceneId);
}

function fmtSec(value: number): string {
return `${Math.round(value * 10) / 10} 秒`;
}

/** 每段一份可直接粘贴的中文渲染提示词：颜色对应表 + 几何体规则 + 节拍 + 连续性 + 禁切镜。 */
export function buildSegmentPrompt(
packet: ShotPacket,
segment: ShotSegment,
model: VideoModelSpec,
): string {
const beats = sortedBeats(packet).filter((item) => segment.beatIds.includes(item.id));
const colorTable = packet.actors
.map(
(item) =>
`- ${item.colorName}方块 = ${item.name}（${item.role}）：外貌以角色锁定卡为准 ${item.appearanceAnchor}`,
)
.join('\n');
const beatLines = beats
.map((item) => {
const who = actorById(packet, item.actorId)?.name?? item.actorId;
const scene = sceneById(packet, item.sceneId);
const localStart = Math.max(0, item.startSec - segment.startSec);
const localEnd = Math.min(segment.durationSec, item.endSec - segment.startSec);
const dialogue = item.dialogue.trim()? `台词：「${item.dialogue.trim()}」`: '无台词';
const emotion = item.emotion.trim()? `情绪：${item.emotion.trim()}；`: '';
return `- ${fmtSec(localStart)}–${fmtSec(localEnd)}（${scene?.name ?? ''}）${who}：${item.action}。${emotion}${dialogue}。运镜：${CAMERA_MOVE_LABELS[item.cameraMove]}。`;
})
.join('\n');
const sceneLines = Array.from(new Set(beats.map((item) => item.sceneId)))
.map((sceneId) => sceneById(packet, sceneId))
.filter((scene): scene is PrevisScene => Boolean(scene))
.map((scene) => `- ${scene.name}：${scene.description}`)
.join('\n');

return [
`[长镜头渲染 · 第 ${segment.index + 1} 段 / 共 ${fmtSec(segment.durationSec)} · 目标模型 ${model.name}]`,
`把随附的白模预演视频按下面的颜色对应关系，替换为真人演员与实景。生成 ${fmtSec(segment.durationSec)}、一镜到底的写实视频。`,
'',
'[颜色对应表]',
colorTable,
'',
'[几何体规则]',
'方块只确定谁在什么位置、什么时候出发、停下或让路。真人要根据自身体型、衣摆、步幅、重心、视线和接触关系重新表演：方块平移还原成自然步行，矩形头部还原成有细微情绪的真人面孔。不要把几何体的伸缩、穿插、悬空等误差复制到真人身上。',
'',
'[场景]',
sceneLines || '- （按白模预演的空间关系还原场景）',
'',
'[本段节拍]（时间为本段内时间，节拍标题不是切镜指令）',
beatLines || '- （本段无节拍，请先在预演台补节拍）',
'',
'[连续性]',
segment.continuityNote,
'角色的脸、发型、服装在整段内保持不变，与角色锁定卡一致；场景光线方向保持一致。',
'',
'[硬性禁止]',
'全程禁止切镜、禁止跳剪、禁止突然变焦；机位运动必须贴合白模预演的运镜节奏。禁止出现方块、几何体或预演网格。',
].join('\n');
}

export function validatePacket(packet: ShotPacket): string[] {
const warnings: string[] = [];
const actorIds = new Set(packet.actors.map((item) => item.id));
for (const item of packet.beats) {
if (item.endSec <= item.startSec) warnings.push(`节拍「${item.action.slice(0, 12)}」结束时间不晚于开始时间`);
if (!actorIds.has(item.actorId)) warnings.push(`节拍「${item.action.slice(0, 12)}」引用了不存在的角色`);
}
const speaking = sortedBeats(packet).filter((item) => item.dialogue.trim());
for (let i = 1; i < speaking.length; i += 1) {
if (speaking[i].startSec < speaking[i - 1].endSec && speaking[i].actorId!== speaking[i - 1].actorId) {
warnings.push('有两句台词时间重叠，模型容易串话，建议错开');
break;
}
}
return warnings;
}

/** 角色在 t 秒的地面位置：节拍内线性插值，节拍之间保持上一站位。 */
export function actorPositionAt(
packet: ShotPacket,
actorId: string,
timeSec: number,
): { x: number; z: number} {
const beats = sortedBeats(packet).filter((item) => item.actorId === actorId);
if (beats.length === 0) return { x: 0, z: 0};
if (timeSec <= beats[0].startSec) return {...beats[0].from};
let held = beats[0].to;
for (const item of beats) {
if (timeSec >= item.endSec) {
held = item.to;
continue;
}
if (timeSec >= item.startSec) {
const span = Math.max(0.0001, item.endSec - item.startSec);
const t = (timeSec - item.startSec) / span;
const eased = t * t * (3 - 2 * t);
return {
x: item.from.x + (item.to.x - item.from.x) * eased,
z: item.from.z + (item.to.z - item.from.z) * eased,
};
}
break;
}
return {...held};
}

export type CameraPose = {
position: { x: number; y: number; z: number};
lookAt: { x: number; y: number; z: number};
};

/** 按当前节拍的运镜枚举算机位目标位姿；3D 层做平滑跟随，避免跳变。 */
export function cameraPoseAt(packet: ShotPacket, timeSec: number): CameraPose {
const beats = sortedBeats(packet);
const active =
beats.find((item) => timeSec >= item.startSec && timeSec < item.endSec)??
[...beats].reverse().find((item) => item.startSec <= timeSec)??
beats[0];
if (!active) {
return { position: { x: 0, y: 3.2, z: 9}, lookAt: { x: 0, y: 1.2, z: 0}};
}
const focus = actorPositionAt(packet, active.actorId, timeSec);
const span = Math.max(0.0001, active.endSec - active.startSec);
const progress = Math.min(1, Math.max(0, (timeSec - active.startSec) / span));
const lookAt = { x: focus.x, y: 1.25, z: focus.z};
switch (active.cameraMove) {
case 'static':
return { position: { x: 0, y: 3.0, z: 9.5}, lookAt};
case 'follow':
return { position: { x: focus.x, y: 2.3, z: focus.z + 6.5}, lookAt};
case 'tracking-side':
return { position: { x: focus.x + 6.2, y: 1.9, z: focus.z + 2.2}, lookAt};
case 'push-in': {
const dist = 8.5 + (3.6 - 8.5) * progress;
return { position: { x: focus.x, y: 1.9, z: focus.z + dist}, lookAt};
}
case 'pull-out': {
const dist = 3.6 + (9.5 - 3.6) * progress;
return { position: { x: focus.x, y: 2.4, z: focus.z + dist}, lookAt};
}
case 'pan-left':
return {
position: { x: focus.x + 1.5, y: 2.0, z: focus.z + 7},
lookAt: { x: focus.x - progress * 2.4, y: 1.25, z: focus.z},
};
case 'pan-right':
return {
position: { x: focus.x - 1.5, y: 2.0, z: focus.z + 7},
lookAt: { x: focus.x + progress * 2.4, y: 1.25, z: focus.z},
};
case 'orbit': {
const angle = -0.7 + progress * 1.4;
return {
position: {
x: focus.x + Math.sin(angle) * 6.4,
y: 2.2,
z: focus.z + Math.cos(angle) * 6.4,
},
lookAt,
};
}
default:
return { position: { x: 0, y: 3.2, z: 9}, lookAt};
}
}

export const PREVIS_CHECKLIST = [
'机位贴合预演：运镜方向与节奏和白模一致，没有乱飘',
'角色一致：脸、发型、服装与角色锁定卡一致，没有换人',
'拼接点无跳变：段与段之间站位、光线、动作连续',
'调速后节奏：剪辑微调速后走位自然，没有忽快忽慢',
'台词口型：台词与口型、情绪对得上，没有串话',
] as const;

export function buildShotPacketExport(
packet: ShotPacket,
model: VideoModelSpec,
resolution: string,
): Record<string, unknown> {
const segments = splitSegments(packet, model.maxSegmentSec);
const cost = estimateCost(segments, model, resolution);
return {
kind: 'oneflow-shot-packet',
version: 1,
exportedAt: new Date().toISOString(),
title: packet.title,
templateId: packet.templateId,
durationSec: packetDurationSec(packet),
actors: packet.actors,
scenes: packet.scenes,
beats: sortedBeats(packet),
targetModel: {
id: model.id,
name: model.name,
maxSegmentSec: model.maxSegmentSec,
priceNote: model.priceNote,
},
segments: segments.map((segment) => ({
...segment,
prompt: buildSegmentPrompt(packet, segment, model),
})),
costEstimate: cost,
checklist: PREVIS_CHECKLIST,
notes: [
'OneFlow 不直接生成视频、不上传照片；把预演视频 + 角色锁定卡一起喂外部视频模型。',
'参考经典长镜头只学运镜节奏，不复制原片画面与角色。',
'只用于虚构或已授权人物。',
],
};
}

export function buildShotPacketMarkdown(
packet: ShotPacket,
model: VideoModelSpec,
resolution: string,
): string {
const segments = splitSegments(packet, model.maxSegmentSec);
const cost = estimateCost(segments, model, resolution);
const assessment = assessPrevisWorth(packet);
const lines: string[] = [
`# 长镜头预演制作包 · ${packet.title}`,
'',
`- 总时长：${fmtSec(packetDurationSec(packet))}，${packet.actors.length} 个角色，${packet.scenes.length} 个场景`,
`- 目标模型：${model.name}（单段上限 ${model.maxSegmentSec} 秒）`,
`- 预演判断：${assessment.verdict}`,
cost
? `- 成本估算（${resolution}）：约 ¥${cost.totalYuan}（${cost.totalSec} 秒 × ¥${cost.pricePerSec}/秒，${cost.note}）`
: '- 成本估算：该模型价格未核查，不估算。',
'',
'## 颜色对应表',
...packet.actors.map(
(item) => `- ${item.colorName}方块 = ${item.name}（${item.role}）${item.appearanceAnchor}`,
),
'',
'## 节拍表',
...sortedBeats(packet).map((item) => {
const who = actorById(packet, item.actorId)?.name?? item.actorId;
return `- ${fmtSec(item.startSec)}–${fmtSec(item.endSec)} ${who}：${item.action}${item.dialogue.trim()? `「${item.dialogue.trim()}」`: ''}（${CAMERA_MOVE_LABELS[item.cameraMove]}）`;
}),
'',
'## 分段与渲染提示词',
];
for (const segment of segments) {
lines.push(
'',
`### 第 ${segment.index + 1} 段（${fmtSec(segment.startSec)}–${fmtSec(segment.endSec)}）`,
'',
'```text',
buildSegmentPrompt(packet, segment, model),
'```',
);
}
lines.push(
'',
'## 操作顺序',
'1. 在预演台导出白模预演视频（WebM）。',
'2. 把预演视频 + 每个角色的角色锁定卡 + 对应段提示词，一起喂给视频模型。',
'3. 每段生成后截最后一帧，作下一段的参考图保连续性。',
'4. 拼接后在成片台微调速，修镜头忽快忽慢。',
'',
'## 验收清单',
...PREVIS_CHECKLIST.map((item) => `- [] ${item}`),
'',
'## 说明',
'- OneFlow 不直接生成视频、不上传照片；预演与提示词都在本地完成。',
'- 参考经典长镜头只学运镜节奏，不复制原片画面与角色。',
'- 只用于虚构或已授权人物。',
);
return lines.join('\n');
}

/** localStorage 读回时做防御性清洗，坏数据回退到空白包。 */
export function parseShotPacket(raw: unknown): ShotPacket {
if (!raw || typeof raw!== 'object') return createBlankPacket();
const data = raw as Partial<ShotPacket>;
if (!Array.isArray(data.actors) ||!Array.isArray(data.beats) ||!Array.isArray(data.scenes)) {
return createBlankPacket();
}
const actors = assignActorColors(
data.actors
.filter((item): item is PrevisActor => Boolean(item && typeof item === 'object'))
.map((item, index) => ({
id: String(item.id || `actor-${index + 1}`),
name: String(item.name || `角色${index + 1}`),
color: String(item.color || ''),
colorName: String(item.colorName || ''),
role: String(item.role || ''),
appearanceAnchor: String(item.appearanceAnchor || ''),
})),
);
const scenes: PrevisScene[] = data.scenes
.filter((item): item is PrevisScene => Boolean(item && typeof item === 'object'))
.map((item, index) => ({
id: String(item.id || `scene-${index + 1}`),
name: String(item.name || `场景${index + 1}`),
description: String(item.description || ''),
props: Array.isArray(item.props)? item.props: [],
}));
const beats: PrevisBeat[] = data.beats
.filter((item): item is PrevisBeat => Boolean(item && typeof item === 'object'))
.map((item, index) => ({
id: String(item.id || `beat-${index + 1}`),
startSec: Number(item.startSec) || 0,
endSec: Number(item.endSec) || 0,
actorId: String(item.actorId || actors[0]?.id || ''),
sceneId: String(item.sceneId || scenes[0]?.id || ''),
action: String(item.action || ''),
dialogue: String(item.dialogue || ''),
emotion: String(item.emotion || ''),
cameraMove: CAMERA_MOVES.includes(item.cameraMove)? item.cameraMove: 'follow',
from: {
x: Number(item.from?.x) || 0,
z: Number(item.from?.z) || 0,
},
to: {
x: Number(item.to?.x) || 0,
z: Number(item.to?.z) || 0,
},
}));
if (actors.length === 0 || scenes.length === 0) return createBlankPacket();
return {
version: 1,
id: String(data.id || createPrevisId('packet')),
title: String(data.title || '未命名长镜头'),
templateId: String(data.templateId || 'custom'),
actors,
scenes,
beats,
};
}
