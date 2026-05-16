/* eslint-disable no-restricted-globals */
import { clientsClaim } from 'workbox-core';
import {
  precacheAndRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  matchPrecache,
} from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate, NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

self.skipWaiting();
clientsClaim();

// Precache files injected by workbox during build
precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

const appShellHandler = createHandlerBoundToURL('/index.html');
const navigationStrategy = new NetworkFirst({
  cacheName: 'pages-cache',
  networkTimeoutSeconds: 4,
  plugins: [
    new CacheableResponsePlugin({ statuses: [0, 200] }),
    new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 24 * 60 * 60 }),
  ],
});

// Cache page navigations (HTML) with NetworkFirst strategy
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async (options) => {
    try {
      return await navigationStrategy.handle(options);
    } catch (_) {
      const shellResponse = await appShellHandler(options);
      if (shellResponse) return shellResponse;
      return matchPrecache('/offline.html');
    }
  }
);

// Cache CSS and JS with StaleWhileRevalidate
registerRoute(
  ({ request }) =>
    request.destination === 'style' || request.destination === 'script',
  new StaleWhileRevalidate({
    cacheName: 'static-resources',
    plugins: [
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  })
);

// Cache images with CacheFirst
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'images-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 }),
    ],
  })
);

// Cache fonts
registerRoute(
  ({ request }) => request.destination === 'font',
  new CacheFirst({
    cacheName: 'fonts-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 }),
    ],
  })
);

// Keep same-origin non-API JSON/text data available for offline UI (i18n, manifest, etc.).
registerRoute(
  ({ url, request }) => (
    request.method === 'GET'
    && url.origin === self.location.origin
    && request.destination === ''
    && !url.pathname.startsWith('/api/')
  ),
  new StaleWhileRevalidate({
    cacheName: 'ui-data-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 7 * 24 * 60 * 60 }),
    ],
  })
);
