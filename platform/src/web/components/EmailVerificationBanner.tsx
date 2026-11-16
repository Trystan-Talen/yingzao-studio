import { MailWarning } from 'lucide-react';
import { post, useApi } from '../lib/api';
import { t } from '../lib/i18n';
import { useStudio } from '../context';
import { Button, useAction, useToast } from './ui';

/** Shown to self-registered accounts until their email is verified. */
export function EmailVerificationBanner() {
  const { session } = useStudio();
  const status = useApi<{ registrationEnabled: boolean; signupTrialCredits?: number }>(
    '/auth/status',
    !!session && session.user.emailVerified === false,
  );
  const action = useAction();
  const toast = useToast();
  if (!session || session.user.emailVerified !== false || !status.data?.registrationEnabled)
    return null;
  const credits = status.data.signupTrialCredits ?? 0;
  return (
    <div className="email-verification-banner" role="status">
      <MailWarning size={16} aria-hidden="true" />
      <span>
        {credits
          ? t('请验证邮箱 {email}，验证后赠送 {credits} 试用积分。')
              .replace('{email}', session.user.email)
              .replace('{credits}', String(credits))
          : t('请验证邮箱 {email}。').replace('{email}', session.user.email)}
      </span>
      <Button
        variant="ghost"
        busy={action.busy}
        onClick={() =>
          void action.run(async () => {
            const result = await post<{ status: string }>('/auth/email-verification');
            toast(
              result.status === 'disabled'
                ? t('邮件服务暂未开启，请联系客服完成验证。')
                : t('验证邮件已发送，请查收。'),
            );
          })
        }
      >
        {t('重新发送验证邮件')}
      </Button>
    </div>
  );
}
