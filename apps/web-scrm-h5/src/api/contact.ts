import { requestClient } from '#/api/request';

export namespace ContactApi {
  /** 企微成员（字段与后端 WxUser 实体一致） */
  export interface WxUser {
    /** 头像 */
    avatar?: string;
    corpId?: string;
    createTime?: string;
    /** 所属部门ID列表（JSON 数组） */
    departIds?: number[];
    email?: string;
    /** 性别：0=未定义, 1=男, 2=女 */
    gender?: number;
    id: number | string;
    /** 主部门ID */
    mainDepartment?: number;
    mobile?: string;
    name?: string;
    position?: string;
    /** 激活状态: 1=已激活, 2=已禁用, 4=未激活, 5=退出企业 */
    status?: number;
    /** 企微账号ID */
    userId?: string;
    [key: string]: any;
  }

  /** 成员列表查询参数（corpId/status 精确、name 模糊、deptId 部门命中） */
  export interface ListParams {
    corpId?: string;
    /** 部门ID：成员 departIds 命中即返回 */
    deptId?: number;
    /** 姓名（模糊匹配） */
    name?: string;
    /** 激活状态：1=已激活, 2=已禁用, 4=未激活, 5=退出企业 */
    status?: number;
  }
}

/**
 * 成员列表（不分页，后端 /scrm/contact/list，过滤条件同分页接口）
 */
export function getContactList(params?: ContactApi.ListParams) {
  return requestClient.get<ContactApi.WxUser[]>('/scrm/contact/list', {
    params,
  });
}
