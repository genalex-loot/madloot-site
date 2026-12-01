import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.86.0/+esm';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  HIGH_VALUE_MIN,
  ENDING_SOON_DAYS,
  CACHE_TTL_MS,
  PAGE_SIZE,
} from './config.js';

let client = null;

export function getSupabaseClient() {
  if (client) return client;
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  });
  return client;
}

/** Finder / catalog calendar day in America/New_York (daily refresh is 8 AM ET). */
export function catalogToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isNewToday(iso, now = new Date()) {
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return catalogToday(date) === catalogToday(now);
}

export function computeDaysLeft(endDate, now = new Date()) {
  if (!endDate) return null;
  const day = String(endDate).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const end = new Date(`${day}T23:59:59`);
  return Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
}

export function isActiveListing(listing, today = catalogToday()) {
  if (!listing.end_date) return true;
  return listing.end_date.slice(0, 10) >= today;
}

export function formatCatalogUpdatedAt(iso) {
  if (!iso) return 'Updated daily at 8 AM';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Updated daily at 8 AM';
  if (catalogToday(date) === catalogToday()) return 'Updated today at 8 AM';
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
  }).format(date);
  return `Updated ${formatted} at 8 AM`;
}

export const GIVEAWAY_SELECT = [
  'id',
  'title',
  'sponsor',
  'prize',
  'prize_value',
  'type',
  'category',
  'entry_frequency',
  'entry_type',
  'paid_kind',
  'entry_cost_tier',
  'entry_fee',
  'entry_fee_currency',
  'is_skill',
  'purchase_offer',
  'amoe',
  'judging_type',
  'entry_cost_notes',
  'eligibility_scope',
  'eligible_all_us',
  'eligible_states',
  'excluded_states',
  'local_area',
  'min_age',
  'check_rules',
  'eligibility_notes',
  'geography_scope',
  'geography_region',
  'geography_states',
  'geography_city',
  'geography_label',
  'start_date',
  'end_date',
  'end_date_confidence',
  'end_date_source',
  'source_name',
  'source_url',
  'rules_url',
  'source_platform',
  'social_score',
  'trust_score',
  'trust_flags',
  'raw_categories',
  'collected_at',
  'created_at',
  'updated_at',
  'contest_type',
  'entry_method',
  'premium_vetted',
  'entry_fee_usd',
  'prize_value_usd',
  'prize_value_basis',
  'has_amoe',
  'state_restrictions',
  'location_required_states',
  'premium_tier',
].join(',');

function toNumber(value) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function entryKindFromRow(row) {
  if (row.entry_method === 'charity_raffle' || row.paid_kind === 'charity_raffle') return 'charity_raffle';
  if (row.entry_method === 'merch_purchase') return 'buy_in';
  if (row.entry_method === 'paid_fee') return 'skill_fee';
  if (row.entry_method === 'free') return 'free';
  if (row.entry_type === 'free' || !row.entry_type) return 'free';
  if (row.paid_kind === 'buy_in' || row.paid_kind === 'skill_fee') return row.paid_kind;
  if (row.is_skill) return 'skill_fee';
  return 'buy_in';
}

function eligibleStatesFromRow(row) {
  if (row.eligible_all_us) return 'all US';
  const states = (row.eligible_states ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);
  if (states.length) return states;
  const scope = `${row.eligibility_scope ?? ''} ${row.geography_scope ?? ''}`.toLowerCase();
  if (scope.includes('nationwide') || scope.includes('worldwide')) return 'all US';
  const geo = (row.geography_states ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);
  return geo.length ? geo : 'all US';
}

export function mapGiveawayRow(row) {
  const kind = entryKindFromRow(row);
  const eligibleStates = eligibleStatesFromRow(row);
  const listedStates = Array.isArray(eligibleStates) ? eligibleStates : [];
  return {
    id: row.id,
    title: row.title,
    sponsor: row.sponsor ?? null,
    prize: row.prize ?? null,
    prize_value: toNumber(row.prize_value_usd) ?? toNumber(row.prize_value),
    type: row.type ?? row.category ?? 'giveaway',
    category: row.category ?? row.type ?? 'giveaway',
    entry_frequency: row.entry_frequency ?? 'unknown',
    entry_cost: {
      tier: row.entry_cost_tier ?? (kind === 'free' ? 'free' : 'small_fee'),
      kind,
      amount: toNumber(row.entry_fee),
      fee_usd: toNumber(row.entry_fee),
      skill: Boolean(row.is_skill),
      currency: row.entry_fee_currency ?? 'USD',
      notes: row.entry_cost_notes ?? null,
      purchase_offer: row.purchase_offer ?? null,
      amoe: row.amoe ?? null,
      judging_type: row.judging_type ?? null,
    },
    eligibility: {
      scope: row.eligibility_scope ?? (row.eligible_all_us ? 'nationwide' : 'unknown'),
      states: listedStates,
      eligible_states: eligibleStates,
      excluded_states: row.excluded_states ?? [],
      local_area: row.local_area ?? null,
      min_age: row.min_age ?? null,
      age_minimum: row.min_age ?? null,
      check_rules: Boolean(row.check_rules),
      notes: row.eligibility_notes ?? null,
    },
    geography: {
      scope: row.geography_scope ?? 'unknown',
      region: row.geography_region ?? null,
      states: row.geography_states ?? [],
      city: row.geography_city ?? null,
      label: row.geography_label ?? null,
    },
    start_date: row.start_date ?? null,
    end_date: row.end_date ?? null,
    end_date_confidence: row.end_date_confidence ?? null,
    end_date_source: row.end_date_source ?? null,
    days_left: computeDaysLeft(row.end_date),
    source_name: row.source_name ?? null,
    source_url: row.source_url ?? '',
    rules_url: row.rules_url ?? null,
    source_platform: row.source_platform ?? null,
    social_score: row.social_score ?? null,
    is_demo: false,
    trust_flags: row.trust_flags ?? [],
    trust_score: row.trust_score ?? 0,
    collected_at: row.collected_at ?? null,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    raw_categories: row.raw_categories ?? [],
    contest_type: row.contest_type ?? null,
    entry_method: row.entry_method ?? null,
    premium_vetted: Boolean(row.premium_vetted),
    premium_tier: row.premium_tier ?? null,
    has_amoe: row.has_amoe ?? Boolean(row.amoe),
    prize_value_basis: row.prize_value_basis ?? null,
    state_restrictions: row.state_restrictions ?? null,
    location_required_states: Array.isArray(row.location_required_states)
      ? row.location_required_states.map((s) => String(s).toUpperCase())
      : [],
    entry_fee_usd: toNumber(row.entry_fee_usd),
  };
}

export function entryKind(listing) {
  if (listing.entry_method === 'charity_raffle' || listing.contest_type === 'charity_raffle') return 'charity_raffle';
  if (listing.entry_method === 'merch_purchase') return 'buy_in';
  if (listing.entry_method === 'paid_fee') return 'skill_fee';
  if (listing.entry_method === 'free') return 'free';
  const kind = listing.entry_cost?.kind;
  if (kind === 'charity_raffle' || kind === 'buy_in' || kind === 'skill_fee' || kind === 'free') return kind;
  if (
    listing.entry_cost?.skill &&
    ((listing.entry_cost.fee_usd ?? listing.entry_cost.amount) != null ||
      listing.entry_cost.tier === 'small_fee' ||
      listing.entry_cost.tier === 'large_fee')
  ) {
    return 'skill_fee';
  }
  if (listing.entry_cost?.purchase_offer && listing.entry_cost?.amoe) return 'buy_in';
  if (listing.entry_cost?.tier === 'small_fee' || listing.entry_cost?.tier === 'large_fee') {
    return listing.entry_cost?.skill === false ? 'buy_in' : 'skill_fee';
  }
  return 'free';
}

export function isPaidListing(listing) {
  const kind = entryKind(listing);
  return kind === 'buy_in' || kind === 'skill_fee';
}

export function isNationwide(listing) {
  const eligible = listing.eligibility?.eligible_states;
  if (eligible === 'all US' || eligible === 'all_us') return true;
  const scope = `${listing.eligibility?.scope || ''} ${listing.geography?.scope || ''}`.toLowerCase();
  if (scope.includes('nationwide') || scope.includes('worldwide')) return true;
  const listed = [
    ...(listing.eligibility?.states || []),
    ...(listing.geography?.states || []),
  ].filter(Boolean);
  return listed.length === 0;
}

export function isHighValue(listing) {
  return listing.prize_value != null && listing.prize_value >= HIGH_VALUE_MIN;
}

export function isEndingSoon(listing) {
  return listing.days_left != null && listing.days_left >= 0 && listing.days_left <= ENDING_SOON_DAYS;
}

export function categoryLabel(category) {
  switch (category) {
    case 'instant_win':
      return 'Instant win';
    case 'sweepstakes':
      return 'Sweepstakes';
    case 'contest':
      return 'Contest';
    case 'giveaway':
      return 'Giveaway';
    case 'freebie':
      return 'Freebie';
    case 'sample':
      return 'Samples';
    case 'local':
      return 'Local';
    case 'daily_entry':
      return 'Daily entry';
    case 'birthday':
      return 'Birthday';
    case 'product_testing':
      return 'Product tests';
    default:
      return String(category || '').replace(/_/g, ' ');
  }
}

export function chipLabel(chip) {
  switch (chip) {
    case 'all': return 'All';
    case 'giveaway': return 'Giveaways';
    case 'contest': return 'Contests';
    case 'freebie': return 'Freebies';
    case 'daily_entry': return 'Daily entry';
    case 'birthday': return 'Birthday';
    case 'product_testing': return 'Product tests';
    default: return categoryLabel(chip);
  }
}

export function categoryEmoji(category) {
  const map = {
    all: '✨',
    sweepstakes: '💰',
    contest: '🎨',
    giveaway: '🎁',
    freebie: '🪙',
    sample: '🧴',
    instant_win: '⚡',
    local: '📍',
    daily_entry: '🔁',
    birthday: '🎂',
    product_testing: '🧪',
  };
  return map[category] || '🎯';
}

export function chipEmoji(chip) {
  return categoryEmoji(chip);
}

export const PRIMARY_CHIPS = ['all', 'sweepstakes', 'giveaway', 'contest', 'instant_win', 'local', 'freebie', 'sample'];
export const MORE_CHIPS = ['daily_entry', 'birthday', 'product_testing'];

export function isDirectoryChip(chip) {
  return chip === 'birthday' || chip === 'product_testing';
}

export function isDailyEntry(item) {
  const f = String(item.entry_frequency || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
  return f === 'daily' || f === 'daily entry';
}

let directoryCache = null;
const DIRECTORY_TTL_MS = 60_000;

export async function fetchDirectory(kind, force = false) {
  if (!force && directoryCache && Date.now() - directoryCache.at < DIRECTORY_TTL_MS) {
    const items = directoryCache.items;
    return kind ? items.filter((item) => item.kind === kind) : items;
  }
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('directory_listings')
    .select('id, kind, brand, title, reward, official_url, signup_requirement, sort_order')
    .eq('visible', true)
    .order('sort_order', { ascending: true })
    .order('brand', { ascending: true });
  if (error) {
    console.warn('Mad Loot: could not load directory', error.message);
    const items = directoryCache?.items ?? [];
    return kind ? items.filter((item) => item.kind === kind) : items;
  }
  const items = (data ?? []).filter((row) => row && row.id && row.official_url && row.brand);
  directoryCache = { at: Date.now(), items };
  return kind ? items.filter((item) => item.kind === kind) : items;
}

export function formatCountdown(listing) {
  if (listing.end_date == null || listing.days_left == null) return 'No end date listed';
  const days = listing.days_left;
  if (days < 0) return 'Ended';
  if (days === 0) return 'Ends today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function formatEndDate(endDate) {
  if (!endDate) return 'No end date listed';
  try {
    return new Date(`${endDate}T12:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return endDate;
  }
}

export function prizeLabel(listing) {
  const prize = (listing.prize || '').trim();
  const title = (listing.title || '').trim();
  if (prize && prize.toLowerCase() !== title.toLowerCase()) return prize;
  if (listing.prize_value != null) return `About $${Math.round(listing.prize_value).toLocaleString('en-US')}`;
  if (listing.sponsor) return `From ${listing.sponsor}`;
  return 'See official source for prize details';
}

export function feeBadgeLabel(listing) {
  if (entryKind(listing) !== 'skill_fee') return null;
  const fee = listing.entry_cost?.fee_usd ?? listing.entry_cost?.amount;
  if (fee == null) return 'Paid entry';
  const n = Number(fee);
  const pretty = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.00$/, '');
  return `$${pretty} entry`;
}

export function costLabel(listing) {
  const kind = entryKind(listing);
  if (kind === 'charity_raffle') {
    const states = (listing.location_required_states || []).join(', ');
    return states ? `Charity raffle · ${states} only` : 'Charity raffle';
  }
  if (kind === 'buy_in') return 'Free to enter (purchase optional)';
  if (kind === 'skill_fee') return feeBadgeLabel(listing) || 'Paid skill contest';
  const c = listing.entry_cost || { tier: 'free', amount: null };
  if (c.tier === 'free') return 'Free to enter';
  if (c.amount != null) return `Entry fee $${c.amount}`;
  if (c.tier === 'large_fee') return 'Larger entry fee';
  return 'Small entry fee';
}

export function eligibilitySummary(listing) {
  const e = listing.eligibility;
  if (!e) return 'Check official rules for eligibility.';
  const parts = [];
  if (e.scope === 'nationwide' || isNationwide(listing)) parts.push('Open nationwide (US)');
  else if (e.scope === 'worldwide') parts.push('Listed as worldwide');
  else if (e.scope === 'states' && e.states?.length) parts.push(`Open in: ${e.states.join(', ')}`);
  else if (Array.isArray(e.eligible_states) && e.eligible_states.length) {
    parts.push(`Open in: ${e.eligible_states.join(', ')}`);
  } else parts.push('Eligibility not fully specified');
  if (e.excluded_states?.length) parts.push(`Excluded: ${e.excluded_states.join(', ')}`);
  const minAge = e.min_age ?? e.age_minimum;
  if (minAge) parts.push(`Age ${minAge}+`);
  if (e.local_area) parts.push(`Local area: ${e.local_area}`);
  if (e.notes) parts.push(e.notes);
  if (e.check_rules) parts.push('Confirm official rules before you enter.');
  return parts.join(' · ');
}

export function locationLabel(listing) {
  return listing.geography?.label || listing.eligibility?.local_area || (isNationwide(listing) ? 'Nationwide (US)' : 'Location not listed');
}

export function prizeValueLabel(listing) {
  if (listing.prize_value == null) return null;
  return `$${Math.round(listing.prize_value).toLocaleString('en-US')}`;
}

let cache = null;

export async function fetchLiveCatalog(force = false) {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return { listings: cache.listings, updatedAt: cache.updatedAt, source: 'live', error: null };
  }

  const supabase = getSupabaseClient();
  try {
    const rows = [];
    let from = 0;
    for (;;) {
      const { data, error } = await supabase
        .from('giveaways')
        .select(GIVEAWAY_SELECT)
        .or('premium_tier.is.null,premium_tier.eq.free_preview')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      const page = data ?? [];
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    const listings = rows.map(mapGiveawayRow);
    let updatedAt = null;
    const { data: run, error: runError } = await supabase
      .from('coverage_runs')
      .select('ran_at')
      .order('ran_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!runError) {
      updatedAt = run?.ran_at ?? null;
    }
    if (!updatedAt) {
      updatedAt = listings.reduce((latest, item) => {
        const stamp = item.collected_at;
        if (!stamp) return latest;
        if (!latest || stamp > latest) return stamp;
        return latest;
      }, null);
    }

    cache = { at: Date.now(), listings, updatedAt };
    return { listings, updatedAt, source: 'live', error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load the live catalog.';
    if (cache) {
      return { listings: cache.listings, updatedAt: cache.updatedAt, source: 'live', error: message };
    }
    return { listings: [], updatedAt: null, source: 'live', error: message };
  }
}

export function openListings(listings) {
  return listings.filter((item) => isActiveListing(item));
}

export function filterAndSortListings(listings, { query = '', chip = 'all', cat = 'all', sort = 'ending' } = {}) {
  const q = query.trim().toLowerCase();
  let result = listings.filter((item) => {
    if (cat === 'daily_entry') {
      if (!isDailyEntry(item)) return false;
    } else if (isDirectoryChip(cat)) {
      return false;
    } else if (cat && cat !== 'all' && item.category !== cat) {
      return false;
    }
    if (chip === 'free' && isPaidListing(item)) return false;
    if (chip === 'nationwide' && !isNationwide(item)) return false;
    if (chip === 'ending_soon' && !isEndingSoon(item)) return false;
    if (chip === 'high_value' && !isHighValue(item)) return false;
    if (q) {
      const hay = [item.title, item.sponsor, item.prize, item.geography?.label, item.category, item.source_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const byTitle = (a, b) => a.title.localeCompare(b.title);
  if (sort === 'value') {
    result = [...result].sort((a, b) => {
      const va = a.prize_value;
      const vb = b.prize_value;
      if (va == null && vb == null) return byTitle(a, b);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (vb !== va) return vb - va;
      return byTitle(a, b);
    });
  } else if (sort === 'newest') {
    result = [...result].sort((a, b) => {
      const ca = a.collected_at || a.updated_at || '';
      const cb = b.collected_at || b.updated_at || '';
      if (ca === cb) return byTitle(a, b);
      return cb.localeCompare(ca);
    });
  } else {
    // Ending soonest — same rule as the mobile app's endingSoon sort.
    result = [...result].sort((a, b) => {
      const da = a.days_left;
      const db = b.days_left;
      if (da == null && db == null) return byTitle(a, b);
      if (da == null) return 1;
      if (db == null) return -1;
      if (da !== db) return da - db;
      return byTitle(a, b);
    });
  }
  return result;
}
