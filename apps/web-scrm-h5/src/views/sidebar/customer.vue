<script lang="ts" setup>
import type { CorpTagApi } from '#/api';

import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { IconifyIcon } from '@vben/icons';

import { Button, Checkbox, message, Modal } from 'antdv-next';

import {
  getContactList,
  getCorpList,
  getCustomerList,
  getGroupChatListByCustomer,
  getTagGroupList,
  markCustomerTag,
} from '#/api';
import { $t } from '#/locales';
import { useSidebarContext } from '#/sidebar/context';

/**
 * 侧边栏 · 客户画像（一期只读 + 打标签）。
 * 数据源：上下文客户对象（列表选人带入，或按 externalUserId 从 /list 反查）。
 * 标签/备注从 extra_data 快照解析（followedUsers，与 PC 客户页同款解析）。
 * 雷达互动/最近动态/写跟进/提醒依赖事件流水后端，二期实现。
 */
const router = useRouter();
const ctx = useSidebarContext();

const loading = ref(false);
const customer = computed(() => ctx.customer);

/** 跟进成员姓名映射（userid → 成员名） */
const userNameMap = ref<Record<string, string>>({});
/** 客户所在客户群 */
const groups = ref<
  Array<{ chatId?: string; chatName?: string; memberNum?: number }>
>([]);
const groupsLoading = ref(false);

// ---------- 标签/字段解析（与 PC customer/data.ts 同款解析） ----------
const currentTags = computed<string[]>(() => {
  const c = customer.value;
  if (!c) return [];
  const followed = (c.extraData?.followedUsers ?? []) as Array<{
    tags?: Array<{ tagName?: string }>;
    userId?: string;
  }>;
  if (followed.length === 0) return [];
  const follow =
    followed.find((f) => f.userId === c.userId) ?? followed[0] ?? {};
  return (follow.tags ?? [])
    .map((tag) => tag.tagName ?? '')
    .filter((name) => !!name);
});

const followRemark = computed(() => {
  const c = customer.value;
  if (!c) return '';
  const followed = (c.extraData?.followedUsers ?? []) as Array<{
    remark?: null | string;
    userId?: string;
  }>;
  const follow =
    followed.find((f) => f.userId === c.userId) ?? followed[0] ?? {};
  return follow.remark ?? '';
});

const genderText = computed(() => {
  const g = customer.value?.gender;
  return g === 1
    ? $t('sidebar.genderMale')
    : g === 2
      ? $t('sidebar.genderFemale')
      : $t('sidebar.genderUnknown');
});

const typeText = computed(() =>
  customer.value?.type === 2 ? $t('sidebar.typeWork') : $t('sidebar.typeWx'),
);

const followUserName = computed(() =>
  customer.value?.userId
    ? (userNameMap.value[customer.value.userId] ?? customer.value.userId)
    : '-',
);

const fields = computed(() => [
  {
    label: $t('sidebar.fieldCorp'),
    value: customer.value?.corpName || customer.value?.corpFullName || '-',
  },
  {
    label: $t('sidebar.fieldPosition'),
    value: customer.value?.position || '-',
  },
  { label: $t('sidebar.fieldGender'), value: genderText.value },
  { label: $t('sidebar.fieldType'), value: typeText.value },
  { label: $t('sidebar.fieldFollowUser'), value: followUserName.value },
  {
    label: $t('sidebar.fieldFollowTime'),
    value: customer.value?.followCreateTime?.slice(0, 10) || '-',
  },
]);

// ---------- 数据加载 ----------
async function loadCustomerIfNeeded() {
  if (customer.value || !ctx.externalUserId) return;
  // 深链直入（URL 只带 externalUserId）：从 /list 反查
  let corpId = ctx.corpId;
  if (!corpId) {
    const corps = await getCorpList();
    corpId = corps.find((corp) => corp.authStatus === 1)?.corpId;
    ctx.corpId = corpId;
  }
  if (!corpId) return;
  loading.value = true;
  try {
    const list = (await getCustomerList({ corpId })) ?? [];
    ctx.customer =
      list.find((c) => c.externalUserId === ctx.externalUserId) ?? null;
  } finally {
    loading.value = false;
  }
}

async function loadUserName() {
  const userId = customer.value?.userId;
  if (!userId) return;
  // 跟进成员名映射（成员量级小，一次拉全量缓存）
  try {
    const users = await getContactList();
    const map: Record<string, string> = {};
    for (const user of users ?? []) {
      if (user.userId) map[user.userId] = user.name || user.userId;
    }
    userNameMap.value = map;
  } catch {
    // 映射失败时回退展示 userid
  }
}

async function loadGroups() {
  const corpId = ctx.corpId;
  const externalUserId = ctx.externalUserId;
  if (!corpId || !externalUserId) return;
  groupsLoading.value = true;
  try {
    groups.value =
      (await getGroupChatListByCustomer(corpId, externalUserId)) ?? [];
  } catch {
    groups.value = [];
  } finally {
    groupsLoading.value = false;
  }
}

// ---------- 快捷操作：打标签 ----------
const tagSheetOpen = ref(false);
const tagSaving = ref(false);
const tagPool = ref<Array<{ checked: boolean; tagName: string }>>([]);

async function openTagSheet() {
  const c = customer.value;
  if (!c?.corpId || !c.userId || !c.externalUserId) {
    message.warning('客户数据不完整，无法打标签');
    return;
  }
  try {
    const groups = (await getTagGroupList({ corpId: c.corpId })) ?? [];
    const current = new Set(currentTags.value);
    tagPool.value = groups
      .flatMap((group: CorpTagApi.WxCorpTagGroup) =>
        (group.tagList ?? []).map((tag) => ({
          checked: current.has(tag.tagName ?? ''),
          tagName: tag.tagName ?? '',
        })),
      )
      .filter((tag) => tag.tagName);
    tagSheetOpen.value = true;
  } catch {
    message.error('标签加载失败');
  }
}

function toggleTag(item: { checked: boolean; tagName: string }) {
  item.checked = !item.checked;
}

async function saveTags() {
  const c = customer.value;
  if (!c?.corpId || !c.userId || !c.externalUserId) return;
  const selected = tagPool.value.filter((t) => t.checked).map((t) => t.tagName);
  // 差量：新增 = 勾选 − 现有；移除 = 现有 − 勾选
  const addTag = selected.filter((name) => !currentTags.value.includes(name));
  const removeTag = currentTags.value.filter(
    (name) => !selected.includes(name),
  );
  if (addTag.length === 0 && removeTag.length === 0) {
    tagSheetOpen.value = false;
    return;
  }
  tagSaving.value = true;
  try {
    await markCustomerTag({
      addTag,
      corpId: c.corpId,
      externalUserId: c.externalUserId,
      removeTag,
      userId: c.userId,
    });
    message.success($t('sidebar.tagSaved'));
    tagSheetOpen.value = false;
    // 本地快照同步（避免整表刷新）
    try {
      const followed = (c.extraData?.followedUsers ?? []) as Array<{
        tags?: Array<{ tagName?: string }>;
        userId?: string;
      }>;
      const follow =
        followed.find((f) => f.userId === c.userId) ?? followed[0] ?? {};
      if (follow) {
        follow.tags = selected.map((name) => ({ tagName: name }));
      }
    } catch {
      // 快照结构异常时忽略本地同步
    }
  } finally {
    tagSaving.value = false;
  }
}

function goMaterial() {
  router.push('/sidebar/material');
}

onMounted(async () => {
  loading.value = true;
  try {
    await loadCustomerIfNeeded();
    await Promise.all([loadUserName(), loadGroups()]);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="flex h-full flex-col gap-2.5 overflow-auto p-3">
    <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">
      loading...
    </div>
    <template v-else-if="customer">
      <!-- 头部 -->
      <div class="rounded-xl border border-border bg-card p-4">
        <div class="flex items-center gap-3">
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
          >
            {{ (customer.name || '?').slice(0, 1) }}
          </div>
          <div class="min-w-0">
            <div class="truncate text-base font-semibold">
              {{ customer.name || customer.externalUserId }}
            </div>
            <div class="mt-0.5 truncate text-xs text-muted-foreground">
              {{ customer.corpName || customer.corpFullName || '-' }}
              {{ customer.position ? `· ${customer.position}` : '' }}
            </div>
          </div>
        </div>
        <!-- 标签 -->
        <div v-if="currentTags.length" class="mt-3 flex flex-wrap gap-1.5">
          <span
            v-for="tag in currentTags"
            :key="tag"
            class="rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground"
          >
            {{ tag }}
          </span>
        </div>
      </div>

      <!-- 快捷操作 -->
      <div class="rounded-xl border border-border bg-card p-3">
        <div class="mb-2.5 text-xs font-semibold text-muted-foreground">
          {{ $t('sidebar.quickActions') }}
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            class="flex flex-col items-center gap-1.5 rounded-lg bg-primary/10 py-2.5 text-xs text-primary active:opacity-80"
            @click="openTagSheet"
          >
            <IconifyIcon class="size-4.5" icon="lucide:tags" />
            {{ $t('sidebar.actionTag') }}
          </button>
          <button
            type="button"
            class="flex flex-col items-center gap-1.5 rounded-lg bg-primary/10 py-2.5 text-xs text-primary active:opacity-80"
            @click="goMaterial"
          >
            <IconifyIcon class="size-4.5" icon="lucide:image-play" />
            {{ $t('sidebar.actionMaterial') }}
          </button>
        </div>
      </div>

      <!-- 客户信息 -->
      <div class="rounded-xl border border-border bg-card p-3.5">
        <div class="mb-2.5 text-xs font-semibold text-muted-foreground">
          {{ $t('sidebar.fields') }}
        </div>
        <div class="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <div v-for="field in fields" :key="field.label">
            <div class="text-[11px] text-muted-foreground">
              {{ field.label }}
            </div>
            <div class="mt-0.5 truncate text-[12.5px]">{{ field.value }}</div>
          </div>
        </div>
        <div
          v-if="followRemark"
          class="mt-2.5 rounded-lg bg-muted p-2 text-xs leading-5 text-muted-foreground"
        >
          备注：{{ followRemark }}
        </div>
        <div
          v-if="customer.lostFlag === 1"
          class="mt-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
        >
          {{ $t('sidebar.lostFlag') }} · {{ customer.lostTime?.slice(0, 10) }}
          {{ customer.lostReason ? ` · ${customer.lostReason}` : '' }}
        </div>
      </div>

      <!-- 所在客户群 -->
      <div class="rounded-xl border border-border bg-card p-3.5">
        <div class="mb-2 flex items-center justify-between">
          <span class="text-xs font-semibold text-muted-foreground">
            {{ $t('sidebar.groups') }}
          </span>
          <span class="text-[11px] text-muted-foreground">
            {{ groups.length }}
          </span>
        </div>
        <div
          v-if="groupsLoading"
          class="py-2 text-center text-xs text-muted-foreground"
        >
          loading...
        </div>
        <div
          v-else-if="groups.length === 0"
          class="py-2 text-center text-xs text-muted-foreground"
        >
          {{ $t('sidebar.groupsEmpty') }}
        </div>
        <div v-else class="flex flex-col gap-1.5">
          <button
            v-for="group in groups"
            :key="group.chatId"
            type="button"
            class="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-2 text-left text-xs active:opacity-80"
            @click="
              ctx.chatId = group.chatId;
              router.push('/sidebar/group');
            "
          >
            <IconifyIcon
              class="size-4 shrink-0 text-blue-500"
              icon="lucide:users-round"
            />
            <span class="min-w-0 flex-1 truncate">{{
              group.chatName || group.chatId
            }}</span>
            <span class="shrink-0 text-muted-foreground">{{ group.memberNum ?? '-' }} 人</span>
          </button>
        </div>
      </div>
    </template>

    <!-- 无客户上下文 -->
    <div
      v-else
      class="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground"
    >
      <IconifyIcon class="size-10" icon="lucide:user-round" />
      <div class="text-sm">{{ $t('sidebar.noCustomerContext') }}</div>
      <Button type="primary" @click="router.push('/sidebar/customer-list')">
        {{ $t('sidebar.customerList') }}
      </Button>
    </div>

    <!-- 打标签底部弹层 -->
    <Modal
      v-model:open="tagSheetOpen"
      :cancel-text="$t('sidebar.commonCancel')"
      :ok-text="$t('sidebar.commonSave')"
      :ok-button-props="{ disabled: tagSaving }"
      :title="$t('sidebar.tagSheetTitle')"
      @ok="saveTags"
    >
      <div class="max-h-72 overflow-y-auto py-1">
        <div class="flex flex-wrap gap-2">
          <Checkbox
            v-for="tag in tagPool"
            :key="tag.tagName"
            :checked="tag.checked"
            class="!ml-0"
            @change="() => toggleTag(tag)"
          >
            {{ tag.tagName }}
          </Checkbox>
        </div>
        <div
          v-if="tagPool.length === 0"
          class="py-6 text-center text-xs text-muted-foreground"
        >
          {{ $t('sidebar.noMatch') }}
        </div>
      </div>
      <div class="mt-2 text-[11px] leading-5 text-muted-foreground">
        {{ $t('sidebar.tagSheetHint') }}
      </div>
    </Modal>
  </div>
</template>
