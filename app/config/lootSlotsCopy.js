export const LOOT_ASSET = (name) => `/app/assets/loot/${name}.png`;

export const LOOT_PRIZES = [
  { id: 'consolation', symbol: 'one', label: '+1 credit', legend: 'No match: every pull still pays', headline: 'A little loot!', blurb: 'Every pull finds something. +1 credit is in your stash.', rarity: 'common' },
  { id: 'plus2', symbol: 'bag', label: '+2 credits', legend: 'Three money bags', headline: 'Nice!', blurb: '+2 credits added to your stash.', rarity: 'common' },
  { id: 'plus3', symbol: 'coin', label: '+3 credits', legend: 'Three gold coins', headline: 'Good loot!', blurb: '+3 credits added to your stash.', rarity: 'common' },
  { id: 'plus5', symbol: 'star', label: '+5 credits', legend: 'Three stars', headline: 'Great pull!', blurb: '+5 credits added to your stash.', rarity: 'rare' },
  { id: 'twox', symbol: 'twox', label: '2× credit day', legend: 'Three 2× badges: double credits today', headline: '2× credit day!', blurb: 'Streak and entry credits are doubled for the rest of today.', rarity: 'rare' },
  { id: 'freeze', symbol: 'snow', label: 'Streak freeze', legend: 'Three snowflakes: saves your streak', headline: 'Streak freeze!', blurb: 'This covers one missed day so your streak stays alive.', rarity: 'rare' },
  { id: 'diamond', symbol: 'gem', label: '25 credits', legend: 'Three gems', headline: 'Big loot!', blurb: '+25 credits added to your stash.', rarity: 'epic' },
  { id: 'plus50', symbol: 'fifty', label: '+50 credits · Super Loot', legend: 'Three 50s: unlocks at day 21, once a month', headline: 'Super Loot!', blurb: 'A 50-credit Super Loot is in your stash.', rarity: 'legendary' },
  { id: 'mega', symbol: 'mega', label: '1 week of Premium · Mega', legend: 'Three MEGAs: unlocks at day 28, once a month', headline: 'Mad Loot Mega!', blurb: 'You looted 1 week of Premium, starting today. No cash value.', rarity: 'legendary' },
];

export const REEL_SYMBOLS = ['bag', 'coin', 'star', 'twox', 'snow', 'gem', 'fifty', 'mega'];

export const prizeCopy = (id) => LOOT_PRIZES.find((p) => p.id === id) ?? LOOT_PRIZES[0];

export const MEGA_BANKED_BLURB = 'Saved: 7 free days of Premium, ready if you ever need them.';
export const FREEZE_CONVERTED_BLURB = 'Your freeze slots are full, so this one became +5 credits.';

export const STREAK_TIERS_COPY = {
  base: { name: 'Getting started', tagline: 'Come back every day to boost your odds' },
  warm: { name: 'Warm Streak', tagline: 'Better odds: small prizes land more often' },
  hot: { name: 'Hot Streak', tagline: 'Better odds: small prizes land more often' },
  fire: { name: 'On Fire', tagline: 'Super Loot unlocked: a shot at 50 credits' },
  mad: { name: 'Mad Streak', tagline: 'Mega unlocked: a shot at a free week of Premium' },
};

export const STREAK_MILESTONES = [
  { day: 1, symbol: 'one', label: 'Day 1' },
  { day: 7, symbol: 'star', label: '7' },
  { day: 14, symbol: 'gem', label: '14' },
  { day: 21, symbol: 'fifty', label: '21' },
  { day: 28, symbol: 'mega', label: '28+' },
];

export const SLOTS_COPY = {
  title: 'LOOT SLOTS',
  pullFree: 'PULL!',
  pullPaid: 'PULL!',
  pullPaidSub: '5 credits',
  needCredits: 'Need 5 credits',
  comeBack: 'Come back tomorrow',
  signIn: 'Create a free account to pull the lever. Your streak, credits and prizes are saved to your account.',
  secondPlayNote: "Premium 2nd pull: Super Loot and Mega are not in play.",
  premiumLocked: 'Premium members get a 2nd pull every day.',
  legendTitle: 'Three in a row wins',
  finePrint: 'Free to play. No purchase necessary. Prizes are app credits and perks with no cash value. Credits are earned in the app and are never sold.',
  oneJackpotNote: "Longer streaks raise the odds on the small prizes. Premium's 2nd daily pull can't win Super Loot or Mega.",
};

export const PLAY_COST_CREDITS = 5;

export function chanceOf(weights, id) {
  const w = weights?.[id] ?? 0;
  return Math.round((w / 120) * 1000) / 10;
}

export function newRequestId() {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[(Math.random() * 4) | 8];
    else out += hex[(Math.random() * 16) | 0];
  }
  return out;
}
