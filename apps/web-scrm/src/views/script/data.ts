import type { VbenFormSchema } from '#/adapter/form';
import type { VxeTableGridColumns } from '#/adapter/vxe-table';
import type { ScriptApi } from '#/api';

import { $t } from '#/locales';

/**
 * 表格上方搜索表单（后端 keyword 同时模糊匹配标题与内容 JSON 中的文本段；
 * 企业/分组筛选来自页面左侧面板，此处仅保留关键词）
 */
export function useGridFormSchema(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      componentProps: {
        allowClear: true,
        placeholder: $t('script.searchPlaceholder'),
      },
      fieldName: 'keyword',
      label: $t('script.keyword'),
    },
  ];
}

/** 话术表格列。内容预览 / 操作列使用插槽渲染 */
export function useColumns(): VxeTableGridColumns<ScriptApi.WxScript> {
  return [
    { align: 'center', title: $t('script.seq'), type: 'seq', width: 55 },
    {
      field: 'title',
      minWidth: 160,
      showOverflow: true,
      title: $t('script.titleColumn'),
    },
    {
      field: 'groupName',
      showOverflow: true,
      title: $t('script.groupColumn'),
      width: 110,
    },
    {
      field: 'content',
      minWidth: 260,
      showOverflow: false,
      slots: { default: 'preview' },
      title: $t('script.previewColumn'),
    },
    {
      field: 'createTime',
      title: $t('script.createTimeColumn'),
      width: 160,
    },
    {
      field: 'operation',
      slots: { default: 'operation' },
      title: $t('script.operationColumn'),
      width: 120,
    },
  ];
}
