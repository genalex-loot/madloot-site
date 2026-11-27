/**
 * Public Mad Loot web-app config.
 * The URL and anon/publishable key are safe to ship in the client
 * (same values as the mobile app). Never add a service-role key here.
 */
export const SUPABASE_URL = 'https://lugritvyzepietmcobdw.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1Z3JpdHZ5emVwaWV0bWNvYmR3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxNzMzMDgsImV4cCI6MjExMDc0OTMwOH0.e_i8NrF7QRZwTM_JSxafGyU8CJwAlYkdsWjx-ICUqno';

export const SITE_URL = 'https://getmadloot.com';
export const APP_PATH = '/app/';

/** Password-reset and confirmation emails return here. */
export function getAuthRedirectUrl() {
  const origin = window.location.origin;
  if (origin.includes('getmadloot.com') || origin.includes('github.io')) {
    return `${SITE_URL}${APP_PATH}`;
  }
  return `${origin}${APP_PATH}`;
}

export const LEGAL = {
  privacy: '/privacy.html',
  terms: '/terms.html',
  support: '/support.html',
  home: '/',
};

export const SPONSOR = 'GenAlex Industries LLC (Mad Loot)';
export const TAGLINE = 'Find giveaways to enter.';

/** Same threshold the mobile app uses when scoring “big prize” listings. */
export const HIGH_VALUE_MIN = 500;
/** Ending Soon chip: still open and ends within this many days. */
export const ENDING_SOON_DAYS = 7;
export const CACHE_TTL_MS = 60_000;
export const PAGE_SIZE = 1000;
export const ENTRIES_PER_CREDIT_PACK = 12;
export const CREDITS_PER_ENTRY_PACK = 1;
export const PREMIUM_CREDIT_MULTIPLIER = 2;
