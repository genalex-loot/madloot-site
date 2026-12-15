// Generated from /workspace/premium-contests/premiumCopy.ts so the
// website and the phone app stay on the same wording. Edit the .ts
// file (or this file in the same commit) when Alex changes a tagline.
//
// Rules: no "guaranteed", no "better odds", no "bet"/"play"/"buy entries";
// prize numbers only as the sponsor states them. Tokens in {braces}
// are filled in at runtime.

export const premiumCopy = {
  hook: "Chase the loot.",
  headline: "Premium Contests: real, valuable prizes.",
  sectionName: "Premium Contests",
  sectionTagline: "Real cash, cars, trucks and trips. Vetted for you.",

  paywall: {
    title: "Go Premium",
    perks: [
      "🏆 Premium Contests ({count} live, up to {topPrize})",
      "🎁 50 credits + the Founding Looter badge",
      "🚫 No ads",
      "✨ 2x credits",
      "❄️ 4 streak freezes + 1 free monthly",
      "🎰 2nd daily Loot Slots pull",
    ],
    price: "$2.99/mo · Cancel anytime",
    cancelAnytime: "Cancel anytime. No penalties.",
    cta: "Unlock Premium Contests",
  },

  locked: {
    header: "{count} Premium Contests live · up to {topPrize} in prizes",
    teaser: "The biggest prizes live here.",
    lockedCardButton: "🔒 Unlock with Premium · $2.99/mo",
    moreRow: "+{remaining} more Premium Contests",
  },

  freshness: {
    updatedToday: "Updated today at 8 AM",
    updatedDaily: "Updated daily at 8 AM",
    updatedOn: "Updated {date} at 8 AM",
    newTodayBadge: "New today",
    newTodayCount: "{count} new today",
  },

  homeStrip: "🏆 Premium Contests · {count} new today · up to {topPrize} →",
  adBanner: "Remove ads + unlock Premium Contests · Go Premium",
  pushWeekly: "{countEnding} Premium Contests close this week, including {topTitle}. Chase the loot.",
  pushNewDrop: "New Premium Contest: {title} ({prize}). Free entry method inside.",
  upgradeConfirm: "You're in. {count} Premium Contests unlocked. Chase the loot.",

  badges: {
    free: "Free to enter",
    paid_fee: "Skill contest · {fee} to enter",
    merch_purchase: "Free entry available · purchases optional",
    charity_raffle: "Charity raffle · {states} only",
  },
  cardButton: "Official rules",

  disclaimer:
    "Mad Loot is a directory. We don't sponsor, run, or sell entries to any contest here, and we receive no part of any entry fee, purchase, or ticket. Each contest follows its sponsor's official rules. Where a free entry method exists we show it first; no purchase is necessary to enter or win those. Charity raffles are run by licensed nonprofits and open only where allowed. 18+. Prize values are as stated by the sponsor. Apple and Google are not sponsors. Void where prohibited.",

  npn: "No purchase necessary. A free method of entry is available; see the sponsor's official rules.",
  neverSells: "Mad Loot never sells entries and never takes a cut of any fee, purchase, or ticket.",
  goPremiumWebNote:
    "Subscribe in the mobile app (live by Christmas), or redeem 100 credits for a free month. Auto-renews via the App Store or Google Play; cancel anytime. Credits have no cash value.",
};

export function fillCopy(template, vars = {}) {
  return String(template ?? "").replace(/\{(\w+)\}/g, (_, key) =>
    vars[key] == null ? "" : String(vars[key]),
  );
}

export function formatPrizeUsd(value) {
  if (value == null || value === "") return "";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function formatFeeUsd(value) {
  if (value == null || value === "") return "";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  const pretty = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.00$/, "");
  return `$${pretty}`;
}

export function entryMethodBadge(method, { fee, states } = {}) {
  const key = method || "free";
  const template = premiumCopy.badges[key] || premiumCopy.badges.free;
  return fillCopy(template, { fee: fee || "a fee", states: states || "licensed states" });
}
