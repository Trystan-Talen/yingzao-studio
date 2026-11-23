import type { JobInput } from '../../contracts/jobs';
import {
  SEEDANCE_PIXEL_DIMENSIONS,
  videoModelProfile,
  videoTierDimensions,
} from './native-video-models';

/** Verified Seedance 720p tier dimensions, shared by planning and artifact checks.
 * 720p is identical across the 2.0 and 2.5 families.
 * https://console.volcengine.com/ark/region:cn-beijing/docs/create-video-generation-task-api
 */
export const NATIVE_VIDEO_720P_DIMENSIONS = SEEDANCE_PIXEL_DIMENSIONS['2.0']['720p'];

/**
 * Pixel size the platform will accept for this request, or undefined when the request is
 * not a verified configuration. Verified Seedance families are matched against the
 * official per-tier table for that family (480p differs between 2.0 and 2.5); an unknown
 * gateway alias keeps the older contract of scaling that tier's short edge, and only on
 * tiers we still sell for it.
 */
export function expectedNativeVideoSize(input: JobInput): readonly [number, number] | undefined {
  const resolution = input.options.resolution.trim().toLowerCase();
  const profile = videoModelProfile(input.options.model ?? '');
  if (!profile.resolutions.includes(resolution) || !profile.ratios.includes(input.options.ratio))
    return undefined;
  const tier = videoTierDimensions(profile.family, resolution);
  if (!tier) return undefined;
  if (profile.verified) return tier[input.options.ratio];
  // Unknown aliases retain their existing gateway contract; a wire protocol alone
  // does not establish that the underlying model belongs to the Seedance family.
  const [rw, rh] = input.options.ratio.split(':').map(Number);
  const shortEdge = tier['16:9']?.[1];
  if (!rw || !rh || !shortEdge) return undefined;
  const scale = shortEdge / Math.min(rw, rh);
  return [Math.round((rw * scale) / 2) * 2, Math.round((rh * scale) / 2) * 2];
}
