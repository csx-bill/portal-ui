<script lang="ts" setup>
import type { ScriptApi } from '#/api';

import { computed, defineAsyncComponent, ref } from 'vue';

import { useVbenDrawer, useVbenModal } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';

import { Button, Input, message, Select, TextArea } from 'antdv-next';

import { createScript, getScriptGroupList, updateScript } from '#/api';
import { WECOM_MEDIA_LIMITS } from '#/constants/media-limits';
import { $t } from '#/locales';

/**
 * 话术 新建/编辑抽屉（后端 POST/PUT /scrm/script，content 多段整体覆盖）。
 * 多段混合内容编辑器：文本/图片/视频/链接/小程序，图片与视频通过
 * system-common 素材选择弹窗（MediaPickerModal 单选）选取已上传文件，
 * 保存后 H5 端只读展示并支持一键复制文本。
 */
const emits = defineEmits(['success']);

/** 素材选择弹窗（system-common 联邦组件） */
const MediaPickerModalComp = defineAsyncComponent(() =>
  import('system_common/components').then((m) => m.MediaPickerModal),
);

const [MediaPickerModalView, mediaPickerModalApi] = useVbenModal({
  connectedComponent: MediaPickerModalComp,
  destroyOnClose: true,
});

type MediaType = 'image' | 'video';

const corpId = ref<string>();
const isEdit = ref(false);
const editingRow = ref<ScriptApi.WxScript>();

const groupOptions = ref<{ label: string; value: string }[]>([]);

const formTitle = ref('');
const formGroupId = ref<string>();
const formSort = ref<null | number>();
const contentItems = ref<ScriptApi.ScriptContentItem[]>([]);

/** 待选取素材的内容项下标（弹窗确认后回填到该段） */
const pickerTargetIndex = ref<number>();

/** 内容项类型标签 */
function typeLabel(msgType?: string) {
  switch (msgType) {
    case 'image': {
      return $t('script.typeImage');
    }
    case 'link': {
      return $t('script.typeLink');
    }
    case 'miniprogram': {
      return $t('script.typeMiniprogram');
    }
    case 'text': {
      return $t('script.typeText');
    }
    case 'video': {
      return $t('script.typeVideo');
    }
    default: {
      return msgType ?? '';
    }
  }
}

function typeColor(msgType?: string) {
  switch (msgType) {
    case 'image': {
      return 'success';
    }
    case 'link': {
      return 'processing';
    }
    case 'miniprogram': {
      return 'purple';
    }
    case 'text': {
      return 'default';
    }
    case 'video': {
      return 'warning';
    }
    default: {
      return 'default';
    }
  }
}

function addItem(msgType: string) {
  const item: ScriptApi.ScriptContentItem = { msgType };
  contentItems.value.push(item);
}

function removeItem(index: number) {
  contentItems.value.splice(index, 1);
}

function moveItem(index: number, offset: -1 | 1) {
  const target = index + offset;
  if (target < 0 || target >= contentItems.value.length) return;
  const list = [...contentItems.value];
  const [item] = list.splice(index, 1);
  if (!item) return;
  list.splice(target, 0, item);
  contentItems.value = list;
}

/** 打开素材选择弹窗（单选，回填到目标内容项） */
function onOpenMediaPicker(index: number, type: MediaType) {
  pickerTargetIndex.value = index;
  mediaPickerModalApi
    .setData({ accept: type, mediaLimits: WECOM_MEDIA_LIMITS, multiple: false })
    .open();
}

/** 素材确认：回填 url/filename 到目标内容项 */
function onMediaSelect(
  files:
    | Array<{ fileName: string; url: string }>
    | { fileName: string; url: string },
) {
  const index = pickerTargetIndex.value;
  if (index === undefined || index < 0) return;
  const file = Array.isArray(files) ? files[0] : files;
  const item = contentItems.value[index];
  if (!item || !file) return;
  item.filename = file.fileName;
  item.url = file.url;
}

async function loadGroupOptions() {
  if (!corpId.value) return;
  const groups = await getScriptGroupList(corpId.value);
  groupOptions.value = groups.map((g) => ({
    label: g.groupName,
    value: g.id,
  }));
}

const [Drawer, drawerApi] = useVbenDrawer({
  async onConfirm() {
    const title = formTitle.value.trim();
    if (!title) {
      message.warning($t('script.titleRequired'));
      return;
    }
    if (!formGroupId.value) {
      message.warning($t('script.groupRequired'));
      return;
    }
    const content = contentItems.value;
    if (content.length === 0) {
      message.warning($t('script.contentRequired'));
      return;
    }
    // 基础完整性：文本段需有内容，媒体段需有资源地址，链接段需有跳转 URL
    const badText = content.some(
      (item) => item.msgType === 'text' && !item.textContent?.trim(),
    );
    if (badText) {
      message.warning($t('script.textRequired'));
      return;
    }
    const badMedia = content.some(
      (item) =>
        (item.msgType === 'image' || item.msgType === 'video') && !item.url,
    );
    if (badMedia) {
      message.warning($t('script.mediaUrlRequired'));
      return;
    }
    const badLink = content.some(
      (item) => item.msgType === 'link' && !item.linkUrl,
    );
    if (badLink) {
      message.warning($t('script.linkUrlRequired'));
      return;
    }
    drawerApi.lock();
    try {
      const params = {
        content,
        corpId: corpId.value ?? '',
        groupId: formGroupId.value ?? '',
        sort: formSort.value,
        title,
      };
      if (isEdit.value && editingRow.value) {
        await updateScript({ ...params, id: editingRow.value.id });
        message.success($t('script.updateSuccess'));
      } else {
        await createScript(params);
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
      | {
          corpId?: string;
          groupId?: string;
          groupName?: string;
          row?: ScriptApi.WxScript;
        };
    corpId.value = data?.corpId;
    isEdit.value = !!data?.row;
    editingRow.value = data?.row;
    formTitle.value = data?.row?.title ?? '';
    // 新建时预选左侧当前分组
    formGroupId.value = data?.row?.groupId ?? data?.groupId;
    formSort.value = data?.row?.sort ?? undefined;
    contentItems.value = (data?.row?.content ?? []).map((item) => ({
      ...item,
    }));
    loadGroupOptions();
  },
});

const getDrawerTitle = computed(() =>
  isEdit.value ? $t('script.editTitle') : $t('script.create'),
);
</script>

<template>
  <Drawer class="w-full max-w-150" :title="getDrawerTitle">
    <div class="mx-2 flex flex-col gap-4">
      <!-- 标题 -->
      <div class="flex items-center gap-3">
        <span class="w-20 shrink-0 text-sm text-muted-foreground">
          <span class="text-red-500">*</span>
          {{ $t('script.titleColumn') }}
        </span>
        <Input
          v-model:value="formTitle"
          allow-clear
          class="flex-1"
          :maxlength="100"
          :placeholder="$t('script.titlePlaceholder')"
          show-count
        />
      </div>
      <!-- 分组 -->
      <div class="flex items-center gap-3">
        <span class="w-20 shrink-0 text-sm text-muted-foreground">
          <span class="text-red-500">*</span>
          {{ $t('script.groupColumn') }}
        </span>
        <Select
          v-model:value="formGroupId"
          class="flex-1"
          :options="groupOptions"
          :placeholder="$t('script.groupPlaceholder')"
          show-search
          option-filter-prop="label"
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

      <!-- 多段内容编辑器 -->
      <div class="flex items-start gap-3">
        <span class="w-20 shrink-0 pt-1 text-sm text-muted-foreground">
          <span class="text-red-500">*</span>
          {{ $t('script.content') }}
        </span>
        <div class="flex min-w-0 flex-1 flex-col gap-2">
          <div
            v-for="(item, index) in contentItems"
            :key="index"
            class="rounded-md border p-2.5"
          >
            <!-- 段头：类型 + 上移/下移/删除 -->
            <div class="mb-2 flex items-center gap-2">
              <Tag :color="typeColor(item.msgType)">
                {{ typeLabel(item.msgType) }}
              </Tag>
              <span
                class="min-w-0 flex-1 truncate text-xs text-muted-foreground"
              >
                {{
                  item.msgType === 'text'
                    ? item.textContent || $t('script.textEmpty')
                    : item.filename || item.url || $t('script.mediaEmpty')
                }}
              </span>
              <Button
                :disabled="index === 0"
                size="small"
                type="text"
                @click="moveItem(index, -1)"
              >
                <IconifyIcon class="size-4" icon="lucide:arrow-up" />
              </Button>
              <Button
                :disabled="index === contentItems.length - 1"
                size="small"
                type="text"
                @click="moveItem(index, 1)"
              >
                <IconifyIcon class="size-4" icon="lucide:arrow-down" />
              </Button>
              <Button
                danger
                size="small"
                type="text"
                @click="removeItem(index)"
              >
                <IconifyIcon class="size-4" icon="lucide:trash-2" />
              </Button>
            </div>

            <!-- 文本段 -->
            <TextArea
              v-if="item.msgType === 'text'"
              v-model:value="item.textContent"
              :maxlength="2000"
              :placeholder="$t('script.textContentPlaceholder')"
              :rows="3"
              show-count
            />
            <!-- 图片/视频段 -->
            <div
              v-else-if="item.msgType === 'image' || item.msgType === 'video'"
              class="flex items-center gap-2"
            >
              <img
                v-if="item.msgType === 'image' && item.url"
                :src="item.url"
                class="size-14 rounded border object-cover"
                alt=""
              />
              <video
                v-else-if="item.msgType === 'video' && item.url"
                :src="item.url"
                class="h-14 w-24 rounded border object-cover"
                muted
              ></video>
              <div
                class="min-w-0 flex-1 truncate text-xs text-muted-foreground"
              >
                {{ item.filename || item.url || $t('script.mediaEmpty') }}
              </div>
              <Button
                size="small"
                @click="
                  onOpenMediaPicker(
                    index,
                    item.msgType === 'video' ? 'video' : 'image',
                  )
                "
              >
                {{
                  item.url
                    ? $t('script.reselectMedia')
                    : $t('script.selectMedia')
                }}
              </Button>
            </div>
            <!-- 链接段 -->
            <div
              v-else-if="item.msgType === 'link'"
              class="flex flex-col gap-2"
            >
              <Input
                v-model:value="item.linkTitle"
                :maxlength="60"
                :placeholder="$t('script.linkTitlePlaceholder')"
              />
              <Input
                v-model:value="item.linkDesc"
                :maxlength="100"
                :placeholder="$t('script.linkDescPlaceholder')"
              />
              <Input
                v-model:value="item.linkUrl"
                allow-clear
                placeholder="https://..."
              />
            </div>
            <!-- 小程序段 -->
            <div
              v-else-if="item.msgType === 'miniprogram'"
              class="flex flex-col gap-2"
            >
              <Input
                v-model:value="item.mpTitle"
                :maxlength="64"
                :placeholder="$t('script.mpTitlePlaceholder')"
              />
              <Input
                v-model:value="item.mpAppid"
                :placeholder="$t('script.mpAppidPlaceholder')"
              />
              <Input
                v-model:value="item.mpPage"
                allow-clear
                :placeholder="$t('script.mpPagePlaceholder')"
              />
            </div>
          </div>

          <!-- 追加内容段 -->
          <div class="flex flex-wrap items-center gap-2">
            <Button size="small" @click="addItem('text')">
              <IconifyIcon class="mr-1 size-3.5" icon="lucide:type" />
              {{ $t('script.typeText') }}
            </Button>
            <Button size="small" @click="addItem('image')">
              <IconifyIcon class="mr-1 size-3.5" icon="lucide:image" />
              {{ $t('script.typeImage') }}
            </Button>
            <Button size="small" @click="addItem('video')">
              <IconifyIcon class="mr-1 size-3.5" icon="lucide:film" />
              {{ $t('script.typeVideo') }}
            </Button>
            <Button size="small" @click="addItem('link')">
              <IconifyIcon class="mr-1 size-3.5" icon="lucide:link" />
              {{ $t('script.typeLink') }}
            </Button>
            <Button size="small" @click="addItem('miniprogram')">
              <IconifyIcon class="mr-1 size-3.5" icon="lucide:blocks" />
              {{ $t('script.typeMiniprogram') }}
            </Button>
          </div>
          <div class="text-xs text-muted-foreground">
            {{ $t('script.contentHint') }}
          </div>
        </div>
      </div>
    </div>

    <!-- 素材选择弹窗（单选模式回传单个文件） -->
    <MediaPickerModalView
      @select="
        (
          files:
            | Array<{ fileName: string; url: string }>
            | { fileName: string; url: string },
        ) => onMediaSelect(files)
      "
    />
  </Drawer>
</template>
