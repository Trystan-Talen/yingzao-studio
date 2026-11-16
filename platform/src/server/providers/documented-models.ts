/** Wire sizes for the supported image protocols (Seedream presets, OpenAI-compatible sizes). */
export const SEEDREAM_SIZE_PRESETS: Record<string, Record<string, string>> = {
  '2K': {
    '1:1': '2048x2048',
    '4:3': '2304x1728',
    '3:4': '1728x2304',
    '16:9': '2848x1600',
    '9:16': '1600x2848',
    '3:2': '2496x1664',
    '2:3': '1664x2496',
    '21:9': '3136x1344',
  },
  '3K': {
    '1:1': '3072x3072',
    '4:3': '3456x2592',
    '3:4': '2592x3456',
    '16:9': '4096x2304',
    '9:16': '2304x4096',
    '3:2': '3744x2496',
    '2:3': '2496x3744',
    '21:9': '4704x2016',
  },
  '4K': {
    '1:1': '4096x4096',
    '4:3': '4704x3520',
    '3:4': '3520x4704',
    '16:9': '5504x3040',
    '9:16': '3040x5504',
    '3:2': '4992x3328',
    '2:3': '3328x4992',
    '21:9': '6240x2656',
  },
};
export function seedreamSize(ratio: string, resolution: string): string | undefined {
  const sizes = SEEDREAM_SIZE_PRESETS[resolution.toUpperCase()];
  return sizes && Object.hasOwn(sizes, ratio) ? sizes[ratio] : undefined;
}
/** OpenAI-compatible image sizes: 1K long edge 1536 (square 1024), 2K long edge 2048. */
export function imageSize(ratio: string, resolution: string): string {
  if (ratio === 'auto') return 'auto';
  const [a, b] = ratio.split(':').map(Number);
  if (!a || !b) return '1024x1024';
  const long = resolution === '2K' ? 2048 : 1536;
  const w = Math.round((a >= b ? long : (long * a) / b) / 16) * 16;
  const h = Math.round((b >= a ? long : (long * b) / a) / 16) * 16;
  return a === b ? (resolution === '2K' ? '2048x2048' : '1024x1024') : `${w}x${h}`;
}
