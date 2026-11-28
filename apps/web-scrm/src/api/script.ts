import { requestClient } from '#/api/request';

export namespace ScriptApi {
  /** 话术内容项（字段与后端 ScriptContentItem / 欢迎语、群发内容项同构） */
  export interface ScriptContentItem {
    /** 链接描述（link 使用） */
    linkDesc?: string;
    /** 链接标题（link 使用） */
    linkTitle?: string;
    /** 链接跳转URL（link 使用） */
    linkUrl?: string;
    /** 消息类型：text-文本，image-图片，video-视频，link-链接 */
    msgType: string;
    /** 小程序appid */
    mpAppid?: string;
    /** 小程序页面路径 */
    mpPage?: string;
    /** 小程序标题 */
    mpTitle?: string;
    /** 文本内容（msgType = text） */
    textContent?: string;
    /** 资源地址（image/video） */
    url?: string;
    /** 文件名 */
    filename?: string;
    [key: string]: any;
  }

  /** 话术分组（含话术数量） */
  export interface WxScriptGroup {
    /** 分组ID（雪花 id，后端序列化为字符串） */
    id: string;
    groupName: string;
    /** 排序值 */
    sort?: null | number;
    /** 组内话术数量（后端 Long 序列化为字符串） */
    scriptCount?: null | number | string;
  }

  /** 话术条目 */
  export interface WxScript {
    content?: ScriptContentItem[];
    createTime?: string;
    /** 分组ID */
    groupId: string;
    /** 分组名称 */
    groupName?: null | string;
    id: string;
    sort?: null | number;
    title: string;
  }

  /** 分页响应（MyBatis-Plus IPage） */
  export interface PageResult<T> {
    current: number;
    pages: number;
    records: T[];
    total: number;
  }

  /** 分页查询参数 */
  export interface PageParams {
    corpId: string;
    current: number;
    /** 关键词（匹配标题/文本内容） */
    keyword?: string;
    /** 分组ID（不传查全部） */
    groupId?: string;
    size: number;
  }
}

/**
 * 话术分组列表（/scrm/script/group/list，按 sort 升序，附每组话术数量）
 */
export function getScriptGroupList(corpId: string) {
  return requestClient.get<ScriptApi.WxScriptGroup[]>(
    '/scrm/script/group/list',
    {
      params: { corpId },
    },
  );
}

/**
 * 话术分页（groupId/keyword 可选过滤）
 */
export function getScriptPage(params: ScriptApi.PageParams) {
  return requestClient.get<ScriptApi.PageResult<ScriptApi.WxScript>>(
    '/scrm/script/page',
    { params },
  );
}

/**
 * 话术详情（content 已反序列化为多段内容）
 */
export function getScriptDetail(corpId: string, id: string) {
  return requestClient.get<ScriptApi.WxScript>(`/scrm/script/${id}`, {
    params: { corpId },
  });
}

/** 分组保存参数（后端 WxScriptGroupSaveReq，id 为空新建、非空修改） */
export interface ScriptGroupSaveParams {
  corpId: string;
  id?: string;
  groupName: string;
  sort?: null | number;
}

/** 新建话术分组（scriptGroup:add） */
export function createScriptGroup(params: ScriptGroupSaveParams) {
  return requestClient.post<string>('/scrm/script/group', params);
}

/** 修改话术分组（scriptGroup:update） */
export function updateScriptGroup(params: ScriptGroupSaveParams) {
  return requestClient.put<boolean>('/scrm/script/group', params);
}

/** 删除话术分组（组内仍有话术后端拒绝；scriptGroup:delete） */
export function deleteScriptGroup(corpId: string, id: string) {
  return requestClient.delete<boolean>(`/scrm/script/group/${id}`, {
    params: { corpId },
  });
}

/** 话术保存参数（后端 WxScriptSaveReq，id 为空新建、非空修改） */
export interface ScriptSaveParams {
  content: ScriptApi.ScriptContentItem[];
  corpId: string;
  groupId: string;
  id?: string;
  sort?: null | number;
  title: string;
}

/** 新建话术（script:add） */
export function createScript(params: ScriptSaveParams) {
  return requestClient.post<string>('/scrm/script', params);
}

/** 修改话术（content 多段整体覆盖；script:update） */
export function updateScript(params: ScriptSaveParams) {
  return requestClient.put<boolean>('/scrm/script', params);
}

/** 删除话术（script:delete） */
export function deleteScript(corpId: string, id: string) {
  return requestClient.delete<boolean>(`/scrm/script/${id}`, {
    params: { corpId },
  });
}
