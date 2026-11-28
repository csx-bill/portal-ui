import { requestClient } from '#/api/request';

export namespace GroupChatApi {
  /** 企微客户群记录（字段与后端 WxGroupChat 实体一致） */
  export interface WxGroupChat {
    /** 群管理员userid列表 */
    adminList?: string[];
    chatId?: string;
    /** 群名称 */
    chatName?: string;
    /** 群创建时间（企微群详情返回） */
    groupCreateTime?: string;
    corpId?: string;
    createTime?: string;
    id: number | string;
    /** 群成员总数 */
    memberNum?: number;
    /** 群成员版本号（update 回调 CurMemVer，事件一致性校验） */
    memberVersion?: number;
    /** 是否已解散: 0=否, 1=已解散 */
    dismissFlag?: number;
    /** 解散时间 */
    dismissTime?: string;
    /** 群公告 */
    notice?: string;
    /** 群主ID */
    owner?: string;
    /** 客户群跟进状态：0=跟进人正常, 1=跟进人离职, 2=离职继承中, 3=离职继承完成 */
    status?: number;
    [key: string]: any;
  }

  /** 群成员（字段与后端 WxGroupChatMember 实体一致） */
  export interface WxGroupChatMember {
    chatId?: string;
    corpId?: string;
    id: number | string;
    /** 入群方式：0=成员邀请, 3=扫描群二维码 */
    joinScene?: number;
    /** 入群时间 */
    joinTime?: string;
    /** 群昵称 */
    groupNickname?: string;
    /** 成员名称 */
    name?: string;
    type?: number;
    /** 企业成员userid / 外部联系人userid */
    userId?: string;
    [key: string]: any;
  }
}

/**
 * 群成员列表（后端 /scrm/groupchat/member/list，按入群时间升序）
 */
export function getGroupChatMemberList(chatId: string) {
  return requestClient.get<GroupChatApi.WxGroupChatMember[]>(
    '/scrm/groupchat/member/list',
    { params: { chatId } },
  );
}

/**
 * 客户所在客户群列表（按外部联系人 userid 反查，企微侧边栏画像页使用）
 */
export function getGroupChatListByCustomer(
  corpId: string,
  externalUserId: string,
) {
  return requestClient.get<GroupChatApi.WxGroupChat[]>(
    '/scrm/groupchat/list-by-customer',
    { params: { corpId, externalUserId } },
  );
}
