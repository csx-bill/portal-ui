<script lang="ts" setup>
import type { GroupChatApi } from '#/api';

import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { IconifyIcon } from '@vben/icons';

import {
  getCorpList,
  getGroupChatListByCustomer,
  getGroupChatMemberList,
} from '#/api';
import { $t } from '#/locales';
import { useSidebarContext } from '#/sidebar/context';

/**
 * 侧边栏 · 客户群详情（一期基础版）。
 * 数据源：上下文 chatId（群聊入口参数），群信息从群列表按 chatId 过滤；
 * 成员列表走已有 member/list 接口。群 SOP/群雷达二期实现。
 */
const router = useRouter();
const ctx = useSidebarContext();

const loading = ref(false);
const group = ref<GroupChatApi.WxGroupChat>();
const members = ref<GroupChatApi.WxGroupChatMember[]>([]);

const chatId = computed(() => ctx.chatId);

async function loadData() {
  if (!chatId.value) return;
  loading.value = true;
  try {
    const corpId = ctx.corpId;
    // 群信息：跟随客户反查过滤 chatId（ corpId 缺失时先取第一个授权企业）
    let effectiveCorp = corpId;
    if (!effectiveCorp) {
      const corps = await getCorpList();
      effectiveCorp = corps.find((corp) => corp.authStatus === 1)?.corpId;
      ctx.corpId = effectiveCorp;
    }
    // 群详情不在独立接口里，按客户反查全群再过滤 chatId；找不到则跳过
    if (ctx.externalUserId && effectiveCorp) {
      const all =
        (await getGroupChatListByCustomer(effectiveCorp, ctx.externalUserId)) ??
        [];
      group.value = all.find((g) => g.chatId === chatId.value);
    }
    members.value = (await getGroupChatMemberList(chatId.value)) ?? [];
  } finally {
    loading.value = false;
  }
}

function goScript() {
  router.push('/sidebar/script');
}

onMounted(() => {
  loadData().catch(() => {});
});
</script>

<template>
  <div class="flex h-full flex-col gap-2.5 overflow-auto p-3">
    <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">
      loading...
    </div>
    <template v-else>
      <!-- 群头部 -->
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-center gap-3">
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-500"
          >
            <IconifyIcon class="size-6" icon="lucide:users-round" />
          </div>
          <div class="min-w-0">
            <div class="truncate text-base font-semibold">
              {{ group?.chatName || chatId }}
            </div>
            <div class="mt-0.5 text-xs text-muted-foreground">
              {{ $t('sidebar.members') }} ·
              {{ group?.memberNum ?? members.length }}
              <template v-if="group?.owner"> · 群主 {{ group.owner }}</template>
            </div>
          </div>
        </div>
        <div
          v-if="group?.notice"
          class="mt-3 rounded-lg bg-muted p-2.5 text-xs leading-5 text-muted-foreground"
        >
          {{ group.notice }}
        </div>
      </div>

      <!-- 群话术入口 -->
      <button
        type="button"
        class="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3.5 text-left active:opacity-80"
        @click="goScript"
      >
        <IconifyIcon
          class="size-5 shrink-0 text-primary"
          icon="lucide:message-square-text"
        />
        <span class="min-w-0 flex-1 truncate text-sm">
          {{ $t('sidebar.groupGoScript') }}
        </span>
        <IconifyIcon
          class="size-4 shrink-0 text-muted-foreground"
          icon="lucide:chevron-right"
        />
      </button>

      <!-- 成员列表 -->
      <div class="rounded-xl border border-border bg-card p-3.5">
        <div class="mb-2 flex items-center justify-between">
          <span class="text-xs font-semibold text-muted-foreground">
            {{ $t('sidebar.members') }}
          </span>
          <span class="text-[11px] text-muted-foreground">{{
            members.length
          }}</span>
        </div>
        <div
          v-if="members.length === 0"
          class="py-3 text-center text-xs text-muted-foreground"
        >
          {{ $t('sidebar.membersEmpty') }}
        </div>
        <div v-else class="grid grid-cols-5 gap-2">
          <div
            v-for="member in members"
            :key="String(member.chatId ?? '') + String(member.userId ?? '')"
            class="text-center"
          >
            <div
              class="mx-auto flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
            >
              {{
                (
                  member.name ||
                  member.groupNickname ||
                  member.userId ||
                  '?'
                ).slice(0, 1)
              }}
            </div>
            <div class="mt-1 truncate text-[10px] text-muted-foreground">
              {{ member.name || member.groupNickname || member.userId }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 无群上下文 -->
    <div
      v-if="!loading && !chatId"
      class="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground"
    >
      <IconifyIcon class="size-10" icon="lucide:users-round" />
      <div class="text-sm">{{ $t('sidebar.noCustomerContext') }}</div>
    </div>
  </div>
</template>
