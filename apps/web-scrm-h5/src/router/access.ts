import type { GenerateMenuAndRoutesOptions } from '@vben/types';

import { generateAccessible } from '@vben/access';
import { preferences } from '@vben/preferences';

/**
 * 侧边栏 H5 所有页面均为静态路由（/sidebar/*、/auth/*），
 * 不从后端获取动态菜单路由——纯前端模式按角色过滤静态路由即可。
 */
async function generateAccess(options: GenerateMenuAndRoutesOptions) {
  return await generateAccessible(preferences.app.accessMode, options);
}

export { generateAccess };
