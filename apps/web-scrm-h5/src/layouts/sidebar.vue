<script lang="ts" setup>
import { computed, ref } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';

import { AuthenticationLoginExpiredModal } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';
import { preferences } from '@vben/preferences';
import { useAccessStore, useUserStore } from '@vben/stores';

import { message } from 'antdv-next';

import {
  applyContextFromQuery,
  initWecomSdkContext,
  inWecomEnv,
  resetSidebarContext,
  useSidebarContext,
} from '#/sidebar/context';
import { useAuthStore } from '#/store';
import LoginForm from '#/views/_core/authentication/login.vue';

/**
 * 企微聊天侧边栏布局（/sidebar，独立于桌面式 H5Layout）。
 *
 * 结构对齐企微侧边栏交互形态：顶部会话上下文条（当前客户/客户群，点击展开
 * 调试面板）+ 内容区 + 底部导航（客户/话术/素材；群聊入口替换为客户）。
 * 无主页：工作台直开（entry=normal）落客户列表先选客户。
 */
const route = useRoute();
const router = useRouter();
const ctx = useSidebarContext();
const authStore = useAuthStore();
const userStore = useUserStore();
const accessStore = useAccessStore();

const appName = preferences.app.name;

/** 退出登录（真实侧边栏场景随企微关闭；开发期在此手动切换账号） */
async function onLogout() {
  resetSidebarContext();
  await authStore.logout(false);
  message.success('已退出登录');
}

// 上下文：企微环境走 js-sdk（getContext/getCurExternalContact，见 context.ts），
// 失败或浏览器开发环境回退 URL 参数模拟
applyContextFromQuery(route.query);
if (inWecomEnv()) {
  initWecomSdkContext().catch(() => {});
}

const ctxOpen = ref(false);

const isGroupEntry = computed(() => ctx.entry === 'group_chat_tools');
const hasCustomerCtx = computed(() => !!(ctx.externalUserId || ctx.customer));

const ctxInitial = computed(() => {
  if (isGroupEntry.value) return '群';
  const name = ctx.customer?.name || '';
  return name ? name.slice(0, 1) : '客';
});

/** 登录过期弹窗头像（api 401 时触发 accessStore.loginExpired） */
const loginExpiredAvatar = computed(
  () => userStore.userInfo?.avatar ?? preferences.app.defaultAvatar,
);

/** 未关联客户时展示当前登录账号，避免暴露 entry 等开发术语 */
const accountName = computed(
  () => userStore.userInfo?.username || userStore.userInfo?.realName || '',
);

const ctxTitle = computed(() => {
  if (isGroupEntry.value) return '当前会话客户群';
  if (ctx.customer?.name) return ctx.customer.name;
  if (ctx.externalUserId) return ctx.externalUserId;
  return appName;
});

const ctxSub = computed(() => {
  if (isGroupEntry.value) return '当前会话 · 客户群';
  const corp = ctx.customer?.corpName || ctx.customer?.corpFullName || '';
  const position = ctx.customer?.position || '';
  const detail = [corp, position].filter(Boolean).join(' · ');
  if (detail) return detail;
  return accountName.value ? `当前账号 ${accountName.value}` : '未关联客户';
});

/** 底部导航项；群聊入口把「客户」换成「群聊」 */
const navItems = computed(() => {
  const base = [
    isGroupEntry.value
      ? { icon: 'lucide:users-round', path: '/sidebar/group', title: '群聊' }
      : {
          icon: 'lucide:user-round',
          match: ['/sidebar/customer'],
          path: hasCustomerCtx.value
            ? '/sidebar/customer'
            : '/sidebar/customer-list',
          title: '客户',
        },
    {
      icon: 'lucide:message-square-text',
      path: '/sidebar/script',
      title: '话术',
    },
    { icon: 'lucide:images', path: '/sidebar/material', title: '素材' },
  ];
  return base;
});

function isActive(path: string) {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function onNav(item: { path: string }) {
  // 同一布局内切换视图
  if (route.path !== item.path) router.push(item.path);
}

/**
 * 上下文条仅在「已选中客户/群 且 不在画像页」时显示：
 * - 画像页信息与上下文条重复；客户列表页无会话语义
 * - 未选中时话术/素材页无上下文可指示，同样隐藏
 */
const hasContext = computed(
  () => !!(ctx.externalUserId || ctx.chatId || ctx.customer),
);
const hideCtxBar = computed(() => {
  if (
    route.path === '/sidebar/customer' ||
    route.path === '/sidebar/customer-list'
  ) {
    return true;
  }
  return !hasContext.value;
});
</script>

<template>
  <div class="flex h-dvh flex-col bg-background text-foreground">
    <!-- 会话上下文条 -->
    <div v-if="!hideCtxBar" class="shrink-0 border-b border-border bg-card">
      <div
        class="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 active:bg-accent"
        @click="ctxOpen = !ctxOpen"
      >
        <div
          class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
        >
          {{ ctxInitial }}
        </div>
        <div class="min-w-0 flex-1">
          <div
            class="flex items-center gap-1.5 truncate text-[13px] font-semibold"
          >
            <span class="truncate">{{ ctxTitle }}</span>
            <span
              v-if="!isGroupEntry && hasCustomerCtx"
              class="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary"
            >
              客户
            </span>
            <span
              v-else-if="isGroupEntry"
              class="shrink-0 rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] text-blue-500"
            >
              客户群
            </span>
          </div>
          <div class="mt-0.5 truncate text-xs text-muted-foreground">
            {{ ctxSub }}
          </div>
        </div>
        <IconifyIcon
          class="size-4 shrink-0 text-muted-foreground transition-transform"
          :class="ctxOpen ? 'rotate-90' : ''"
          icon="lucide:chevron-right"
        />
      </div>
      <!-- 调试面板：入口/上下文参数 -->
      <div
        v-if="ctxOpen"
        class="border-t border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs"
      >
        <div class="flex justify-between py-0.5">
          <span class="text-muted-foreground">entry</span>
          <span class="font-mono text-primary">{{ ctx.entry }}</span>
        </div>
        <div class="flex justify-between py-0.5">
          <span class="text-muted-foreground">corpId</span>
          <span class="font-mono text-primary">{{ ctx.corpId ?? '-' }}</span>
        </div>
        <div v-if="!isGroupEntry" class="flex justify-between py-0.5">
          <span class="text-muted-foreground">external userid</span>
          <span class="font-mono text-primary">{{
            ctx.externalUserId ?? '-'
          }}</span>
        </div>
        <div v-if="isGroupEntry" class="flex justify-between py-0.5">
          <span class="text-muted-foreground">chatId</span>
          <span class="font-mono text-primary">{{ ctx.chatId ?? '-' }}</span>
        </div>
        <div class="mt-1.5 text-[11px] leading-5 text-muted-foreground">
          {{
            inWecomEnv()
              ? '企微内置 webview · js-sdk 真对接待配置可信域名后启用'
              : '浏览器开发环境 · URL 参数模拟会话上下文'
          }}
        </div>
        <button
          type="button"
          class="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-border py-1.5 text-[11px] text-muted-foreground active:opacity-80"
          @click="onLogout"
        >
          <IconifyIcon class="size-3.5" icon="lucide:log-out" />
          退出登录
        </button>
      </div>
    </div>

    <!-- 内容区 -->
    <main class="min-h-0 w-full flex-1">
      <RouterView />
    </main>

    <!-- 底部导航 -->
    <nav
      class="shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div class="flex w-full items-stretch">
        <button
          v-for="item in navItems"
          :key="item.path"
          type="button"
          class="relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]"
          :class="
            isActive(item.path) ? 'text-primary' : 'text-muted-foreground'
          "
          @click="onNav(item)"
        >
          <span
            v-if="isActive(item.path)"
            class="absolute top-0 h-0.5 w-6 rounded-b bg-primary"
          ></span>
          <IconifyIcon class="size-5" :icon="item.icon" />
          <span>{{ item.title }}</span>
        </button>
      </div>
    </nav>

    <!-- 登录过期重新登录 -->
    <AuthenticationLoginExpiredModal
      v-model:open="accessStore.loginExpired"
      :avatar="loginExpiredAvatar"
    >
      <LoginForm />
    </AuthenticationLoginExpiredModal>
  </div>
</template>
