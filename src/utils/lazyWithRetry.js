import { lazy } from 'react';

const RELOAD_STORAGE_KEY = 'silapa_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

/**
 * Detect Vite / browser dynamic import & CSS preload errors caused by stale
 * hashed asset chunks after a fresh deployment.
 */
export const isChunkLoadError = (error) => {
  if (!error) return false;
  const name = String(error?.name || '');
  const message = String(error?.message || error || '');
  if (name === 'ChunkLoadError') return true;
  return (
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Loading chunk [\w-]+ failed/i.test(message) ||
    /Loading CSS chunk [\w-]+ failed/i.test(message) ||
    /Unable to preload CSS/i.test(message)
  );
};

/**
 * Safely reload the page at most once within the cooldown window to recover
 * from a stale asset manifest after deployment without risking a reload loop.
 */
export const reloadOnceForChunkError = (
  storage = typeof window !== 'undefined' ? window.sessionStorage : null,
  reloadFn = typeof window !== 'undefined' ? () => window.location.reload() : null,
  now = Date.now()
) => {
  try {
    const last = Number(storage?.getItem(RELOAD_STORAGE_KEY) || 0);
    if (last && now - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    storage?.setItem(RELOAD_STORAGE_KEY, String(now));
  } catch {
    if (typeof window !== 'undefined') {
      if (window.__silapaChunkReloaded) return false;
      window.__silapaChunkReloaded = true;
    }
  }

  if (typeof reloadFn === 'function') {
    reloadFn();
    return true;
  }
  return false;
};

/**
 * Drop-in replacement for React.lazy() that transparently reloads once when a
 * newly deployed bundle invalidates previously cached chunk filenames.
 */
export const lazyWithRetry = (importer) =>
  lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error) && reloadOnceForChunkError()) {
        // Keep Suspense fallback mounted while browser refreshes into the latest build
        return new Promise(() => {});
      }
      throw error;
    }
  });

/**
 * Register Vite's official `vite:preloadError` listener so dynamic preload
 * failures after a deploy recover automatically before reaching ErrorBoundary.
 */
export const installPreloadErrorRecovery = () => {
  if (typeof window === 'undefined') return;
  if (window.__silapaPreloadRecoveryInstalled) return;
  window.__silapaPreloadRecoveryInstalled = true;

  window.addEventListener('vite:preloadError', (event) => {
    event?.preventDefault?.();
    reloadOnceForChunkError();
  });
};
