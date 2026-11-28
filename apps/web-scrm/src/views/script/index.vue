<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { ScriptApi } from '#/api';

import { computed, ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';

import {
  Button,
  Dropdown,
  Empty,
  Input,
  Menu,
  MenuItem,
  message,
  Modal,
  Select,
  Tag,
} from 'antdv-next';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  deleteScript,
  deleteScriptGroup,
  getCorpList,
  getScriptGroupList,
  getScriptPage,
} from '#/api';
import { $t } from '#/locales';

import { useColumns, useGridFormSchema } from './data';
import EditForm from './modules/edit-form.vue';
import GroupForm from './modules/group-form.vue';

/**
 * 话术库管理页面（后端 WxScriptController /scrm/script/*）。
 *
 * 通讯录式主从布局：顶部左侧面板为分组列表（按 corpId 过滤，含组下话术
 * 数量，支持新建/编辑/删除分组），右侧为话术表格（后端分页，关键词同时
 * 匹配标题与文本内容）；话术的新建/编辑在抽屉内多段混合内容编辑
 * （文本/图片/视频/链接，图片视频走素材选择弹窗），保存成功后刷新。
 * H5 端（web-scrm-h5）只读消费同组接口。
 */

// ==================== 左侧：话术分组 ====================
const groupList = ref<ScriptApi.WxScriptGroup[]>([]);
const groupLoading = ref(false);
const groupKeyword = ref('');
/** undefined = 全部分组 */
const selectedGroupId = ref<string>();

const corpOptions = ref<{ label: string; value: string }[]>([]);
const corpFilter = ref<string>();

async function loadCorpOptions() {
  const corps = await getCorpList();
  // 仅已授权企业有话术数据
  corpOptions.value = corps
    .filter((corp) => corp.authStatus === 1)
    .map((corp) => ({
      label: corp.corpName || corp.corpId,
      value: corp.corpId,
    }));
}

function onCorpChange() {
  // 切换企业：分组归属随之变化，清空已选
  selectedGroupId.value = undefined;
  loadGroups();
}

const filteredGroups = computed(() => {
  const kw = groupKeyword.value.trim().toLowerCase();
  if (!kw) return groupList.value;
  return groupList.value.filter((g) => g.groupName?.toLowerCase().includes(kw));
});

async function loadGroups() {
  if (!corpFilter.value) {
    groupList.value = [];
    return;
  }
  groupLoading.value = true;
  try {
    groupList.value = (await getScriptGroupList(corpFilter.value)) ?? [];
    // 保留原选中组；已被删除则清空并刷新右侧
    const keepSelected =
      selectedGroupId.value &&
      groupList.value.some((g) => g.id === selectedGroupId.value);
    if (!keepSelected) selectedGroupId.value = undefined;
    gridApi.query();
  } finally {
    groupLoading.value = false;
  }
}

function onSelectGroup(group?: ScriptApi.WxScriptGroup) {
  // 点击已选中的"全部分组"时取消筛选
  selectedGroupId.value = group ? group.id : undefined;
  gridApi.query();
}

// ==================== 分组 新增/编辑/删除 ====================
const [GroupFormDrawer, groupFormDrawerApi] = useVbenDrawer({
  connectedComponent: GroupForm,
  destroyOnClose: true,
});

function onCreateGroup() {
  groupFormDrawerApi.setData({ corpId: corpFilter.value }).open();
}

function onEditGroup(group: ScriptApi.WxScriptGroup) {
  groupFormDrawerApi.setData({ group, corpId: corpFilter.value }).open();
}

function onDeleteGroup(group: ScriptApi.WxScriptGroup) {
  Modal.confirm({
    content: $t('script.deleteGroupConfirm', [group.groupName]),
    onOk: async () => {
      await deleteScriptGroup(corpFilter.value ?? '', group.id);
      message.success($t('script.deleteSuccess'));
      loadGroups();
    },
    title: $t('script.delete'),
  });
}

// ==================== 右侧：话术表格 ====================
const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    schema: useGridFormSchema(),
    submitOnChange: true,
  },
  gridOptions: {
    columns: useColumns(),
    height: 'auto',
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          return await getScriptPage({
            corpId: corpFilter.value || '',
            current: page.currentPage,
            groupId: selectedGroupId.value,
            keyword: formValues?.keyword,
            size: page.pageSize,
          });
        },
      },
      // 后端接口返回 IPage 结构，行数据在 records 字段
      response: {
        result: 'records',
        total: 'total',
      },
    },
    rowConfig: {
      keyField: 'id',
    },
    toolbarConfig: {
      custom: true,
      export: false,
      refresh: true,
      search: true,
      zoom: true,
    },
  } as VxeTableGridOptions<ScriptApi.WxScript>,
});

// ==================== 话术 新增/编辑/删除 ====================
const [EditFormDrawer, editFormDrawerApi] = useVbenDrawer({
  connectedComponent: EditForm,
  destroyOnClose: true,
});

function onCreate() {
  editFormDrawerApi
    .setData({
      corpId: corpFilter.value,
      groupId: selectedGroupId.value,
      groupName: groupList.value.find((g) => g.id === selectedGroupId.value)
        ?.groupName,
    })
    .open();
}

function onEdit(row: ScriptApi.WxScript) {
  editFormDrawerApi.setData({ corpId: corpFilter.value, row }).open();
}

function onSaved() {
  // 保存/删除后分组数量可能变化
  loadGroups();
  gridApi.query();
}

function onDelete(row: ScriptApi.WxScript) {
  Modal.confirm({
    content: $t('script.deleteRowConfirm', [row.title]),
    onOk: async () => {
      await deleteScript(corpFilter.value ?? '', row.id);
      message.success($t('script.deleteSuccess'));
      onSaved();
    },
    title: $t('script.delete'),
  });
}

/** 列表内容预览：首个文本段，无文本段时按类型占位 */
function previewText(row: ScriptApi.WxScript) {
  const text = row.content?.find(
    (item) => item.msgType === 'text' && item.textContent,
  )?.textContent;
  if (text) return text;
  const first = row.content?.[0];
  if (!first) return $t('script.previewEmpty');
  if (first.msgType === 'image') return $t('script.previewImage');
  if (first.msgType === 'video') return $t('script.previewVideo');
  if (first.msgType === 'link')
    return `[${$t('script.previewLink')}] ${first.linkTitle ?? ''}`;
  return '';
}

/** 初始化：先加载企业并默认选中第一个授权企业，再加载分组 */
async function init() {
  await loadCorpOptions();
  const firstCorp = corpOptions.value[0];
  if (!corpFilter.value && firstCorp) {
    corpFilter.value = firstCorp.value;
  }
  await loadGroups();
}
init();
</script>

<template>
  <Page auto-content-height>
    <GroupFormDrawer @success="loadGroups" />
    <EditFormDrawer @success="onSaved" />
    <!-- 布局对齐统一规范:左侧面板卡片 + 右侧列表 -->
    <div class="flex h-full min-h-0 gap-2">
      <!-- 左侧:话术分组列表 -->
      <div
        class="flex w-60 shrink-0 flex-col gap-2 rounded-md border bg-card p-2"
      >
        <Select
          v-model:value="corpFilter"
          :options="corpOptions"
          :placeholder="$t('script.corpPlaceholder')"
          show-search
          option-filter-prop="label"
          @change="onCorpChange"
        />
        <Input
          v-model:value="groupKeyword"
          allow-clear
          :placeholder="$t('script.groupSearch')"
        />
        <Button
          v-access:code="'scriptGroup:add'"
          :disabled="!corpFilter"
          size="small"
          type="primary"
          @click="onCreateGroup"
        >
          {{ $t('script.createGroup') }}
        </Button>
        <!-- 工具区与列表之间的分割线:-mx-2 抵消 p-2,通到面板两缘 -->
        <div class="-mx-2 border-b border-border"></div>
        <div class="min-h-0 flex-1 overflow-auto">
          <div v-if="groupLoading" class="p-4 text-center text-sm opacity-60">
            loading...
          </div>
          <Empty
            v-else-if="filteredGroups.length === 0"
            class="mt-8"
            :image="Empty.PRESENTED_IMAGE_SIMPLE"
          />
          <template v-else>
            <!-- 全部分组 -->
            <div
              class="group/row flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
              :style="
                selectedGroupId === undefined
                  ? { backgroundColor: 'hsl(var(--accent))' }
                  : undefined
              "
              @click="onSelectGroup(undefined)"
            >
              <span class="min-w-0 flex-1 truncate font-medium">
                {{ $t('script.allGroups') }}
              </span>
            </div>
            <div
              v-for="group in filteredGroups"
              :key="group.id"
              class="group/row flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
              :style="
                group.id === selectedGroupId
                  ? { backgroundColor: 'hsl(var(--accent))' }
                  : undefined
              "
              @click="onSelectGroup(group)"
            >
              <span class="min-w-0 flex-1 truncate font-medium">
                {{ group.groupName }}
              </span>
              <span class="shrink-0 text-xs text-primary">
                {{ group.scriptCount ?? 0 }}
              </span>
              <Dropdown
                v-access:code="['scriptGroup:update', 'scriptGroup:delete']"
                :trigger="['click']"
              >
                <IconifyIcon
                  class="size-4 shrink-0 opacity-0 group-hover/row:opacity-100"
                  icon="lucide:more-horizontal"
                  @click.stop
                />
                <template #popupRender>
                  <Menu>
                    <MenuItem
                      v-access:code="'scriptGroup:update'"
                      @click="onEditGroup(group)"
                    >
                      {{ $t('script.edit') }}
                    </MenuItem>
                    <MenuItem
                      v-access:code="'scriptGroup:delete'"
                      danger
                      @click="onDeleteGroup(group)"
                    >
                      {{ $t('script.delete') }}
                    </MenuItem>
                  </Menu>
                </template>
              </Dropdown>
            </div>
          </template>
        </div>
      </div>

      <!-- 右侧:话术表格 -->
      <div class="h-full min-w-0 flex-1">
        <Grid>
          <template #toolbar-tools>
            <div class="mr-1 flex items-center gap-2">
              <Button
                v-access:code="'script:add'"
                :disabled="!corpFilter"
                type="primary"
                @click="onCreate"
              >
                {{ $t('script.create') }}
              </Button>
            </div>
          </template>
          <template #preview="{ row }">
            <div class="flex items-center gap-1.5">
              <span class="line-clamp-2 text-xs" :title="previewText(row)">
                {{ previewText(row) }}
              </span>
              <Tag class="shrink-0">
                {{ row.content?.length ?? 0 }} {{ $t('script.segmentUnit') }}
              </Tag>
            </div>
          </template>
          <template #operation="{ row }">
            <Button
              v-access:code="'script:update'"
              size="small"
              type="link"
              @click="onEdit(row)"
            >
              {{ $t('script.edit') }}
            </Button>
            <Button
              v-access:code="'script:delete'"
              danger
              size="small"
              type="link"
              @click="onDelete(row)"
            >
              {{ $t('script.delete') }}
            </Button>
          </template>
        </Grid>
      </div>
    </div>
  </Page>
</template>
