import { createRouter, createWebHistory, type RouteLocationRaw } from 'vue-router';
import { useAuthStore } from '../stores/auth';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('../views/HomeView.vue'), meta: { standalone: true } },
    { path: '/login', redirect: { name: 'home', query: { auth: 'login' } } },
    { path: '/register', redirect: { name: 'home', query: { auth: 'register' } } },
    { path: '/dashboard', name: 'dashboard', component: () => import('../views/DashboardView.vue'), meta: { private: true, standalone: true } },
    { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue'), meta: { private: true, standalone: true } },
    { path: '/admin', name: 'admin', component: () => import('../views/AdminView.vue'), meta: { private: true, admin: true, standalone: true } },
    { path: '/cards/new/christmas-01', name: 'card-new-christmas-01', component: () => import('../views/ChristmasCardEditorView.vue'), meta: { private: true, standalone: true } },
    { path: '/cards/new/christmas-neon', name: 'card-new-christmas-neon', component: () => import('../views/ChristmasNeonEditorView.vue'), meta: { private: true, standalone: true, variant: 'pink' } },
    { path: '/cards/new/christmas-neon-2', name: 'card-new-christmas-neon-2', component: () => import('../views/ChristmasNeonEditorView.vue'), meta: { private: true, standalone: true, variant: 'ice' } },
    { path: '/cards/:id/edit', name: 'card-edit', component: () => import('../views/ChristmasCardEditorView.vue'), meta: { private: true, standalone: true } },
    { path: '/c/:slug', name: 'public-card', component: () => import('../views/PublicCardView.vue'), meta: { standalone: true } },
    { path: '/demo/christmas-01', name: 'demo-christmas-01', component: () => import('../views/ChristmasDemoView.vue'), meta: { standalone: true } },
    { path: '/demo/christmas-neon', name: 'demo-christmas-neon', component: () => import('../views/ChristmasNeonDemoView.vue'), meta: { standalone: true, variant: 'pink' } },
    { path: '/demo/christmas-neon-2', name: 'demo-christmas-neon-2', component: () => import('../views/ChristmasNeonDemoView.vue'), meta: { standalone: true, variant: 'ice' } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

export function afterLogin(value: unknown): RouteLocationRaw {
  const isAdmin = useAuthStore().user?.role === 'ADMIN';
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') &&
      !value.includes('\\') && Array.from(value).every((character) => character >= ' ')) {
    const target = router.resolve(value);
    if (isAdmin) {
      if (target.meta.admin) return target.fullPath;
      return { name: 'admin' };
    }
    if (target.meta.private || target.name === 'home') return target.fullPath;
  }
  return isAdmin ? { name: 'admin' } : { name: 'dashboard' };
}

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (to.meta.private || to.meta.guest) await auth.restore();
  if (to.meta.private && !auth.authenticated) {
    return { name: 'home', query: { auth: 'login', redirect: to.fullPath } };
  }
  if (to.meta.admin && auth.user?.role !== 'ADMIN') return { name: 'dashboard' };
  if (to.meta.private && !to.meta.admin && auth.user?.role === 'ADMIN') return { name: 'admin' };
  if (to.meta.guest && auth.authenticated) return afterLogin(to.query.redirect);
});
