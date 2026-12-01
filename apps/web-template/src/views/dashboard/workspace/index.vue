<script lang="ts" setup>
import { computed } from 'vue';

import { Page } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';
import { preferences } from '@vben/preferences';

import { $t } from '#/locales';

/**
 * 欢迎页（脚手架默认首页，无接口依赖）。
 *
 * 基于本模板新建业务应用时，直接替换为本项目的业务首页即可；
 * 路由定义见 src/router/routes/modules/dashboard.ts。
 */
defineOptions({ name: 'DashboardWorkspace' });

/** 新建业务页面速查：文件位置与用途 */
const guides = computed(() => [
  {
    description: $t('dashboard.guide.viewDesc'),
    icon: 'lucide:layout-template',
    path: 'src/views/<module>/',
    title: $t('dashboard.guide.view'),
  },
  {
    description: $t('dashboard.guide.apiDesc'),
    icon: 'lucide:plug',
    path: 'src/api/<module>.ts',
    title: $t('dashboard.guide.api'),
  },
  {
    description: $t('dashboard.guide.routeDesc'),
    icon: 'lucide:route',
    path: 'src/router/routes/modules/<module>.ts',
    title: $t('dashboard.guide.route'),
  },
  {
    description: $t('dashboard.guide.localeDesc'),
    icon: 'lucide:languages',
    path: 'src/locales/langs/{zh-CN,en-US}/<module>.json',
    title: $t('dashboard.guide.locale'),
  },
]);

/** 脚手架内置能力 */
const stackItems = computed(() => $t('dashboard.stack').split(','));
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full flex-col gap-3 overflow-auto pr-3">
      <!-- 欢迎卡片 -->
      <div class="rounded-md border bg-card p-6">
        <div class="flex items-center gap-3">
          <div class="flex-center size-12 rounded-xl bg-primary/10">
            <IconifyIcon
              class="size-6 text-primary"
              icon="lucide:layout-grid"
            />
          </div>
          <div>
            <h2 class="text-lg font-semibold">{{ preferences.app.name }}</h2>
            <p class="text-sm text-muted-foreground">
              {{ $t('dashboard.welcomeDesc') }}
            </p>
          </div>
        </div>
      </div>

      <!-- 新建页面速查 -->
      <div class="rounded-md border bg-card p-4">
        <div class="mb-3 text-sm font-medium">
          {{ $t('dashboard.guideTitle') }}
        </div>
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div
            v-for="item in guides"
            :key="item.title"
            class="flex flex-col gap-2 rounded-md border bg-background p-3"
          >
            <div class="flex items-center gap-2">
              <div class="flex-center size-7 rounded-lg bg-primary/10">
                <IconifyIcon class="size-3.5 text-primary" :icon="item.icon" />
              </div>
              <span class="text-sm font-medium">{{ item.title }}</span>
            </div>
            <div class="text-xs text-muted-foreground">
              {{ item.description }}
            </div>
            <code
              class="w-fit rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all"
            >
              {{ item.path }}
            </code>
          </div>
        </div>
      </div>

      <!-- 脚手架能力 -->
      <div class="rounded-md border bg-card p-4">
        <div class="mb-3 text-sm font-medium">
          {{ $t('dashboard.stackTitle') }}
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <span
            v-for="item in stackItems"
            :key="item"
            class="rounded-md bg-muted px-2 py-1"
          >
            {{ item.trim() }}
          </span>
        </div>
        <div
          class="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground"
        >
          <IconifyIcon class="mt-0.5 size-3.5 shrink-0" icon="lucide:info" />
          <span>{{ $t('dashboard.remoteHint') }}</span>
        </div>
      </div>
    </div>
  </Page>
</template>
