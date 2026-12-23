import { z } from 'zod';
import { jobOptionsSchema, type JobInput } from './jobs';
import type { ProjectDto } from './core';
export const videoInspirationCategorySchema = z.enum([
  'talking-head',
  'recommendation',
  'brand',
  'story',
]);
export const VIDEO_INSPIRATION_LABELS: Record<
  z.infer<typeof videoInspirationCategorySchema>,
  string
> = {
  'talking-head': '口播',
  recommendation: '种草',
  brand: '品牌',
  story: '剧情',
};
export const reuseInspirationSchema = z
  .object({
    requestId: z.string().uuid(),
    prompt: z.string().trim().min(1).max(12000),
    language: z.string().min(1).max(80).default('zh-CN'),
    intent: z.enum(['create', 'replicate']).default('create'),
  })
  .strict();
export interface InspirationReuseDto {
  project: ProjectDto;
  draft: JobInput;
}
export const inspirationInputSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(60),
    kind: z.enum(['image', 'video']),
    videoCategory: videoInspirationCategorySchema.nullable().optional(),
    tag: z.string().max(100),
    platform: z.string().max(80).default('通用电商'),
    ratio: z.string().regex(/^\d{1,2}:\d{1,2}$/),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default('#eaf1ec'),
    prompt: z.string().min(1).max(12000),
    source: z.string().min(1).max(300),
    assetId: z.string().uuid(),
    options: jobOptionsSchema.optional(),
  })
  .strict()
  .refine((value) => value.kind === 'video' || !value.videoCategory, {
    path: ['videoCategory'],
    message: '只有视频灵感可以设置视频内容分类',
  });
export type InspirationInput = z.infer<typeof inspirationInputSchema>;
export interface InspirationDto extends Omit<InspirationInput, 'assetId'> {
  id: string;
  workspaceId: string | null;
  assetId: string | null;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  isFavorite: boolean;
  archived: boolean;
  mediaUnavailable: boolean;
  createdAt: string;
}
export const originalInspirations = [
  {
    id: 'image-02-ember-runner',
    title: '橙焰跑鞋',
    category: '服饰运动',
    ratio: '3:4',
    color: '#b2a89e',
    prompt:
      '生成一张 3:4 竖版运动鞋广告图。柿橙色半透明跑鞋沿对角线悬浮在湿润黑色玄武岩上方，采用清晰的侧面视角，青蓝和琥珀色侧逆光突出网面、立体鞋底与岩面反射。鞋帮、鞋尖和鞋跟完整入画，无品牌标识和文字。',
    tag: '运动鞋 · 悬浮主图',
  },
  {
    id: 'image-13-midnight-earbuds',
    title: '深蓝声场',
    category: '数码科技',
    ratio: '3:4',
    color: '#969ca6',
    prompt:
      '生成一张 3:4 竖版耳机主图。石墨灰无线耳机与打开的充电盒悬浮在深蓝背景中，背景细窄光束和少量黑玻璃碎片形成空间层次。加强耳机轮廓和充电盒倒角，表面保留细腻亚光纹理，主体置中且完整，无品牌图形和文字。',
    tag: '无线耳机 · 商品主图',
  },
  {
    id: 'image-01-pear-veil-perfume',
    title: '梨青香氛',
    category: '美妆护肤',
    ratio: '3:4',
    color: '#ccc9b2',
    prompt:
      '生成一张 3:4 竖版香氛商品图。梨绿色磨砂玻璃瓶悬在浅色石灰岩台座上方，斜射的午后阳光与一片厚叶形成清晰阴影。整体采用青瓷绿和暖奶白，突出磨砂玻璃的透光与石面的细颗粒，瓶身居中，无文字和标识。',
    tag: '香氛 · 商品主图',
  },
  {
    id: 'image-03-amber-tea',
    title: '茶入黑陶',
    category: '食品饮料',
    ratio: '3:4',
    color: '#b2a598',
    prompt:
      '生成一张 3:4 竖版茶饮静物广告。温热的琥珀色茶汤沿细弧线注入手工黑陶杯，杯子置于深色胡桃木圆桌上，侧窗自然光照亮水柱、细微蒸汽和手工陶纹。背景是昏暗茶室，画面聚焦杯口和水线，无手、文字或标识。',
    tag: '茶饮 · 产品情境',
  },
  {
    id: 'image-04-red-coat-after-rain',
    title: '雨夜红衣',
    category: '服饰运动',
    ratio: '3:4',
    color: '#b59fa3',
    prompt:
      '生成一张 3:4 竖版时装人像。夜雨过后的城市街头，一位留黑色齐下巴短发的东亚成年模特穿红色漆面雨衣，平视拍摄上半身，表情沉静，背景钴蓝与玫红色光斑失焦。突出漆面水光与自然肤质，无可读店招、商标或水印。',
    tag: '人像 · 穿搭',
  },
  {
    id: 'image-15-yellow-lamp-home',
    title: '黄昏蘑菇灯',
    category: '家居生活',
    ratio: '3:4',
    color: '#ceb79d',
    prompt:
      '生成一张 3:4 竖版家居商品情境图。杏黄色蘑菇台灯放在暖色水磨石边柜上，背后是浅奶白压褶窗帘，旁边只有一只小陶碗。入夜前的环境光与台灯暖光交叠，保留棉布纹理、烤漆反光和自然层次，无文字或品牌。',
    tag: '照明 · 产品情境',
  },
  {
    id: 'image-16-violet-serum',
    title: '紫晶精华',
    category: '美妆护肤',
    ratio: '3:4',
    color: '#dcccdf',
    prompt:
      '生成一张 3:4 竖版护肤精华商品图。淡薰衣草色玻璃滴管瓶置于粗切半透明萤石上，紫色棚光呈现水滴、透明玻璃和不规则晶石的折射，背景少量银色薄膜虚化。突出滴管瓶简洁轮廓和材质反差，无任何文字、商标和水印。',
    tag: '精华液 · 商品主图',
  },
  {
    id: 'image-07-glacial-morning',
    title: '冰湖徒步',
    category: '服饰运动',
    ratio: '3:4',
    color: '#aeb4b8',
    prompt:
      '生成一张 3:4 竖版户外品牌主视觉。蓝调时刻的冰湖，远处高山覆雪，低雾在谷中层层铺开。岸边下三分之一处有一位渺小的徒步者，地表碎石和针叶树清晰，山脊带轻微粉金初光。强调山谷纵深和尺度，无可读文字或品牌。',
    tag: '户外 · 旅行',
  },
  {
    id: 'image-14-blue-studio-speaker',
    title: '蓝色录音棚',
    category: '数码科技',
    ratio: '3:4',
    color: '#a4afd3',
    prompt:
      '生成一张 3:4 竖版便携音箱广告图。珍珠白椭圆音箱斜放在钴蓝摄影棚中，旁边两片半透明蓝色亚克力圆片折射光线。用柔和硬边结合的棚灯突出音箱织网与光滑倒角，视角略低，主体完整，无文字和标识。',
    tag: '便携音箱 · 商品主图',
  },
  {
    id: 'image-05-first-espresso',
    title: '晨光咖啡',
    category: '食品饮料',
    ratio: '3:4',
    color: '#cec5b9',
    prompt:
      '生成一张 3:4 竖版生活方式咖啡广告。一位穿薄白衬衫的东亚成年人坐在街角面包房窗边，侧身捧起小陶瓷咖啡杯。晨光穿过蓝白条纹遮阳篷，以浅奶油色和粉蓝色为主，窗外虚化，保留真实肤质与轻微胶片颗粒，无可读标牌或品牌。',
    tag: '咖啡 · 生活方式',
  },
  {
    id: 'image-09-cranes-ink-moon',
    title: '墨山朱月',
    category: '家居生活',
    ratio: '3:4',
    color: '#dcc6b6',
    prompt:
      '生成一张 3:4 竖版现代东方风格装饰画。白鹤展翅飞过黑墨峰峦，一轮朱砂圆月作唯一高饱和点色。手工暖白宣纸保留纤维纹理，山影以层次丰富的干湿笔触交错呈现，留白疏朗，构图不对称，无题字和印章。',
    tag: '东方美学 · 水墨',
  },
  {
    id: 'image-06-silver-blue-portrait',
    title: '银发与钴蓝',
    category: '美妆护肤',
    ratio: '3:4',
    color: '#aba9a8',
    prompt:
      '生成一张 3:4 竖版护肤品牌人像。一位银发束起的东亚中老年女性身穿钴蓝外套，佩戴小巧银耳饰，在深岩灰背景前微微朝向柔和的侧窗光。以近景表现成熟肌肤、细纹与自然神情，保留真实纹理和适量阴影，无品牌标识或文字。',
    tag: '成熟肌 · 肌肤特写',
  },
  {
    id: 'image-08-autumn-tram',
    title: '枫雨电车',
    category: '家居生活',
    ratio: '3:4',
    color: '#b8a294',
    prompt:
      '生成一张 3:4 竖版城市生活插画式摄影作品。暮秋细雨中，一辆苔绿色复古电车穿过红棕枫树形成的街道拱廊，雨湿路面映出琥珀色灯光。采用中心透视，结合深绿车身、暖橙道路与红枫，车体无文字和品牌，保持胶片质感。',
    tag: '城市生活 · 秋日',
  },
  {
    id: 'image-10-fox-greenhouse',
    title: '狐狸的玻璃花房',
    category: '家居生活',
    ratio: '3:4',
    color: '#d5c2ae',
    prompt:
      '生成一张 3:4 竖版园艺创意封面。围围裙的小狐狸在透光玻璃花房里用陶制水壶浇多肉植物，以手工黏土定格动画的微缩布景表现。使用杏色、灰青与暖白，有模塑纹理和透窗漫射光，主体集中在中央，保留完整脸部和水壶，无文字。',
    tag: '园艺 · 微缩',
  },
  {
    id: 'image-11-cobalt-dune-stairs',
    title: '蓝阶入沙',
    category: '家居生活',
    ratio: '3:4',
    color: '#c4b3ad',
    prompt:
      '生成一张 3:4 竖版超现实建筑艺术图。钴蓝色丝带状楼梯在黄白沙丘上弯折成连续回环，旁边一小片浅水承接反射。低角度暖日光投下清晰阴影，几何轮廓有视觉张力，材质呈真实喷漆金属与细沙质感，无文字。',
    tag: '空间设计 · 超现实',
  },
  {
    id: 'image-12-coastal-express',
    title: '海岸快车',
    category: '家居生活',
    ratio: '3:4',
    color: '#d7c8b6',
    prompt:
      '生成一张 3:4 竖版旅行宣传插画。一列复古胶囊列车沿斜向海桥驶来，桥下是青蓝海面、象牙白浪花和破晓的金光。结合装饰艺术风格几何、珊瑚红车身与轻微套色印刷颗粒，剪影清晰，画面内无文字与标志。',
    tag: '旅行 · 复古插画',
  },
].map((i) => ({
  ...i,
  kind: 'image' as const,
  platform: '通用电商',
  source: '原创 AI 视觉示例 · 本批原创生成图片，无第三方素材或品牌标识，2026-11-28',
}));
/**
 * Built-in video samples: original 9:16 multi-shot ad films with sound (music, effects and,
 * for some, Mandarin voice-over), generated with Seedance 2.0 from original references or
 * self-written prompts — no third-party footage. `still` names the cover frame under
 * /gallery that seeds a draft when the sample is reused.
 */
export const originalVideoInspirations = [
  {
    id: 'video-ad-pilot-01-commute-earbuds',
    still: 'video/video-ad-pilot-01-commute-earbuds',
    title: '合上车门，打开音乐',
    category: '数码科技',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#9aa1a7',
    platform: '通用电商',
    prompt:
      '制作一支写实、有真实布光和4个明显硬切镜头的10秒9:16无线耳机消费品广告。参考图片1仅用于确定产品外观，不照搬背景。始终为同一款无标记短柄耳机和圆润石墨灰充电盒，耳机双侧成对且尺寸合理。0–1.8秒，早晨冷蓝地铁站，列车驶入的侧面动感掠影与近景手持充电盒咔哒打开同时入镜，先给盒子和耳机特写。1.8–4.2秒切成人通勤者侧脸中近景，自然地取一只耳机、佩戴在靠近镜头的耳朵，手指从脸旁移开，前景不挡耳机。4.2–7.4秒切坐在地铁窗边侧脸，稳定佩戴同一只耳机，车窗光影从白蓝滑向暖铜，头部放松，连续动作自然。7.4–10秒硬切安静深蓝棚拍，充电盒和两只耳机包装级摆放，商品占中央中部，保留上下可加字幕空间，最后一秒清晰稳定。实景通勤、成人演员、克制广告照明、焦点明确。音轨用车轮和开盖声，佩戴后城市背景声收低，原创轻电子节奏入场，无人声。全片无文字、无商标、无水印、无设备屏幕。',
    tag: '产品演示 · 无线耳机',
  },
  {
    id: 'video-ad-pilot-02-lime-sparkling-drink',
    still: 'video/video-ad-pilot-02-lime-sparkling-drink',
    title: '第一口的夏天',
    category: '食品饮料',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#d9d6c7',
    platform: '通用电商',
    prompt:
      '制作一支完整的10秒9:16青柠气泡水商品广告，真实超高速微距与明亮自然阳光，4个明显剪辑切点，亮绿色和冰白主色。产品是一只浅青绿色磨砂玻璃细颈饮料瓶，短银色皇冠盖，圆肩直瓶身，始终保持同一外观，无图案无品牌。0–2秒，放大的薄青柠片砸进矮透明冰杯，水花真实弹起贴近镜头，清楚看见青柠果皮。2–4秒硬切，从结霜的小冰柜抽出一瓶有冷凝水的饮料，迅速切至手用启瓶器撬下皇冠盖，瓶口喷少量水汽。4–7.3秒硬切贴近杯沿，同一瓶倒入透明气泡水，冰块和果片被水流推动，气泡沿杯壁自然上升，切至杯子短暂被举向阳光。7.3–10秒切进完整商品收尾镜头，没盖子的同一只瓶、矮杯与切开的青柠摆在暖白石台，阳光斜穿冰块，最后约1秒保持商品位置不动，留宽松文案区。声音按水花、金属开盖、倒水、微弱气泡声推进，极简原创夏日节拍低铺，不要人声。商品画面明快精致，全片无文字、无商标、无水印。',
    tag: '商品主图视频 · 气泡饮',
  },
  {
    id: 'video-ad-pilot-03-orange-running-shoe',
    still: 'video/video-ad-pilot-03-orange-running-shoe',
    title: '第一步就出发',
    category: '服饰运动',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#aea89e',
    platform: '通用电商',
    prompt:
      '制作一支12秒9:16跑鞋商业片，运动摄影和4个明确剪辑镜头。参考图片1只作为鞋款外观：无标识亮橙色低帮跑鞋，精细网面、橙色鞋带、半透明带纵向凹棱的厚底，左右同款同尺码，所有镜头保持这双鞋的材料、结构和颜色。0–2秒极近景，清晨运动场，一双手动作干脆地拉紧橙色鞋带，用鞋带摩擦和第一声落地锁住开头。2–5秒硬切贴地侧拍，一位成年短跑者从起跑线迈出第一和第二步，鞋底接触纹理塑胶地面并离地，腿部运动符合实际跑步。5–8.7秒硬切低机位并行跟拍同一人中速加速，橙鞋前后两脚交替落地，跑道方向与上个镜头保持一致，青灰晨光和琥珀色日照掠过鞋面。8.7–12秒硬切完整商品定版，一只同款跑鞋置于斜角深色岩面，侧面完整朝向镜头，青蓝边缘光和微弱暖反射，鞋头鞋跟均完整，最后1秒保持清晰稳定，上端留空供后期加文案。音轨用鞋带拉紧、跑步脚步和低节制原创鼓点，无旁白。真实运动姿态，无文字、无品牌标识、无水印。',
    tag: '运动品牌广告 · 跑鞋',
  },
  {
    id: 'video-ad-11-reading-mushroom-lamp',
    still: 'video/video-ad-11-reading-mushroom-lamp',
    title: '把晚上的光留给自己',
    category: '家居生活',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#beb1a0',
    platform: '通用电商',
    prompt:
      '制作10秒9:16家居广告，参考图片1仅用于锁定黄杏色烤漆蘑菇灯、圆弧灯罩和圆底座，不照搬环境。桌面、灯的外形、色彩和书本保持一致，四个稳定镜头。0–2秒从较暗的木质书桌中近景开始，未点亮的黄色蘑菇灯位于桌面中央，成年人的手从画面旁按下桌边独立的线控开关，有清晰咔声。2–4.6秒保持同一机位，灯亮起，在旁边一本打开的无字素页本和陶瓷杯上形成暖黄光圈，是真实明暗转变而非换灯或闪烁。4.6–7.4秒切书页和灯罩边缘近景，成年手自然轻轻翻过一张无字纸，灯的色温稳定，柔和光线照在手和纸上。7.4–10秒切商品落版，台灯完整立于木桌上，杯与书虚化置于侧边，灯在中下部、上方留足加文案空间，末1秒保持稳定。使用开关、纸张轻响和室内环境声，无旁白，无字幕、文字、商标、水印，不加入虚构参数。',
    tag: '产品演示 · 蘑菇灯',
  },
  {
    id: 'video-ad-04-after-hours-perfume',
    still: 'video/video-ad-04-after-hours-perfume',
    title: '留一点青绿给自己',
    category: '美妆护肤',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#cbc7b4',
    platform: '通用电商',
    prompt:
      '拍摄11秒9:16的写实香氛品牌广告，商品参考图1只用于锁定梨绿磨砂玻璃矮瓶、圆柱盖和细金属领口，不使用参考图的背景。四个清楚的硬切镜头，冷绿与暖米白的室内自然光。0–2.0秒，梳妆台上，成人手从侧面稳稳拿起同款香水瓶，窗框反射划过瓶肩，动作简短。2.0–4.7秒，腕部与开盖喷头的侧面极近景，瓶嘴与肌肤留合理距离，食指只压一次，侧逆光中真实细雾朝手腕扩散。4.7–8.1秒，亚麻衬衫袖口与腕部移过窗边，风轻拂窗纱，一束光落在浅绿瓶身，不必露脸。8.1–11秒切商品镜，装好瓶盖的同款瓶稳立于米灰石台，柔和叶影在背景掠过，主体位于画面下部居中，画面顶部保留简洁留白，最后1秒稳定清楚。声音包含衣料擦动与短暂喷雾，低音量原创氛围配乐，无人声，无字幕、无文字、无可识别商标、水印。',
    tag: '品牌广告 · 香氛',
  },
  {
    id: 'video-ad-09-weeknight-noodles',
    still: 'video/video-ad-09-weeknight-noodles',
    title: '给自己拌碗热的',
    category: '食品饮料',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#d4c7b9',
    platform: '通用电商',
    prompt:
      '制作12秒9:16写实居家美食种草短片，温暖桌灯与厨房窗光，观感自然，虚构东亚成年男生、中性灰上衣。包装始终是同一只番茄红色无字哑光扁袋，面始终为浅黄中细宽度，使用同一只米白碗。0–2.7秒中近景，出演者将一袋拌面举到胸口，对镜头只说「下班回来，给自己拌碗热的。」普通话自然、口型同步，暖灯下台面清晰。2.7–5.5秒硬切斜上视角，将已经煮好的面放进碗里，挤一小包棕红色酱汁到面上，不显示未验证的烹调时长。5.5–9.0秒切面条微距，双筷一次拌匀，然后挑起一小缕面让汤汁轻滑，少量热汽真实、面条不切换形状。9.0–12秒切商品落版，红袋和面碗在暖白桌面上完整并排，中下部构图，上方有简洁干净留白，最后一秒稳定。人声用自然近录音、配合开袋与碗筷声，不增加旁白；无字幕、文字、可识别标识、水印。',
    tag: '真人种草 · 普通话口播',
  },
  {
    id: 'video-ad-06-magnetic-power-bank',
    still: 'video/video-ad-06-magnetic-power-bank',
    title: '一贴，轻装出门',
    category: '数码科技',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#c4c4c1',
    platform: '通用电商',
    prompt:
      '做一支10秒、9:16写实电商短广告，明确展示磁吸移动电源一次真实贴合。固定样品一为原创安卓工程样机，矩形方角、深蓝灰色带微斜纹的陶瓷背板，顶边正中央只有一颗小圆镜头并加一圈浅黑边；背面全空白、无图标，避开任何现实手机设计元素和三摄。固定样品二为唯一一块浅橄榄绿哑光单体小长方体移动电源，平整圆角，侧面一体成型，只有一个微小状态灯。0–1.6秒低饱和浅灰桌面，固定斜上视角。手握手机，背部完全空白，另一只手持唯一一块浅橄榄绿电源，两件物体相隔至少五厘米。1.6–4.5秒沿同一个视轴非常清楚地记录慢动作，一块浅绿色电源贴到背板中心，轻触后咔一声对齐停住，电源的体积形状全程不变，摄像头在上缘保持可见，气隙立刻消失。4.5–7.5秒切低机位，同一只手轻轻握住手机右边，用同一根拇指对着屏幕正常滑动，背面仅有一块已贴好的同样浅橄榄绿电源，展示窄侧面。7.5–10秒商品落版，浅绿色电源和手机并排分开，仅两件物体，主体居中偏下，上方为干净的深蓝灰负空间。白昼自然边光，清楚的物体边缘。音轨用磁吸轻响、手指轻触和干净电子节奏，无对白。逻辑任何时刻只有一台手机和一块绿色电源，无品牌、字幕、标志、水印。',
    tag: '产品演示 · 磁吸电源',
  },
  {
    id: 'video-ad-10-rain-jacket',
    still: 'video/video-ad-10-rain-jacket',
    title: '出门前，多一层',
    category: '服饰运动',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#cccdcc',
    platform: '通用电商',
    prompt:
      '11秒9:16真实穿搭种草短片，阴天雨后、有自然皮肤纹理和真实人声。虚构东亚成年女性、短发、中性风。始终同一件无图案的灰绿色轻薄连帽外套，高领单条哑光同色拉链，两侧斜插拉链袋、同色长袖，剪裁缝线不变。0–2.8秒玄关自然光，中近景博主已经穿着外套，对镜头只说「这件高领，拉上还能收住风。」只表达个人穿着体验，普通话自然、口型准确。2.8–5.2秒硬切领口特写，捏住拉链头一拉到领口，拉链真实闭合、颈部布料正常移动。5.2–8.3秒切侧边中近景，单手把简单卡片盒放进侧袋，再切到她推门走到有湿路面的一般街景，不用暴雨、不作性能测试。8.3–11秒切稳定侧前方的商品展示，演员停在自然光下，镜头完整呈现外套上半身和帽沿轮廓，上方干净留白，最后一秒稳定。同期口播清楚，拉链声和脚步声点缀，背景不抢音；无其他台词、文字、商标、水印、字幕。',
    tag: '真人种草 · 普通话口播',
  },
  {
    id: 'video-ad-08-sesame-biscuit',
    still: 'video/video-ad-08-sesame-biscuit',
    title: '把这一口掰开',
    category: '食品饮料',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#c3b9ac',
    platform: '通用电商',
    prompt:
      '制作11秒9:16超写实的芝麻夹心饼干广告，偏日系暖光食物静物，有清楚的微距食物纹理和声音。饼干始终两层薄的金黄圆饼夹一薄层墨灰芝麻馅，表面稀疏浅芝麻，无烙印；包装始终为同一只沙黄色无字直立袋。0–2.0秒极近景，两只成人手把完整饼干用合理的相反力分别掰向两侧，一次干脆断裂，黑芝麻夹心横断面和少许碎屑让人一眼看清。2.0–4.8秒硬切静物微距，一半脆饼落放在暖灰陶盘中，几粒碎屑短距离弹落后停住，视角从饼缘掠过细纹。4.8–8.0秒切真实小早餐桌，手把一片同款饼干轻轻蘸入盛牛奶的透明小杯，再提起但不入口，浸湿边缘自然，无成串异常滴落。8.0–11秒切商品落版，直立袋、一块完好的饼干、一块斜放露出截面的半片并排置于暖石台，画面中下部留给商品、上方干净留白，最后一秒保持平稳。音轨为真实脆响、碎屑和陶盘轻声、低音量原创配乐，无人声，无字、水印或商标。',
    tag: '品牌广告 · 夹心饼干',
  },
  {
    id: 'video-ad-05-hand-cream-desk',
    still: 'video/video-ad-05-hand-cream-desk',
    title: '摸起来，刚刚好',
    category: '美妆护肤',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#d2c9ba',
    platform: '通用电商',
    prompt:
      '拍出11秒9:16的真实中文种草短片，像审美干净的生活博主用手机在书桌前拍摄，五官自然且为虚构成年出演者。商品始终是同一只短扁的暖白软管、半透明灰绿色旋盖，无品牌无文字。0–2.8秒，短发东亚成年女性坐在窗边，小幅举起软管让包装和脸同框，对镜头只说一句清晰普通话「它抹开是什么样？给你看。」同步口型，音量自然。2.8–5.5秒硬切正面手部中近景，将米粒大小的白色膏体挤到手背上，管口与手不相碰。5.5–8.3秒切微距，两根手指慢慢把膏体涂开，能看见膏体从白到薄润质地，保留真实指节和肌肤纹理，不做夸张效果或功效前后对比。8.3–11秒切暖白木桌，管身竖放在叠好手帕旁，窗光柔和，顶部保留加文案空间，最后1秒稳定。收音重点为人声、开盖和桌面环境声，音乐极轻，不盖住口播；无其他台词、无字幕、文字、商标、水印。',
    tag: '真人种草 · 普通话口播',
  },
  {
    id: 'video-ad-07-mechanical-keyboard',
    still: 'video/video-ad-07-mechanical-keyboard',
    title: '敲出自己的节奏',
    category: '数码科技',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#acaba8',
    platform: '通用电商',
    prompt:
      '制作11秒9:16真实摄影的机械键盘品牌广告，声音节奏推动四个可辨识的硬切镜头，午夜墨色与暖蜜橙两色。商品始终是一把低矮紧凑的65%无线机械键盘，深炭灰边框、浅奶白空白键帽、右上角一颗琥珀色空白键，键盘布局和按键外观从始至终相同，无文字或品牌。0–2秒极近景停在一颗浅色键帽，正常单指轻压至触底再弹回，第一声键音突出。2–4.8秒，三分之四侧面低位横移，一双自然的成年手依次敲两组三四下按键，能看到指腹和键帽接触，镜头稳。4.8–8秒上方俯拍，键盘、带有两条不含文字的几何色块的便签与台灯光圈同框，灯色从暖橙落到清冷灰，演员的手离开画面。8–11秒切精致产品落版，台面换成深灰哑光，键盘斜置露出完整边框和全部按键，画面上方留深色空区，最后一秒稳定。原创极轻低频节拍配清楚的机械按键声，不使用人声，不出现字幕、文字、商标或水印。',
    tag: '品牌广告 · 机械键盘',
  },
  {
    id: 'video-ad-12-desk-organizer',
    still: 'video/video-ad-12-desk-organizer',
    title: '腾出一杯咖啡的位置',
    category: '家居生活',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#d0c0ad',
    platform: '通用电商',
    prompt:
      '制作10秒竖屏9:16写实家居收纳广告，主题「给咖啡杯腾位置」。场景是一张淡橡木桌，只有一只奶白色咖啡杯、一卷细灰数据线、一支金属笔、一个哑光橄榄绿桌面收纳盒。收纳盒全片同一造型：左侧横向长方形凹托盘，右侧单个较高的正方形笔筒，外观材质不变。0–1.65秒，从正上方固定机位拍桌面，数据线和笔挡在咖啡杯预计落下的右边位置，手提着杯子短暂停住。1.65–4.3秒硬切更近的俯拍，手先拿起那一卷线，将它明确放在左侧浅托盘里；再把金属笔直立放进右边笔筒。线落下后稳定待在左托盘，笔在右筒不再移动。4.3–7.0秒同一轴线的较宽镜头，手把奶白杯从右侧落到腾出的桌面，杯子稳定在盒子右边桌面，线和笔仍可辨。7–10秒保持俯拍角度少量拉远，盒子与杯子居中偏下、窗光经过桌缘，最后1秒稳定。最后镜头同时清楚显示左托盘里可见的灰色卷线、右边竖插的同一支笔和盒子右边的奶白杯，任何一件都不消失、不替换也不跳位。上方留纯色木纹给后期。声音是线圈落盒、金属笔与杯底触桌，淡淡室内环境声，动作声清楚。无字幕、文字或商标，无人声。',
    tag: '产品演示 · 桌面收纳',
  },
].map((i) => ({
  ...i,
  kind: 'video' as const,
  source:
    '原创广告短片 · Seedance 2.0 原创生成，仅使用原创参考图或自拟文本，无第三方素材，2026-11-30',
}));
export type OriginalVideoInspiration = (typeof originalVideoInspirations)[number];
/** Every built-in sample, seeded into the shared catalog. */
export const builtInInspirations = [...originalInspirations, ...originalVideoInspirations];
/** Retired built-in samples (superseded 2026-11-28); their files stay so archived rows still render. */
const legacyImageIds = [
  'botanical-serum',
  'amber-perfume',
  'studio-headphones',
  'citrus-drink',
  'sculptural-lamp',
  'trail-sneaker',
  'matcha-ritual',
  'leather-bag',
];
/** Public URLs of a built-in sample: the media, its poster and the still a reuse starts from. */
export function builtInInspirationMedia(id: string) {
  const video = originalVideoInspirations.find((item) => item.id === id);
  if (video)
    return {
      mediaUrl: `/gallery/video/${video.id}.mp4`,
      thumbnailUrl: `/gallery/video/${video.id}.webp`,
      still: video.still,
    };
  if (originalInspirations.some((item) => item.id === id))
    return {
      mediaUrl: `/gallery/${id}.webp`,
      thumbnailUrl: `/gallery/thumbs/${id}.webp`,
      still: id,
    };
  if (legacyImageIds.includes(id))
    return { mediaUrl: `/gallery/${id}.webp`, thumbnailUrl: `/gallery/${id}.webp`, still: id };
  if (id.startsWith('video-') && legacyImageIds.includes(id.slice(6)))
    return {
      mediaUrl: `/gallery/video/${id}.mp4`,
      thumbnailUrl: `/gallery/video/${id}.webp`,
      still: id.slice(6),
    };
  return null;
}
