# 单机生产部署（Docker Compose）

适用：一台 Linux 云服务器（建议 4 核 8 GB 起，磁盘按素材量预留），对外提供 SaaS 服务。
组成：`caddy`（自动申请 HTTPS 证书并反向代理）→ `api`（接口与网页）+ `worker`（生成任务与邮件）。
全部数据（SQLite 数据库、媒体文件）保存在 Docker 卷 `yingzao_data`。

## 1. 准备

1. 服务器安装 Docker 与 Compose 插件；防火墙放行 80、443。
2. 域名 A 记录指向服务器公网 IP（Caddy 用它自动签发证书）。
3. 准备一个可用的 SMTP 发信账户（注册验证、找回密码都依赖它）。

## 2. 配置

```sh
cd platform/deploy
cp .env.example .env                        # 填 SITE_DOMAIN=你的域名
cp .env.production.example .env.production  # 填 PUBLIC_ORIGIN、两个密钥、SMTP
openssl rand -hex 32   # 生成 SESSION_SECRET
openssl rand -hex 32   # 生成 ENCRYPTION_KEY（必须与上一个不同）
```

`ENCRYPTION_KEY` 用于加密模型密钥等敏感配置，**上线后不可更换**，请与备份分开妥善保存。

## 3. 构建与启动

```sh
docker compose build
docker compose up -d
docker compose ps          # api 显示 healthy 即可
```

## 4. 创建平台管理员（只做一次）

```sh
docker compose run --rm api node dist/runtime/ops/create-operator.js admin@你的域名 "平台管理员"
```

按提示输入密码（不回显）。之后用该账户登录网站，进入左侧“更多 → 平台后台”：

- **模型服务**：配置文字模型与图片模型（平台统一使用，商家只消耗积分）。
- **邮件投递**：确认 SMTP 状态。
- **用户与积分**：给线下付款的商家发放积分、停用违规账户；所有操作留痕于“操作记录”。

## 5. 备份与恢复

```sh
# 在线备份（含数据库、媒体与密钥，务必存放到受控位置并定期异地拷贝）
docker compose exec api node dist/runtime/ops/backup.js /backups/$(date +%F-%H%M)

# 恢复演练：恢复到新目录，不覆盖运行中的数据
docker compose run --rm api node dist/runtime/ops/restore.js /backups/<备份目录> /data/restore-test
```

备份目录映射在宿主机 `platform/deploy/backups/`。建议用 cron 每日执行一次备份并同步到对象存储。

## 6. 升级

```sh
docker compose exec api node dist/runtime/ops/backup.js /backups/pre-upgrade-$(date +%F)
git pull            # 或替换为新交付的代码
docker compose build && docker compose up -d
```

数据库迁移在启动时自动执行，且只追加不修改；回滚时用升级前备份恢复到新卷并配对旧版本镜像。

## 7. 运维要点

- 日志：`docker compose logs -f api worker`（已按 20 MB × 5 轮转）。
- 健康检查：`/api/v1/health` 只说明接口与数据库正常；生成能力以“平台后台 → 任务监控”为准。
- `TRUST_PROXY=uniquelocal` 已在 compose 中设置，限流与审计记录使用访客真实 IP；不要把 api 端口直接暴露到公网。
- SQLite 适合单机部署；当并发生成量或团队规模增长到需要多台服务器时，再迁移到 PostgreSQL 与对象存储。
