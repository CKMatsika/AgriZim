/**
 * Progressive Web App (PWA) for AGRIVI AI Engage
 * Mobile-first web interface that complements WhatsApp functionality
 */

import express from 'express';
import path from 'path';

const router = express.Router();

// Serve PWA manifest
router.get('/manifest.json', (req, res) => {
  res.json({
    name: 'AGRIVI AI Engage',
    short_name: 'AGRIVI',
    description: 'Intelligent agricultural assistant for Zimbabwean farmers',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#2d5a27',
    icons: [
      {
        src: '/icons/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    categories: ['business', 'productivity', 'utilities'],
    lang: 'en',
    dir: 'ltr',
  });
});

// Serve service worker for offline functionality
router.get('/sw.js', (req, res) => {
  res.type('application/javascript').send(`
// AGRIVI AI Engage Service Worker
const CACHE_NAME = 'agrivi-pwa-v1';
const STATIC_CACHE_URLS = [
  '/',
  '/offline.html',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_CACHE_URLS);
    })
  );
});

// Fetch event - serve cached content when offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // Return cached version if available
      if (cachedResponse) {
        return cachedResponse;
      }

      // Otherwise, fetch from network
      return fetch(event.request).then((response) => {
        // Don't cache non-successful responses
        if (!response.ok) {
          return response;
        }

        // Clone the response before caching
        const responseToCache = response.clone();

        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });

        return response;
      }).catch(() => {
        // Return offline page for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('/offline.html');
        }
      });
    })
  );
});

// Background sync for offline form submissions
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(syncOfflineData());
  }
});

async function syncOfflineData() {
  // Sync offline data when connection is restored
  const offlineData = await getStoredOfflineData();

  for (const data of offlineData) {
    try {
      await submitData(data);
      await removeStoredOfflineData(data.id);
    } catch (error) {
      console.error('Failed to sync offline data:', error);
    }
  }
}
`);
});

// API routes for PWA functionality
router.get('/api/pwa/user/profile', async (req, res) => {
  // Get user profile for PWA
  res.json({
    id: 'user_123',
    name: 'John Farmer',
    phone: '+263771234567',
    location: 'Harare',
    subscription_tier: 'premium',
  });
});

router.get('/api/pwa/dashboard', async (req, res) => {
  // Get dashboard data for PWA
  res.json({
    weather: {
      temperature: 24,
      condition: 'Partly Cloudy',
      location: 'Harare',
    },
    market_prices: [
      { crop: 'Maize', price: 380, trend: 'up' },
      { crop: 'Tobacco', price: 2500, trend: 'stable' },
    ],
    recent_activity: [
      { type: 'weather_query', timestamp: new Date() },
      { type: 'market_query', timestamp: new Date() },
    ],
  });
});

router.post('/api/pwa/offline/submit', async (req, res) => {
  // Handle offline form submissions
  const { type, data } = req.body;

  // Store for later sync when online
  const offlineData = {
    id: Date.now().toString(),
    type,
    data,
    timestamp: new Date(),
  };

  // In production, store in IndexedDB
  console.log('Offline data stored:', offlineData);

  res.json({ success: true, id: offlineData.id });
});

export default router;
