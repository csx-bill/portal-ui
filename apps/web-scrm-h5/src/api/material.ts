import { requestClient } from '#/api/request';

export namespace MaterialApi {
  /** 系统文件（字段与后端 SysFile 实体一致） */
  export interface SysFile {
    /** 访问地址 */
    url?: string;
    /** 文件名 */
    fileName?: string;
    /** 原始文件名 */
    original?: string;
    /** 类型（MIME，如 image/png、video/mp4） */
    type?: string;
    /** 大小（字节） */
    fileSize?: null | number;
    /** 所属分组ID */
    groupId?: null | number;
    id: number | string;
    [key: string]: any;
  }

  /** 分组树节点 */
  export interface FileGroupNode {
    children?: FileGroupNode[];
    id: number | string;
    name?: string;
    [key: string]: any;
  }

  export interface PageParams {
    current?: number;
    /** 分组ID */
    groupId?: null | number;
    /** 文件名（模糊） */
    fileName?: string;
    size?: number;
    /** 类型分类：file | image | video */
    typeCategory?: 'file' | 'image' | 'video';
  }

  export interface PageResult<T> {
    current: number;
    pages: number;
    records: T[];
    total: number;
  }
}

/**
 * 系统文件分页（后端 SysFileController /system/file/page，
 * 支持分组/类型分类/文件名过滤；与文件管理页同源接口，素材全端共享）
 */
export function getSysFilePage(params: MaterialApi.PageParams) {
  return requestClient.get<MaterialApi.PageResult<MaterialApi.SysFile>>(
    '/system/file/page',
    { params },
  );
}

/**
 * 文件分组树（后端 SysFileGroupController /system/file/group/tree）
 */
export function getSysFileGroupTree() {
  return requestClient.get<MaterialApi.FileGroupNode[]>(
    '/system/file/group/tree',
  );
}
