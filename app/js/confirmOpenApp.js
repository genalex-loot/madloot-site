import { APP_DEEP_LINK, APP_STORE_URL, PLAY_STORE_URL } from './config.js';

const FLAG_KEY = 'madloot.confirmOpenApp';
const DISMISS_KEY = 'madloot.confirmOpenApp.dismissed';
const FALLBACK_MS = 1500;

function read(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Private mode can block sessionStorage; the banner still works for this page load.
  }
}

export function rememberSignupConfirmation() {
  write(FLAG_KEY, '1');
}

export function shouldShowConfirmOpenApp() {
  return read(FLAG_KEY) === '1' && read(DISMISS_KEY) !== '1';
}

export function dismissConfirmOpenApp() {
  write(DISMISS_KEY, '1');
}

export function hasStoreListingUrls() {
  return Boolean(APP_STORE_URL || PLAY_STORE_URL);
}

function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent || '');
}

export function isMobileDevice() {
  return isIOS() || isAndroid();
}

function storeUrlForDevice() {
  if (isIOS() && APP_STORE_URL) return APP_STORE_URL;
  if (isAndroid() && PLAY_STORE_URL) return PLAY_STORE_URL;
  return '';
}

/**
 * On iPhone or Android, try the Mad Loot app deep link. If the app does not
 * open within about 1.5s, fall back to a store listing when one exists.
 * On desktop, or when store URLs are still placeholders, do not invent a
 * listing — the page already notes that the stores are coming soon.
 */
export function openMadLootApp(event) {
  if (!isMobileDevice()) {
    event?.preventDefault();
    const fallback = APP_STORE_URL || PLAY_STORE_URL;
    if (fallback) window.location.href = fallback;
    return { attemptedDeepLink: false, usedStoreFallback: Boolean(fallback) };
  }

  let opened = false;
  const onHide = () => {
    if (document.hidden) opened = true;
  };
  document.addEventListener('visibilitychange', onHide);

  window.setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide);
    if (opened || document.hidden) return;
    const storeUrl = storeUrlForDevice();
    if (storeUrl) window.location.href = storeUrl;
  }, FALLBACK_MS);

  // Let the <a href="madloot://"> default run so the OS can open the app.
  // If it does not, the timer above falls back to a store URL when one exists.
  return { attemptedDeepLink: true, usedStoreFallback: false };
}
