import {
  appCopyrightPreferences,
  defineOverridesPreferences,
} from '@vben/preferences';

/**
 * @description 项目配置文件
 * 只需要覆盖项目中的一部分配置，不需要的配置不用覆盖，会自动使用默认配置
 * !!! 更改配置后请清空缓存，否则可能不生效
 */
export const overridesPreferences = defineOverridesPreferences({
  // overrides
  app: {
    // 侧边栏 H5 页面全部为静态路由，不从后端获取动态菜单
    accessMode: 'frontend',
    // H5 即企微侧边栏：登录后与根路径均落到侧边栏（无独立主页）
    defaultHomePath: '/sidebar',
    name: import.meta.env.VITE_APP_TITLE,
  },
  theme: {
    mode: 'light',
  },
  copyright: appCopyrightPreferences,
});
