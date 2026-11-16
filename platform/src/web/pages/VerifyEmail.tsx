import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { errorMessage, post } from '../lib/api';
import { t } from '../lib/i18n';
import { useStudio } from '../context';
import { Empty, Loading } from '../components/ui';

/** Opens from the verification email; the token stays in the URL fragment, never the server log. */
export function VerifyEmail() {
  const { session, refreshSession } = useStudio();
  const started = useRef(false);
  const [state, setState] = useState<
    | { status: 'working' }
    | { status: 'done'; credits: number }
    | { status: 'error'; message: string }
  >({ status: 'working' });
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';
    history.replaceState(null, '', location.pathname);
    void post<{ trialCredits: number }>('/auth/email-verification/confirm', { token })
      .then(async (result) => {
        setState({ status: 'done', credits: result.trialCredits });
        if (session) await refreshSession();
      })
      .catch((error) => setState({ status: 'error', message: errorMessage(error) }));
  }, [session, refreshSession]);
  return (
    <div className="page">
      {state.status === 'working' ? (
        <Loading />
      ) : state.status === 'done' ? (
        <Empty
          icon={<MailCheck size={32} />}
          title={t('邮箱已验证')}
          description={
            state.credits
              ? t('已赠送 {credits} 试用积分，现在就可以开始创作。').replace(
                  '{credits}',
                  String(state.credits),
                )
              : t('现在可以开始创作了。')
          }
          action={
            <Link className="button" to="/">
              {t('开始创作')}
            </Link>
          }
        />
      ) : (
        <Empty
          title={t('验证没有完成')}
          description={state.message}
          action={
            <Link className="button secondary" to="/">
              {t('返回首页')}
            </Link>
          }
        />
      )}
    </div>
  );
}
