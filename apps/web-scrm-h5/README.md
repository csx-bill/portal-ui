# web-scrm-h5

**新企通 SCRM · 企微聊天侧边栏 H5**

配置为企业微信「客户联系 → 聊天工具栏」应用页面，在企微会话侧边栏中打开，
围绕当前会话客户/客户群提供服务。

## 页面结构（全部为静态路由，`/sidebar` 入口）

| 页面 | 路径 | 说明 |
| --- | --- | --- |
| 客户画像 | `/sidebar/customer` | 当前客户信息、标签（可打标签）、所在客户群 |
| 客户列表 | `/sidebar/customer-list` | 工作台直开（无会话上下文）时先选客户 |
| 话术 | `/sidebar/script` | 场景分组话术库，发送文本/链接卡片/媒体到会话 |
| 素材 | `/sidebar/material` | 系统素材库，发送图片/视频/文件到会话 |
| 群详情 | `/sidebar/group` | 群聊入口（chatId）时的群信息 |

## 会话上下文

- **企微环境**：自动走 js-sdk（`ww.register` → `ww.getContext` →
  `ww.getCurExternalContact` / `ww.getCurExternalChat`，见 `src/sidebar/wecom.ts`）。
  前置条件：企微后台为应用配置可信域名、成员在应用可见范围；签名接口为
  `GET /scrm/cp/jsapi/config`。
- **浏览器开发**：URL 参数模拟上下文：
  `/sidebar?corpId=xx&externalUserId=xx`（单聊）、
  `/sidebar?corpId=xx&chatId=xx&entry=group_chat_tools`（群聊）、
  `/sidebar`（无上下文 → 客户列表选人）。

## 发送到会话

发送动作调用 `ww.sendChatMessage`（官方文档 path/100749）：

- 文本段：逐条发送；
- 链接段：news 卡片（title/desc/link）；
- 图片/视频段：先经 `POST /scrm/media/tmp-media` 换取临时素材 media_id 再发送；
- 浏览器环境无企微容器，统一降级为复制到剪贴板。

## 与 web-scrm（PC 管理端）的关系

同一产品的多端：共用后端接口与素材库（素材查询不按 client 过滤），
话术管理在 PC 端完成，H5 只读消费；客户打标签两端共用企微 mark_tag 接口。
