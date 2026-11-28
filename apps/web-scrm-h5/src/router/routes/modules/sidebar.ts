import type { RouteRecordRaw } from 'vue-router';

import { $t } from '#/locales';

/**
 * 企微聊天侧边栏（/sidebar）。
 *
 * noBasicLayout：accessible.ts 会把本路由注册为顶层路由，
 * 不挂到 Root（H5Layout）下——侧边栏有自己的上下文条+底部导航壳。
 * 入口参数（corpId/externalUserId/chatId/entry）由布局解析，
 * redirect 按上下文落点：单聊→画像、群聊→群详情、工作台→客户列表。
 */
const routes: RouteRecordRaw[] = [
  {
    component: () => import('#/layouts/sidebar.vue'),
    meta: {
      hideInMenu: true,
      hideInTab: true,
      noBasicLayout: true,
      title: '企微侧边栏',
    },
    name: 'SidebarRoot',
    path: '/sidebar',
    redirect: (to) => {
      const q = (to.query ?? {}) as Record<string, string>;
      if (q.chatId) return '/sidebar/group';
      if (q.externalUserId) return '/sidebar/customer';
      return '/sidebar/customer-list';
    },
    children: [
      {
        component: () => import('#/views/sidebar/customer.vue'),
        meta: { hideInMenu: true, title: $t('sidebar.customer') },
        name: 'SidebarCustomer',
        path: 'customer',
      },
      {
        component: () => import('#/views/sidebar/customer-list.vue'),
        meta: { hideInMenu: true, title: $t('sidebar.customerList') },
        name: 'SidebarCustomerList',
        path: 'customer-list',
      },
      {
        component: () => import('#/views/sidebar/script.vue'),
        meta: { hideInMenu: true, title: $t('sidebar.script') },
        name: 'SidebarScript',
        path: 'script',
      },
      {
        component: () => import('#/views/sidebar/material.vue'),
        meta: { hideInMenu: true, title: $t('sidebar.material') },
        name: 'SidebarMaterial',
        path: 'material',
      },
      {
        component: () => import('#/views/sidebar/group.vue'),
        meta: { hideInMenu: true, title: $t('sidebar.group') },
        name: 'SidebarGroup',
        path: 'group',
      },
    ],
  },
];

export default routes;
