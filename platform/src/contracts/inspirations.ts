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
    id: 'botanical-serum',
    title: '把清晨，装进一滴精华',
    category: '美妆护肤',
    ratio: '2:3',
    color: '#dce7dd',
    prompt:
      '为植物修护精华创作一张清新自然的商业摄影。透明玻璃瓶置于浅色石台，柔和晨光穿过绿色叶片，在瓶身留下精致水珠。清晰展现产品质感，空间简洁，保留适量排版留白。',
    tag: '自然 · 护肤',
  },
  {
    id: 'amber-perfume',
    title: '一抹琥珀色的安静',
    category: '美妆护肤',
    ratio: '3:4',
    color: '#d6b793',
    prompt:
      '为琥珀香水创作静物广告摄影。温暖斜光穿过透明香水瓶，橙棕色玻璃与细腻石材形成柔和对比，简洁构图突出产品轮廓与液体色泽。',
    tag: '光影 · 香氛',
  },
  {
    id: 'studio-headphones',
    title: '听见，另一种可能',
    category: '数码科技',
    ratio: '1:1',
    color: '#d7dce0',
    prompt:
      '为一副高级头戴耳机设计极简产品广告。冷灰色背景与干净几何台面，柔和侧光表现耳罩的织物与金属细节，构图自信而克制。',
    tag: '极简 · 数码',
  },
  {
    id: 'citrus-drink',
    title: '让夏天多一点气泡',
    category: '食品饮料',
    ratio: '4:5',
    color: '#d9e8b1',
    prompt:
      '创作一张清爽的柑橘气泡饮料广告。玻璃杯中的细小气泡与冰块晶莹清晰，切开的柑橘和叶片围绕产品，充满午后阳光的明快绿色背景。',
    tag: '鲜活 · 果饮',
  },
  {
    id: 'sculptural-lamp',
    title: '光，也是一件雕塑',
    category: '家居生活',
    ratio: '3:4',
    color: '#e7dfd1',
    prompt:
      '一盏具有雕塑感的现代台灯，置于温暖极简的家居角落。光晕柔和地洒在墙面，材质细腻，留白宽裕，用建筑感构图呈现生活美学。',
    tag: '空间 · 家居',
  },
  {
    id: 'trail-sneaker',
    title: '下一步，走向旷野',
    category: '服饰运动',
    ratio: '4:5',
    color: '#d8dbce',
    prompt:
      '为户外越野鞋创作专业广告摄影。产品放在粗粝岩石表面，以自然侧光突出鞋面织物与鞋底结构，背景融入低饱和荒野色调，体现轻盈与坚实。',
    tag: '探索 · 运动',
  },
  {
    id: 'matcha-ritual',
    title: '给生活，留一刻缓慢',
    category: '食品饮料',
    ratio: '1:1',
    color: '#d8decd',
    prompt:
      '一杯细腻抹茶与竹制茶筅构成安静的日常仪式。自然窗光落在陶瓷和亚麻上，绿色层次真实清晰，画面克制温暖，有手工质感。',
    tag: '日常 · 茶饮',
  },
  {
    id: 'leather-bag',
    title: '质感，藏在每个细节',
    category: '服饰运动',
    ratio: '2:3',
    color: '#d8c1aa',
    prompt:
      '为一只棕色皮革手袋拍摄精致商品照片。真实皮纹、金属五金与缝线细节清晰，柔和暖光投射在简洁石灰色背景，经典而从容的构图。',
    tag: '细节 · 配饰',
  },
].map((i) => ({
  ...i,
  kind: 'image' as const,
  platform: '通用电商',
  source: '原创 AI 视觉示例 · imagegen，2026-10-13',
}));
/**
 * Built-in video samples. Each clip is an original motion edit (eased camera moves,
 * light sweep and crossfade) rendered locally from one of the original stills above
 * by design-assets/inspiration-videos/render-inspiration-videos.py — no third-party
 * footage. `still` names the frame that seeds a draft when the sample is reused.
 */
export const originalVideoInspirations = [
  {
    id: 'video-amber-perfume',
    still: 'amber-perfume',
    title: '日落时分，香气有了温度',
    category: '美妆护肤',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#d6b793',
    platform: '抖音',
    prompt:
      '琥珀色香水的品牌短片，竖屏 9:16。开场为日落沙丘上的全景，镜头缓慢推近香水瓶；随后切到瓶身特写，侧光扫过厚玻璃与液体，细小尘埃在暖光中漂浮。节奏舒缓，色调金橙，结尾停在产品轮廓。',
    tag: '推镜 · 光影',
  },
  {
    id: 'video-botanical-serum',
    still: 'botanical-serum',
    title: '一滴精华的清晨',
    category: '美妆护肤',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#dce7dd',
    platform: '小红书',
    prompt:
      '植物修护精华的种草短视频，竖屏 9:16。从磨砂玻璃瓶与金属瓶盖的特写缓慢拉远，露出石台、绿叶与水面光斑；再以平稳上移的镜头呈现整体场景。晨光柔和，画面清新干净，适合叠加卖点字幕。',
    tag: '拉镜 · 清透',
  },
  {
    id: 'video-citrus-drink',
    still: 'citrus-drink',
    title: '气泡升起的一刻',
    category: '食品饮料',
    videoCategory: 'recommendation' as const,
    ratio: '9:16',
    color: '#d9e8b1',
    platform: '抖音',
    prompt:
      '柑橘气泡饮的种草短视频，竖屏 9:16。镜头从切开的橙子横移到瓶身，切到产品中景后缓慢推进，瓶中细小气泡不断上升，水珠在阳光下闪烁。明亮的黄色背景，节奏轻快。',
    tag: '横移 · 气泡',
  },
  {
    id: 'video-leather-bag',
    still: 'leather-bag',
    title: '从一枚搭扣开始',
    category: '服饰运动',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#d8c1aa',
    platform: '通用电商',
    prompt:
      '棕色皮革手袋的品牌短片，竖屏 9:16。开场为金属搭扣与皮纹特写，镜头沿肩带缓慢下移；随后拉远呈现手袋在亚麻台面上的完整轮廓。暖棕色调，光线克制，强调质感与工艺。',
    tag: '特写 · 质感',
  },
  {
    id: 'video-studio-headphones',
    still: 'studio-headphones',
    title: '悬浮在蓝色里的安静',
    category: '数码科技',
    videoCategory: 'brand' as const,
    ratio: '9:16',
    color: '#d7dce0',
    platform: 'TikTok',
    prompt:
      '头戴耳机的产品广告，竖屏 9:16。耳机悬浮在钴蓝色展台上方，镜头缓慢推近；切到耳罩与金属头梁的细节，一道冷白高光扫过铝材表面。极简、科技感，结尾回到产品全貌。',
    tag: '悬浮 · 科技',
  },
  {
    id: 'video-trail-sneaker',
    still: 'trail-sneaker',
    title: '雾散之后，继续出发',
    category: '服饰运动',
    videoCategory: 'story' as const,
    ratio: '1:1',
    color: '#d8dbce',
    platform: '通用电商',
    prompt:
      '户外越野鞋的商品主图视频，方形 1:1。山间薄雾为背景，镜头从岩石上的整只鞋缓慢推近并向前移动，再切到鞋面织物与鞋底纹路特写。自然光，色调清冷，传达轻盈与抓地力。',
    tag: '推进 · 户外',
  },
  {
    id: 'video-matcha-ritual',
    still: 'matcha-ritual',
    title: '一碗抹茶的慢时光',
    category: '食品饮料',
    videoCategory: 'story' as const,
    ratio: '16:9',
    color: '#d8decd',
    platform: '通用电商',
    prompt:
      '抹茶日常仪式的横屏短片 16:9。俯拍茶碗、茶筅与亚麻布，镜头缓慢旋转并轻微推近；随后切到茶汤表面细腻泡沫的特写。自然窗光，绿色层次丰富，节奏安静。',
    tag: '俯拍 · 生活',
  },
  {
    id: 'video-sculptural-lamp',
    still: 'sculptural-lamp',
    title: '午后的光，落在桌面',
    category: '家居生活',
    videoCategory: 'recommendation' as const,
    ratio: '16:9',
    color: '#e7dfd1',
    platform: '通用电商',
    prompt:
      '雕塑感台灯的家居种草横屏短片 16:9。镜头沿胡桃木边柜平稳横移，展示温暖的家居角落；随后推近橙色台灯，午后阳光与漂浮的微尘让空间更有氛围。色调温暖，构图留白宽裕。',
    tag: '横移 · 家居',
  },
].map((i) => ({
  ...i,
  kind: 'video' as const,
  source: '原创动态示例 · 由原创灵感图本机制作运镜短片，非第三方素材，2026-11-20',
}));
export type OriginalVideoInspiration = (typeof originalVideoInspirations)[number];
/** Every built-in sample, seeded into the shared catalog. */
export const builtInInspirations = [...originalInspirations, ...originalVideoInspirations];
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
    return { mediaUrl: `/gallery/${id}.webp`, thumbnailUrl: `/gallery/${id}.webp`, still: id };
  return null;
}
