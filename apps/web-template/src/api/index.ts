/**
 * 接口汇总出口。
 *
 * `core/` 为脚手架必需（登录鉴权 / 菜单 / 用户信息 / 上传），
 * `system-dict` 为平台级通用能力；业务接口请新建 `src/api/<module>.ts`
 * 并在此追加导出。
 */
export * from './core';
export * from './system-dict';
