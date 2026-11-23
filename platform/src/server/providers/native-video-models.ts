/**
 * Verified Seedance output specifications, transcribed from the official Volcengine Ark
 * docs. These tables are the only source of truth for the pixel size the platform will
 * accept: a resolution tier is a model-level setting, not a fixed short edge.
 *
 * 480p is the one tier whose pixels differ between generations, so the table is keyed by
 * family. 720p and 1080p are identical across 2.0 and 2.5.
 *
 * https://console.volcengine.com/ark/region:cn-beijing/docs/create-video-generation-task-api
 * https://console.volcengine.com/ark/region:cn-beijing/docs/video-generation-tutorial
 */

export type VideoResolutionTier = '480p' | '720p' | '1080p' | '4k';

/** The two families we sell. Anything else is an unverified gateway alias. */
export type VideoFamily = '2.0' | '2.5';

/** Order is the order the creator sees in the composer. */
export const VIDEO_ASPECT_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] as const;

type PixelTable = Readonly<Record<string, readonly [number, number]>>;

/** Transcribed from the "Seedance 2.0 系列" column of the official pixel table. */
const SEEDANCE_20_TIERS: Readonly<Record<VideoResolutionTier, PixelTable>> = {
  '480p': {
    '16:9': [864, 496],
    '9:16': [496, 864],
    '1:1': [640, 640],
    '4:3': [752, 560],
    '3:4': [560, 752],
    '21:9': [992, 432],
  },
  '720p': {
    '16:9': [1280, 720],
    '9:16': [720, 1280],
    '1:1': [960, 960],
    '4:3': [1112, 834],
    '3:4': [834, 1112],
    '21:9': [1470, 630],
  },
  '1080p': {
    '16:9': [1920, 1080],
    '9:16': [1080, 1920],
    '1:1': [1440, 1440],
    '4:3': [1664, 1248],
    '3:4': [1248, 1664],
    '21:9': [2206, 946],
  },
  '4k': {
    '16:9': [3840, 2160],
    '9:16': [2160, 3840],
    '1:1': [2880, 2880],
    '4:3': [3326, 2494],
    '3:4': [2494, 3326],
    '21:9': [4398, 1886],
  },
};

/** Transcribed from the "Seedance 2.5 系列" column; only 480p differs from 2.0. */
const SEEDANCE_25_TIERS: Readonly<Record<VideoResolutionTier, PixelTable>> = {
  ...SEEDANCE_20_TIERS,
  '480p': {
    '16:9': [854, 480],
    '9:16': [480, 854],
    '1:1': [640, 640],
    '4:3': [752, 560],
    '3:4': [560, 752],
    '21:9': [992, 432],
  },
};

export const SEEDANCE_PIXEL_DIMENSIONS: Readonly<
  Record<VideoFamily, Readonly<Record<VideoResolutionTier, PixelTable>>>
> = { '2.0': SEEDANCE_20_TIERS, '2.5': SEEDANCE_25_TIERS };

/** Durations the product sells. Kept as a product decision, not a model capability. */
export const OFFERED_VIDEO_DURATIONS = [5, 10] as const;

interface FamilySpec {
  family: VideoFamily;
  /** Official resolution tiers this family accepts. */
  resolutions: readonly VideoResolutionTier[];
  /** Official duration range in whole seconds. */
  durationRange: readonly [number, number];
}

/**
 * 4K is deliberately absent from every `resolutions` list. Both families advertise it, but
 * it is 10-bit and a single 16:9 clip is 3840×2160 — far outside what the delivery
 * pipeline and credit pricing were built for. Adding it later only needs an entry here
 * plus a pricing tier; the pixel table already carries the numbers.
 *
 * 1080p on 2.5 is also captured 10-bit upstream; delivery re-encodes to 8-bit H.264, which
 * is the same conversion already applied to every 8-bit source, so it stays offered.
 */
const FAMILIES: readonly { pattern: RegExp; spec: FamilySpec }[] = [
  {
    pattern: /^doubao-seedance-2[.-]5[.-]flash(?:[.-]\d{6,8})?$/,
    spec: { family: '2.5', resolutions: ['480p', '720p'], durationRange: [4, 30] },
  },
  {
    pattern: /^doubao-seedance-2[.-]5(?:[.-]\d{6,8})?$/,
    spec: { family: '2.5', resolutions: ['480p', '720p', '1080p'], durationRange: [4, 30] },
  },
  {
    pattern: /^doubao-seedance-2[.-]0[.-](?:fast|mini)(?:[.-]\d{6,8})?$/,
    spec: { family: '2.0', resolutions: ['480p', '720p'], durationRange: [4, 15] },
  },
  {
    pattern: /^doubao-seedance-2[.-]0(?:[.-]\d{6,8})?$/,
    spec: { family: '2.0', resolutions: ['480p', '720p', '1080p'], durationRange: [4, 15] },
  },
];

/** Conservative fallback for an alias outside the verified families. */
const UNKNOWN_FAMILY: FamilySpec = {
  family: '2.0',
  resolutions: ['720p'],
  durationRange: [4, 15],
};

export interface VideoModelProfile {
  family: VideoFamily;
  /** Verified, sold resolution tiers. */
  resolutions: string[];
  /** Sold durations that also fall inside the official range. */
  durations: number[];
  ratios: string[];
  /** False when the alias is not a verified Seedance family. */
  verified: boolean;
}

export function videoModelFamily(model: string): FamilySpec {
  const normalized = model.trim().toLowerCase();
  return FAMILIES.find((family) => family.pattern.test(normalized))?.spec ?? UNKNOWN_FAMILY;
}

export function videoModelProfile(model: string): VideoModelProfile {
  const normalized = model.trim().toLowerCase();
  const verified = FAMILIES.some((family) => family.pattern.test(normalized));
  const family = videoModelFamily(model);
  const [min, max] = family.durationRange;
  return {
    family: family.family,
    resolutions: [...family.resolutions],
    durations: OFFERED_VIDEO_DURATIONS.filter((value) => value >= min && value <= max),
    ratios: [...VIDEO_ASPECT_RATIOS],
    verified,
  };
}

/** Official pixel table for one family and resolution tier. */
export function videoTierDimensions(
  family: VideoFamily,
  resolution: string,
): PixelTable | undefined {
  return SEEDANCE_PIXEL_DIMENSIONS[family][resolution.trim().toLowerCase() as VideoResolutionTier];
}
