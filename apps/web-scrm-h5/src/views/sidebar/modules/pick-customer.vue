<script lang="ts" setup>
import type { CustomerApi } from '#/api';

import { computed, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Empty, Modal } from 'antdv-next';

import { getCorpList, getCustomerList } from '#/api';
import { $t } from '#/locales';

const emits = defineEmits<{
  cancel: [];
  picked: [customer: CustomerApi.WxCustomer];
}>();
/**
 * 侧边栏 · 选客户弹窗。
 *
 * 未选中客户时点「发送」，先弹此窗选择发送对象；
 * 选中后由父组件写入侧边栏上下文并继续发送动作。
 */
const open = defineModel<boolean>('open', { default: false });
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

async function loadCustomers() {
  let corpId;
  const corps = await getCorpList();
  corpId = corps.find((corp) => corp.authStatus === 1)?.corpId;
  if (!corpId) return;
  loading.value = true;
  try {
    customers.value = (await getCustomerList({ corpId })) ?? [];
  } finally {
    loading.value = false;
  }
}

watch(open, (isOpen) => {
  if (isOpen && customers.value.length === 0) {
    loadCustomers().catch(() => {
      customers.value = [];
    });
  }
});

function onPick(customer: CustomerApi.WxCustomer) {
  emits('picked', customer);
  open.value = false;
}
</script>

<template>
  <Modal
    v-model:open="open"
    :footer="null"
    :title="$t('sidebar.pickSendTarget')"
    :width="360"
    @cancel="emits('cancel')"
  >
    <div
      class="mb-2.5 flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5"
    >
      <IconifyIcon class="size-4 text-muted-foreground" icon="lucide:search" />
      <input
        v-model="keyword"
        class="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        :placeholder="$t('sidebar.searchCustomer')"
      />
    </div>
    <div class="max-h-80 overflow-y-auto">
      <div
        v-if="loading"
        class="py-6 text-center text-sm text-muted-foreground"
      >
        loading...
      </div>
      <Empty
        v-else-if="filtered.length === 0"
        :image="Empty.PRESENTED_IMAGE_SIMPLE"
      />
      <template v-else>
        <button
          v-for="customer in filtered"
          :key="customer.externalUserId ?? customer.id"
          type="button"
          class="mb-2 flex w-full items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 text-left active:opacity-80"
          @click="onPick(customer)"
        >
          <div
            class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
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
        </button>
      </template>
    </div>
  </Modal>
</template>
