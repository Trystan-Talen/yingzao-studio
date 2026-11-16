import { useApi } from '../lib/api';
import { t } from '../lib/i18n';
import { Notice } from './ui';

/** Demo generation is never blocked; results are labelled local samples. */
export function isDemoGenerationBlocked(_reason: string | null | undefined) {
  return false;
}

export function DemoModeGenerationNotice({ confirmedDemo }: { confirmedDemo?: boolean }) {
  const health = useApi<{ demoMode: boolean }>('/health', confirmedDemo === undefined);
  if (!(confirmedDemo ?? health.data?.demoMode)) return null;
  return (
    <section aria-label={t('演示模式生成说明')}>
      <Notice>
        {t('演示空间：生成结果是标注“演示样例”的本机示例，用于体验完整流程，不调用真实模型。')}
      </Notice>
    </section>
  );
}
