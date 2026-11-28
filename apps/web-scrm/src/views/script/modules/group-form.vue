<script lang="ts" setup>
import type { ScriptApi } from '#/api';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { Input, message } from 'antdv-next';

import { createScriptGroup, updateScriptGroup } from '#/api';
import { $t } from '#/locales';

/**
 * 话术分组 新建/编辑抽屉（后端 POST/PUT /scrm/script/group）。
 * 企业随左侧面板当前筛选固定；组内仍有话术时后端拒绝删除。
 */
const emits = defineEmits(['success']);

const corpId = ref<string>();
const isEdit = ref(false);
const editingGroup = ref<ScriptApi.WxScriptGroup>();

const formGroupName = ref('');
const formSort = ref<null | number>();

const [Drawer, drawerApi] = useVbenDrawer({
  async onConfirm() {
    const groupName = formGroupName.value.trim();
    if (!groupName) {
      message.warning($t('script.groupNameRequired'));
      return;
    }
    drawerApi.lock();
    try {
      if (isEdit.value && editingGroup.value) {
        await updateScriptGroup({
          corpId: corpId.value ?? '',
          groupName,
          id: editingGroup.value.id,
          sort: formSort.value,
        });
        message.success($t('script.updateSuccess'));
      } else {
        await createScriptGroup({
          corpId: corpId.value ?? '',
          groupName,
          sort: formSort.value,
        });
        message.success($t('script.createSuccess'));
      }
      emits('success');
      drawerApi.close();
    } finally {
      drawerApi.unlock();
    }
  },
  onOpenChange(isOpen) {
    if (!isOpen) return;
    const data = drawerApi.getData() as
      | undefined
      | { corpId?: string; group?: ScriptApi.WxScriptGroup };
    corpId.value = data?.corpId;
    isEdit.value = !!data?.group;
    editingGroup.value = data?.group;
    formGroupName.value = data?.group?.groupName ?? '';
    formSort.value = data?.group?.sort ?? undefined;
  },
});

const getDrawerTitle = computed(() =>
  isEdit.value ? $t('script.editGroupTitle') : $t('script.createGroupTitle'),
);
</script>

<template>
  <Drawer class="w-full max-w-100" :title="getDrawerTitle">
    <div class="mx-2 flex flex-col gap-4">
      <!-- 分组名称 -->
      <div class="flex items-center gap-3">
        <span class="w-20 shrink-0 text-sm text-muted-foreground">
          <span class="text-red-500">*</span>
          {{ $t('script.groupName') }}
        </span>
        <Input
          v-model:value="formGroupName"
          allow-clear
          class="flex-1"
          :maxlength="60"
          :placeholder="$t('script.groupNamePlaceholder')"
          show-count
        />
      </div>
      <!-- 排序值 -->
      <div class="flex items-center gap-3">
        <span class="w-20 shrink-0 text-sm text-muted-foreground">
          {{ $t('script.sort') }}
        </span>
        <Input
          v-model:value="formSort"
          allow-clear
          class="flex-1"
          :placeholder="$t('script.sortPlaceholder')"
          type="number"
        />
      </div>
    </div>
  </Drawer>
</template>
