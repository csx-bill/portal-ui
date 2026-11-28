<script lang="ts" setup>
import type { CustomerApi } from '#/api';

import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { IconifyIcon } from '@vben/icons';

import { message } from 'antdv-next';

import { getCorpList, getCustomerList } from '#/api';
import { $t } from '#/locales';
import {
  resetSidebarContext,
  setSelectedCustomer,
  useSidebarContext,
} from '#/sidebar/context';
import { useAuthStore } from '#/store';

const authStore = useAuthStore();

/** 退出登录（客户列表页无上下文条，退出入口放本页） */
async function onLogout() {
  resetSidebarContext();
  await authStore.logout(false);
  message.success('已退出登录');
}

/**
 * 侧边栏 · 客户列表（工作台直开、无会话上下文时的落点）。
 * 选人后写入侧边栏上下文，画像/话术/素材围绕该客户展开。
 * 进入本页即视为「重新选择」：清掉已有客户上下文（含从画像页
 * 后退返回的场景），上下文条回到未关联状态。
 */
const router = useRouter();
const ctx = useSidebarContext();

const keyword = ref('');
const loading = ref(false);
const customers = ref<CustomerApi.WxCustomer[]>([]);

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return customers.value;
  return customers.value.filter(
    (c) =>
      c.name?.toLowerCase().includes(kw) ||
      c.corpName?.toLowerCase().includes(kw) ||
      c.corpFullName?.toLowerCase().includes(kw),
  );
});

async function loadData() {
  // 上下文带了 corpId 用之；否则取第一个授权企业
  let corpId = ctx.corpId;
  if (!corpId) {
    const corps = await getCorpList();
    corpId = corps.find((corp) => corp.authStatus === 1)?.corpId;
    ctx.corpId = corpId;
  }
  if (!corpId) return;
  loading.value = true;
  try {
    customers.value = (await getCustomerList({ corpId })) ?? [];
  } finally {
    loading.value = false;
  }
}

function onPick(customer: CustomerApi.WxCustomer) {
  setSelectedCustomer(customer);
  message.success(`已选择客户：${customer.name ?? customer.externalUserId}`);
  router.push('/sidebar/customer');
}

onMounted(() => {
  // 进入选人页即重置上下文（corpId 随后重新解析），确保"后退也不残留选中"
  resetSidebarContext();
  loadData().catch(() => {
    customers.value = [];
  });
});
</script>

<template>
  <div class="flex h-full flex-col overflow-auto p-3">
    <div class="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
      <IconifyIcon class="size-3.5" icon="lucide:hand" />
      {{ $t('sidebar.pickCustomer') }}
      <button
        type="button"
        class="ml-auto flex items-center gap-1 opacity-70 transition-opacity hover:opacity-100"
        title="退出登录"
        @click="onLogout"
      >
        <IconifyIcon class="size-3.5" icon="lucide:log-out" />
        {{ $t('common.logout') }}
      </button>
    </div>

    <div
      class="mb-2.5 flex shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 py-2"
    >
      <IconifyIcon class="size-4 text-muted-foreground" icon="lucide:search" />
      <input
        v-model="keyword"
        class="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        :placeholder="$t('sidebar.searchCustomer')"
      />
    </div>

    <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">
      loading...
    </div>
    <div
      v-else-if="filtered.length === 0"
      class="py-10 text-center text-sm text-muted-foreground"
    >
      {{ $t('sidebar.noMatch') }}
    </div>
    <template v-else>
      <button
        v-for="customer in filtered"
        :key="customer.externalUserId ?? customer.id"
        type="button"
        class="mb-2 flex items-center gap-2.5 rounded-xl border border-border bg-card p-3 text-left transition-colors active:scale-[0.99] hover:border-primary"
        @click="onPick(customer)"
      >
        <div
          class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
        >
          {{ (customer.name || '?').slice(0, 1) }}
        </div>
        <div class="min-w-0 flex-1">
          <div class="truncate text-[13px] font-semibold">
            {{ customer.name || customer.externalUserId }}
          </div>
          <div class="mt-0.5 truncate text-xs text-muted-foreground">
            {{ customer.corpName || customer.corpFullName || '-' }}
            {{ customer.position ? `· ${customer.position}` : '' }}
          </div>
        </div>
        <IconifyIcon
          class="size-4 shrink-0 text-muted-foreground"
          icon="lucide:chevron-right"
        />
      </button>
    </template>
  </div>
</template>
