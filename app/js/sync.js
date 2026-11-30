import {
  ENTRIES_PER_CREDIT_PACK,
  CREDITS_PER_ENTRY_PACK,
  PREMIUM_CREDIT_MULTIPLIER,
} from './config.js';
import { getSupabaseClient } from './catalog.js';

export const defaultGame = {
  entries: {},
  activityDays: [],
  streak: 0,
  longestStreak: 0,
  lastEntryDay: null,
  credits: 0,
  entryCreditPacksGranted: 0,
  claimedRewards: {},
  streakFreezes: 0,
  subscribed: false,
  premiumUntil: null,
  premiumSource: null,
  creditLedger: [],
  badges: [],
  premiumFreezeMonthGranted: null,
  lastActiveAt: null,
  purchasedCosmetics: [],
  activeTheme: 'default',
  drawingEntries: {},
  amoeEntries: {},
  entriesTowardInterstitial: 0,
};

export function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map((n) => Number(n));
  return new Date(y, (m || 1) - 1, d || 1);
}

function daysBetween(a, b) {
  const ms = parseDateKey(b).getTime() - parseDateKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

function uniqueDays(days) {
  return Array.from(new Set(days)).sort();
}

export function hasPremium(state, now = new Date()) {
  if (state.subscribed) return true;
  if (state.premiumUntil && new Date(state.premiumUntil).getTime() > now.getTime()) return true;
  return false;
}

function creditMultiplier(premium) {
  return premium ? PREMIUM_CREDIT_MULTIPLIER : 1;
}

function creditsForEntryPack(premium) {
  return CREDITS_PER_ENTRY_PACK * creditMultiplier(premium);
}

function ledgerId() {
  return `led_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function withLedger(state, type, amount, reason, meta) {
  const entry = {
    id: ledgerId(),
    at: new Date().toISOString(),
    type,
    amount,
    reason,
    meta,
  };
  return { ...state, creditLedger: [...(state.creditLedger || []), entry] };
}

function applyStreakOnEntry(state, today) {
  if (state.lastEntryDay === today) {
    return { streak: Math.max(state.streak, 1), freezesUsed: 0 };
  }
  if (!state.lastEntryDay) {
    return { streak: 1, freezesUsed: 0 };
  }
  const gap = daysBetween(state.lastEntryDay, today);
  if (gap <= 1) {
    return { streak: state.streak + 1, freezesUsed: 0 };
  }
  const missed = gap - 1;
  if (missed > 0 && state.streakFreezes >= missed) {
    return { streak: state.streak + 1, freezesUsed: missed };
  }
  return { streak: 1, freezesUsed: 0 };
}

function grantEntryPacks(state) {
  const count = Object.keys(state.entries).length;
  const packsEarned = Math.floor(count / ENTRIES_PER_CREDIT_PACK);
  const newPacks = packsEarned - (state.entryCreditPacksGranted || 0);
  if (newPacks <= 0) return state;
  const premium = hasPremium(state);
  const amount = newPacks * creditsForEntryPack(premium);
  let next = {
    ...state,
    credits: state.credits + amount,
    entryCreditPacksGranted: packsEarned,
  };
  next = withLedger(next, 'earn', amount, 'entry_pack', {
    packs: newPacks,
    entries: count,
    multiplier: creditMultiplier(premium),
  });
  return next;
}

function badgeFor(state) {
  const badges = new Set(state.badges || []);
  const n = Object.keys(state.entries).length;
  if (n >= 1) badges.add('First Entry');
  if (n >= 5) badges.add('Warming Up');
  if (n >= 12) badges.add('Reward Ready');
  if (n >= 25) badges.add('Sweep Pro');
  if (state.streak >= 3) badges.add('3-Day Streak');
  if (state.streak >= 7) badges.add('Week Warrior');
  if (state.streak >= 30) badges.add('Monthly Flame');
  if (state.credits >= 1) badges.add('Credit Earner');
  if (Object.keys(state.claimedRewards || {}).some((k) => k.startsWith('weekly:'))) badges.add('Weekly Claimed');
  if (Object.keys(state.claimedRewards || {}).some((k) => k.startsWith('monthly:'))) badges.add('Monthly Claimed');
  if (hasPremium(state)) badges.add('Premium Scout');
  return Array.from(badges);
}

export async function getSignedInUserId() {
  const client = getSupabaseClient();
  const { data } = await client.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function pullFavorites() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return {};
  const { data, error } = await client
    .from('favorites')
    .select('giveaway_id, saved_at')
    .eq('user_id', userId);
  if (error) {
    console.warn('Mad Loot: could not load saved giveaways', error.message);
    return {};
  }
  const out = {};
  for (const row of data ?? []) {
    out[row.giveaway_id] = row.saved_at;
  }
  return out;
}

export async function addFavorite(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to save giveaways.');
  const savedAt = new Date().toISOString();
  const { error } = await client.from('favorites').insert({
    user_id: userId,
    giveaway_id: giveawayId,
    saved_at: savedAt,
  });
  if (error) {
    // Unique violation means it is already saved.
    if (error.code === '23505' || /duplicate|already exists/i.test(error.message || '')) {
      return savedAt;
    }
    throw new Error(error.message || 'Could not save this giveaway.');
  }
  return savedAt;
}

export async function removeFavorite(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to update saved giveaways.');
  const { error } = await client
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('giveaway_id', giveawayId);
  if (error) throw new Error(error.message || 'Could not remove this saved giveaway.');
}

export async function pullGameFromCloud() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return null;

  const [profileRes, entriesRes, daysRes, claimsRes, ledgerRes] = await Promise.all([
    client.from('game_profiles').select('*').eq('user_id', userId).maybeSingle(),
    client.from('entries').select('giveaway_id, entered_at').eq('user_id', userId),
    client.from('activity_days').select('day').eq('user_id', userId),
    client.from('reward_claims').select('period_key, claimed_at').eq('user_id', userId),
    client.from('credit_ledger').select('id, ledger_type, amount, reason, meta, created_at').eq('user_id', userId),
  ]);

  const firstError = [profileRes, entriesRes, daysRes, claimsRes, ledgerRes].find((r) => r.error)?.error;
  if (firstError) {
    console.warn('Mad Loot: could not load rewards from the cloud', firstError.message);
    return null;
  }

  const row = profileRes.data;
  const entries = {};
  for (const item of entriesRes.data ?? []) {
    entries[item.giveaway_id] = item.entered_at;
  }
  const claimedRewards = {};
  for (const item of claimsRes.data ?? []) {
    claimedRewards[item.period_key] = item.claimed_at;
  }
  const creditLedger = (ledgerRes.data ?? []).map((item) => {
    const meta = (item.meta ?? {});
    const clientId = typeof meta.client_id === 'string' ? meta.client_id : String(item.id);
    const rest = { ...meta };
    delete rest.client_id;
    return {
      id: clientId,
      at: item.created_at,
      type: item.ledger_type,
      amount: item.amount,
      reason: item.reason,
      meta: Object.keys(rest).length ? rest : undefined,
    };
  });

  return {
    ...defaultGame,
    entries,
    activityDays: uniqueDays((daysRes.data ?? []).map((item) => item.day)),
    streak: row?.streak ?? 0,
    longestStreak: row?.longest_streak ?? 0,
    lastEntryDay: row?.last_entry_day ?? null,
    credits: row?.credits ?? 0,
    entryCreditPacksGranted: row?.entry_credit_packs_granted ?? 0,
    claimedRewards,
    streakFreezes: row?.streak_freezes ?? 0,
    subscribed: row?.subscribed ?? false,
    premiumUntil: row?.premium_until ?? null,
    premiumSource: row?.premium_source ?? null,
    creditLedger,
    badges: row?.badges ?? [],
    premiumFreezeMonthGranted: row?.premium_freeze_month_granted ?? null,
    lastActiveAt: row?.last_active_at ?? null,
    purchasedCosmetics: row?.purchased_cosmetics ?? [],
    activeTheme: row?.active_theme ?? 'default',
    drawingEntries: row?.drawing_entries ?? {},
    amoeEntries: row?.amoe_entries ?? {},
    entriesTowardInterstitial: row?.entries_toward_interstitial ?? 0,
  };
}

async function pushGameProfile(state, userId) {
  const client = getSupabaseClient();
  const { error } = await client.from('game_profiles').upsert(
    {
      user_id: userId,
      credits: state.credits,
      streak: state.streak,
      longest_streak: state.longestStreak,
      last_entry_day: state.lastEntryDay,
      streak_freezes: state.streakFreezes,
      entry_credit_packs_granted: state.entryCreditPacksGranted,
      subscribed: state.subscribed,
      premium_until: state.premiumUntil,
      premium_source: state.premiumSource,
      badges: state.badges,
      last_active_at: state.lastActiveAt,
      purchased_cosmetics: state.purchasedCosmetics,
      active_theme: state.activeTheme,
      drawing_entries: state.drawingEntries,
      amoe_entries: state.amoeEntries,
      entries_toward_interstitial: state.entriesTowardInterstitial,
      premium_freeze_month_granted: state.premiumFreezeMonthGranted,
    },
    { onConflict: 'user_id' },
  );
  if (error) console.warn('Mad Loot: could not save rewards to the cloud', error.message);
}

async function insertNewLedgerRows(state, userId, previousIds) {
  const client = getSupabaseClient();
  const fresh = (state.creditLedger || []).filter((entry) => !previousIds.has(entry.id));
  if (!fresh.length) return;
  const { error } = await client.from('credit_ledger').insert(
    fresh.map((entry) => ({
      user_id: userId,
      ledger_type: entry.type,
      amount: entry.amount,
      reason: entry.reason,
      meta: { ...(entry.meta ?? {}), client_id: entry.id },
      created_at: entry.at,
    })),
  );
  if (error) console.warn('Mad Loot: could not sync credit history', error.message);
}

/**
 * Mark a giveaway as entered using the same tables and streak rules as the mobile app:
 * entries, activity_days, and game_profiles (plus credit_ledger when a 12-entry pack is earned).
 */
export async function markEntered(giveawayId, currentGame) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to track entries.');

  const state = currentGame && currentGame.entries ? currentGame : (await pullGameFromCloud()) || { ...defaultGame };
  if (state.entries[giveawayId]) {
    return { state, already: true, message: 'Already logged' };
  }

  const today = localDateKey();
  const enteredAt = new Date().toISOString();
  const previousLedgerIds = new Set((state.creditLedger || []).map((e) => e.id));
  const { streak, freezesUsed } = applyStreakOnEntry(state, today);
  let next = {
    ...state,
    entries: { ...state.entries, [giveawayId]: enteredAt },
    activityDays: uniqueDays([...(state.activityDays || []), today]),
    lastEntryDay: today,
    streak,
    longestStreak: Math.max(state.longestStreak || 0, streak),
    streakFreezes: (state.streakFreezes || 0) - freezesUsed,
    lastActiveAt: enteredAt,
  };
  next = grantEntryPacks(next);
  next.badges = badgeFor(next);

  const { error: entryError } = await client.from('entries').insert({
    user_id: userId,
    giveaway_id: giveawayId,
    entered_at: enteredAt,
  });
  if (entryError) {
    if (entryError.code === '23505' || /duplicate|already exists/i.test(entryError.message || '')) {
      return { state: { ...state, entries: { ...state.entries, [giveawayId]: state.entries[giveawayId] || enteredAt } }, already: true, message: 'Already logged' };
    }
    throw new Error(entryError.message || 'Could not save this entry.');
  }

  const { error: dayError } = await client.from('activity_days').insert({ user_id: userId, day: today });
  if (dayError && dayError.code !== '23505' && !/duplicate|already exists/i.test(dayError.message || '')) {
    console.warn('Mad Loot: could not sync activity days', dayError.message);
  }

  await pushGameProfile(next, userId);
  await insertNewLedgerRows(next, userId, previousLedgerIds);

  let message = 'Entry logged!';
  if (freezesUsed) message = `Streak saved with ${freezesUsed} freeze${freezesUsed === 1 ? '' : 's'}!`;
  if (next.credits > state.credits) message = `Credit earned! You now have ${next.credits}.`;
  return { state: next, already: false, message, freezesUsed };
}

export async function pullProfile() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return null;
  const { data, error } = await client.from('profiles').select('*').eq('user_id', userId).maybeSingle();
  if (error) {
    console.warn('Mad Loot: could not load profile from the cloud', error.message);
    return null;
  }
  return data;
}

export async function enableEndingSoonAlerts(profile) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to set reminders.');
  const current = profile?.alerts && typeof profile.alerts === 'object' ? profile.alerts : {};
  const alerts = {
    enabled: true,
    newInArea: current.newInArea ?? true,
    endingSoon: true,
    bigPrizes: current.bigPrizes ?? true,
    frequency: current.frequency ?? 'daily',
    quietHoursEnabled: current.quietHoursEnabled ?? false,
    quietHoursStart: current.quietHoursStart ?? '22:00',
    quietHoursEnd: current.quietHoursEnd ?? '07:00',
    ...current,
    enabled: true,
    endingSoon: true,
  };
  const { error } = await client
    .from('profiles')
    .upsert({ user_id: userId, alerts }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message || 'Could not update reminders.');
  return alerts;
}
