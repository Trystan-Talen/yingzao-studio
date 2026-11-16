import { t } from '../lib/i18n';
import { LANGUAGES, PLATFORMS } from '../../contracts/catalog';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LockKeyhole, Save, ShieldCheck } from 'lucide-react';
import { patch, post } from '../lib/api';
import { Button, Field, PageHeader, Segments, useAction } from '../components/ui';
import { useStudio } from '../context';
import { GoogleAccount, GoogleCallbackNotice } from '../components/GoogleAccount';
import { MailDeliveryStatus } from '../components/MailDeliveryStatus';
import { PasswordSecurity } from '../components/PasswordSecurity';
import { IdentityAccounts } from '../components/IdentityAccounts';
import { ModelConnections } from '../components/ModelConnections';
import { MemorySettings } from '../components/MemorySettings';
export function Settings() {
  const { session } = useStudio();
  const platformAdmin = !!session?.platformAdmin;
  const [search, setSearch] = useSearchParams();
  const requested = search.get('tab');
  const tab =
    requested === 'memory'
      ? 'memory'
      : platformAdmin && requested === 'models'
        ? 'models'
        : platformAdmin && requested === 'mail'
          ? 'mail'
          : 'profile';
  return (
    <div className="page settings-page">
      <PageHeader title={t('设置')} description={t('管理个人资料、偏好与创作记忆。')} />
      <Segments
        value={tab}
        onChange={(value) => setSearch(value === 'profile' ? {} : { tab: value })}
        options={[
          { value: 'profile', label: '个人偏好' },
          { value: 'memory', label: '创作记忆' },
          ...(platformAdmin
            ? [
                { value: 'models', label: '平台模型服务' },
                { value: 'mail', label: '邮件投递' },
              ]
            : []),
        ]}
      />
      <GoogleCallbackNotice result={search.get('google')} code={search.get('code')} />
      {tab === 'memory' ? (
        <MemorySettings />
      ) : tab === 'models' ? (
        <ModelConnections />
      ) : tab === 'mail' ? (
        <MailDeliveryStatus />
      ) : (
        <ProfileSettings />
      )}
    </div>
  );
}
function ProfileSettings() {
  const { session, refreshSession } = useStudio();
  const [name, setName] = useState(session?.user.displayName ?? '');
  const [theme, setTheme] = useState(session?.user.preferences.theme ?? 'dark');
  const [locale, setLocale] = useState(session?.user.preferences.locale ?? 'zh-CN');
  const [defaultPlatform, setDefaultPlatform] = useState(
    session?.user.preferences.defaultPlatform ?? '通用电商',
  );
  const [defaultCreationLanguage, setDefaultCreationLanguage] = useState(
    session?.user.preferences.defaultCreationLanguage ?? 'zh-CN',
  );
  const [confirm, setConfirm] = useState(session?.user.preferences.confirmGeneration ?? true);
  const action = useAction();
  return (
    <div className="settings-columns">
      <section className="panel settings-panel">
        <h2>{t('个人资料')}</h2>
        <p className="muted">{t('这些信息只在你的账户与授权的工作空间中显示。')}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              await patch('/auth/me', {
                displayName: name,
                preferences: {
                  theme,
                  locale,
                  confirmGeneration: confirm,
                  defaultPlatform,
                  defaultCreationLanguage,
                },
              });
              await refreshSession();
            }, '个人偏好已保存');
          }}
        >
          <Field label={t('显示名称')}>
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label={t('账户邮箱')}>
            <input value={session?.user.email ?? ''} readOnly />
          </Field>
          <div className="form-grid">
            <Field label={t('界面主题')}>
              <select value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)}>
                <option value="system">{t('默认（深色）')}</option>
                <option value="light">{t('浅色')}</option>
                <option value="dark">{t('深色')}</option>
              </select>
            </Field>
            <Field label={t('界面语言')}>
              <select value={locale} onChange={(e) => setLocale(e.target.value as typeof locale)}>
                <option value="zh-CN">{t('简体中文')}</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </Field>
          </div>
          <div className="form-grid">
            <Field label={t('默认发布平台')}>
              <select value={defaultPlatform} onChange={(e) => setDefaultPlatform(e.target.value)}>
                {PLATFORMS.map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('默认创作语言')}>
              <select
                value={defaultCreationLanguage}
                onChange={(e) =>
                  setDefaultCreationLanguage(e.target.value as typeof defaultCreationLanguage)
                }
              >
                {LANGUAGES.map((value) => (
                  <option key={value.id} value={value.id}>
                    {t(value.name)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
            />
            {t('生成前显示配置与费用确认')}
          </label>
          <p className="field-hint">
            {t(
              '关闭后，点击创作会按服务端报价直接预留额度并提交；服务商可能另行收取费用，空间预算限制始终生效。',
            )}
          </p>
          <Button type="submit" busy={action.busy}>
            <Save size={15} />
            {t('保存设置')}
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() =>
              void action.run(async () => {
                await patch('/auth/me', { preferences: { onboardingCompleted: false } });
                await refreshSession();
              })
            }
          >
            {t('重新打开入门引导')}
          </Button>
        </form>
      </section>
      <section className="panel settings-panel">
        <span className="feature-symbol">
          <ShieldCheck size={23} />
        </span>
        <h2>{t('账户安全')}</h2>
        <p className="muted">
          {t('会话通过受保护的 Cookie 管理。退出其他会话后，它们需要重新登录。')}
        </p>
        <Button
          variant="secondary"
          busy={action.busy}
          onClick={() => void action.run(() => post('/auth/logout-others'), '其他会话已退出')}
        >
          <LockKeyhole size={15} />
          {t('退出其他会话')}
        </Button>
        <hr />
        <PasswordSecurity />
        <hr />
        <h3>{t('外部账户登录')}</h3>
        <p className="muted">{t('仅展示当前实例实际可用的登录方式，不会发送演示验证码。')}</p>
        <GoogleAccount />
        <IdentityAccounts />
      </section>
    </div>
  );
}
