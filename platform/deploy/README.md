# 单机部署指南（Docker Compose）

适用：Linux 服务器（建议 4 核 8 GB 起），安装 Docker 与 Compose 插件（`docker compose version` 可用）。
服务由两个必须同时运行的进程组成：
- `api`：网页与后端接口
- `worker`：后台任务执行器（**不启动 worker，所有生成任务会永远卡在“排队中”**）

全部数据（SQLite 数据库、媒体文件、加密后的模型密钥）保存在 Docker 卷 `yingzao_data` 中。

---

## 方案 A：测试服务器部署（无域名，直接 `http://<服务器IP>:4310` 访问）

### 1. 准备配置

```sh
cd platform/deploy
cp .env.test.example .env.test
```

编辑 `.env.test`，只需填写 3 项：
1. `PUBLIC_ORIGIN=http://你的服务器IP:4310`（必须与浏览器实际访问的地址完全一致，不带末尾 `/`）
2. `SESSION_SECRET=` 用 `openssl rand -hex 32` 生成
3. `ENCRYPTION_KEY=` 再用 `openssl rand -hex 32` 生成（必须与上一个不同，配置模型后不可更改）

确保服务器安全组/防火墙放行 `4310` 端口。

### 2. 构建并同时启动 `api` + `worker`

```sh
docker compose -f docker-compose.http.yml build
docker compose -f docker-compose.http.yml up -d
docker compose -f docker-compose.http.yml ps
```

确认输出里 **`api`（healthy）和 `worker`（running）两个容器都在运行**。

### 3. 创建平台管理员（只执行一次）

```sh
docker compose -f docker-compose.http.yml run --rm api \
  node dist/runtime/ops/create-operator.js admin@test.local "平台管理员"
```

按提示输入至少 12 位密码（输入时不回显）。

---

## 方案 B：正式/预发部署（有域名，Caddy 自动申请 HTTPS）

前提：域名 A 记录指向服务器公网 IP，防火墙放行 `80` 和 `443`。

```sh
cd platform/deploy
cp .env.example .env                        # 填 SITE_DOMAIN=你的域名
cp .env.production.example .env.production  # 填 PUBLIC_ORIGIN=https://你的域名 及两个随机密钥
openssl rand -hex 32   # 填入 SESSION_SECRET
openssl rand -hex 32   # 填入 ENCRYPTION_KEY（必须与上一个不同）
```

> 默认 `PUBLIC_REGISTRATION=false`、`SMTP_ENABLED=false`，无需 SMTP 即可启动。若需开放外部用户邮箱自助注册，再改为 `true` 并填好 SMTP 参数。

构建并启动：

```sh
docker compose build
docker compose up -d
docker compose ps          # 确认 api(healthy)、worker(running)、caddy(running)
```

创建平台管理员（只执行一次）：

```sh
docker compose run --rm api \
  node dist/runtime/ops/create-operator.js admin@你的域名 "平台管理员"
```

---

## 必做初始化（不做这两步无法生成！）

用上面创建的平台管理员登录网页，点击左侧 **「更多 → 平台后台」**：

1. **「模型服务」**：依次填写、保存并**开启启用开关**：
   - **文本规划**（OpenAI 兼容 Chat 接口，如 `https://.../v1` + 模型名 + API Key）
   - **图片生成**（Seedream 或 OpenAI Images 接口 + 模型名 + API Key）
   - **视频生成**（Seedance 原生任务地址，以 `/api/v3/contents/generations/tasks` 结尾 + 模型名 + API Key）
2. **「用户与积分」**：新创建的管理员账户默认 **0 积分**，点击对应账号右侧的 **「发放积分」**（例如发放 500 积分），否则点击生成会提示“可用积分不足”。

完成后回到首页，提交一张图片生成，确认任务从“排队中”进入“生成中”并成功出图。

---

## 常用运维与排查

> 如果使用方案 A（无域名测试），以下 `docker compose` 命令均加上 `-f docker-compose.http.yml`。

- **查看日志**（排查为什么无法生成时优先看这里）：
  ```sh
  docker compose logs -f api worker
  ```
- **彻底清空重装**（测试服务器删旧重来，**会删除旧数据库与所有素材**）：
  ```sh
  docker compose down -v
  ```
- **在线备份与恢复**：
  ```sh
  docker compose exec api node dist/runtime/ops/backup.js /backups/$(date +%F-%H%M)
  docker compose run --rm api node dist/runtime/ops/restore.js /backups/<备份目录> /data/restore-test
  ```
- **常见问题速查**：
  1. **提示“模型暂未开放”**：未在「平台后台 → 模型服务」保存并启用对应模型（视频生成同时依赖图片模型和视频模型）。
  2. **提示“可用积分不足”**：未在「平台后台 → 用户与积分」给当前账号发积分。
  3. **任务一直“排队中”不动**：`worker` 容器未运行，执行 `docker compose ps` 和 `docker compose logs worker` 检查。
  4. **点击保存/生成报 403 或无法保持登录**：`.env.test` / `.env.production` 中的 `PUBLIC_ORIGIN` 与浏览器地址栏的协议/IP/域名/端口不一致。
  5. **调用模型报“指向受保护网络”**：服务器启用了返回内网/保留段（如 `198.18.x.x`）Fake-IP 的代理，需关闭 Fake-IP 或对模型接口域名直连。
