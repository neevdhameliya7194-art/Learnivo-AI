import { Platform } from 'react-native';

/**
 * Web only: link the PWA manifest and register the offline service worker.
 * Skipped in development so hot reload is never served stale files.
 */
export function setupPwa() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const head = document.head;
  if (!head.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/manifest.webmanifest';
    head.appendChild(link);
  }
  const meta = (name: string, content: string) => {
    if (head.querySelector(`meta[name="${name}"]`)) return;
    const m = document.createElement('meta');
    m.name = name;
    m.content = content;
    head.appendChild(m);
  };
  meta('theme-color', '#0B1325');
  meta('description', 'Learn Beyond Limits. Free AI learning companion for engineering & IT students.');
  meta('apple-mobile-web-app-capable', 'yes');
  meta('apple-mobile-web-app-title', 'Learnivo');
  if (!head.querySelector('link[rel="apple-touch-icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'apple-touch-icon';
    icon.href = '/icons/pwa-192.png';
    head.appendChild(icon);
  }
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!__DEV__ && secure && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((e: unknown) => console.warn('Service worker registration failed', e));
  }
}
