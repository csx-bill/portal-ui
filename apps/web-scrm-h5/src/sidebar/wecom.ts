import { requestClient } from '#/api/request';

/**
 * 企微 JS-SDK 封装（聊天侧边栏 H5，官方新版 wecom-jssdk）。
 *
 * 调用链（均须在企微内置 webview 中、应用配置可信域名后）：
 *   loadWecomSdk()  注入 wecom-jssdk 脚本（全局对象 ww）
 *   → registerWecomAgent(corpId)  ww.register 应用身份注册
 *     （getConfigSignature/getAgentConfigSignature 回调签名来自
 *      /scrm/cp/jsapi/config，应用 jsapi_ticket 对页面 URL 计算）
 *   → ww.getContext / ww.getCurExternalContact / ww.getCurExternalChat /
 *     ww.selectExternalContact / ww.sendChatMessage / ww.openUserProfile
 *
 * 参考 developer.work.weixin.qq.com：开始使用（90514）、ww.register（94313）、
 * 聊天工具栏接口（91789）、获取当前客户ID（100746）、获取当前客户群的群ID
 * （100747）、分享消息到当前会话（100749）、外部联系人选人（91797）。
 */

const SDK_URL =
  'https://wwcdn.weixin.qq.com/node/wework/wwopen/js/wecom-jssdk-2.4.0.js';

const JS_API_LIST = [
  'getContext',
  'getCurExternalContact',
  'getCurExternalChat',
  'sendChatMessage',
  'selectExternalContact',
  'openUserProfile',
];

/** wecom-jssdk 最小类型（官方新版：全局对象 ww，Promise 风格调用） */
interface WecomSdk {
  getContext: () => Promise<{ entry: string }>;
  getCurExternalChat: () => Promise<{ chatId?: string; chat_id?: string }>;
  getCurExternalContact: () => Promise<{ userId: string }>;
  register: (params: {
    agentId?: number | string;
    corpId: string;
    getAgentConfigSignature?: (url: string) => Promise<Record<string, any>>;
    getConfigSignature?: (url: string) => Promise<Record<string, any>>;
    jsApiList?: string[];
    onAgentConfigFail?: (res: Record<string, any>) => void;
    onAgentConfigSuccess?: (res: Record<string, any>) => void;
  }) => void;
  selectExternalContact: (params?: {
    filterType?: number;
  }) => Promise<{ userIds?: string[] }>;
  sendChatMessage: (
    params: Record<string, any>,
  ) => Promise<{ errMsg?: string }>;
}

declare global {
  interface Window {
    ww?: WecomSdk;
  }
}

let sdkLoading: Promise<void> | undefined;

/** 动态注入官方 wecom-jssdk 脚本（仅在企微环境调用；单次加载） */
export function loadWecomSdk(): Promise<void> {
  if (window.ww) return Promise.resolve();
  if (sdkLoading) return sdkLoading;
  sdkLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('企微 JS-SDK 脚本加载失败'));
    document.head.append(script);
  });
  return sdkLoading;
}

/** 签名参数（后端 /scrm/cp/jsapi/config 返回，应用 jsapi_ticket 对 URL 计算） */
export interface JsapiConfig {
  agentId: string;
  corpId: string;
  nonceStr: string;
  signature: string;
  timestamp: string;
}

/** 应用身份注册（ww.register，等价旧版 wx.agentConfig） */
async function registerWecomAgent(corpId: string): Promise<void> {
  await loadWecomSdk();
  const ww = window.ww;
  if (!ww?.register) throw new Error('企微 JS-SDK 未就绪');
  return new Promise<void>((resolve, reject) => {
    ww.register({
      corpId,
      jsApiList: JS_API_LIST,
      // 应用身份签名（等价旧版 agentConfig 签名）
      getAgentConfigSignature: async (url: string) => {
        const config = await requestClient.get<JsapiConfig>(
          '/scrm/cp/jsapi/config',
          { params: { corpId, url } },
        );
        return {
          nonceStr: config.nonceStr,
          signature: config.signature,
          timestamp: config.timestamp,
        };
      },
      onAgentConfigFail: (res) =>
        reject(new Error(`agentConfig 失败：${JSON.stringify(res)}`)),
      onAgentConfigSuccess: () => resolve(),
    });
  });
}

/** 统一解析 ww 调用结果（失败时 errMsg 含 fail，抛错） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function assertOk(res: any): any {
  const errMsg = res?.errMsg ?? '';
  if (errMsg.includes(':fail')) {
    throw new Error(errMsg);
  }
  return res;
}

/**
 * 侧边栏初始化（企微环境）：
 * ww.register 应用身份 → ww.getContext 取入口 → 按入口回填客户/群上下文。
 * 返回 entry；失败抛错（调用方降级到 URL 参数模拟）。
 */
export async function initWecomContext(corpId: string): Promise<{
  chatId?: string;
  entry: string;
  externalUserId?: string;
}> {
  await registerWecomAgent(corpId);
  const ctxRes = assertOk(await window.ww!.getContext());
  const entry = ctxRes.entry;
  if (entry === 'group_chat_tools') {
    const chatRes = assertOk(await window.ww!.getCurExternalChat());
    return { chatId: chatRes.chatId ?? chatRes.chat_id, entry };
  }
  if (entry === 'single_chat_tools' || entry === 'contact_profile') {
    const contactRes = assertOk(await window.ww!.getCurExternalContact());
    return { entry, externalUserId: contactRes.userId };
  }
  return { entry };
}

/** 唤起企微外部联系人选人列表，返回员工选中的 external_userid（取首个） */
export async function wecomSelectExternalContact(): Promise<null | string> {
  const res = assertOk(
    await window.ww!.selectExternalContact({ filterType: 0 }),
  );
  return res.userIds?.[0] ?? null;
}

/**
 * 发送消息到当前会话（官方文档 path/100749）。
 * params 按官方结构传入：{ msgtype: 'text', text: { content } }；
 * { msgtype: 'image', image: { mediaid } }（video/file 同理，mediaid
 * 须来自企微素材管理接口，不支持公众平台 mediaId）。
 */
export async function wecomSendChatMessage(
  params: Record<string, any>,
): Promise<void> {
  const res = assertOk(await window.ww!.sendChatMessage(params));
  // 兼容部分版本 resolve 但 errMsg 标记失败的情况
  if (res.errMsg?.includes(':fail')) {
    throw new Error(res.errMsg);
  }
}
