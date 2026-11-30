import { getSupabaseClient, catalogToday, isNewToday, mapGiveawayRow, GIVEAWAY_SELECT, formatCatalogUpdatedAt, isActiveListing } from './catalog.js';
import { premiumCopy, fillCopy, formatPrizeUsd, formatFeeUsd, entryMethodBadge } from '../config/premiumCopy.js';

const PREMIUM_SELECT = `${GIVEAWAY_SELECT},contest_type,entry_method,premium_vetted,entry_fee_usd,prize_value_usd,prize_value_basis,has_amoe,state_restrictions,location_required_states,premium_tier`;

export { premiumCopy, fillCopy, formatPrizeUsd, formatFeeUsd, entryMethodBadge };

export function formatHeader(summary) {
  const count = summary?.live_count ?? 0;
  const top = formatPrizeUsd(summary?.top_prize_usd) || "big prizes";
  return fillCopy(premiumCopy.locked.header, { count, topPrize: top });
}

export function formatPremiumUpdatedAt(iso) {
  return formatCatalogUpdatedAt(iso);
}

export function formatFreshness(summary, updatedAt) {
  const updated = formatPremiumUpdatedAt(updatedAt);
  const n = Number(summary?.new_today_count ?? 0);
  if (!Number.isFinite(n) || n <= 0) return updated;
  const countLabel = fillCopy(premiumCopy.freshness.newTodayCount, { count: n });
  return `${updated} · ${countLabel}`;
}

export function newTodayBadgeLabel() {
  return premiumCopy.freshness.newTodayBadge;
}

export function moreRowLabel(summary, shown) {
  const remaining = Math.max(0, (summary?.live_count ?? 0) - shown);
  if (remaining <= 0) return "";
  return fillCopy(premiumCopy.locked.moreRow, { remaining });
}

export function mapPremiumRow(row) {
  const listing = mapGiveawayRow(row);
  const prizeUsd = row.prize_value_usd != null ? Number(row.prize_value_usd) : listing.prize_value;
  const feeUsd = row.entry_fee_usd != null ? Number(row.entry_fee_usd) : listing.entry_cost?.fee_usd;
  const required = Array.isArray(row.location_required_states)
    ? row.location_required_states.map((s) => String(s).toUpperCase())
    : [];
  if (prizeUsd != null && Number.isFinite(prizeUsd)) listing.prize_value = prizeUsd;
  listing.contest_type = row.contest_type ?? null;
  listing.entry_method = row.entry_method ?? null;
  listing.premium_vetted = Boolean(row.premium_vetted);
  listing.premium_tier = row.premium_tier ?? null;
  listing.has_amoe = row.has_amoe ?? Boolean(listing.entry_cost?.amoe);
  listing.prize_value_basis = row.prize_value_basis ?? null;
  listing.state_restrictions = row.state_restrictions ?? null;
  listing.location_required_states = required;
  listing.entry_fee_usd = feeUsd ?? null;
  listing.created_at = row.created_at ?? listing.created_at ?? null;
  listing.is_new = Boolean(row.is_new) || isNewToday(listing.created_at);
  if (listing.entry_cost) {
    if (feeUsd != null) {
      listing.entry_cost.fee_usd = feeUsd;
      listing.entry_cost.amount = feeUsd;
    }
    if (row.entry_method === "charity_raffle") listing.entry_cost.kind = "charity_raffle";
    else if (row.entry_method === "merch_purchase") listing.entry_cost.kind = "buy_in";
    else if (row.entry_method === "paid_fee") listing.entry_cost.kind = "skill_fee";
    else if (row.entry_method === "free") listing.entry_cost.kind = "free";
  }
  return listing;
}

export function raffleVisibleToUser(listing, profile) {
  if ((listing.entry_method || listing.contest_type) !== "charity_raffle" && listing.contest_type !== "charity_raffle") {
    return true;
  }
  const required = listing.location_required_states || [];
  if (!required.length) return true;
  const state = String(profile?.state || "").trim().toUpperCase();
  if (!state) return true;
  return required.includes(state);
}

export function sortPremiumList(list) {
  return [...list].sort((a, b) => {
    const av = a.prize_value == null ? -1 : a.prize_value;
    const bv = b.prize_value == null ? -1 : b.prize_value;
    if (bv !== av) return bv - av;
    const ad = a.end_date || "9999-12-31";
    const bd = b.end_date || "9999-12-31";
    return ad.localeCompare(bd);
  });
}

export async function fetchPremiumSummary() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc("premium_contest_summary");
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return {
    live_count: Number(row?.live_count ?? 0),
    top_prize_usd: row?.top_prize_usd != null ? Number(row.top_prize_usd) : null,
    new_today_count: Number(row?.new_today_count ?? 0),
  };
}

export async function fetchPremiumTeasers() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc("premium_contest_teasers");
  if (error) throw error;
  return (data ?? []).map((row, index) => ({
    teaser: true,
    teaserIndex: index,
    prize: row.prize ?? null,
    prize_value: row.prize_value_usd != null ? Number(row.prize_value_usd) : null,
    entry_method: row.entry_method ?? "free",
    contest_type: row.contest_type ?? null,
    has_amoe: Boolean(row.has_amoe),
    entry_fee_usd: row.entry_fee_usd != null ? Number(row.entry_fee_usd) : null,
    is_new: Boolean(row.is_new),
  }));
}

export async function fetchPremiumContests() {
  const supabase = getSupabaseClient();
  const today = catalogToday();
  const { data, error } = await supabase
    .from("giveaways")
    .select(PREMIUM_SELECT)
    .eq("premium_vetted", true)
    .eq("premium_tier", "premium_only")
    .or(`end_date.is.null,end_date.gte.${today}`)
    .order("prize_value_usd", { ascending: false, nullsFirst: false });
  if (error) throw error;
  return sortPremiumList((data ?? []).map(mapPremiumRow).filter(isActiveListing));
}
