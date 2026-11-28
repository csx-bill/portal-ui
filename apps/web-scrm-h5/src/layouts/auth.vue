<script lang="ts" setup>
import { IconifyIcon } from '@vben/icons';
import {
  AuthenticationColorToggle,
  LanguageToggle,
  ThemeToggle,
} from '@vben/layouts';
import { usePreferences } from '@vben/preferences';

import { $t } from '#/locales';

/**
 * 认证页布局（登录等 auth 子路由共用）。
 *
 * 移动优先的单列设计：全屏品牌渐变背景 + 居中毛玻璃卡片，所有宽度一致
 * （侧边栏 H5 面向手机与企微 webview，不再提供桌面左右分栏与布局切换）。
 * 品牌渐变由主题变量 --primary 驱动，切主题色/明暗模式整页联动。
 */
const { isDark } = usePreferences();
</script>

<template>
  <div
    class="relative flex min-h-dvh select-none flex-col overflow-hidden"
    :class="{ dark: isDark }"
  >
    <!-- 全屏品牌渐变背景 + 装饰 -->
    <div class="auth-brand absolute inset-0 overflow-hidden">
      <div
        class="absolute top-[14%] left-[10%] size-24 rotate-12 rounded-3xl rounded-bl-md bg-white/10"
      ></div>
      <div
        class="absolute top-[8%] right-[12%] size-14 -rotate-6 rounded-2xl rounded-br-md bg-white/10"
      ></div>
      <div
        class="absolute bottom-[18%] left-[16%] size-16 -rotate-3 rounded-2xl rounded-bl-md bg-white/10"
      ></div>
      <div
        class="absolute right-[10%] bottom-[10%] size-28 rotate-6 rounded-3xl rounded-br-md bg-white/5"
      ></div>
      <div
        class="absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl"
      ></div>
      <div
        class="absolute -bottom-32 -left-20 size-96 rounded-full bg-[#7cb1ff]/30 blur-3xl"
      ></div>
      <div class="auth-dots absolute inset-0"></div>
    </div>

    <!-- 顶栏：品牌 + 语言/主题/主题色切换 -->
    <header
      class="relative z-10 flex items-center justify-between px-5 py-4 sm:px-8"
    >
      <div class="flex items-center gap-2.5">
        <div class="flex-center size-9 rounded-xl bg-white/15 backdrop-blur-sm">
          <IconifyIcon
            class="size-5 text-white"
            icon="lucide:message-square-more"
          />
        </div>
        <span class="text-base font-semibold tracking-wide text-white">
          新企通 SCRM
        </span>
      </div>
      <div
        class="flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 backdrop-blur-sm"
      >
        <AuthenticationColorToggle />
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </header>

    <!-- 表单卡片 -->
    <main
      class="relative z-10 flex flex-1 items-center justify-center px-5 pb-6"
    >
      <div
        class="w-full max-w-sm rounded-2xl border border-white/25 bg-white/90 p-7 shadow-2xl backdrop-blur-md dark:border-white/10 dark:bg-card/90 sm:p-8"
      >
        <RouterView v-slot="{ Component, route }">
          <Transition appear mode="out-in" name="slide-right">
            <KeepAlive :include="['Login']">
              <component
                :is="Component"
                :key="route.fullPath"
                class="mx-auto w-full"
              />
            </KeepAlive>
          </Transition>
        </RouterView>
      </div>
    </main>

    <!-- 底部版权 -->
    <footer class="relative z-10 pb-4 text-center text-xs text-white/50">
      © 2026 新企通 SCRM · {{ $t('login.copyright') }}
    </footer>
  </div>
</template>

<style scoped>
/**
 * 品牌渐变：以主题变量 --primary 驱动整面配色，
 * 切换主题色/明暗模式时整页联动（对齐 vben 原版行为）。
 * 亮色：主题色渐变叠在深蓝底上；暗色：近黑底 + 主题色光晕。
 */
.auth-brand {
  background:
    radial-gradient(
      120% 90% at 100% 0%,
      rgb(255 255 255 / 16%) 0%,
      transparent 52%
    ),
    radial-gradient(
      110% 80% at 0% 100%,
      rgb(255 255 255 / 6%) 0%,
      transparent 58%
    ),
    linear-gradient(
      158deg,
      hsl(var(--primary) / 92%) 0%,
      hsl(var(--primary) / 78%) 50%,
      hsl(var(--primary) / 62%) 100%
    ),
    linear-gradient(158deg, #123f9e 0%, #0b1c3d 100%);
}

.dark {
  .auth-brand {
    background:
      radial-gradient(
        120% 90% at 100% 0%,
        hsl(var(--primary) / 35%) 0%,
        transparent 55%
      ),
      radial-gradient(
        110% 80% at 0% 100%,
        rgb(0 0 0 / 40%) 0%,
        transparent 58%
      ),
      #070709;
  }
}

/** 装饰点阵 */
.auth-dots {
  background-image: radial-gradient(
    rgb(255 255 255 / 14%) 1px,
    transparent 1px
  );
  background-size: 26px 26px;
  mask-image: linear-gradient(to top, black, transparent 70%);
}

/** 表单进场动画：右侧滑入 */
.slide-right-enter-active,
.slide-right-leave-active {
  transition:
    transform 0.35s ease-in-out,
    opacity 0.3s ease-in-out;
}

.slide-right-enter-from {
  opacity: 0;
  transform: translateX(24px);
}

.slide-right-leave-to {
  opacity: 0;
  transform: translateX(-24px);
}
</style>
