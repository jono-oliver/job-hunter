import { createRouter, createWebHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: () => import('./views/OverviewView.vue') },
    { path: '/roles/new', name: 'role-new', component: () => import('./views/RoleEditView.vue') },
    {
      path: '/roles/:id',
      name: 'role',
      component: () => import('./views/RoleView.vue'),
      props: (r) => ({ id: Number(r.params.id) }),
    },
    {
      path: '/roles/:id/edit',
      name: 'role-edit',
      component: () => import('./views/RoleEditView.vue'),
      props: (r) => ({ id: Number(r.params.id) }),
    },
    {
      path: '/pipeline/:status(saved|applied)',
      name: 'pipeline',
      component: () => import('./views/PipelineView.vue'),
      props: true,
    },
    { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue') },
  ],
})
