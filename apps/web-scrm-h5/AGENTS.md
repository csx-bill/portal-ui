# web-scrm-h5 页面规范（企微聊天侧边栏）

本文件是本 app 的项目指令，只约束 web-scrm-h5。下文相对路径均以本 app 根为基准。

## 定位

本 app 是**企微聊天侧边栏 H5**（配置在企微聊天工具栏中打开），
不是独立管理端：所有页面挂在 `/sidebar` 路由下（`src/layouts/sidebar.vue` 壳：
会话上下文条 + 内容区 + 底部导航），无独立主页；浏览器开发用 URL 参数模拟会话上下文
（`src/sidebar/context.ts`）。

## 页面骨架

- 页面统一使用 `<Page>` 组件包裹，内部 `flex h-full flex-col overflow-auto p-3` 自行滚动；
- 不使用 PC 端的 vxe-grid 表单/搜索面板、左面板+右列表主从布局；
- 一律单列卡片流，卡片 `rounded-xl border bg-card`；
- 主题色只用 tailwind 语义类（`bg-card` / `text-primary` / `text-muted-foreground` …），暗色模式自动适配。

## 发送到会话

- 发送动作统一经 `src/sidebar/send.ts`：
  `sendTextToChat` / `sendMediaToChat` / `sendNewsToChat`；
- 企微环境走 `ww.sendChatMessage`（封装在 `src/sidebar/wecom.ts`），
  浏览器环境降级为复制到剪贴板；
- 未选中客户时先经 `ensureCustomer` 弹窗/官方接口选择发送对象。

## 参考

- 布局壳：`src/layouts/sidebar.vue`
- 页面示例：`src/views/sidebar/script.vue`（chips + 卡片流 + 分段发送）
- 上下文与发送：`src/sidebar/context.ts`、`src/sidebar/send.ts`、`src/sidebar/wecom.ts`
