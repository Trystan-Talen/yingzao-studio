import { describe, expect, it } from 'vitest';
import { nativeVideoSubmission } from '../src/server/providers/native-video-route';
import { nativeFirstFrameSchema } from '../src/contracts/native-plan';
import { jobInputSchema } from '../src/contracts/jobs';
import { textToVideoAlternative } from '../src/server/tasks/native-capture';

const base = {
  model: 'doubao-seedance-2.0',
  prompt: '暗调展台上的口红，镜头缓慢环绕',
  resolution: '720p',
  ratio: '9:16',
  duration: 5,
};

describe('text-to-video submission', () => {
  it('sends only the prompt to the native task endpoint, with audio when requested', () => {
    const { url, body } = nativeVideoSubmission(
      'https://fixture.example/api/v3/contents/generations/tasks',
      { ...base, generateAudio: true },
    );
    expect(url).toBe('https://fixture.example/api/v3/contents/generations/tasks');
    expect(body).toMatchObject({
      content: [{ type: 'text', text: base.prompt }],
      generate_audio: true,
      duration: 5,
    });
  });
  it('omits frame content on the gateway video route', () => {
    const { url, body } = nativeVideoSubmission(
      'https://xingyunyinli.com/doubao/api/v3/contents/generations/tasks',
      base,
    );
    expect(url).toBe('https://xingyunyinli.com/v1/videos');
    expect(body.metadata).not.toHaveProperty('content');
    expect(body.metadata).toMatchObject({ generate_audio: false, ratio: '9:16' });
  });
  it('never sends a last frame without a first frame', () => {
    const { body } = nativeVideoSubmission(
      'https://fixture.example/api/v3/contents/generations/tasks',
      { ...base, lastFrameUrl: 'data:image/png;base64,last' },
    );
    expect(body.content).toEqual([{ type: 'text', text: base.prompt }]);
  });
  it('accepts the text-to-video plan mode', () => {
    expect(nativeFirstFrameSchema.parse({ mode: 'none' })).toEqual({ mode: 'none' });
  });
});

describe('text-to-video alternative for a failed first frame', () => {
  const frozen = () =>
    jobInputSchema.parse({
      providerId: 'native',
      operation: 'video.generate',
      prompt: '口红广告',
      options: { model: 'doubao-seedance-2.0', ratio: '9:16', resolution: '720p', duration: 5 },
      nativePlan: {
        imagePrompt:
          '暗调展台上旋出膏体的口红\n\n只生成单张初始定格画面，不生成分镜拼图，不添加文字或水印。',
        videoPrompt: '镜头缓慢环绕\n\n提供的首帧确定初始主体、数量、结构、相对位置和场景。',
        firstFrame: { mode: 'generate' },
      },
    });
  it('moves the still description into the video prompt without the frame instructions', () => {
    const converted = textToVideoAlternative(frozen())!;
    expect(converted.nativePlan?.firstFrame).toEqual({ mode: 'none' });
    expect(converted.nativePlan?.videoPrompt).toContain('暗调展台上旋出膏体的口红');
    expect(converted.nativePlan?.videoPrompt).toContain('镜头缓慢环绕');
    expect(converted.nativePlan?.videoPrompt).not.toContain('首帧');
    expect(converted.nativePlan?.videoPrompt).not.toContain('定格画面');
  });
  it('refuses plans that depend on the user images', () => {
    const input = frozen();
    input.assetIds = ['00000000-0000-4000-8000-000000000001'];
    expect(textToVideoAlternative(input)).toBeUndefined();
  });
});
