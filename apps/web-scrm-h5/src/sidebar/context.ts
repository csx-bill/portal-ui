import type { CustomerApi } from '#/api';

import { reactive } from 'vue';

import { useAccessStore } from '@vben/stores';

import { initWecomContext } from './wecom';

/**
 * 企微聊天侧边栏 会话上下文。
 *
 * 真实部署形态：本 H5 配置为企微「客户联系-聊天侧边栏」应用页面，
 * 在企微内置 webview 中打开；通过企微 js-sdk 取会话上下文：
 *   wx.config/agentConfig → wx.invoke('getContext', {}, cb) 得 entry
 *   → entry=group_chat_tools 时 getCurExternalChat 取 chatId
 *   → 其余入口 getCurExternalContact 取 external_userid
 *
 * 当前为开发/模拟形态：不加载企微 js-sdk 脚本（外网脚本加载失败会阻塞页面），
 * 上下文一律从 URL query 读取：
 *   /sidebar?corpId=xx&externalUserId=xx        单聊/客户详情入口
 *   /sidebar?corpId=xx&chatId=xx&entry=group_chat_tools  群聊入口
 *   /sidebar                                    工作台直开（无上下文 → 客户列表）
 *
 * 真实部署还需把登录改为企微 OAuth 免登（user-binding 表做成员映射）；
 * 现阶段在侧边栏 webview 内保持一次账号密码登录即可。
 */

export type SidebarEntry =
  | 'contact_profile'
  | 'group_chat_tools'
  | 'normal'
  | 'single_chat_tools';

export interface SidebarContextState {
  /** 企微入口类型 */
  entry: SidebarEntry;
  corpId?: string;
  /** 当前客户（画像页数据源；从客户列表选人或按 externalUserId 反查） */
  customer?: CustomerApi.WxCustomer | null;
  /** 外部联系人 userid（单聊/客户详情入口） */
  externalUserId?: string;
  /** 客户群 chatId（群聊入口） */
  chatId?: string;
}

const state = reactive<SidebarContextState>({ entry: 'normal' });

/** 是否运行在企微内置 webview（macOS/Windows/移动端企微 UA 均含 wxwork） */
export function inWecomEnv(): boolean {
  return /wxwork/i.test(navigator.userAgent);
}

const CONTEXT_STORAGE_KEY = 'sidebar-context';

/** 当前登录 token 的头部指纹（用于识别登录会话是否变化） */
function currentTokenHead(): string {
  const token = useAccessStore().accessToken;
  return token ? token.slice(0, 24) : '';
}

/**
 * 从路由 query 解析上下文（entry/corpId/externalUserId/chatId）。
 * 在侧边栏布局 setup 时调用一次。
 *
 * query 缺失的字段回退 sessionStorage 上次解析值——底部导航切换
 * （router.push 不带 query）和页面刷新后上下文不丢。
 */
export function applyContextFromQuery(query: Record<string, any>) {
  let cached: Partial<SidebarContextState & { tokenHead?: string }> = {};
  try {
    cached =
      JSON.parse(sessionStorage.getItem(CONTEXT_STORAGE_KEY) ?? 'null') ?? {};
  } catch {
    cached = {};
  }
  const pick = (value: any, cachedValue?: string) =>
    typeof value === 'string' && value ? value : cachedValue;

  // 上下文缓存绑定登录会话：重新登录/切换账号后，上次客户上下文作废，
  // 避免刚登录就"已选中"一个上次会话的客户
  const tokenHead = currentTokenHead();
  if (!tokenHead || cached.tokenHead !== tokenHead) {
    cached = {};
    sessionStorage.removeItem(CONTEXT_STORAGE_KEY);
  }

  state.entry = (pick(query.entry, cached.entry) ??
    'single_chat_tools') as SidebarEntry;

  // 工作台直开（显式 entry=normal）：无会话上下文，清缓存回到选人流程
  if (query.entry === 'normal') {
    state.corpId = pick(query.corpId, cached.corpId);
    state.externalUserId = undefined;
    state.chatId = undefined;
    state.customer = null;
    sessionStorage.removeItem(CONTEXT_STORAGE_KEY);
    return state;
  }

  state.corpId = pick(query.corpId, cached.corpId);
  state.externalUserId = pick(query.externalUserId, cached.externalUserId);
  state.chatId = pick(query.chatId, cached.chatId);

  sessionStorage.setItem(
    CONTEXT_STORAGE_KEY,
    JSON.stringify({
      entry: state.entry,
      corpId: state.corpId,
      externalUserId: state.externalUserId,
      chatId: state.chatId,
      tokenHead,
    }),
  );
  return state;
}

/**
 * 清空侧边栏上下文（退出登录时调用）。
 */
export function resetSidebarContext() {
  state.entry = 'normal';
  state.corpId = undefined;
  state.externalUserId = undefined;
  state.chatId = undefined;
  state.customer = null;
  sessionStorage.removeItem(CONTEXT_STORAGE_KEY);
}

/**
 * 客户列表选人（工作台入口）后写入上下文。
 */
export function setSelectedCustomer(customer: CustomerApi.WxCustomer) {
  state.customer = customer;
  state.externalUserId = customer.externalUserId;
  if (customer.corpId) state.corpId = customer.corpId;
}

/** 上下文持久化（导航切换/刷新保持） */
function saveContext() {
  sessionStorage.setItem(
    CONTEXT_STORAGE_KEY,
    JSON.stringify({
      entry: state.entry,
      corpId: state.corpId,
      externalUserId: state.externalUserId,
      chatId: state.chatId,
      tokenHead: currentTokenHead(),
    }),
  );
}

/** 企业维度兜底：取第一个已授权企业 */
export async function resolveCorpId(): Promise<string | undefined> {
  if (state.corpId) return state.corpId;
  const { getCorpList } = await import('#/api');
  const corps = await getCorpList();
  const corpId = corps.find((corp) => corp.authStatus === 1)?.corpId;
  if (corpId) state.corpId = corpId;
  return corpId;
}

/**
 * 按 external_userid 反查客户并写入上下文
 * （企微 selectExternalContact / getCurExternalContact 拿到 userid 后使用）。
 * 本地快照中找不到时仍写入 userid（画像页字段可为空）。
 */
export async function setExternalCustomerByUserId(
  userId: string,
): Promise<CustomerApi.WxCustomer | null> {
  const corpId = await resolveCorpId();
  if (!corpId) return null;
  const { getCustomerList } = await import('#/api');
  const list = (await getCustomerList({ corpId })) ?? [];
  const found = list.find((c) => c.externalUserId === userId) ?? null;
  state.externalUserId = userId;
  state.customer = found;
  return found;
}

/**
 * 企微 js-sdk 上下文真对接（在企微环境中由侧边栏布局调用）：
 * agentConfig → getContext 取入口 → 按入口回填客户/群上下文，
 * 单聊入口同时反查客户资料。失败静默降级（返回 false，走 URL 参数模拟）。
 */
export async function initWecomSdkContext(): Promise<boolean> {
  if (!inWecomEnv()) return false;
  try {
    const corpId = await resolveCorpId();
    if (!corpId) return false;
    const { entry, externalUserId, chatId } = await initWecomContext(corpId);
    state.entry = entry as SidebarEntry;
    state.externalUserId = externalUserId;
    state.chatId = chatId;
    if (externalUserId) await setExternalCustomerByUserId(externalUserId);
    saveContext();
    return true;
  } catch {
    // 签名/权限/网络异常时降级为 URL 参数模拟
    return false;
  }
}

export function useSidebarContext() {
  return state;
}
