import { requestClient } from '#/api/request';

export namespace CorpTagApi {
  /** 企微客户标签（字段与后端 WxCorpTag 实体一致） */
  export interface WxCorpTag {
    corpId?: string;
    createTime?: string;
    /** 标签组id（企微侧标识） */
    groupId?: string;
    id: number | string;
    /** 标签次序值，order 值大的排序靠前 */
    order?: number;
    /** 标签id（企微侧标识） */
    tagId?: string;
    /** 标签名称 */
    tagName?: string;
    [key: string]: any;
  }

  /** 企微客户标签组（字段与后端 WxCorpTagGroup 实体一致） */
  export interface WxCorpTagGroup {
    corpId?: string;
    createTime?: string;
    /** 标签组id（企微侧标识） */
    groupId?: string;
    /** 标签组名称 */
    groupName?: string;
    id: number | string;
    /** 标签组次序值，order 值大的排序靠前 */
    order?: number;
    /** 组下标签列表（groupList 接口已按 order 排序填充） */
    tagList?: WxCorpTag[];
    [key: string]: any;
  }

  /** 标签组列表查询参数（corpId 精确 / groupName 模糊，仅非空字段生效） */
  export interface GroupListParams {
    corpId?: string;
    groupName?: string;
  }
}

/**
 * 标签组列表（含组下标签，后端 WxCorpTagController /scrm/tag/groupList）。
 * 侧边栏打标签的标签池数据源
 */
export function getTagGroupList(params?: CorpTagApi.GroupListParams) {
  return requestClient.get<CorpTagApi.WxCorpTagGroup[]>('/scrm/tag/groupList', {
    params,
  });
}
