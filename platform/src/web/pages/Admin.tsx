import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { dateTime, post, put, qs, useApi, useRefresh, type Page } from '../lib/api';
import { t } from '../lib/i18n';
import { useStudio } from '../context';
import { operationName } from '../lib/tasks';
import {
  Badge,
  Button,
  Empty,
  ErrorState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  Segments,
  useAction,
} from '../components/ui';
import { ModelConnections } from '../components/ModelConnections';
import { MailDeliveryStatus } from '../components/MailDeliveryStatus';
import '../styles/admin.css';

interface Overview {
  users: { total: number; newThisWeek: number; unverified: number; disabled: number };
  workspaces: number;
  jobs: { active: number; needsReview: number; succeededToday: number; failedToday: number };
  creditsSettledToday: number;
}
interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  emailVerified: boolean;
  disabledAt: string | null;
  disabledReason: string | null;
  platformAdmin: boolean;
  workspaceCount: number;
  jobCount: number;
  lastActiveAt: string | null;
  balance: number;
}
interface AdminJob {
  id: string;
  operation: string;
  providerId: string;
  status: string;
  requestedCredits: number;
  settledCredits: number;
  createdAt: string;
  workspaceName: string;
  userEmail: string;
  errorMessage: string | null;
}
interface AuditEntry {
  id: string;
  action: string;
  reason: string;
  createdAt: string;
  actorEmail: string;
}
type Tab = 'overview' | 'users' | 'jobs' | 'models' | 'mail' | 'audit';
const tabs: { value: Tab; label: string }[] = [
  { value: 'overview', label: '概览' },
  { value: 'users', label: '用户与积分' },
  { value: 'jobs', label: '任务监控' },
  { value: 'models', label: '模型服务' },
  { value: 'mail', label: '邮件投递' },
  { value: 'audit', label: '操作记录' },
];
const jobStatus: Record<string, { label: string; tone: 'neutral' | 'green' | 'orange' | 'red' }> = {
  queued: { label: '排队中', tone: 'neutral' },
  running: { label: '进行中', tone: 'neutral' },
  succeeded: { label: '已完成', tone: 'green' },
  partial: { label: '部分完成', tone: 'orange' },
  failed: { label: '失败', tone: 'red' },
  cancelled: { label: '已取消', tone: 'neutral' },
  reconciliation_required: { label: '需要核对', tone: 'orange' },
};

const auditActions: Record<string, string> = {
  'credits.granted': '发放积分',
  'credits.extend': '延长积分有效期',
  'credits.restore': '恢复封存积分',
  'account.disabled': '停用账户',
  'account.enabled': '恢复账户',
  'job.reconcile.release': '判定未产出并释放积分',
  'catalog.import-official': '导入套餐目录',
  'referral.program-configured': '配置推荐奖励',
  'referral.channel-permission': '推荐渠道权限',
  'entitlements.defaults-configured': '配置默认权益',
  'billing.risks-manually-resolved': '解除支付风险',
  'support.appeal-resolved': '处理申诉',
};

/** Operator console. The server enforces access; the page only hides itself from others. */
export function Admin() {
  const { session } = useStudio();
  const [search, setSearch] = useSearchParams();
  const requested = search.get('tab') as Tab | null;
  const tab: Tab = tabs.some((item) => item.value === requested) ? requested! : 'overview';
  if (!session?.platformAdmin)
    return (
      <div className="page">
        <Empty icon={<ShieldCheck size={32} />} title={t('只有平台管理员可以访问后台')} />
      </div>
    );
  return (
    <div className="page admin-page">
      <PageHeader title={t('平台后台')} description={t('管理用户、积分、模型服务与任务运行。')} />
      <Segments
        value={tab}
        onChange={(value) => setSearch(value === 'overview' ? {} : { tab: value })}
        options={tabs}
      />
      <div className="section-spaced">
        {tab === 'overview' && <OverviewPanel />}
        {tab === 'users' && <UsersPanel />}
        {tab === 'jobs' && <JobsPanel />}
        {tab === 'models' && <ModelConnections />}
        {tab === 'mail' && <MailDeliveryStatus />}
        {tab === 'audit' && <AuditPanel />}
      </div>
    </div>
  );
}

function OverviewPanel() {
  const overview = useApi<Overview>('/admin/overview', true, 30_000);
  if (overview.isLoading) return <Loading />;
  if (overview.error || !overview.data)
    return <ErrorState error={overview.error} retry={overview.refetch} />;
  const data = overview.data;
  const stats = [
    { label: '注册用户', value: data.users.total, note: `本周新增 ${data.users.newThisWeek}` },
    { label: '工作空间', value: data.workspaces },
    { label: '进行中的任务', value: data.jobs.active },
    { label: '需要核对', value: data.jobs.needsReview, alert: data.jobs.needsReview > 0 },
    { label: '近 24 小时完成', value: data.jobs.succeededToday },
    { label: '近 24 小时失败', value: data.jobs.failedToday, alert: data.jobs.failedToday > 0 },
    { label: '近 24 小时消耗积分', value: data.creditsSettledToday },
    { label: '未验证邮箱', value: data.users.unverified },
  ];
  return (
    <div className="admin-stats">
      {stats.map((stat) => (
        <div key={stat.label} className={'admin-stat' + (stat.alert ? ' is-alert' : '')}>
          <span>{t(stat.label)}</span>
          <strong>{stat.value.toLocaleString()}</strong>
          {stat.note && <small>{t(stat.note)}</small>}
        </div>
      ))}
    </div>
  );
}

function UsersPanel() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const users = useApi<Page<AdminUser>>(`/admin/users${qs({ q: query, page })}`);
  const [granting, setGranting] = useState<AdminUser | null>(null);
  const [toggling, setToggling] = useState<AdminUser | null>(null);
  return (
    <>
      <form
        className="admin-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder={t('按邮箱或名称搜索')}
          aria-label={t('搜索用户')}
        />
        <Button type="submit" variant="secondary">
          {t('搜索')}
        </Button>
      </form>
      {users.isLoading ? (
        <Loading />
      ) : users.error || !users.data ? (
        <ErrorState error={users.error} retry={users.refetch} />
      ) : !users.data.items.length ? (
        <Empty title={t('没有找到用户')} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('账户')}</th>
                <th>{t('状态')}</th>
                <th className="is-number">{t('个人空间积分')}</th>
                <th className="is-number">{t('任务数')}</th>
                <th>{t('注册时间')}</th>
                <th>{t('最近活跃')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.data.items.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.displayName}</strong>
                    <small>{user.email}</small>
                  </td>
                  <td>
                    {user.platformAdmin ? (
                      <Badge tone="green">{t('平台管理员')}</Badge>
                    ) : user.disabledAt ? (
                      <Badge tone="red">{t('已停用')}</Badge>
                    ) : user.emailVerified ? (
                      <Badge tone="green">{t('正常')}</Badge>
                    ) : (
                      <Badge tone="orange">{t('邮箱未验证')}</Badge>
                    )}
                  </td>
                  <td className="is-number">{user.balance.toLocaleString()}</td>
                  <td className="is-number">{user.jobCount.toLocaleString()}</td>
                  <td>{dateTime(user.createdAt)}</td>
                  <td>{dateTime(user.lastActiveAt)}</td>
                  <td className="admin-row-actions">
                    <Button variant="ghost" onClick={() => setGranting(user)}>
                      {t('发放积分')}
                    </Button>
                    {!user.platformAdmin && (
                      <Button variant="ghost" onClick={() => setToggling(user)}>
                        {user.disabledAt ? t('恢复') : t('停用')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            page={page}
            total={users.data.total}
            pageSize={users.data.pageSize}
            onPage={setPage}
          />
        </div>
      )}
      <GrantCreditsModal user={granting} onClose={() => setGranting(null)} />
      <AccountStatusModal user={toggling} onClose={() => setToggling(null)} />
    </>
  );
}

function GrantCreditsModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [amount, setAmount] = useState(100);
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const action = useAction();
  const refresh = useRefresh();
  const valid = amount > 0 && reason.trim().length >= 6;
  return (
    <Modal
      open={!!user}
      onClose={() => !action.busy && onClose()}
      title={t('发放积分')}
      description={user ? `${user.displayName} · ${user.email}` : ''}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!user || !valid) return;
          void action
            .run(
              () =>
                post(`/admin/users/${user.id}/credits`, {
                  amount,
                  expiresInDays: days ? Number(days) : null,
                  reason: reason.trim(),
                }),
              '积分已发放到该用户的个人空间。',
            )
            .then((result) => {
              if (!result) return;
              setReason('');
              void refresh();
              onClose();
            });
        }}
      >
        <Field label={t('积分数量')}>
          <input
            type="number"
            min={1}
            max={1000000}
            value={amount}
            onChange={(event) => setAmount(Number(event.target.value))}
            required
          />
        </Field>
        <Field label={t('有效期（天，可留空表示长期有效）')}>
          <input
            type="number"
            min={1}
            max={3650}
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
        </Field>
        <Field label={t('原因')} hint={t('至少 6 个字，会记录在操作记录中。')}>
          <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={action.busy}>
            {t('取消')}
          </Button>
          <Button type="submit" busy={action.busy} disabled={!valid}>
            {t('确认发放')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function AccountStatusModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  const refresh = useRefresh();
  const disabling = !user?.disabledAt;
  return (
    <Modal
      open={!!user}
      onClose={() => !action.busy && onClose()}
      title={disabling ? t('停用账户') : t('恢复账户')}
      description={
        disabling
          ? t('停用后该账户立即退出登录，API 密钥同时失效；数据与积分保留。')
          : t('恢复后该账户可以重新登录。')
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!user || reason.trim().length < 6) return;
          void action
            .run(() =>
              put(`/admin/users/${user.id}/status`, { disabled: disabling, reason: reason.trim() }),
            )
            .then((result) => {
              if (!result) return;
              setReason('');
              void refresh();
              onClose();
            });
        }}
      >
        <Field label={t('原因')} hint={t('至少 6 个字，会记录在操作记录中。')}>
          <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={action.busy}>
            {t('取消')}
          </Button>
          <Button
            type="submit"
            variant={disabling ? 'danger' : 'primary'}
            busy={action.busy}
            disabled={reason.trim().length < 6}
          >
            {disabling ? t('确认停用') : t('确认恢复')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function JobsPanel() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const jobs = useApi<Page<AdminJob>>(`/admin/jobs${qs({ status, page })}`, true, 15_000);
  const [releasing, setReleasing] = useState<AdminJob | null>(null);
  return (
    <>
      <div className="admin-toolbar">
        <select
          value={status}
          aria-label={t('任务状态')}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('全部状态')}</option>
          {Object.entries(jobStatus).map(([value, item]) => (
            <option key={value} value={value}>
              {t(item.label)}
            </option>
          ))}
        </select>
      </div>
      {jobs.isLoading ? (
        <Loading />
      ) : jobs.error || !jobs.data ? (
        <ErrorState error={jobs.error} retry={jobs.refetch} />
      ) : !jobs.data.items.length ? (
        <Empty title={t('暂无任务')} />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('时间')}</th>
                <th>{t('用户 / 空间')}</th>
                <th>{t('操作')}</th>
                <th>{t('状态')}</th>
                <th className="is-number">{t('积分')}</th>
                <th>{t('错误信息')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {jobs.data.items.map((job) => {
                const state = jobStatus[job.status] ?? { label: job.status, tone: 'neutral' };
                return (
                  <tr key={job.id}>
                    <td>{dateTime(job.createdAt)}</td>
                    <td>
                      <strong>{job.userEmail}</strong>
                      <small>{job.workspaceName}</small>
                    </td>
                    <td>
                      {operationName(job.operation)}
                      <small>{job.operation}</small>
                    </td>
                    <td>
                      <Badge tone={state.tone}>{t(state.label)}</Badge>
                    </td>
                    <td className="is-number">
                      {job.settledCredits}/{job.requestedCredits}
                    </td>
                    <td className="admin-error">{job.errorMessage ?? ''}</td>
                    <td className="admin-row-actions">
                      {job.status === 'reconciliation_required' && (
                        <Button variant="ghost" onClick={() => setReleasing(job)}>
                          {t('判定未产出')}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination
            page={page}
            total={jobs.data.total}
            pageSize={jobs.data.pageSize}
            onPage={setPage}
          />
        </div>
      )}
      <ReleaseJobModal job={releasing} onClose={() => setReleasing(null)} />
    </>
  );
}

/** Unknown provider outcome resolved in the merchant's favour: nothing produced, nothing charged. */
function ReleaseJobModal({ job, onClose }: { job: AdminJob | null; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  const refresh = useRefresh();
  const valid = reason.trim().length >= 6;
  return (
    <Modal
      open={!!job}
      onClose={() => !action.busy && onClose()}
      title={t('判定未产出并释放积分')}
      description={job ? `${job.userEmail} · ${operationName(job.operation)}` : ''}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!job || !valid) return;
          void action
            .run(
              () => post(`/admin/jobs/${job.id}/release`, { reason: reason.trim() }),
              '已释放该任务的预留积分。',
            )
            .then((result) => {
              if (!result) return;
              setReason('');
              void refresh();
              onClose();
            });
        }}
      >
        <p className="admin-modal-note">
          {t(
            '请先在模型服务商后台确认该请求没有产出。确认后待核对条目记为失败，商家预留的积分全部退回，商家可重新生成。',
          )}
        </p>
        <Field
          label={t('核对依据')}
          hint={t('至少 6 个字，例如服务商查询结果，会记录在操作记录中。')}
        >
          <textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={action.busy}>
            {t('取消')}
          </Button>
          <Button type="submit" busy={action.busy} disabled={!valid}>
            {t('确认释放')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function AuditPanel() {
  const [page, setPage] = useState(1);
  const audit = useApi<Page<AuditEntry>>(`/admin/audit${qs({ page })}`);
  if (audit.isLoading) return <Loading />;
  if (audit.error || !audit.data) return <ErrorState error={audit.error} retry={audit.refetch} />;
  if (!audit.data.items.length) return <Empty title={t('暂无操作记录')} />;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>{t('时间')}</th>
            <th>{t('操作人')}</th>
            <th>{t('操作')}</th>
            <th>{t('原因')}</th>
          </tr>
        </thead>
        <tbody>
          {audit.data.items.map((entry) => (
            <tr key={entry.id}>
              <td>{dateTime(entry.createdAt)}</td>
              <td>{entry.actorEmail}</td>
              <td>{t(auditActions[entry.action] ?? entry.action)}</td>
              <td>{entry.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination
        page={page}
        total={audit.data.total}
        pageSize={audit.data.pageSize}
        onPage={setPage}
      />
    </div>
  );
}
