import {
  ENTRIES_PER_CREDIT_PACK,
  CREDITS_PER_ENTRY_PACK,
  PREMIUM_CREDIT_MULTIPLIER,
} from './config.js';
import { getSupabaseClient } from './catalog.js';
import { mapProfileRow, profileToRow, REWARD_TIERS, creditsForTier, levelLabel } from '../config/rewards.js';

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
  entryLevelAwarded: 0,
};

export function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateKey(key) {
  const [y, m, d] = String(key).split('-').map((n) => Number(n));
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
    entryLevelAwarded: row?.entry_level ?? 0,
  };
}

/**
 * Mark a giveaway as entered. The server (record_entries RPC) records the entry, the ET activity
 * day and the entry streak, and awards any entry credits. Credits can't be written from the browser.
 */
export async function markEntered(giveawayId, currentGame) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to track entries.');

  const before = currentGame && currentGame.entries ? currentGame : (await pullGameFromCloud()) || { ...defaultGame };
  if (before.entries[giveawayId]) {
    return { state: before, already: true, message: 'Already logged' };
  }

  const { data, error } = await client.rpc('record_entries', { p_giveaway_ids: [giveawayId] });
  if (error) throw new Error(error.message || 'Could not save this entry.');
  const result = Array.isArray(data) ? data[0] : data;
  const state = (await pullGameFromCloud()) || before;
  if (!result || !result.ok) {
    return { state, already: false, message: (result && result.message) || 'Could not save this entry.' };
  }
  if (result.already) return { state, already: true, message: 'Already logged' };
  const freezesUsed = result.freezes_used || 0;
  let message = 'Entry logged!';
  if (freezesUsed) message = `Streak saved with ${freezesUsed} freeze${freezesUsed === 1 ? '' : 's'}!`;
  if ((result.credits || 0) > 0) message = `Credit earned! You now have ${state.credits}.`;
  // The database pays level bonuses and tells us when a level was just reached.
  let levelUp = null;
  if (result.level_up) {
    levelUp = {
      level: result.level_up.level,
      credits: result.level_up.credits,
      baseCredits: result.level_up.base_credits ?? result.level_up.credits,
      multiplier: result.level_up.multiplier ?? 1,
    };
    message = `${levelLabel(levelUp.level)} reached! +${levelUp.credits} credits`;
  }
  return { state, already: false, message, freezesUsed, levelUp };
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


function unwrapRpc(data) {
  if (Array.isArray(data)) return data[0] ?? data;
  return data;
}

export function etToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function startOfWeekSunday(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function periodKeyFor(kind, day = etToday()) {
  const d = parseDateKey(day);
  if (kind === 'daily') return `daily:${day}`;
  if (kind === 'weekly') return `weekly:${startOfWeekSunday(d)}`;
  if (kind === 'monthly') return `monthly:${day.slice(0, 7)}`;
  if (kind === 'quarterly') {
    const q = Math.floor(d.getMonth() / 3) + 1;
    return `quarterly:${d.getFullYear()}-Q${q}`;
  }
  return `annual:${String(d.getFullYear())}`;
}

export function progressForTier(state, tierId, today = etToday()) {
  const tier = REWARD_TIERS.find((t) => t.id === tierId);
  if (!tier) throw new Error('Unknown reward tier');
  const periodKey = periodKeyFor(tierId, today);
  const current = (state.activityDays || []).filter((day) => periodKeyFor(tierId, day) === periodKey).length;
  const claimedAt = (state.claimedRewards || {})[periodKey] ?? null;
  const claimed = Boolean(claimedAt);
  const premium = hasPremium(state);
  const credits = creditsForTier(tier.credits, premium);
  return {
    tierId,
    periodKey,
    current,
    threshold: tier.threshold,
    baseCredits: tier.credits,
    credits,
    multiplier: premium ? 2 : 1,
    claimable: !claimed && current >= tier.threshold,
    claimed,
    claimedAt,
    name: tier.name,
    emoji: tier.emoji,
    description: tier.description,
    periodLabel: tier.periodLabel,
  };
}

export function allTierProgress(state, today = etToday()) {
  return REWARD_TIERS.map((t) => progressForTier(state, t.id, today));
}

async function refreshGameAfterRpc() {
  return (await pullGameFromCloud()) || { ...defaultGame };
}

export async function callGameRpc(fn, args = {}) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to continue.');
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(error.message || 'Something went wrong.');
  const result = unwrapRpc(data) || {};
  const state = await refreshGameAfterRpc();
  return { result, state };
}

export async function syncGameAccount() {
  try {
    return await callGameRpc('sync_game_account');
  } catch (err) {
    console.warn('Mad Loot: could not sync game account', err.message);
    return { result: { ok: false }, state: (await pullGameFromCloud()) || { ...defaultGame } };
  }
}

export async function claimStreakReward(tierId) {
  return callGameRpc('claim_streak_reward', { p_tier: tierId });
}

export async function claimProfileBonus() {
  return callGameRpc('claim_profile_bonus');
}

export async function redeemBonusCode(code) {
  return callGameRpc('redeem_bonus_code', { p_code: code });
}

export async function buyStoreItem(itemId) {
  return callGameRpc('buy_store_item', { p_item_id: itemId });
}

export async function redeemPremiumMonth() {
  return callGameRpc('redeem_premium_month');
}

export async function recordAmoeEntry() {
  return callGameRpc('record_amoe_entry');
}

export async function lootCheckIn() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return null;
  const { data, error } = await client.rpc('daily_loot_check_in');
  if (error) {
    console.warn('Mad Loot: slots check-in failed', error.message);
    return null;
  }
  return unwrapRpc(data);
}

export async function claimLootPlay(requestId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to play Loot Slots.');
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await client.rpc('claim_daily_loot_play', {
      p_game: 'slots',
      p_client_request_id: requestId,
    });
    if (!error) {
      const result = unwrapRpc(data);
      const state = await refreshGameAfterRpc();
      if (typeof result?.credits === 'number') {
        state.credits = result.credits;
      }
      if (typeof result?.streak_freezes === 'number') {
        state.streakFreezes = result.streak_freezes;
      }
      if (result?.premium_until) state.premiumUntil = result.premium_until;
      return { result, state };
    }
    lastError = error;
  }
  throw new Error(lastError?.message || 'Could not reach Mad Loot. Try again.');
}

export async function equipTheme(themeId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to change your theme.');
  const { error } = await client
    .from('game_profiles')
    .update({ active_theme: themeId || 'default' })
    .eq('user_id', userId);
  if (error) throw new Error(error.message || 'Could not change theme.');
  const state = await refreshGameAfterRpc();
  return state;
}

export async function pushProfile(profile) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to save your profile.');
  const { error } = await client
    .from('profiles')
    .upsert(profileToRow(userId, profile), { onConflict: 'user_id' });
  if (error) throw new Error(error.message || 'Could not save your profile.');
  return mapProfileRow(await (async () => {
    const { data } = await client.from('profiles').select('*').eq('user_id', userId).maybeSingle();
    return data;
  })(), profile.email);
}

export { mapProfileRow };

export async function pullReminders() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return {};
  const { data, error } = await client
    .from('listing_reminders')
    .select('giveaway_id, reminded_at')
    .eq('user_id', userId);
  if (error) {
    console.warn('Mad Loot: could not load reminders', error.message);
    return {};
  }
  const out = {};
  for (const row of data ?? []) out[row.giveaway_id] = row.reminded_at;
  return out;
}

export async function addReminder(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to set a reminder.');
  const remindedAt = new Date().toISOString();
  const { error } = await client.from('listing_reminders').upsert(
    { user_id: userId, giveaway_id: giveawayId, reminded_at: remindedAt },
    { onConflict: 'user_id,giveaway_id' },
  );
  if (error) throw new Error(error.message || 'Could not set a reminder.');
  return remindedAt;
}

export async function removeReminder(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to update reminders.');
  const { error } = await client
    .from('listing_reminders')
    .delete()
    .eq('user_id', userId)
    .eq('giveaway_id', giveawayId);
  if (error) throw new Error(error.message || 'Could not remove this reminder.');
}


export const DEFAULT_REMINDER_PREFS = { daily_entry_nudge: false, birthday_week: false };

export async function pullReminderPrefs() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return { ...DEFAULT_REMINDER_PREFS };
  const { data, error } = await client
    .from('reminder_prefs')
    .select('daily_entry_nudge, birthday_week')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.warn('Mad Loot: could not load reminder prefs', error.message);
    return { ...DEFAULT_REMINDER_PREFS };
  }
  if (!data) return { ...DEFAULT_REMINDER_PREFS };
  return {
    daily_entry_nudge: Boolean(data.daily_entry_nudge),
    birthday_week: Boolean(data.birthday_week),
  };
}

export async function saveReminderPrefs(patch) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to set this reminder.');
  const current = await pullReminderPrefs();
  const next = { ...current, ...patch };
  const { error } = await client.from('reminder_prefs').upsert({
    user_id: userId,
    daily_entry_nudge: next.daily_entry_nudge,
    birthday_week: next.birthday_week,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message || 'Could not save this reminder.');
  return next;
}

export async function pullDailyEntryReminders() {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) return {};
  const { data, error } = await client
    .from('daily_entry_reminders')
    .select('giveaway_id, reminded_at')
    .eq('user_id', userId);
  if (error) {
    console.warn('Mad Loot: could not load daily-entry reminders', error.message);
    return {};
  }
  const out = {};
  for (const row of data ?? []) if (row.giveaway_id) out[row.giveaway_id] = row.reminded_at;
  return out;
}

export async function addDailyEntryReminder(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to set a reminder.');
  const remindedAt = new Date().toISOString();
  const { error } = await client.from('daily_entry_reminders').upsert(
    { user_id: userId, giveaway_id: giveawayId, reminded_at: remindedAt },
    { onConflict: 'user_id,giveaway_id' },
  );
  if (error) throw new Error(error.message || 'Could not set a reminder.');
  return remindedAt;
}

export async function removeDailyEntryReminder(giveawayId) {
  const client = getSupabaseClient();
  const userId = await getSignedInUserId();
  if (!userId) throw new Error('Sign in to update reminders.');
  const { error } = await client
    .from('daily_entry_reminders')
    .delete()
    .eq('user_id', userId)
    .eq('giveaway_id', giveawayId);
  if (error) throw new Error(error.message || 'Could not remove this reminder.');
}
