# web-template

**Portal 通用宿主脚手架**

从 `web-scrm` 拷贝并清除全部 SCRM 业务后得到的干净脚手架，作为新建业务宿主应用（`apps/web-xxx`）的**母版**。已内置登录鉴权、动态菜单、按钮权限、多租户与 system-common 远程模块接入，拷贝后只需改几处标识即可开始开发业务页面。

## 基于本模板新建应用

1. 拷贝目录：`cp -r apps/web-template apps/web-<name>`
2. 改标识（全局搜索替换 `web-template` / `Web Template`）：
   - `package.json`：`name` → `@vben/web-<name>`，`repository.directory`
   - `vite.config.ts`：`federation.name`
   - `.env`：`VITE_APP_TITLE` / `VITE_APP_NAMESPACE` / `VITE_APP_STORE_SECURE_KEY` / `VITE_APP_CLIENT_ID` / `VITE_APP_CLIENT_SECRET`（clientId/secret 需与后端 `sys_client` 注册一致）
   - `.env.development`：`VITE_PORT`（避开已占用端口，见根 README 应用表）
3. 根 `package.json` 增加 `dev:web-<name>` / `build:web-<name>` 脚本； `lefthook.yml` 增加 `oxfmt:web-<name>` 并从 `oxfmt:misc` 的 exclude 中排除
4. 后端 `sys_client` 注册新的客户端，`sys_menu` 分配菜单
5. 用业务首页替换 `src/views/dashboard/workspace/index.vue`

## 内置内容

| 目录 / 文件 | 说明 |
| --- | --- |
| `src/adapter/` | vben 表单 / 表格 / 组件适配器（antdv-next + vxe-table） |
| `src/api/core/` | 登录（OAuth2 password）/ 刷新 token / 用户信息 / 我的菜单 / 上传 |
| `src/api/request.ts` | 请求实例：Bearer token、`Client-Id`、多租户 `X-Tenant-Id`、刷新 token |
| `src/api/system-dict.ts` | 平台字典查询（`/system/dict/type/{dictType}`） |
| `src/remote/` | system-common 联邦接入层（远程页面加载、request 注入、语言包合并） |
| `src/router/` | 路由与守卫；`access.ts` 自动注册后端菜单中的 `/system_common/*` 远程页面 |
| `src/store/auth.ts` | 登录 / 登出 / 用户信息 |
| `src/layouts/` | 基础布局（含租户切换弹窗）与认证页布局（品牌名取自 `VITE_APP_TITLE`） |
| `src/views/_core/` | 登录页与 403/404/500 等兜底页 |
| `src/views/dashboard/` | 无接口依赖的欢迎页（新建业务首页的骨架参考） |
| `src/locales/` | i18n 装载（合并 system-common 远程语言包）与 `page` / `login` / `dashboard` 文案 |

页面样式与交互约定见本目录 [AGENTS.md](./AGENTS.md)。

## 技术栈

vben-admin v5 monorepo 应用（`@vben/web-template`），pnpm + turbo：

- Vue 3 + TypeScript + Vite
- UI：`antdv-next`、`vxe-table` / `vxe-pc-ui`；状态：Pinia；国际化：zh-CN / en-US
- 模块联邦（`@originjs/vite-plugin-federation`）：本应用作为**宿主（Host）**，消费 `system-common` 的 `remoteEntry.js`；shared 名单派生自 system-common 的 `package.json`（单一事实来源），`antdv-next` / `pinia` / `vue` / `vue-router` 单实例运行

## 本地开发

启动本应用依赖：后端 `:8080`、system-common（Remote）开发服务器 `:3200`，本应用端口 `:5200`。

```bash
pnpm dev:system-common   # 先起 Remote
pnpm dev:web-template    # http://localhost:5200
pnpm typecheck           # vue-tsc 校验
pnpm build               # 生产构建
```

开发代理（`vite.config.ts`）：

- `/api` → `http://localhost:8080`（去前缀重写）
- `/local` → `http://localhost:8080`（上传文件的访问前缀，生产由 nginx 服务）

环境变量（`.env` / `.env.development`）：

- `VITE_APP_CLIENT_ID` / `VITE_APP_CLIENT_SECRET`：登录鉴权用的应用标识
- `VITE_SYSTEM_COMMON_REMOTE_URL`：system-common 的 remoteEntry 地址（开发默认 `http://localhost:3200/remoteEntry.js`，生产为同域 `/system-common/remoteEntry.js`）
- `VITE_APP_TITLE` / `VITE_APP_NAMESPACE` / `VITE_APP_STORE_SECURE_KEY`：应用标题、缓存/store 隔离前缀、store 持久化加密密钥
