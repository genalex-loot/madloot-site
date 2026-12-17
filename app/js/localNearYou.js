// Local giveaways near you — web mirror of the mobile app's src/utils/localNearYou.ts
// and the "near you" rules in src/utils/eligibility.ts.

function uniqueStates(values) {
  const out = [];
  for (const raw of values) {
    const code = String(raw || '').trim().toUpperCase();
    if (code.length === 2 && !out.includes(code)) out.push(code);
  }
  return out;
}

export function eligibleStatesOf(listing) {
  const el = listing.eligibility || {};
  const raw = el.eligible_states;
  if (raw === 'all US' || raw === 'all_us') return 'all US';
  if (Array.isArray(raw) && raw.length) return uniqueStates(raw);
  const listed = uniqueStates([...(el.states || []), ...(listing.geography?.states || [])]);
  const scope = `${el.scope || ''} ${listing.geography?.scope || ''}`.toLowerCase();
  if (scope.includes('nationwide') || scope.includes('worldwide') || listed.length === 0) return 'all US';
  return listed;
}

export function localAreaOf(listing) {
  const area = String(listing.eligibility?.local_area || '').trim();
  if (area) return area;
  const city = String(listing.geography?.city || '').trim();
  const states = uniqueStates([...(listing.geography?.states || []), ...(listing.eligibility?.states || [])]);
  if (city && states.length) return `${city}, ${states[0]}`;
  if (city) return city;
  return null;
}

function normalizePlace(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function citiesMatch(a, b) {
  const left = normalizePlace(a);
  const right = normalizePlace(b);
  if (!left || !right) return false;
  if (left === right) return true;
  return left.split(',')[0].trim() === right.split(',')[0].trim();
}

export function isLocallyRestricted(listing) {
  if (eligibleStatesOf(listing) === 'all US') return false;
  const scope = `${listing.eligibility?.scope || ''} ${listing.geography?.scope || ''} ${listing.category}`.toLowerCase();
  return Boolean(
    localAreaOf(listing)
    || listing.geography?.city
    || listing.category === 'local'
    || scope.includes('city')
    || scope.includes('region'),
  );
}

function placeOf(profile) {
  const state = profile?.state && profile.state !== 'all' ? String(profile.state).trim().toUpperCase() : '';
  const city = profile?.city && profile.city !== 'all' ? String(profile.city).trim() : '';
  return { state, city };
}

export function profilePlaceLabel(profile) {
  const { state, city } = placeOf(profile);
  return [city, state].filter(Boolean).join(', ');
}

export function hasProfileLocation(profile) {
  return Boolean(profilePlaceLabel(profile));
}

export function isNearYou(listing, profile) {
  const { state, city } = placeOf(profile);
  if (!state && !city) return false;
  const area = localAreaOf(listing) || '';
  const listingCity = listing.geography?.city || '';
  if (city && (citiesMatch(city, listingCity) || citiesMatch(city, area))) return true;
  if (!isLocallyRestricted(listing)) return false;
  const eligible = eligibleStatesOf(listing);
  if (state && eligible !== 'all US' && !eligible.includes(state)) return false;
  if (city && (listingCity || area) && !citiesMatch(city, listingCity) && !citiesMatch(city, area)) return false;
  return Boolean(state && eligible !== 'all US' && eligible.includes(state));
}

function isNationwideListing(listing) {
  return eligibleStatesOf(listing) === 'all US' && !isLocallyRestricted(listing);
}

export function isLocalNearYou(listing, profile) {
  if (!hasProfileLocation(profile)) return false;
  if (isNearYou(listing, profile)) return true;
  const { state, city } = placeOf(profile);
  if (listing.category === 'local') {
    const eligible = eligibleStatesOf(listing);
    if (state && eligible !== 'all US' && eligible.includes(state)) return true;
  }
  if (listing.category === 'freebie') {
    if (isNationwideListing(listing)) return true;
    const eligible = eligibleStatesOf(listing);
    if (state && eligible !== 'all US' && eligible.includes(state)) {
      const area = localAreaOf(listing) || listing.geography?.city || '';
      if (!area || !city) return true;
    }
  }
  return false;
}

export function localNearYouListings(listings, profile) {
  const { city } = placeOf(profile);
  const c = city.toLowerCase();
  const rank = (l) => {
    const listingCity = String(l.geography?.city || l.eligibility?.local_area || '').toLowerCase();
    if (c && listingCity && listingCity.includes(c)) return 0;
    if (isNearYou(l, profile) || l.category === 'local') return 1;
    return 2;
  };
  return listings.filter((l) => isLocalNearYou(l, profile)).sort((a, b) => rank(a) - rank(b));
}

export function freebieRequirement(listing) {
  const explicit = String(listing.requirement || listing.entry_cost?.requirement || '').toLowerCase();
  if (explicit.includes('purchase')) return 'Free with purchase';
  if (explicit.includes('reward')) return 'Free with rewards sign-up';
  if (listing.category !== 'freebie') return null;
  const text = [listing.title, listing.prize, listing.entry_cost?.notes].filter(Boolean).join(' ').toLowerCase();
  const cleaned = text.replace(/no purchase (necessary|needed|required)/g, ' ');
  if (/w\/ ?purchase|with (any |a |an )?[a-z$0-9+ ]{0,30}purchase|purchase required/.test(cleaned)) {
    return 'Free with purchase';
  }
  if (/rewards? (members?|sign[- ]?up|account)|loyalty (members?|account)|app members?/.test(cleaned)) {
    return 'Free with rewards sign-up';
  }
  return null;
}

export const LOCAL_PLACE_KEY = 'madloot.localPlace';

export function readLocalPlace() {
  try {
    const raw = localStorage.getItem(LOCAL_PLACE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p && (p.state || p.city) ? { state: p.state || 'all', city: p.city || 'all' } : null;
  } catch {
    return null;
  }
}

export function saveLocalPlace(place) {
  try {
    localStorage.setItem(LOCAL_PLACE_KEY, JSON.stringify({ state: place.state || 'all', city: place.city || 'all' }));
  } catch {
    /* ignore */
  }
}
