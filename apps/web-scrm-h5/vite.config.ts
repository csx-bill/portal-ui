import { defineConfig } from '@vben/vite-config';

import { loadEnv } from 'vite';

// antdv-next 被排除预打包后，其依赖（如 @v-c/picker）会以源码形式直供，
// 而它们 import 的 dayjs 插件是 CJS 文件——以往由 esbuild 预打包完成
// CJS→ESM interop，现在需要显式把这些插件声明为预构建入口，
// 否则浏览器侧会报 "does not provide an export named 'default'"。
const preBundledDeps = [
  'dayjs/plugin/advancedFormat',
  'dayjs/plugin/customParseFormat',
  'dayjs/plugin/localeData',
  'dayjs/plugin/weekOfYear',
  'dayjs/plugin/weekYear',
  'dayjs/plugin/weekday',
];

export default defineConfig(async ({ mode }) => {
  loadEnv(mode, process.cwd());

  return {
    application: {
      vxeTableLazyImport: false,
    },
    vite: {
      optimizeDeps: {
        include: preBundledDeps,
      },
      server: {
        proxy: {
          '/api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api/, ''),
            // 代理目标地址
            target: 'http://localhost:8080',
            ws: true,
          },
          // 上传接口下发的文件地址形如 /{bucket}/{clientId}/{dir}/{fileName}
          // （桶名默认 local，见后端 FileProperties.bucketName）。
          // 本地开发没有 nginx，该前缀由应用直接服务（LocalFileResourceConfig）；
          // 生产环境这个前缀会被 nginx 截走，不会进到应用。
          '/local': {
            changeOrigin: true,
            target: 'http://localhost:8080',
          },
        },
      },
    },
  };
});
