/**
 * Platform model fixtures. Former per-vendor keys are gone; tests that exercise the
 * generic task machinery configure the operator's model slots instead. Secrets are
 * fixture strings and the hosts are never contacted (workers use injected adapters).
 */
import type { SettingsService } from '../../src/server/tasks/settings';

export const fixtureImageConnection = {
  kind: 'image' as const,
  protocol: 'openai-images' as const,
  baseUrl: 'https://images.fixture.invalid/v1',
  modelsUrl: '',
  model: 'gpt-image-2',
  enabled: true,
  secret: 'fixture-NOT-A-REAL-IMAGE-KEY',
};
export const fixtureTextConnection = {
  kind: 'text' as const,
  protocol: 'openai-chat' as const,
  baseUrl: 'https://text.fixture.invalid/v1',
  modelsUrl: '',
  model: 'fixture-text',
  enabled: true,
  secret: 'fixture-NOT-A-REAL-TEXT-KEY',
};

/** Enable the platform image (and optionally text) slot for the given workspace. */
export const fixtureSeedreamConnection = {
  ...fixtureImageConnection,
  protocol: 'seedream-images' as const,
  model: 'doubao-seedream-5.0-lite',
};

export function configurePlatformModels(
  settings: Pick<SettingsService, 'connections'>,
  workspaceId: string,
  kinds: ('image' | 'text')[] = ['image', 'text'],
  image: typeof fixtureImageConnection | typeof fixtureSeedreamConnection = fixtureImageConnection,
) {
  if (kinds.includes('image')) settings.connections.update(workspaceId, image);
  if (kinds.includes('text')) settings.connections.update(workspaceId, fixtureTextConnection);
}
