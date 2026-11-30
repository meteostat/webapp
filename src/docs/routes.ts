import type { RouteRecordRaw } from 'vue-router';
import { localePath } from '~/i18n/path';

/**
 * /docs routes. A single catch-all child keeps the docs manifest out of the
 * main bundle: DocPage looks the route up lazily and renders the docs 404 for unknown paths.
 */
export const docsRoutes: RouteRecordRaw = {
  path: '/docs',
  component: () => import('./DocsLayout.vue'),
  children: [
    // The landing page is a regular doc (docs/overview.md, slug /)
    { path: '', name: 'DocsIndex', component: () => import('./DocPage.vue') },
    // Moved pages (the worker answers these with a 301)
    { path: 'overview', redirect: '/docs' },
    { path: 'donate', redirect: () => localePath('/donate') },
    { path: 'examples/:rest(.*)*', redirect: (to) => ['/docs/cookbook', ...[to.params.rest ?? []].flat()].join('/') },
    { path: ':path(.*)*', name: 'Doc', component: () => import('./DocPage.vue') }
  ]
};
