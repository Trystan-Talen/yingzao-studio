# 原创灵感素材

使用内置 image_gen 生成并经人工视觉检查，全部复制到本目录。不是原平台素材，不代表映造 Studio 内部生成任务已经运行。网站以“灵感示例”显示。

共同提示词约束：photorealistic product/editorial photography, original creative SaaS inspiration gallery, no logos, no text, no UI, no watermark。

- botanical-serum：frosted sage-green skincare bottle, brushed metal cap, limestone pedestal, leaves, water caustics, warm morning light, portrait。
- amber-perfume：amber perfume, thick glass, black spherical cap, terracotta sand, curved paper backdrop, golden sunset, portrait。
- studio-headphones：silver over-ear headphones above cobalt plinth, ultramarine studio, aluminum/leather, portrait。
- citrus-drink：sparkling citrus bottle with blank label, orange halves, water droplets, sunny yellow backdrop, portrait。
- sculptural-lamp：orange mushroom lamp on walnut console, cream plaster walls, afternoon light, landscape 4:3。
- trail-sneaker：cream/lime technical trail shoe, rugged rock, moss, mountain mist, square。
- matcha-ritual：overhead matcha bowl, bamboo whisk, powder and linen, pale olive backdrop, landscape 4:3。
- leather-bag：cognac shoulder bag, brushed buckle, cream linen pedestal, chocolate backdrop, portrait。

生成原图保留在 originals；网站将提供优化过的WebP副本以减小加载体积。设计示例不包含任何用户在原站创作的私有素材。

## 视频灵感示例（2026-11-20）

`platform/public/gallery/video/` 下的 8 段短片（`video-*.mp4`，各约 6 秒、720p、无声，附同名 `.webp` 封面）由 `inspiration-videos/render-inspiration-videos.py` 从上述 originals 原图本机制作：缓动推拉/横移/旋转运镜、一道扫光、少量漂浮微粒或气泡、两个镜头间交叉溶解，结尾溶回首帧以便循环播放。没有使用任何第三方视频素材。

重新生成：`python3 design-assets/inspiration-videos/render-inspiration-videos.py design-assets/originals platform/public/gallery/video`（需要 Python 3、Pillow、NumPy 与 ffmpeg/libx264）。条目与文案在 `platform/src/contracts/inspirations.ts` 的 `originalVideoInspirations`。
