<script lang="ts" setup>
import type { CustomerApi, ScriptApi } from '#/api';

import { computed, onMounted, ref } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Button, message } from 'antdv-next';

import { getCorpList, getScriptGroupList, getScriptPage } from '#/api';
import { $t } from '#/locales';
import {
  inWecomEnv,
  setExternalCustomerByUserId,
  useSidebarContext,
} from '#/sidebar/context';
import {
  sendMediaToChat,
  sendNewsToChat,
  sendTextToChat,
} from '#/sidebar/send';
import { wecomSelectExternalContact } from '#/sidebar/wecom';

import PickCustomerModal from './modules/pick-customer.vue';

/**
 * 侧边栏 · 话术库（场景化分组 + 发送到会话）。
 * 分组即「场景」：全部 + 各分组 chips（含数量）；卡片展示标题/文本预览/
 * 段类型标签；「发送」把文本段逐段发进当前会话（企微 sendChatMessage，
 * 浏览器降级复制）；「发送整组」按顺序发送当前分组全部条目。
 * 未选中客户时点发送，先弹窗选择发送对象并写入上下文。
 */
const ctx = useSidebarContext();

const keyword = ref('');
const groups = ref<ScriptApi.WxScriptGroup[]>([]);
/** undefined = 全部分组 */
const activeGroupId = ref<string>();
const records = ref<ScriptApi.WxScript[]>([]);
const total = ref(0);
const current = ref(1);
const loading = ref(false);
const loadingMore = ref(false);

const PAGE_SIZE = 10;

const groupTotal = computed(() =>
  groups.value.reduce((sum, g) => sum + Number(g.scriptCount ?? 0), 0),
);

async function loadGroups() {
  const corpId = ctx.corpId;
  if (!corpId) return;
  groups.value = (await getScriptGroupList(corpId)) ?? [];
}

async function loadPage(reset: boolean) {
  const corpId = ctx.corpId;
  if (!corpId) return;
  reset ? (loading.value = true) : (loadingMore.value = true);
  try {
    const res = await getScriptPage({
      corpId,
      current: current.value,
      groupId: activeGroupId.value,
      keyword: keyword.value?.trim() || undefined,
      size: PAGE_SIZE,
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

function onGroupChange(groupId?: string) {
  if (activeGroupId.value === groupId) return;
  activeGroupId.value = groupId;
  reload().catch(() => {});
}

// 关键词防抖
let keywordTimer: ReturnType<typeof setTimeout> | undefined;
function onKeywordInput() {
  clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => {
    reload().catch(() => {});
  }, 400);
}

/** 当前分组名（发送整组文案用） */
const activeGroupName = computed(() => {
  if (!activeGroupId.value) return $t('sidebar.allGroups');
  return (
    groups.value.find((g) => g.id === activeGroupId.value)?.groupName ?? ''
  );
});

/** 列表预览文案 */
function previewText(script: ScriptApi.WxScript) {
  const text = script.content?.find(
    (item) => item.msgType === 'text' && item.textContent,
  )?.textContent;
  if (text) return text;
  const first = script.content?.[0];
  if (!first) return $t('sidebar.previewEmpty');
  if (first.msgType === 'image') return $t('sidebar.previewImage');
  if (first.msgType === 'video') return $t('sidebar.previewVideo');
  if (first.msgType === 'link')
    return `[${$t('script.previewLink')}] ${first.linkTitle ?? ''}`;
  return '';
}

/** 段类型标签 */
function segmentTypes(script: ScriptApi.WxScript) {
  return [...new Set((script.content ?? []).map((item) => item.msgType))];
}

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

// ---------- 发送对象（未选中客户时先弹窗选择） ----------
const pickOpen = ref(false);
let pickResolver:
  | ((customer: CustomerApi.WxCustomer | null) => void)
  | undefined;

/** 确保已有发送对象：无客户上下文时，企微环境调官方选人接口，浏览器弹窗选人 */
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
  // 写入侧边栏上下文：之后画像/话术/素材都围绕该客户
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

/** 逐段发送一条话术：文本/链接卡片/图片/视频按类型分发（需已选定客户） */
async function sendScriptToChat(script: ScriptApi.WxScript): Promise<boolean> {
  const items = script.content ?? [];
  if (items.length === 0) {
    message.warning($t('sidebar.previewEmpty'));
    return false;
  }
  // 浏览器环境：拼接文本（含链接）一次性复制
  if (!(inWecomEnv() && window.ww)) {
    const text = items
      .map((item) => {
        if (item.msgType === 'text') return item.textContent ?? '';
        if (item.msgType === 'image') return $t('sidebar.previewImage');
        if (item.msgType === 'video') return $t('sidebar.previewVideo');
        if (item.msgType === 'link') {
          return `[${item.linkTitle || $t('script.previewLink')}] ${item.linkUrl ?? ''}`;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
    return sendTextToChat(text || $t('sidebar.previewEmpty'));
  }

  // 企微环境：按段类型分发
  let ok = true;
  let sent = false;
  for (const item of items) {
    try {
      if (item.msgType === 'text' && item.textContent) {
        ok = (await sendTextToChat(item.textContent)) && ok;
        sent = true;
      } else if (item.msgType === 'image' && item.url) {
        ok =
          (await sendMediaToChat({
            corpId: ctx.corpId,
            filename: item.filename,
            mediaType: 'image',
            url: item.url,
          })) && ok;
        sent = true;
      } else if (item.msgType === 'video' && item.url) {
        ok =
          (await sendMediaToChat({
            corpId: ctx.corpId,
            filename: item.filename,
            mediaType: 'video',
            url: item.url,
          })) && ok;
        sent = true;
      } else if (item.msgType === 'link' && item.linkUrl) {
        ok =
          (await sendNewsToChat({
            desc: item.linkDesc,
            link: item.linkUrl,
            title: item.linkTitle || item.linkUrl,
          })) && ok;
        sent = true;
      } else if (item.msgType === 'miniprogram') {
        // 小程序消息需在管理端绑定 appid 且 imgUrl 必填，暂不支持发送
        message.info($t('sidebar.miniprogramSkip'));
        sent = sent || false;
      }
    } catch {
      ok = false;
    }
  }
  if (!sent) message.warning($t('sidebar.previewEmpty'));
  return ok;
}

/** 发送单条 */
async function onSend(script: ScriptApi.WxScript) {
  const customer = await ensureCustomer();
  if (!customer) return;
  await sendScriptToChat(script);
}

/** 发送整组：顺序发送当前分组全部条目 */
const sendingAll = ref(false);
async function onSendAll() {
  if (sendingAll.value) return;
  const list = records.value;
  if (list.length === 0) return;
  const customer = await ensureCustomer();
  if (!customer) return;
  sendingAll.value = true;
  try {
    let index = 0;
    for (const script of list) {
      index += 1;
      message.loading({
        content: $t('sidebar.sendingAll', [index, list.length]),
        duration: 0.6,
        key: 'sidebar_send_all',
      });
      await sendScriptToChat(script);
    }
    message.success({
      content: `${$t('sidebar.sendAllDone')} · ${list.length}`,
      key: 'sidebar_send_all',
    });
  } finally {
    sendingAll.value = false;
  }
}

function ensureCorpId() {
  if (ctx.corpId) return Promise.resolve(ctx.corpId);
  return getCorpList()
    .then((corps) => {
      const corpId = corps.find((corp) => corp.authStatus === 1)?.corpId;
      ctx.corpId = corpId;
      return corpId;
    })
    .catch(() => undefined);
}

onMounted(async () => {
  const corpId = await ensureCorpId();
  if (!corpId) return;
  loadGroups().catch(() => {
    groups.value = [];
  });
  reload().catch(() => {});
});
</script>

<template>
  <div class="flex h-full flex-col overflow-auto p-3">
    <!-- 搜索 -->
    <div
      class="mb-2.5 flex shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
    >
      <IconifyIcon class="size-4 text-muted-foreground" icon="lucide:search" />
      <input
        v-model="keyword"
        class="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        :placeholder="$t('sidebar.searchScript')"
        @input="onKeywordInput"
      />
    </div>

    <!-- 分组 chips -->
    <div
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
        {{ $t('script.allGroups') }} ({{ groupTotal }})
      </button>
      <button
        v-for="group in groups"
        :key="group.id"
        type="button"
        class="shrink-0 rounded-full px-3 py-1.5 text-xs"
        :class="
          activeGroupId === group.id
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground'
        "
        @click="onGroupChange(group.id)"
      >
        {{ group.groupName }} ({{ group.scriptCount ?? 0 }})
      </button>
    </div>

    <!-- 发送整组 -->
    <Button
      v-if="records.length > 0"
      class="mb-2.5 mt-1 shrink-0"
      :disabled="sendingAll"
      type="primary"
      @click="onSendAll"
    >
      {{ $t('sidebar.sendAll') }}「{{ activeGroupName }}」· {{ records.length }}
    </Button>

    <!-- 列表 -->
    <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">
      loading...
    </div>
    <template v-else>
      <div class="flex flex-col gap-2.5">
        <div
          v-for="script in records"
          :key="script.id"
          class="rounded-xl border border-border bg-card p-3"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 flex-1">
              <div class="truncate text-[13px] font-semibold">
                {{ script.title }}
              </div>
              <div
                class="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground"
              >
                {{ previewText(script) }}
              </div>
              <div class="mt-1.5 flex flex-wrap gap-1">
                <span
                  v-for="msgType in segmentTypes(script)"
                  :key="msgType"
                  class="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                >
                  {{ typeLabel(msgType) }}
                </span>
              </div>
            </div>
            <Button
              class="shrink-0"
              size="small"
              type="primary"
              @click="onSend(script)"
            >
              {{ $t('sidebar.send') }}
            </Button>
          </div>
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
