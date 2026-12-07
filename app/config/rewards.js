export const ENTRIES_PER_CREDIT_PACK = 12;
export const CREDITS_PER_ENTRY_PACK = 1;
export const PREMIUM_PRICE_USD = 2.99;
export const PREMIUM_PERIOD_DAYS = 30;
export const CREDITS_FOR_PREMIUM_MONTH = 100;
export const PROFILE_COMPLETE_CREDITS = 5;
export const LOOT_DROP_CREDITS = 3;

/** Confirmed Mad Loot socials. No reward for following. Threads and YouTube are not listed until confirmed. */
export const SOCIAL_LINKS = [
  { id: 'instagram', name: 'Instagram', handle: '@madlootapp', mark: 'I', url: 'https://www.instagram.com/madlootapp/' },
  { id: 'tiktok', name: 'TikTok', handle: '@madlootapp', mark: 'T', url: 'https://www.tiktok.com/@madlootapp' },
  { id: 'facebook', name: 'Facebook', handle: 'madlootapp', mark: 'f', url: 'https://www.facebook.com/madlootapp' },
  { id: 'x', name: 'X', handle: '@madlootapp', mark: 'X', url: 'https://x.com/madlootapp' },
];

export const CREDITS_PER_SKILL_FEE_DOLLAR = 20;
export const SKILL_FEE_PRESETS_USD = [1, 5, 10];
export const STREAK_FREEZE_COST = 25;
export const MAX_STREAK_FREEZES = 2;
export const MAX_STREAK_FREEZES_PREMIUM = 4;
export const PREMIUM_CREDIT_MULTIPLIER = 2;
export const DRAWING_ENTRY_COST = 10;
export const DRAWING_MAX_CREDIT_ENTRIES = 10;

/**
 * Entry levels. Level = lifetime logged giveaway entries (every entry counts, any number a day).
 * Streaks are separate. Each level pays a one-time bonus (Premium 2x); the database pays it once.
 * Keep entries and bonusCredits in sync with src/config/rewards.ts in the app and the
 * private.entry_level_* functions in Supabase.
 * Titles picked by Alex on Dec 7, 2026. Rename a level by changing its `title` here.
 * `icon` / `iconLocked` are the badge images Alex picked (option A of each sheet), in app/assets/levels/.
 * null = no icon: the badge falls back to the level number.
 */
export const LEVELS = [
  { level: 1, entries: 10, bonusCredits: 5, title: 'Loot Rookie', icon: '/app/assets/levels/level-1.png', iconLocked: '/app/assets/levels/level-1-locked.png' },
  { level: 2, entries: 50, bonusCredits: 15, title: 'Loot Hustler', icon: '/app/assets/levels/level-2.png', iconLocked: '/app/assets/levels/level-2-locked.png' },
  { level: 3, entries: 100, bonusCredits: 25, title: 'Loot Hunter', icon: '/app/assets/levels/level-3.png', iconLocked: '/app/assets/levels/level-3-locked.png' },
  { level: 4, entries: 250, bonusCredits: 50, title: 'Loot Boss', icon: '/app/assets/levels/level-4.png', iconLocked: '/app/assets/levels/level-4-locked.png' },
  { level: 5, entries: 500, bonusCredits: 100, title: 'Loot Legend', icon: '/app/assets/levels/level-5.png', iconLocked: '/app/assets/levels/level-5-locked.png' },
  { level: 6, entries: 1000, bonusCredits: 200, title: 'Loot Lord', icon: '/app/assets/levels/level-6.png', iconLocked: '/app/assets/levels/level-6-locked.png' },
];

export function levelBonusCredits(level, premium) {
  const def = LEVELS.find((l) => l.level === level);
  return def ? def.bonusCredits * (premium ? PREMIUM_CREDIT_MULTIPLIER : 1) : 0;
}

export function levelIcon(level) {
  const def = LEVELS.find((l) => l.level === level);
  return (def && def.icon) || null;
}

/** "Level 3 · Loot Hunter". Falls back to "Level 3" if a title is the placeholder "Level 3". */
export function levelLabel(level) {
  if (level <= 0) return 'No level yet';
  const def = LEVELS.find((l) => l.level === level);
  if (!def) return `Level ${level}`;
  return def.title === `Level ${level}` ? def.title : `Level ${level} · ${def.title}`;
}

export function levelForEntries(entryCount) {
  return LEVELS.filter((l) => entryCount >= l.entries).length;
}

export function levelProgress(entryCount) {
  const entries = Math.max(0, Math.floor(entryCount));
  const level = levelForEntries(entries);
  const next = LEVELS.find((l) => l.level === level + 1) || null;
  const floor = level > 0 ? LEVELS[level - 1].entries : 0;
  const fmt = (n) => n.toLocaleString('en-US');
  if (!next) {
    return { level, label: levelLabel(level), entries, next: null, remaining: 0, fraction: 1, text: `${fmt(entries)} entries · Top level` };
  }
  const fraction = Math.min(1, Math.max(0, (entries - floor) / (next.entries - floor)));
  return {
    level,
    label: levelLabel(level),
    entries,
    next,
    remaining: next.entries - entries,
    fraction,
    text: `${fmt(entries)} / ${fmt(next.entries)} entries to Level ${next.level}`,
  };
}

export const REWARD_TIERS = [
  { id: 'daily', name: 'Daily', emoji: '☀️', description: 'Log at least one entry today', threshold: 1, credits: 1, periodLabel: 'today' },
  { id: 'weekly', name: 'Weekly', emoji: '📅', description: 'Enter on 5 of 7 days this week (Sun–Sat)', threshold: 5, credits: 8, periodLabel: 'this week' },
  { id: 'monthly', name: 'Monthly', emoji: '🌙', description: 'Enter on 20 days this month', threshold: 20, credits: 30, periodLabel: 'this month' },
  { id: 'quarterly', name: 'Quarterly', emoji: '🏅', description: 'Enter on 55 days this quarter', threshold: 55, credits: 80, periodLabel: 'this quarter' },
  { id: 'annual', name: 'Annual', emoji: '👑', description: 'Enter on 200 days this year', threshold: 200, credits: 250, periodLabel: 'this year' },
];

export const STORE_ITEMS = [
  {
    id: 'premium_month',
    kind: 'premium_month',
    name: '1 month of Premium',
    emoji: '⭐',
    description: 'No ads for 30 days. Stacks with or extends Premium you already have.',
    cost: CREDITS_FOR_PREMIUM_MONTH,
  },
  {
    id: 'streak_freeze',
    kind: 'streak_freeze',
    name: 'Streak freeze',
    emoji: '❄️',
    description: `Covers one missed day.`,
    cost: STREAK_FREEZE_COST,
  },
  { id: 'badge_lucky', kind: 'cosmetic_badge', name: 'Lucky Charm badge', emoji: '🍀', description: 'A cosmetic badge for your Rewards profile. No gameplay effect.', cost: 50 },
  { id: 'badge_hunter', kind: 'cosmetic_badge', name: 'Treasure Hunter badge', emoji: '🧭', description: 'A cosmetic badge for your Rewards profile. No gameplay effect.', cost: 75 },
  { id: 'badge_ticket', kind: 'cosmetic_badge', name: 'Golden Ticket badge', emoji: '🎫', description: 'A shiny cosmetic badge. No gameplay effect.', cost: 120 },
  {
    id: 'theme_cyber_lime',
    kind: 'theme',
    name: 'Cyber Lime theme',
    emoji: '🟢',
    description: 'Deep teal with lime buttons and a mint glow. Re-skins the whole app. Cosmetic only.',
    cost: 50,
    theme: { background: '#062433', primary: '#B6FF3B', accent: '#00FFC2' },
  },
  {
    id: 'theme_ultraviolet',
    kind: 'theme',
    name: 'Ultraviolet theme',
    emoji: '🔮',
    description: 'Violet arcade theme. Cosmetic only.',
    cost: 80,
    theme: { background: '#13093F', primary: '#3DF5FF', accent: '#FF5FD7' },
  },
  {
    id: 'theme_gold_rush_neon',
    kind: 'theme',
    name: 'Gold Rush Neon theme',
    emoji: '✨',
    description: 'Navy and gold theme. Cosmetic only.',
    cost: 150,
    theme: { background: '#0B0E2E', primary: '#FFD23F', accent: '#B6FF3B' },
  },
  {
    id: 'drawing_entry',
    kind: 'drawing_entry',
    name: 'Mad Loot drawing entry',
    emoji: '🎟️',
    description: 'One extra entry in this month’s members-only drawing. No purchase necessary — a free AMOE method is always available.',
    cost: DRAWING_ENTRY_COST,
  },
];

export const CREDITS_HOW_IT_WORKS = [
  'Free for everyone. No purchase necessary.',
  `Every ${ENTRIES_PER_CREDIT_PACK} entries = ${CREDITS_PER_ENTRY_PACK} credit. Streaks pay more.`,
  `Level up for one-time bonus credits: ${LEVELS.map((l) => `${l.entries.toLocaleString('en-US')} entries +${l.bonusCredits}`).join(', ')}. Premium gets ${PREMIUM_CREDIT_MULTIPLIER}x.`,
  'Credits have no cash value and can’t be sold or withdrawn.',
  'Unused credits expire after 12 months of inactivity.',
].join(' ');

export function maxStreakFreezes(premium) {
  return premium ? MAX_STREAK_FREEZES_PREMIUM : MAX_STREAK_FREEZES;
}

export function creditsForTier(base, premium) {
  return base * (premium ? PREMIUM_CREDIT_MULTIPLIER : 1);
}

export const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME',
  'MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI',
  'SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY',
];

export const ALL_CATEGORIES = [
  { id: 'sweepstakes', label: 'Sweepstakes' },
  { id: 'contest', label: 'Contests' },
  { id: 'giveaway', label: 'Giveaways' },
  { id: 'freebie', label: 'Freebies' },
  { id: 'sample', label: 'Samples' },
  { id: 'instant_win', label: 'Instant win' },
  { id: 'local', label: 'Local' },
];

export const PRIZE_INTERESTS = [
  { id: 'cash', label: 'Cash', emoji: '💵' },
  { id: 'tech', label: 'Tech', emoji: '📱' },
  { id: 'travel', label: 'Travel', emoji: '✈️' },
  { id: 'gift_cards', label: 'Gift cards', emoji: '🎴' },
  { id: 'concert_tickets', label: 'Concert tickets', emoji: '🎟️' },
  { id: 'home', label: 'Home & lifestyle', emoji: '🏠' },
  { id: 'food', label: 'Food & drink', emoji: '🍕' },
  { id: 'other', label: 'Surprise me', emoji: '✨' },
];

export const TRAVEL_RADIUS_OPTIONS = [5, 10, 25, 50, 100];

export const PROFILE_COMPLETENESS_FIELDS = [
  { key: 'fullName', label: 'Full name' },
  { key: 'displayName', label: 'Display name' },
  { key: 'email', label: 'Email' },
  { key: 'age', label: 'Date of birth' },
  { key: 'phone', label: 'Phone' },
  { key: 'street', label: 'Street address' },
  { key: 'state', label: 'Home state' },
  { key: 'city', label: 'City' },
  { key: 'zip', label: 'ZIP code' },
  { key: 'travelRadiusMiles', label: 'Travel radius' },
  { key: 'categories', label: 'Favorite categories' },
  { key: 'prizeInterests', label: 'Prize types' },
];

export function isProfileFieldFilled(profile, key) {
  if (!profile) return false;
  switch (key) {
    case 'fullName': return (profile.fullName || '').trim().length >= 2;
    case 'displayName': return (profile.displayName || '').trim().length > 0 || (profile.fullName || '').trim().length >= 2;
    case 'email': return (profile.email || '').trim().length > 0;
    case 'age': return Boolean(profile.birthdate);
    case 'phone': return (profile.phone || '').trim().length >= 7;
    case 'street': return (profile.street || '').trim().length >= 3;
    case 'state': return Boolean(profile.state) && profile.state !== 'all';
    case 'city': return Boolean(profile.city) && profile.city !== 'all';
    case 'zip': return /^\d{5}(-\d{4})?$/.test((profile.zip || '').trim());
    case 'travelRadiusMiles': return profile.travelRadiusMiles != null && profile.travelRadiusMiles > 0;
    case 'categories': return (profile.categories || []).length > 0;
    case 'prizeInterests': return (profile.prizeInterests || []).length > 0;
    default: return false;
  }
}

export function profileCompleteness(profile) {
  const items = PROFILE_COMPLETENESS_FIELDS.map((f) => ({ ...f, done: isProfileFieldFilled(profile, f.key) }));
  const filled = items.filter((i) => i.done).length;
  const total = items.length;
  return { percent: total ? Math.round((filled / total) * 100) : 0, filled, total, items };
}

export function mapProfileRow(row, emailFallback = '') {
  if (!row) {
    return {
      fullName: '', displayName: '', email: emailFallback, phone: '', birthdate: null,
      street: '', city: 'all', state: 'all', zip: '',
      travelRadiusMiles: null, includeNationwide: true, categories: [], prizeInterests: [],
      alerts: defaultAlerts(), hideIneligible: true, onboardingComplete: false, profileBonusGranted: false,
    };
  }
  const city = row.city || '';
  const state = row.state || '';
  return {
    fullName: row.full_name ?? '',
    displayName: row.display_name ?? '',
    email: row.email || emailFallback || '',
    phone: row.phone ?? '',
    birthdate: row.birthdate ?? null,
    street: row.street ?? '',
    city: !city || city === 'all' ? 'all' : city,
    state: !state || state === 'all' ? 'all' : state,
    zip: row.zip ?? '',
    travelRadiusMiles: row.travel_radius_miles ?? null,
    includeNationwide: row.include_nationwide ?? true,
    categories: row.categories ?? [],
    prizeInterests: row.prize_interests ?? [],
    alerts: { ...defaultAlerts(), ...(row.alerts && typeof row.alerts === 'object' ? row.alerts : {}) },
    hideIneligible: row.hide_ineligible ?? true,
    onboardingComplete: row.onboarding_complete ?? false,
    profileBonusGranted: row.profile_bonus_granted ?? false,
  };
}

export function defaultAlerts() {
  return {
    enabled: true,
    newInArea: true,
    endingSoon: true,
    bigPrizes: true,
    frequency: 'daily',
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  };
}

export function profileToRow(userId, profile) {
  return {
    user_id: userId,
    full_name: profile.fullName || '',
    display_name: profile.displayName || '',
    email: profile.email || null,
    phone: profile.phone || '',
    birthdate: profile.birthdate || null,
    street: profile.street || '',
    city: !profile.city || profile.city === 'all' ? '' : profile.city,
    state: !profile.state || profile.state === 'all' ? '' : profile.state,
    zip: profile.zip || '',
    travel_radius_miles: profile.travelRadiusMiles,
    include_nationwide: profile.includeNationwide !== false,
    categories: profile.categories || [],
    prize_interests: profile.prizeInterests || [],
    alerts: profile.alerts || defaultAlerts(),
    hide_ineligible: profile.hideIneligible !== false,
    onboarding_complete: Boolean(profile.onboardingComplete),
    // is_premium and profile_bonus_granted are server-owned — do not send them.
  };
}
