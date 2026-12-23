# 映造 Studio（Yingzao Studio）

面向电商图片与视频创作的 AI 工作台，包含图片创作、视频创作、商品详情页规划与生成、AI 工具、素材与项目管理、平台后台以及持久任务队列。

## 一、服务器部署（推荐 Docker Compose）

完整部署与运维说明见 [`platform/deploy/README.md`](platform/deploy/README.md)。

> **重要提醒**：服务由 `api`（网页与接口）和 `worker`（后台生成执行器）**两个进程**组成，缺一不可；部署启动后必须先**创建平台管理员、配置三类模型并启用、给账号发放积分**，才能正常生成。

### 方式 A：测试服务器（无域名，直接 `http://<服务器IP>:4310` 访问）

```sh
cd platform/deploy
cp .env.test.example .env.test
# 编辑 .env.test：填 PUBLIC_ORIGIN=http://<服务器IP>:4310，以及两个 openssl rand -hex 32 随机密钥

docker compose -f docker-compose.http.yml build
docker compose -f docker-compose.http.yml up -d
docker compose -f docker-compose.http.yml ps   # 确认 api(healthy) 与 worker(running) 均在运行

# 创建平台管理员（只执行一次）
docker compose -f docker-compose.http.yml run --rm api \
  node dist/runtime/ops/create-operator.js admin@test.local "平台管理员"
```

### 方式 B：正式/预发服务器（有域名，Caddy 自动申请 HTTPS）

```sh
cd platform/deploy
cp .env.example .env                        # 填 SITE_DOMAIN=你的域名
cp .env.production.example .env.production  # 填 PUBLIC_ORIGIN=https://你的域名 及两个随机密钥

docker compose build
docker compose up -d
docker compose ps                           # 确认 api、worker、caddy 均在运行

# 创建平台管理员（只执行一次）
docker compose run --rm api \
  node dist/runtime/ops/create-operator.js admin@你的域名 "平台管理员"
```

### 部署后必做初始化（登录「更多 → 平台后台」）

1. **模型服务**：依次配置、保存并开启 **文本规划 / 图片生成 / 视频生成** 三类模型与 API Key。
2. **用户与积分**：给管理员及测试账号发放积分（新账号默认 0 积分）。

---

## 二、本机开发与演示运行

环境要求：Node.js `22.12+`（22.x）或 `24+`，`pnpm 11`，视频处理需要本机安装 `ffmpeg` 和 `ffprobe`。

### 本地开发

```sh
cd platform
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev
```

### 快速演示（隔离演示库，不消耗外部模型费用）

```sh
cd platform
pnpm install --frozen-lockfile
pnpm seed-demo
pnpm seed-demo-assets
pnpm dev:demo
```

打开 <http://127.0.0.1:5174>，演示账号 `demo@example.local`，密码 `DemoStudio2026!`。如需在本机重置 `var/app.sqlite` 账号密码，可在 `platform/` 执行 `RESET_PASSWORD='新密码' node --import tsx scripts/reset-password.ts [邮箱]`。

---

## 三、开发检查与项目文档

在 `platform/` 目录运行：

- `pnpm quality:check`：依次执行严格类型检查、ESLint、Prettier 格式校验与完整单元/集成测试。
- `pnpm quality:release`：在上述检查后执行前后端及运维脚本生产构建与隔离运行时验证。
- `pnpm test:e2e`：运行隔离浏览器验收。

相关文档：

- [应用配置、架构与运行说明](platform/README.md)
- [Docker 单机部署指南](platform/deploy/README.md)
- [工程质量与维护规范](platform/QUALITY.md)
- [项目维护约定](AGENTS.md)
- [发布与恢复操作](platform/OPERATIONS-RELEASE.md)

> 源码、迁移、测试与脱敏 `.env*.example` 模板纳入版本管理；数据库、私有媒体、`platform/var/`、真实 `.env`、密钥、登录态、依赖与构建产物严格忽略，禁止提交。
