import { describe, expect, it } from 'vitest';
import { PreferencesSchema } from '../src/contracts/core';

describe('new account preferences', () => {
  it('start creation without a welcome dialog or a pre-generation confirmation', () => {
    expect(PreferencesSchema.parse({})).toMatchObject({
      onboardingCompleted: true,
      confirmBeforeGenerate: false,
    });
  });
  it('ignore the legacy confirmation flag that old accounts inherited by default', () => {
    expect(PreferencesSchema.parse({ confirmGeneration: true }).confirmBeforeGenerate).toBe(false);
  });
  it('keep an explicit choice to confirm before generating', () => {
    expect(PreferencesSchema.parse({ confirmBeforeGenerate: true }).confirmBeforeGenerate).toBe(
      true,
    );
  });
});
