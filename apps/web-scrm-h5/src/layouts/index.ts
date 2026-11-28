const AuthPageLayout = () => import('./auth.vue');
const SidebarLayout = () => import('./sidebar.vue');

const IFrameView = () => import('@vben/layouts').then((m) => m.IFrameView);

export { AuthPageLayout, IFrameView, SidebarLayout };
