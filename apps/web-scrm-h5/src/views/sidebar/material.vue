<script lang="ts" setup>
import type { CustomerApi, MaterialApi } from '#/api';

import { onMounted, ref } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Button, message } from 'antdv-next';

import { getSysFileGroupTree, getSysFilePage } from '#/api';
import { $t } from '#/locales';
import {
  inWecomEnv,
  setExternalCustomerByUserId,
  useSidebarContext,
} from '#/sidebar/context';
import { sendMediaToChat } from '#/sidebar/send';
import { wecomSelectExternalContact } from '#/sidebar/wecom';

import PickCustomerModal from './modules/pick-customer.vue';

/**
 * 侧边栏 · 素材库（系统文件库，与文件管理页同源接口）。
 * 类型分类 tabs（图片/视频/文件）+ 分组 chips + 文件卡片（类型图标 +
 * 名称/大小 + 发送）；发送走 URL→media_id→sendChatMessage（企微），
 * 浏览器降级复制链接。未选中客户时先弹窗选择发送对象。
 * 雷达素材（可追踪链接）二期实现。
 */
const ctx = useSidebarContext();

const keyword = ref('');
const activeTab = ref<'file' | 'image' | 'video'>('image');
const activeGroupId = ref<null | number | undefined>(undefined);
const groupOptions = ref<Array<{ id: null | number; name: string }>>([]);
const records = ref<MaterialApi.SysFile[]>([]);
const total = ref(0);
const current = ref(1);
const loading = ref(false);
const loadingMore = ref(false);

const PAGE_SIZE = 10;

/** 类型图标（按文件扩展名区分底色与标识） */
const TABS: Array<{ key: 'file' | 'image' | 'video'; label: string }> = [
  { key: 'image', label: $t('sidebar.tabImage') },
  { key: 'video', label: $t('sidebar.tabVideo') },
  { key: 'file', label: $t('sidebar.tabFile') },
];

function extOf(file?: MaterialApi.SysFile) {
  const name = file?.fileName || file?.original || file?.url || '';
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

const EXT_ICON: Record<string, { bg: string; label: string }> = {
  doc: { bg: 'bg-blue-500', label: 'DOC' },
  docx: { bg: 'bg-blue-500', label: 'DOC' },
  excel: { bg: 'bg-green-600', label: 'XLS' },
  jpg: { bg: 'bg-pink-500', label: 'IMG' },
  jpeg: { bg: 'bg-pink-500', label: 'IMG' },
  key: { bg: 'bg-orange-500', label: 'KEY' },
  m4v: { bg: 'bg-violet-500', label: 'VID' },
  mov: { bg: 'bg-violet-500', label: 'VID' },
  mp4: { bg: 'bg-violet-500', label: 'VID' },
  pdf: { bg: 'bg-red-500', label: 'PDF' },
  png: { bg: 'bg-pink-500', label: 'IMG' },
  ppt: { bg: 'bg-orange-600', label: 'PPT' },
  pptx: { bg: 'bg-orange-600', label: 'PPT' },
  xls: { bg: 'bg-green-600', label: 'XLS' },
  xlsx: { bg: 'bg-green-600', label: 'XLS' },
  zip: { bg: 'bg-cyan-600', label: 'ZIP' },
};

function iconOf(file: MaterialApi.SysFile) {
  const ext = extOf(file);
  return (
    EXT_ICON[ext] ?? {
      bg: 'bg-cyan-600',
      label: (ext || 'F').slice(0, 4).toUpperCase(),
    }
  );
}

function fileSizeText(file: MaterialApi.SysFile) {
  const size = file.fileSize ?? 0;
  if (size <= 0) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function loadGroups() {
  try {
    const tree = (await getSysFileGroupTree()) ?? [];
    // 树拍平成 chips（一期不分级）
    const flat: Array<{ id: null | number; name: string }> = [];
    const walk = (nodes: MaterialApi.FileGroupNode[]) => {
      for (const node of nodes) {
        flat.push({
          id: node.id as number,
          name: node.name ?? String(node.id),
        });
        if (node.children?.length) walk(node.children);
      }
    };
    walk(tree);
    groupOptions.value = flat;
  } catch {
    groupOptions.value = [];
  }
}

async function loadPage(reset: boolean) {
  reset ? (loading.value = true) : (loadingMore.value = true);
  try {
    const res = await getSysFilePage({
      current: current.value,
      fileName: keyword.value?.trim() || undefined,
      groupId: activeGroupId.value,
      size: PAGE_SIZE,
      typeCategory: activeTab.value,
    });
    total.value = res.total;
    current.value = res.current;
    records.value = reset ? res.records : [...records.value, ...res.records];
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

async function reload() {
  current.value = 1;
  await loadPage(true);
}

function onLoadMore() {
  current.value += 1;
  loadPage(false).catch(() => {
    current.value -= 1;
  });
}

function onTabChange(key: 'file' | 'image' | 'video') {
  activeTab.value = key;
  reload().catch(() => {});
}

function onGroupChange(groupId: null | number | undefined) {
  activeGroupId.value = groupId;
  reload().catch(() => {});
}

let keywordTimer: ReturnType<typeof setTimeout> | undefined;
function onKeywordInput() {
  clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => {
    reload().catch(() => {});
  }, 400);
}

// ---------- 发送对象（未选中客户时先弹窗选择） ----------
const pickOpen = ref(false);
let pickResolver:
  | ((customer: CustomerApi.WxCustomer | null) => void)
  | undefined;

async function ensureCustomer(): Promise<CustomerApi.WxCustomer | null> {
  if (ctx.customer || ctx.externalUserId) {
    return ctx.customer ?? null;
  }
  if (inWecomEnv() && window.ww) {
    const userId = await wecomSelectExternalContact();
    if (!userId) return null;
    message.success($t('sidebar.customerSelected'));
    return setExternalCustomerByUserId(userId);
  }
  pickOpen.value = true;
  return new Promise((resolve) => {
    pickResolver = resolve;
  });
}

function onPicked(customer: CustomerApi.WxCustomer) {
  ctx.customer = customer;
  ctx.externalUserId = customer.externalUserId;
  if (customer.corpId) ctx.corpId = customer.corpId;
  message.success(`发送对象：${customer.name ?? customer.externalUserId}`);
  pickResolver?.(customer);
  pickResolver = undefined;
}

function onPickCancel() {
  pickResolver?.(null);
  pickResolver = undefined;
}

async function onSend(file: MaterialApi.SysFile) {
  if (!file.url) {
    message.warning($t('sidebar.previewEmpty'));
    return;
  }
  const customer = await ensureCustomer();
  if (!customer) return;
  const type =
    activeTab.value === 'video'
      ? 'video'
      : activeTab.value === 'image'
        ? 'image'
        : 'file';
  await sendMediaToChat({
    corpId: ctx.corpId,
    filename: file.fileName || file.original,
    mediaType: type,
    url: file.url,
  });
}

onMounted(() => {
  loadGroups();
  reload().catch(() => {});
});
</script>

<template>
  <div class="flex h-full flex-col overflow-auto p-3">
    <!-- 类型分类 -->
    <div class="mb-2.5 flex shrink-0 gap-2">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        type="button"
        class="flex-1 rounded-lg border py-2 text-xs transition-colors"
        :class="
          activeTab === tab.key
            ? 'border-primary bg-primary/10 font-semibold text-primary'
            : 'border-border bg-card text-muted-foreground'
        "
        @click="onTabChange(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 搜索 -->
    <div
      class="mb-2.5 flex shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
    >
      <IconifyIcon class="size-4 text-muted-foreground" icon="lucide:search" />
      <input
        v-model="keyword"
        class="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        :placeholder="$t('sidebar.searchMaterial')"
        @input="onKeywordInput"
      />
    </div>

    <!-- 分组 chips -->
    <div
      v-if="groupOptions.length > 0"
      class="flex shrink-0 gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        class="shrink-0 rounded-full px-3 py-1.5 text-xs"
        :class="
          activeGroupId === undefined
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground'
        "
        @click="onGroupChange(undefined)"
      >
        {{ $t('script.allGroups') }}
      </button>
      <button
        v-for="group in groupOptions"
        :key="String(group.id)"
        type="button"
        class="shrink-0 rounded-full px-3 py-1.5 text-xs"
        :class="
          activeGroupId === group.id
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground'
        "
        @click="onGroupChange(group.id)"
      >
        {{ group.name }}
      </button>
    </div>

    <!-- 提示条 -->
    <div
      class="mb-2.5 shrink-0 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs leading-5 text-blue-500"
    >
      <b>发送即追踪</b> · 雷达素材发送后，客户打开会回写画像（二期）
    </div>

    <!-- 列表 -->
    <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">
      loading...
    </div>
    <template v-else>
      <div class="flex flex-col gap-2">
        <div
          v-for="file in records"
          :key="file.id"
          class="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3"
        >
          <div
            class="flex size-11 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
            :class="iconOf(file).bg"
          >
            {{ iconOf(file).label }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="truncate text-[13px] font-semibold">
              {{ file.fileName || file.original }}
            </div>
            <div class="mt-0.5 truncate text-xs text-muted-foreground">
              {{ fileSizeText(file) }} · {{ extOf(file) || '-' }}
            </div>
          </div>
          <Button
            class="shrink-0"
            size="small"
            type="primary"
            @click="onSend(file)"
          >
            {{ $t('sidebar.send') }}
          </Button>
        </div>

        <div
          v-if="records.length === 0"
          class="py-10 text-center text-sm text-muted-foreground"
        >
          {{ $t('sidebar.noMatch') }}
        </div>
        <Button
          v-if="records.length < total"
          block
          size="small"
          class="mt-1"
          :loading="loadingMore"
          @click="onLoadMore"
        >
          {{ $t('sidebar.loadMore') }}
        </Button>
        <div
          v-else-if="records.length > 0"
          class="pt-1 text-center text-xs text-muted-foreground"
        >
          {{ $t('sidebar.noMore') }}
        </div>
      </div>
    </template>

    <!-- 未选中客户时，发送前先选择发送对象 -->
    <PickCustomerModal
      v-model:open="pickOpen"
      @picked="onPicked"
      @cancel="onPickCancel"
    />
  </div>
</template>
