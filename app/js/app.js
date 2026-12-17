import { LEGAL } from './config.js';
import {
  fetchLiveCatalog,
  formatCatalogUpdatedAt,
  openListings,
  filterAndSortListings,
  categoryLabel,
  categoryEmoji,
  formatCountdown,
  formatEndDate,
  prizeLabel,
  prizeValueLabel,
  costLabel,
  eligibilitySummary,
  locationLabel,
  isNationwide,
  isPaidListing,
  isActiveListing,
  entryKind,
  fetchDirectory,
  isDirectoryChip,
  isDailyEntry,
  chipLabel,
  chipEmoji,
} from './catalog.js';
import {
  getSessionUser,
  onAuthChange,
  signIn,
  signUp,
  signOut,
  requestPasswordReset,
  updatePassword,
  deleteAccount,
  isRecoveryRedirect,
  isSignupConfirmationRedirect,
  clearAuthParamsFromUrl,
} from './auth.js';
import {
  rememberSignupConfirmation,
  shouldShowConfirmOpenApp,
  dismissConfirmOpenApp,
  hasStoreListingUrls,
  openMadLootApp,
} from './confirmOpenApp.js';
import {
  defaultGame,
  pullFavorites,
  addFavorite,
  removeFavorite,
  pullGameFromCloud,
  markEntered,
  pullProfile,
  enableEndingSoonAlerts,
  hasPremium,
  pullReminders,
  addReminder,
  removeReminder,
  DEFAULT_REMINDER_PREFS,
  pullReminderPrefs,
  saveReminderPrefs,
  pullDailyEntryReminders,
  addDailyEntryReminder,
  removeDailyEntryReminder,
  syncGameAccount,
  claimStreakReward,
  claimProfileBonus,
  redeemBonusCode,
  buyStoreItem,
  recordAmoeEntry,
  lootCheckIn,
  claimLootPlay,
  equipTheme,
  pushProfile,
  mapProfileRow,
} from './sync.js';
import {
  localNearYouListings, profilePlaceLabel, hasProfileLocation, freebieRequirement,
  readLocalPlace, saveLocalPlace,
} from './localNearYou.js';
import { US_STATES } from '../config/rewards.js';
import { applyTheme, migrateThemeId } from './theme.js';
import { renderRewards, renderShop, renderFollowUs } from './rewardsView.js';
import { showLevelUp, levelCardHtml } from './levelView.js';
import { renderSlots, burstConfetti, settleReels, shareSlotsWin } from './slotsView.js';
import { maybeShowFreeSpinPrompt, updateSlotsTabBadges } from './freeSpinPrompt.js';
import { newRequestId } from '../config/lootSlotsCopy.js';
import { renderProfile, readProfileForm } from './profileView.js';
import {
  premiumCopy,
  fillCopy,
  formatPrizeUsd,
  formatFeeUsd,
  entryMethodBadge,
  formatFreshness,
  newTodayBadgeLabel,
  formatHeader,
  moreRowLabel,
  raffleVisibleToUser,
  fetchPremiumSummary,
  fetchPremiumTeasers,
  fetchPremiumContests,
} from './premium.js';

const state = {
  listings: [],
  updatedAt: null,
  error: null,
  loading: true,
  refreshing: false,
  query: '',
  chip: 'all',
  cat: 'all',
  directory: [],
  reminderPrefs: { daily_entry_nudge: false, birthday_week: false },
  dailyReminders: {},
  sort: 'ending',
  view: 'browse',
  selectedId: null,
  user: null,
  entries: {},
  favorites: {},
  game: { ...defaultGame },
  profile: null,
  authOpen: false,
  authMode: 'signin',
  authMessage: '',
  pendingAction: null,
  toast: '',
  premiumSummary: { live_count: 0, top_prize_usd: null, new_today_count: 0 },
  premiumTeasers: [],
  premiumListings: [],
  premiumError: null,
  premiumLoading: true,
  premiumChip: 'all',
  reminders: {},
  slotsStatus: null,
  slotsLast: null,
  slotsSpinning: false,
  slotsRequestId: null,
  localNear: false,
  localPlace: null,
};

const el = (id) => document.getElementById(id);

const FEATURE_VIEWS = new Set(['rewards', 'shop', 'slots', 'profile', 'follow']);

function remindersFor() {
  return state.reminders || {};
}

function applyGame(game) {
  if (!game) return;
  state.game = game;
  state.entries = game.entries || {};
  applyTheme(migrateThemeId(game.activeTheme || 'default'));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toast(message) {
  state.toast = message;
  const node = el('toast');
  if (!node) return;
  node.textContent = message;
  node.hidden = !message;
  if (message) {
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      state.toast = '';
      node.hidden = true;
    }, 3200);
  }
}

function renderConfirmCard() {
  const card = el('confirm-card');
  if (!card) return;
  const show = shouldShowConfirmOpenApp();
  card.hidden = !show;
  if (show) card.removeAttribute('hidden');
  const note = el('confirm-stores-note');
  if (note) {
    // Keep the coming-soon note visible until real store listings exist.
    note.hidden = hasStoreListingUrls();
  }
}

function isPremiumUser() {
  return hasPremium(state.game);
}

function localProfile() {
  if (state.localPlace) return state.localPlace;
  if (state.profile && hasProfileLocation(state.profile)) return { state: state.profile.state, city: state.profile.city };
  return null;
}

function localActive() {
  return Boolean(state.localNear && state.view === 'browse' && localProfile() && !isDirectoryChip(state.cat));
}

function renderLocalNear() {
  const box = el('local-near');
  if (!box) return;
  box.hidden = FEATURE_VIEWS.has(state.view) || state.view === 'premium';
  const prof = localProfile();
  const place = prof ? profilePlaceLabel(prof) : '';
  const active = localActive();
  const btn = el('local-near-btn');
  btn.classList.toggle('is-active', active);
  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  el('local-near-chev').textContent = active ? '\u2713' : '\u203a';
  el('local-near-sub').textContent = active
    ? 'Showing ' + place + ' \u00b7 ' + visibleListings().length
    : place ? 'Near ' + place : 'Set your city';
  el('local-near-actions').hidden = !active;
}

function openLocalModal() {
  const modal = el('local-modal');
  const sel = el('local-state');
  if (!sel.options.length) {
    sel.innerHTML = '<option value="all">Select a state</option>' + US_STATES.map((s) => '<option value="' + s + '">' + s + '</option>').join('');
  }
  const prof = localProfile() || {};
  sel.value = prof.state && prof.state !== 'all' ? prof.state : 'all';
  el('local-city').value = prof.city && prof.city !== 'all' ? prof.city : '';
  el('local-backdrop').hidden = false;
  modal.hidden = false;
  modal.classList.add('is-open');
  sel.focus();
}

function closeLocalModal() {
  el('local-backdrop').hidden = true;
  el('local-modal').hidden = true;
  el('local-modal').classList.remove('is-open');
}

function setLocalPlace(place) {
  state.localPlace = place;
  saveLocalPlace(place);
  if (state.user && state.profile) {
    const next = { ...state.profile, state: place.state, city: place.city };
    pushProfile(next).then((saved) => { state.profile = saved; }).catch(() => {});
  }
  state.localNear = true;
  state.query = '';
  const search = el('search-input');
  if (search) search.value = '';
  state.cat = 'all';
  state.chip = 'all';
  renderNav();
  renderGrid();
}

function visibleListings() {
  let list = state.listings;
  if (state.view === 'premium') {
    return [];
  }
  if (state.view === 'browse') {
    list = openListings(list);
  } else if (state.view === 'entered') {
    list = list.filter((item) => Boolean(state.entries[item.id]));
  } else if (state.view === 'saved') {
    list = list.filter((item) => Boolean(state.favorites[item.id]));
  }
  const out = filterAndSortListings(list, {
    query: state.query,
    chip: state.chip,
    cat: state.cat,
    sort: state.sort,
  });
  if (localActive()) return localNearYouListings(out, localProfile());
  return out;
}

function isInBirthdayWeek(birthdate, now = new Date()) {
  if (!birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(String(birthdate).trim())) return false;
  const [, mm, dd] = String(birthdate).trim().split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), mm - 1, dd);
  if (next < today) next = new Date(today.getFullYear() + 1, mm - 1, dd);
  const start = new Date(next);
  start.setDate(start.getDate() - 7);
  return today >= start && today <= next;
}

function selectedListing() {
  return (
    state.listings.find((item) => item.id === state.selectedId) ||
    state.premiumListings.find((item) => item.id === state.selectedId) ||
    null
  );
}

function openCount() {
  return openListings(state.listings).length;
}

function renderMeta() {
  const updated = el('updated-label');
  const count = el('result-count');
  if (updated) updated.textContent = formatCatalogUpdatedAt(state.updatedAt);
  if (count) {
    const shown = visibleListings().length;
    const totalOpen = openCount();
    if (state.view === 'entered') {
      count.textContent = `${shown} entered`;
    } else if (state.view === 'saved') {
      count.textContent = `${shown} saved`;
    } else if (state.view === 'premium') {
      const n = isPremiumUser()
        ? visiblePremiumListings().length
        : (state.premiumSummary.live_count || 0);
      count.textContent = state.premiumLoading
        ? 'Loading Premium Contests…'
        : `${n} Premium Contests`;
    } else if (isDirectoryChip(state.cat)) {
      const n = (state.directory || []).filter((item) => item.kind === state.cat).length;
      count.textContent = `${n} ${chipLabel(state.cat).toLowerCase()}`;
    } else {
      count.textContent = state.loading
        ? 'Loading giveaways…'
        : `${shown} shown · ${totalOpen} open`;
    }
  }
  const refresh = el('refresh-btn');
  if (refresh) {
    refresh.disabled = state.refreshing || state.loading;
    refresh.textContent = state.refreshing ? 'Refreshing…' : 'Refresh';
  }
}

function renderAuthButton() {
  const btn = el('account-btn');
  if (!btn) return;
  if (state.user) {
    const name = (state.profile && (state.profile.displayName || state.profile.fullName)) || state.user.email;
    btn.textContent = name;
    btn.setAttribute('aria-label', `Profile: ${name}`);
  } else {
    btn.textContent = 'Sign in';
    btn.setAttribute('aria-label', 'Sign in or create an account');
  }
}

function renderNav() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    const view = btn.getAttribute('data-view');
    const inNav = btn.closest('.mobile-views, .toolbar, nav, .account-row');
    const on = view === state.view || (inNav && state.view === 'follow' && view === 'rewards');
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-current', on ? 'page' : 'false');
  });
  updateSlotsTabBadges(state.slotsStatus);
  document.querySelectorAll('[data-chip]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-chip') === state.chip);
  });
  document.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-cat') === state.cat);
  });
  const sort = el('sort-select');
  if (sort) sort.value = state.sort;
  const search = el('search-input');
  if (search && search.value !== state.query) search.value = state.query;
}


function directoryCardHtml(item) {
  const emoji = chipEmoji(item.kind);
  return `<a class="dir-card" href="${escapeHtml(item.official_url)}" target="_blank" rel="noopener noreferrer" data-directory-id="${escapeHtml(item.id)}">
    <span class="dir-ico" aria-hidden="true">${emoji}</span>
    <span>
      <p class="dir-brand">${escapeHtml(item.brand)}</p>
      <p class="dir-reward">${escapeHtml(item.reward || '')}</p>
      ${item.signup_requirement ? `<p class="dir-signup">${escapeHtml(item.signup_requirement)}</p>` : ''}
      <p class="dir-cta">Open official page</p>
    </span>
  </a>`;
}

function renderContentNudge() {
  const box = el('content-nudge');
  if (!box) return;
  const browse = state.view === 'browse';
  if (!browse || (state.cat !== 'daily_entry' && state.cat !== 'birthday' && state.cat !== 'product_testing')) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  if (state.cat === 'daily_entry') {
    const on = Boolean(state.reminderPrefs?.daily_entry_nudge);
    const ids = Object.keys(state.dailyReminders || {});
    const list = ids
      .map((id) => state.listings.find((item) => item.id === id))
      .filter(Boolean)
      .map((item) => `<li>${escapeHtml(item.title)}</li>`)
      .join('');
    box.innerHTML = `
      <p class="nudge-title">${on ? 'Daily reminder on' : 'Remind me daily'}</p>
      <p class="nudge-hint">Saved to your account. The app sends a 9:00 AM nudge. Log entries to keep your streak. No credits for these.</p>
      <button type="button" class="btn" data-action="daily-nudge">${on ? 'Turn off' : 'Remind me daily'}</button>
      ${list ? `<p class="nudge-hint" style="margin-top:0.75rem">Your daily list</p><ul>${list}</ul>` : ''}
    `;
    return;
  }
  if (state.cat === 'birthday') {
    const on = Boolean(state.reminderPrefs?.birthday_week);
    const hasDob = Boolean(state.profile?.birthdate);
    const week = isInBirthdayWeek(state.profile?.birthdate);
    box.innerHTML = `
      <p class="nudge-title">${week ? "It's your birthday week" : on ? 'Birthday-week reminder on' : 'Remind me in my birthday week'}</p>
      <p class="nudge-hint">${hasDob ? 'Official brand sign-up pages only. The app will notify you.' : 'Add your date of birth in your profile first.'}</p>
      <button type="button" class="btn" data-action="birthday-nudge">${on ? 'Turn off' : 'Remind me'}</button>
    `;
    return;
  }
  box.innerHTML = `<p class="nudge-hint">Official sign-up pages. Testers usually review or post in return.</p>`;
}

function cardHtml(listing) {
  const entered = Boolean(state.entries[listing.id]);
  const saved = Boolean(state.favorites[listing.id]);
  const ended = !isActiveListing(listing);
  const value = prizeValueLabel(listing);
  const countdown = formatCountdown(listing);
  const urgent = listing.days_left != null && listing.days_left >= 0 && listing.days_left <= 3;
  const kind = entryKind(listing);
  const cost =
    kind === 'free'
      ? 'Free'
      : kind === 'buy_in'
        ? 'Purchase optional'
        : costLabel(listing);
  return `
    <article class="card ${ended ? 'is-ended' : ''}" data-open="${escapeHtml(listing.id)}">
      <div class="card-top">
        <span class="cat">${categoryEmoji(listing.category)} ${escapeHtml(categoryLabel(listing.category))}</span>
        ${isDailyEntry(listing) ? '<span class="daily-tag">Daily</span>' : ''}
        <span class="countdown ${urgent ? 'is-urgent' : ''} ${ended ? 'is-ended' : ''}">${escapeHtml(countdown)}</span>
      </div>
      <h3 class="card-title">${escapeHtml(listing.title)}</h3>
      <p class="card-prize">${escapeHtml(prizeLabel(listing))}</p>
      <p class="card-meta">
        ${listing.sponsor ? `<span>${escapeHtml(listing.sponsor)}</span>` : ''}
        <span>${escapeHtml(locationLabel(listing))}</span>
      </p>
      <div class="card-tags">
        <span class="tag">${escapeHtml(cost)}</span>
        ${freebieRequirement(listing) ? '<span class="tag tag-req" data-testid="requirement-badge">' + escapeHtml(freebieRequirement(listing)) + '</span>' : ''}
        ${isNationwide(listing) ? '<span class="tag">Nationwide</span>' : ''}
        ${value ? `<span class="tag tag-gold">${escapeHtml(value)}</span>` : ''}
        ${entered ? '<span class="tag tag-green">Entered</span>' : ''}
        ${saved ? '<span class="tag">Saved</span>' : ''}
      </div>
    </article>
  `;
}


function visiblePremiumListings() {
  let list = state.premiumListings.filter((item) => raffleVisibleToUser(item, state.profile));
  if (state.premiumChip && state.premiumChip !== 'all') {
    list = list.filter((item) => (item.entry_method || 'free') === state.premiumChip);
  }
  if (state.query) {
    const q = state.query.toLowerCase();
    list = list.filter((item) => {
      const hay = `${item.title || ''} ${item.sponsor || ''} ${item.prize || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }
  return list;
}

function badgeForPremium(item) {
  const states = (item.location_required_states || []).join(', ');
  const fee = formatFeeUsd(item.entry_fee_usd ?? item.entry_cost?.fee_usd);
  return entryMethodBadge(item.entry_method || 'free', { fee, states });
}

function lockedCardHtml(item) {
  const value = formatPrizeUsd(item.prize_value) || 'Big prize';
  const badge = badgeForPremium(item);
  const prize = item.prize || 'A vetted high-value contest';
  return `
    <article class="card premium-card is-locked" data-open-paywall="1">
      <div class="card-top">
        <span class="cat">🏆 ${escapeHtml(badge)}</span>
        <span class="countdown">Premium</span>
      </div>
      <p class="card-prize-lg">${escapeHtml(value)}</p>
      <p class="card-prize">${escapeHtml(prize)}</p>
      <h3 class="card-title">Premium Contest</h3>
      <p class="card-meta card-meta-blur"><span>Sponsor hidden until you unlock</span><span>Dates hidden until you unlock</span></p>
      <div class="card-tags">
        <span class="tag tag-gold">${escapeHtml(badge)}</span>
        ${item.is_new ? `<span class="tag tag-new">${escapeHtml(newTodayBadgeLabel())}</span>` : ''}
        ${item.has_amoe ? '<span class="tag">No purchase necessary</span>' : ''}
      </div>
    </article>
  `;
}

function premiumCardHtml(listing) {
  const entered = Boolean(state.entries[listing.id]);
  const saved = Boolean(state.favorites[listing.id]);
  const ended = !isActiveListing(listing);
  const value = prizeValueLabel(listing);
  const countdown = formatCountdown(listing);
  const urgent = listing.days_left != null && listing.days_left >= 0 && listing.days_left <= 3;
  const badge = badgeForPremium(listing);
  return `
    <article class="card premium-card ${ended ? 'is-ended' : ''}" data-open="${escapeHtml(listing.id)}">
      <div class="card-top">
        <span class="cat">🏆 ${escapeHtml(badge)}</span>
        <span class="countdown ${urgent ? 'is-urgent' : ''} ${ended ? 'is-ended' : ''}">${escapeHtml(countdown)}</span>
      </div>
      ${value ? `<p class="card-prize-lg">${escapeHtml(value)}</p>` : ''}
      <h3 class="card-title">${escapeHtml(listing.title)}</h3>
      <p class="card-prize">${escapeHtml(prizeLabel(listing))}</p>
      <p class="card-meta">
        ${listing.sponsor ? `<span>${escapeHtml(listing.sponsor)}</span>` : ''}
        <span>${escapeHtml(listing.state_restrictions || locationLabel(listing))}</span>
      </p>
      <div class="card-tags">
        <span class="tag tag-gold">${escapeHtml(badge)}</span>
        ${listing.is_new ? `<span class="tag tag-new">${escapeHtml(newTodayBadgeLabel())}</span>` : ''}
        ${listing.has_amoe ? '<span class="tag">No purchase necessary</span>' : ''}
        ${entered ? '<span class="tag tag-green">Entered</span>' : ''}
        ${saved ? '<span class="tag">Saved</span>' : ''}
      </div>
    </article>
  `;
}

function paywallCardHtml() {
  const count = state.premiumSummary.live_count || 0;
  const top = formatPrizeUsd(state.premiumSummary.top_prize_usd) || 'big prizes';
  const perks = premiumCopy.paywall.perks.map((line) =>
    `<li>${escapeHtml(fillCopy(line, { count, topPrize: top }))}</li>`
  ).join('');
  const price = fillCopy(premiumCopy.paywall.price, { store: 'the App Store or Google Play' });
  return `
    <div class="premium-cta-card" id="premium-cta" data-testid="go-premium-card">
      <div class="premium-cta-head">
        <img class="founding-badge" src="/app/assets/badges/founding-looter.png" width="96" height="96" alt="Founding Looter badge" data-testid="founding-looter-badge">
        <div>
          <h3>${escapeHtml(premiumCopy.paywall.title)}</h3>
          <p><strong>${escapeHtml(price)}</strong></p>
        </div>
      </div>
      <ul>${perks}</ul>
      <p class="fine-print">${escapeHtml(premiumCopy.goPremiumWebNote)}</p>
      ${state.user
        ? `<a class="btn btn-gold" href="/#premium">Go Premium</a>`
        : `<button type="button" class="btn btn-gold" data-open-signin="1">${escapeHtml(premiumCopy.paywall.cta)}</button>`}
    </div>
  `;
}

function renderPremium() {
  const panel = el('premium-panel');
  const filters = el('premium-filters');
  const grid = el('grid');
  if (!panel) return;
  const onPremiumTab = state.view === 'premium';
  const onBrowse = state.view === 'browse';
  const show = onPremiumTab || onBrowse;
  panel.hidden = !show;
  if (filters) {
    const showFilters = onPremiumTab && isPremiumUser();
    filters.hidden = !showFilters;
    if (showFilters) {
      filters.querySelectorAll('[data-premium-chip]').forEach((btn) => {
        const on = btn.getAttribute('data-premium-chip') === state.premiumChip;
        btn.classList.toggle('is-active', on);
      });
    }
  }
  if (grid && onPremiumTab) grid.hidden = true;
  else if (grid) grid.hidden = false;
  if (!show) {
    panel.innerHTML = '';
    return;
  }

  const header = formatHeader(state.premiumSummary);
  const compact = onBrowse && !onPremiumTab;
  let body = '';
  if (state.premiumLoading) {
    body = '<p class="premium-empty">Loading Premium Contests…</p>';
  } else if (state.premiumError && !(state.premiumSummary.live_count || state.premiumTeasers.length || state.premiumListings.length)) {
    body = `<p class="premium-empty">${escapeHtml(state.premiumError)}</p>`;
  } else if (isPremiumUser()) {
    const items = visiblePremiumListings();
    if (!items.length) {
      body = '<p class="premium-empty">No matches. Try another filter.</p>';
    } else {
      body = `<div class="premium-grid">${items.map(premiumCardHtml).join('')}</div>`;
    }
  } else {
    const teasers = state.premiumTeasers || [];
    const cards = teasers.map(lockedCardHtml).join('');
    const more = moreRowLabel(state.premiumSummary, teasers.length);
    body = `
      ${cards ? `<div class="premium-grid">${cards}</div>` : '<p class="premium-empty">Premium Contests are being prepared. Check back soon.</p>'}
      ${more ? `<p class="premium-more">${escapeHtml(more)}</p>` : ''}
      ${compact ? '' : paywallCardHtml()}
    `;
  }

  panel.innerHTML = `
    <div class="premium-panel-head">
      <div>
        <p class="premium-kicker">${escapeHtml(premiumCopy.hook)}</p>
        <h2 id="premium-heading">${escapeHtml(premiumCopy.sectionName)}</h2>
        <p class="premium-sub">${escapeHtml(premiumCopy.sectionTagline)}</p>
      </div>
      <div class="premium-header-meta">
        <p class="premium-header-count">${escapeHtml(header)}</p>
      </div>
    </div>
    ${body}
    ${compact ? `<p class="premium-more"><button type="button" class="link-btn" data-view="premium">Go Premium · see all ›</button></p>` : `<p class="premium-disclaimer">${escapeHtml(premiumCopy.disclaimer)}</p>`}
  `;
}

async function loadPremium() {
  try {
    const summary = await fetchPremiumSummary();
    state.premiumSummary = summary;
    if (isPremiumUser()) {
      state.premiumListings = await fetchPremiumContests();
      state.premiumTeasers = [];
    } else {
      state.premiumTeasers = await fetchPremiumTeasers();
      state.premiumListings = [];
    }
    state.premiumError = null;
  } catch (err) {
    state.premiumError = err.message || 'Could not load Premium Contests.';
  } finally {
    state.premiumLoading = false;
  }
}

function renderGrid() {
  const grid = el('grid');
  const empty = el('empty');
  const error = el('error-banner');
  if (error) {
    if (state.error && !state.loading) {
      error.hidden = false;
      error.textContent = state.listings.length
        ? `Couldn't refresh the live catalog. Showing the last loaded list. ${state.error}`
        : `Couldn't load live giveaways. ${state.error}`;
    } else {
      error.hidden = true;
      error.textContent = '';
    }
  }
  renderFeaturePage();
  renderLocalNear();
  const browseChrome = !FEATURE_VIEWS.has(state.view);
  document.querySelectorAll('.toolbar, .mobile-views, .hero-row').forEach((node) => {
    if (node.classList.contains('mobile-views')) {
      node.hidden = false;
    } else {
      node.hidden = !browseChrome && state.view !== 'premium';
    }
  });
  const hero = document.querySelector('.hero-row');
  if (hero) hero.hidden = FEATURE_VIEWS.has(state.view);
  const toolbar = document.querySelector('.toolbar');
  if (toolbar) toolbar.hidden = FEATURE_VIEWS.has(state.view);
  if (FEATURE_VIEWS.has(state.view)) {
    if (grid) { grid.innerHTML = ''; grid.hidden = true; }
    if (empty) empty.hidden = true;
    renderMeta();
    renderPremium();
    return;
  }
  if (!grid) return;
  grid.hidden = false;
  if (state.loading && !state.listings.length) {
    grid.innerHTML = Array.from({ length: 8 }, () => '<div class="card skeleton" aria-hidden="true"></div>').join('');
    if (empty) empty.hidden = true;
    return;
  }
  renderContentNudge();
  const dirKind = isDirectoryChip(state.cat) ? state.cat : null;
  const dirItems = dirKind ? (state.directory || []).filter((item) => item.kind === dirKind) : [];
  const items = dirKind ? [] : visibleListings();
  grid.innerHTML = dirKind
    ? dirItems.map(directoryCardHtml).join('')
    : items.map(cardHtml).join('');
  if (empty) {
    empty.hidden = (dirKind ? dirItems.length : items.length) > 0;
    if (empty.hidden === false && !state.loading) {
      if (state.view === 'entered' && !state.user) {
        empty.innerHTML = '<h2>Sign in to track entries</h2><p>Create a free account to mark giveaways as entered. Your list stays in sync with the Mad Loot app.</p><button type="button" class="btn" data-open-signup="1">Create a free account</button>';
      } else if (state.view === 'saved' && !state.user) {
        empty.innerHTML = '<h2>Sign in to save giveaways</h2><p>Create a free account to save giveaways and pick up the same list on your phone.</p><button type="button" class="btn" data-open-signup="1">Create a free account</button>';
      } else if (state.view === 'entered') {
        empty.innerHTML = '<h2>No entries yet</h2><p>Enter a giveaway, then tap Mark as Entered.</p>';
      } else if (state.view === 'saved') {
        empty.innerHTML = '<h2>Nothing saved yet</h2><p>Tap Save on any giveaway.</p>';
      } else if (state.view === 'premium') {
        empty.hidden = true;
        empty.innerHTML = '';
      } else if (state.error && !state.listings.length) {
        empty.innerHTML = '<h2>Couldn’t load giveaways</h2><p>Check your connection and reload.</p>';
      } else if (dirKind) {
        empty.innerHTML = '<h2>None yet</h2><p>Check back later.</p>';
      } else {
        empty.innerHTML = '<h2>No matching giveaways</h2><p>Try another chip, or clear a filter.</p>';
      }
    }
  }
  renderMeta();
  renderPremium();
}

function renderDetail() {
  const drawer = el('drawer');
  const backdrop = el('drawer-backdrop');
  const listing = selectedListing();
  if (!drawer) return;
  if (!listing) {
    drawer.hidden = true;
    drawer.classList.remove('is-open');
    if (backdrop) {
      backdrop.hidden = true;
      backdrop.classList.remove('is-open');
    }
    document.body.classList.remove('drawer-open');
    return;
  }
  const entered = Boolean(state.entries[listing.id]);
  const saved = Boolean(state.favorites[listing.id]);
  const reminded = Boolean(state.user && remindersFor()[listing.id]);
  const ended = !isActiveListing(listing);
  const value = prizeValueLabel(listing);
  const rules = listing.rules_url || listing.source_url;
  const official = listing.source_url;
  drawer.innerHTML = `
    <div class="drawer-inner">
      <div class="drawer-head">
        <button type="button" class="icon-btn" data-close-drawer aria-label="Close">Close</button>
      </div>
      <p class="cat">${categoryEmoji(listing.category)} ${escapeHtml(categoryLabel(listing.category))}</p>
      <h2 id="drawer-title">${escapeHtml(listing.title)}</h2>
      <p class="drawer-prize">${escapeHtml(prizeLabel(listing))}</p>
      <div class="card-tags">
        <span class="tag">${escapeHtml(listing.premium_vetted ? badgeForPremium(listing) : costLabel(listing))}</span>
        ${isNationwide(listing) && listing.entry_method !== 'charity_raffle' ? '<span class="tag">Nationwide</span>' : ''}
        ${value ? `<span class="tag tag-gold">${escapeHtml(value)} value</span>` : ''}
        ${listing.has_amoe ? '<span class="tag">No purchase necessary</span>' : ''}
        <span class="tag ${ended ? 'is-ended' : ''}">${escapeHtml(formatCountdown(listing))}</span>
      </div>
      <dl class="facts">
        <div><dt>Sponsor</dt><dd>${escapeHtml(listing.sponsor || 'See official page')}</dd></div>
        <div><dt>Deadline</dt><dd>${escapeHtml(formatEndDate(listing.end_date))}${listing.end_date_confidence && !['exact','high'].includes(String(listing.end_date_confidence).toLowerCase()) ? ` <span class="muted">(${escapeHtml(listing.end_date_confidence)})</span>` : ''}</dd></div>
        <div><dt>Where</dt><dd>${escapeHtml(locationLabel(listing))}</dd></div>
        ${listing.entry_frequency && listing.entry_frequency !== 'unknown' ? `<div><dt>How often</dt><dd>${escapeHtml(String(listing.entry_frequency).replace(/_/g, ' '))}</dd></div>` : ''}
      </dl>
      <section>
        <h3>How to enter</h3>
        ${listing.has_amoe || listing.entry_cost?.amoe ? `<p><strong>No purchase necessary.</strong> ${escapeHtml(listing.entry_cost?.amoe || premiumCopy.npn)}</p>` : ''}
        ${listing.state_restrictions ? `<p>${escapeHtml(listing.state_restrictions)}</p>` : ''}
        <p>${escapeHtml(eligibilitySummary(listing))}</p>
        ${listing.entry_cost?.notes ? `<p>${escapeHtml(listing.entry_cost.notes)}</p>` : ''}
        ${listing.entry_cost?.purchase_offer ? `<p>Optional: purchases earn entries on the sponsor's site. ${escapeHtml(listing.entry_cost.purchase_offer)}</p>` : ''}
        ${listing.prize_value_basis ? `<p class="fine-print">Prize value as stated by the sponsor (${escapeHtml(listing.prize_value_basis.replaceAll('_', ' '))}).</p>` : ''}
        ${isPaidListing(listing) || listing.entry_method === 'charity_raffle' || listing.entry_method === 'paid_fee' || listing.entry_method === 'merch_purchase' ? `<p class="fine-print">${escapeHtml(premiumCopy.neverSells)} If there is a fee, purchase, or ticket, you pay the sponsor directly on their official site. Mad Loot never collects card information.</p>` : ''}
      </section>
      <div class="drawer-actions">
        ${listing.premium_vetted
          ? `${rules ? `<a class="btn btn-lg" href="${escapeHtml(rules)}" target="_blank" rel="noopener noreferrer">${escapeHtml(premiumCopy.cardButton)}</a>` : ''}
             ${official && official !== rules ? `<a class="btn btn-ghost" href="${escapeHtml(official)}" target="_blank" rel="noopener noreferrer">Sponsor's site</a>` : ''}`
          : `${official ? `<a class="btn btn-lg" href="${escapeHtml(official)}" target="_blank" rel="noopener noreferrer">Enter on official site</a>` : ''}
             ${rules && rules !== official ? `<a class="btn btn-ghost" href="${escapeHtml(rules)}" target="_blank" rel="noopener noreferrer">Official rules</a>` : ''}`}
        <button type="button" class="btn ${entered ? 'btn-ghost' : 'btn-lg'}" data-action="enter" ${entered ? 'disabled' : ''}>${entered ? 'Entered' : 'Mark as Entered'}</button>
        <button type="button" class="btn btn-ghost" data-action="save">${saved ? 'Saved · Remove' : 'Save'}</button>
        ${isDailyEntry(listing) ? `<button type="button" class="btn btn-ghost" data-action="remind-daily" aria-pressed="${state.dailyReminders[listing.id] ? 'true' : 'false'}">${state.dailyReminders[listing.id] ? 'Daily reminder on' : 'Remind me daily'}</button>` : ''}
        <button type="button" class="btn btn-ghost" data-action="remind" aria-pressed="${reminded ? 'true' : 'false'}">${reminded ? 'Reminder on' : 'Remind me'}</button>
      </div>
      <p class="fine-print">${escapeHtml(listing.premium_vetted ? premiumCopy.disclaimer : 'We list giveaways; we don’t run them. Read the official rules.')}</p>
    </div>
  `;
  drawer.hidden = false;
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-labelledby', 'drawer-title');
  if (backdrop) {
    backdrop.hidden = false;
    backdrop.classList.add('is-open');
  }
  document.body.classList.add('drawer-open');
}

function authTitle() {
  switch (state.authMode) {
    case 'signup':
      return 'Create an account';
    case 'forgot':
      return 'Reset your password';
    case 'recovery':
      return 'Choose a new password';
    case 'account':
      return 'Your account';
    case 'delete':
      return 'Delete your account';
    default:
      return 'Sign in';
  }
}

function renderAuth() {
  const modal = el('auth-modal');
  const backdrop = el('auth-backdrop');
  if (!modal) return;
  if (!state.authOpen) {
    modal.hidden = true;
    modal.classList.remove('is-open');
    if (backdrop) {
      backdrop.hidden = true;
      backdrop.classList.remove('is-open');
    }
    document.body.classList.remove('modal-open');
    return;
  }

  const prompt = state.pendingAction
    ? state.pendingAction.type === 'enter'
      ? 'Sign in to mark this giveaway as entered. Your list stays in sync with the Mad Loot app.'
      : state.pendingAction.type === 'remind'
        ? 'Sign in to save this giveaway and turn on ending-soon reminders in your account.'
        : 'Sign in to save this giveaway. Your saved list stays in sync with the Mad Loot app.'
    : '';

  let body = '';
  if (state.authMode === 'account' && state.user) {
    const entryCount = Object.keys(state.entries).length;
    const savedCount = Object.keys(state.favorites).length;
    body = `
      <p class="lead-sm">${escapeHtml(state.user.email)}</p>
      <ul class="stats">
        <li><strong>${entryCount}</strong> entered</li>
        <li><strong>${savedCount}</strong> saved</li>
        <li><strong>${state.game.streak || 0}</strong> day streak</li>
        <li><strong>${state.game.credits || 0}</strong> credits</li>
      </ul>
      ${levelCardHtml(entryCount, hasPremium(state.game))}
      <p class="fine-print">These numbers come from the same Mad Loot account you use in the app.</p>
      <div class="stack-actions">
        <button type="button" class="btn" data-auth-act="signout">Sign out</button>
        <button type="button" class="btn btn-danger-ghost" data-auth-act="to-delete">Delete account</button>
      </div>
    `;
  } else if (state.authMode === 'delete' && state.user) {
    body = `
      <p>This permanently deletes your Mad Loot account and the entries, saved giveaways, and streak data synced to it. This cannot be undone.</p>
      <form id="delete-form" class="auth-form">
        <label for="delete-confirm">Type DELETE to confirm</label>
        <input id="delete-confirm" name="confirm" type="text" autocomplete="off" required>
        <p class="form-error" id="auth-error" hidden></p>
        <div class="stack-actions">
          <button type="submit" class="btn btn-danger">Permanently delete my account</button>
          <button type="button" class="btn btn-ghost" data-auth-act="to-account">Cancel</button>
        </div>
      </form>
    `;
  } else if (state.authMode === 'recovery') {
    body = `
      <p>Enter a new password for your Mad Loot account.</p>
      <form id="auth-form" class="auth-form">
        <label for="auth-password">New password</label>
        <input id="auth-password" name="password" type="password" minlength="8" autocomplete="new-password" required>
        <label for="auth-confirm">Confirm password</label>
        <input id="auth-confirm" name="confirm" type="password" minlength="8" autocomplete="new-password" required>
        <p class="form-error" id="auth-error" hidden></p>
        <button type="submit" class="btn btn-lg">Save new password</button>
      </form>
    `;
  } else if (state.authMode === 'forgot') {
    body = `
      <p>We'll email a reset link if an account exists for that address.</p>
      <form id="auth-form" class="auth-form">
        <label for="auth-email">Email</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" required>
        <p class="form-error" id="auth-error" hidden></p>
        <button type="submit" class="btn btn-lg">Send reset link</button>
        <button type="button" class="text-btn" data-auth-act="to-signin">Back to sign in</button>
      </form>
    `;
  } else if (state.authMode === 'signup') {
    body = `
      ${prompt ? `<p>${escapeHtml(prompt)}</p>` : '<p>Same account on web and app.</p>'}
      <form id="auth-form" class="auth-form">
        <label for="auth-name">Name <span class="muted">(optional)</span></label>
        <input id="auth-name" name="fullName" type="text" autocomplete="name">
        <label for="auth-email">Email</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" required>
        <label for="auth-password">Password</label>
        <input id="auth-password" name="password" type="password" minlength="8" autocomplete="new-password" required>
        <p class="fine-print">Use at least 8 characters.</p>
        <p class="form-error" id="auth-error" hidden></p>
        <button type="submit" class="btn btn-lg">Create account</button>
        <button type="button" class="text-btn" data-auth-act="to-signin">Already have an account? Sign in</button>
      </form>
    `;
  } else {
    body = `
      ${prompt ? `<p>${escapeHtml(prompt)}</p>` : '<p>Sign in to sync entered and saved giveaways with the Mad Loot app.</p>'}
      <form id="auth-form" class="auth-form">
        <label for="auth-email">Email</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" required>
        <label for="auth-password">Password</label>
        <input id="auth-password" name="password" type="password" autocomplete="current-password" required>
        <p class="form-error" id="auth-error" hidden></p>
        <button type="submit" class="btn btn-lg">Sign in</button>
        <button type="button" class="text-btn" data-auth-act="to-forgot">Forgot password?</button>
        <button type="button" class="text-btn" data-auth-act="to-signup">Need an account? Create one</button>
      </form>
    `;
  }

  modal.innerHTML = `
    <div class="modal-inner">
      <button type="button" class="icon-btn" data-close-auth aria-label="Close">Close</button>
      <h2 id="auth-title">${escapeHtml(authTitle())}</h2>
      ${state.authMessage ? `<p class="form-success">${escapeHtml(state.authMessage)}</p>` : ''}
      ${body}
      <p class="fine-print">By continuing, you agree to the <a href="${LEGAL.terms}">Terms of Service</a> and <a href="${LEGAL.privacy}">Privacy Policy</a>.</p>
    </div>
  `;
  modal.hidden = false;
  modal.classList.add('is-open');
  if (backdrop) {
    backdrop.hidden = false;
    backdrop.classList.add('is-open');
  }
  document.body.classList.add('modal-open');
}

function openAuth(mode, message = '') {
  if (mode === 'account' && !state.user) mode = 'signin';
  state.authMode = mode;
  state.authMessage = message;
  state.authOpen = true;
  renderAuth();
  const first = document.querySelector('#auth-modal input, #auth-modal button.btn');
  if (first) first.focus();
}

function closeAuth() {
  state.authOpen = false;
  if (state.authMode !== 'recovery') state.pendingAction = null;
  renderAuth();
}

function requireUser(action) {
  if (state.user) return true;
  state.pendingAction = action;
  openAuth('signin');
  return false;
}

async function runPendingAction() {
  const action = state.pendingAction;
  state.pendingAction = null;
  if (!action || !state.user) return;
  if (action.id) {
    state.selectedId = action.id;
    renderDetail();
  }
  if (action.type === 'enter') await onEnter(action.id);
  if (action.type === 'save') await onSave(action.id);
  if (action.type === 'remind') await onRemind(action.id);
}

async function loadCatalog(force = false) {
  if (force) state.refreshing = true;
  else if (!state.listings.length) state.loading = true;
  renderMeta();
  if (!force) renderGrid();
  const [snap, directory] = await Promise.all([
    fetchLiveCatalog(force),
    fetchDirectory(undefined, force).catch(() => state.directory || []),
  ]);
  state.listings = snap.listings;
  state.updatedAt = snap.updatedAt;
  state.error = snap.error;
  state.directory = directory || [];
  state.loading = false;
  state.refreshing = false;
  await loadPremium();
  renderGrid();
  renderDetail();
}

async function loadUserData() {
  if (!state.user) {
    state.entries = {};
    state.favorites = {};
    state.reminders = {};
    state.dailyReminders = {};
    state.reminderPrefs = { ...DEFAULT_REMINDER_PREFS };
    state.game = { ...defaultGame };
    state.profile = null;
    state.slotsStatus = null;
    state.slotsLast = null;
    applyTheme('default');
    renderAuthButton();
    await loadPremium();
    renderGrid();
    renderDetail();
    return;
  }
  try {
    const synced = await syncGameAccount();
    if (synced?.state) applyGame(synced.state);
    const [game, favorites, profileRow, reminders, reminderPrefs, dailyReminders] = await Promise.all([
      pullGameFromCloud(),
      pullFavorites(),
      pullProfile(),
      pullReminders(),
      pullReminderPrefs(),
      pullDailyEntryReminders(),
    ]);
    if (game) applyGame(game);
    state.favorites = favorites || {};
    state.reminders = reminders || {};
    state.reminderPrefs = reminderPrefs || { ...DEFAULT_REMINDER_PREFS };
    state.dailyReminders = dailyReminders || {};
    state.profile = mapProfileRow(profileRow, state.user.email);
    state.slotsStatus = await lootCheckIn();
    updateSlotsTabBadges(state.slotsStatus);
    maybeShowFreeSpinPrompt({
      user: state.user,
      status: state.slotsStatus,
      view: state.view,
      onSpinNow: () => {
        state.view = 'slots';
        renderNav();
        renderGrid();
      },
    });
  } catch (err) {
    console.warn('Mad Loot: could not sync account data', err);
  }
  renderAuthButton();
  await loadPremium();
  renderGrid();
  renderDetail();
}

async function onEnter(id) {
  if (!requireUser({ type: 'enter', id })) return;
  try {
    const result = await markEntered(id, state.game);
    state.game = result.state;
    state.entries = result.state.entries;
    toast(result.message);
    if (result.levelUp) showLevelUp(result.levelUp);
    renderGrid();
    renderDetail();
  } catch (err) {
    toast(err.message || 'Could not mark this as entered.');
  }
}

async function onSave(id) {
  if (!requireUser({ type: 'save', id })) return;
  try {
    if (state.favorites[id]) {
      await removeFavorite(id);
      const next = { ...state.favorites };
      delete next[id];
      state.favorites = next;
      toast('Removed from saved');
    } else {
      const savedAt = await addFavorite(id);
      state.favorites = { ...state.favorites, [id]: savedAt };
      toast('Saved');
    }
    renderGrid();
    renderDetail();
  } catch (err) {
    toast(err.message || 'Could not update saved giveaways.');
  }
}


async function onDailyNudge() {
  if (!requireUser({ type: 'daily-nudge' })) return;
  try {
    const next = !state.reminderPrefs.daily_entry_nudge;
    state.reminderPrefs = await saveReminderPrefs({ daily_entry_nudge: next });
    toast(next ? 'Daily reminder saved to your account. The app will notify you.' : 'Daily reminder off.');
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not set this reminder.');
  }
}

async function onBirthdayNudge() {
  if (!requireUser({ type: 'birthday-nudge' })) return;
  if (!state.profile?.birthdate && !state.reminderPrefs.birthday_week) {
    toast('Add your date of birth in your profile first.');
    return;
  }
  try {
    const next = !state.reminderPrefs.birthday_week;
    state.reminderPrefs = await saveReminderPrefs({ birthday_week: next });
    toast(next ? 'Birthday-week reminder saved. The app will notify you.' : 'Birthday-week reminder off.');
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not set this reminder.');
  }
}

async function onRemindDaily(id) {
  if (!requireUser({ type: 'remind-daily', id })) return;
  try {
    if (state.dailyReminders[id]) {
      await removeDailyEntryReminder(id);
      delete state.dailyReminders[id];
      toast('Daily reminder off for this giveaway.');
    } else {
      const at = await addDailyEntryReminder(id);
      state.dailyReminders[id] = at;
      toast('Daily reminder saved to your account. The app will notify you too.');
    }
    renderGrid();
    renderDetail();
  } catch (err) {
    toast(err.message || 'Could not update this reminder.');
  }
}

async function onRemind(id) {
  if (!requireUser({ type: 'remind', id })) return;
  try {
    if (remindersFor()[id]) {
      await removeReminder(id);
      const next = { ...state.reminders };
      delete next[id];
      state.reminders = next;
      toast('Reminder off for this giveaway.');
      renderDetail();
      return;
    }
    if (!state.favorites[id]) {
      const savedAt = await addFavorite(id);
      state.favorites = { ...state.favorites, [id]: savedAt };
    }
    const alerts = await enableEndingSoonAlerts(state.profile);
    if (state.profile) state.profile = { ...state.profile, alerts };
    else state.profile = { alerts };
    const at = await addReminder(id);
    state.reminders = { ...state.reminders, [id]: at };
    toast('Reminder saved to your account. The app will notify you too.');
    renderGrid();
    renderDetail();
  } catch (err) {
    toast(err.message || 'Could not set a reminder.');
  }
}

function renderFeaturePage() {
  const panel = el('feature-panel');
  if (!panel) return;
  if (!FEATURE_VIEWS.has(state.view)) {
    panel.hidden = true;
    panel.innerHTML = '';
    return;
  }
  panel.hidden = false;
  const ctx = {
    user: state.user,
    game: state.game,
    profile: state.profile,
    email: state.user?.email,
    status: state.slotsStatus,
    spinning: state.slotsSpinning,
    last: state.slotsLast,
  };
  if (state.view === 'rewards') panel.innerHTML = renderRewards(ctx);
  else if (state.view === 'shop') panel.innerHTML = renderShop(ctx);
  else if (state.view === 'slots') panel.innerHTML = renderSlots(ctx);
  else if (state.view === 'profile') panel.innerHTML = renderProfile(ctx);
  else if (state.view === 'follow') panel.innerHTML = renderFollowUs(ctx);
  panel.querySelectorAll('.progress-bar').forEach((node) => {
    const label = node.previousElementSibling?.textContent || '';
    const m = label.match(/(\d+)\s*%/);
    const pct = m ? Number(m[1]) : 0;
    const fill = node.querySelector('span');
    if (fill) fill.style.width = pct + '%';
  });
  if (state.view === 'slots') {
    requestAnimationFrame(() => requestAnimationFrame(() => settleReels(panel)));
  }
  const codeInput = panel.querySelector('#loot-drop-code');
  if (codeInput) {
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void onRedeemLootDrop();
      }
    });
  }
}

async function onClaimTier(tierId) {
  try {
    const { result, state: next } = await claimStreakReward(tierId);
    applyGame(next);
    toast(result.message || (result.ok ? 'Reward claimed' : 'Could not claim this reward'));
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not claim this reward.');
  }
}



async function onShareSlotsWin() {
  if (!state.slotsLast) return;
  const result = await shareSlotsWin(state.slotsLast);
  if (!result.ok) toast(result.message || 'Could not share.');
  else if (result.copied) toast('Link copied.');
}

async function onRedeemLootDrop() {
  const input = document.getElementById('loot-drop-code');
  const code = (input?.value || '').trim();
  if (!code) {
    toast('Enter a code.');
    return;
  }
  try {
    const { result, state: next } = await redeemBonusCode(code);
    applyGame(next);
    toast(result.message || (result.ok ? 'Code redeemed' : 'Could not redeem that code'));
    if (result.ok && input) input.value = '';
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not redeem that code.');
  }
}

async function onClaimProfileBonus() {
  try {
    const { result, state: next } = await claimProfileBonus();
    applyGame(next);
    const row = await pullProfile();
    state.profile = mapProfileRow(row, state.user?.email);
    toast(result.message || (result.ok ? 'Profile bonus claimed' : 'Could not claim the bonus'));
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not claim the profile bonus.');
  }
}

async function onBuyItem(itemId) {
  try {
    const { result, state: next } = await buyStoreItem(itemId);
    applyGame(next);
    toast(result.message || (result.ok ? 'Done' : 'Could not complete this purchase'));
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not complete this purchase.');
  }
}

async function onEquipTheme(itemId) {
  try {
    const next = await equipTheme(itemId);
    applyGame(next);
    toast('Theme updated');
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not change theme.');
  }
}

async function onRecordAmoe() {
  try {
    const { result, state: next } = await recordAmoeEntry();
    applyGame(next);
    toast(result.message || (result.ok ? 'AMOE entry recorded' : 'Could not record AMOE'));
    renderGrid();
  } catch (err) {
    toast(err.message || 'Could not record a free entry.');
  }
}

async function onSlotsPull() {
  if (!requireUser({ type: 'slots' })) return;
  if (state.slotsSpinning) return;
  const requestId = newRequestId();
  state.slotsRequestId = requestId;
  state.slotsSpinning = true;
  renderGrid();
  const started = Date.now();
  try {
    const { result, state: next } = await claimLootPlay(requestId);
    const wait = Math.max(0, 1400 - (Date.now() - started));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    applyGame(next);
    state.slotsStatus = result;
    state.slotsLast = result;
    state.slotsSpinning = false;
    renderGrid();
    if (result && result.ok !== false && !result.error) {
      burstConfetti(el('feature-panel'));
      toast(result.prize ? 'You looted a prize!' : (result.message || 'Pull complete'));
    } else {
      toast(result?.error === 'not_enough_credits'
        ? 'Need 5 credits.'
        : result?.error === 'already_played'
          ? 'Come back tomorrow!'
          : (result?.message || 'Pull failed. Try again.'));
    }
  } catch (err) {
    state.slotsSpinning = false;
    renderGrid();
    toast(err.message || 'Could not pull the lever.');
  }
}

async function onSaveProfile(event) {
  event.preventDefault();
  const form = event.target;
  const errNode = el('profile-error');
  if (errNode) { errNode.hidden = true; errNode.textContent = ''; }
  try {
    const nextProfile = readProfileForm(form, state.profile);
    const saved = await pushProfile(nextProfile);
    state.profile = saved;
    toast('Profile saved to your account');
    renderGrid();
  } catch (err) {
    if (errNode) {
      errNode.hidden = false;
      errNode.textContent = err.message || 'Could not save your profile.';
    } else {
      toast(err.message || 'Could not save your profile.');
    }
  }
}

function setFormError(message) {
  const node = el('auth-error');
  if (!node) return;
  node.hidden = !message;
  node.textContent = message || '';
}

async function onAuthSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  setFormError('');
  try {
    if (state.authMode === 'signin') {
      await signIn(form.email.value, form.password.value);
      closeAuth();
      toast('Signed in');
    } else if (state.authMode === 'signup') {
      const result = await signUp(form.email.value, form.password.value, { fullName: form.fullName.value });
      if (result.needsEmailConfirmation) {
        state.authMessage = 'Check your inbox for a Mad Loot confirmation link, then sign in.';
        state.authMode = 'signin';
        renderAuth();
      } else {
        closeAuth();
        toast('Account created');
      }
    } else if (state.authMode === 'forgot') {
      const result = await requestPasswordReset(form.email.value);
      state.authMessage = result.message;
      renderAuth();
    } else if (state.authMode === 'recovery') {
      await updatePassword(form.password.value, form.confirm.value);
      clearAuthParamsFromUrl();
      closeAuth();
      toast('Password updated');
    }
  } catch (err) {
    setFormError(err.message || 'Something went wrong. Please try again.');
  } finally {
    if (submit) submit.disabled = false;
  }
}

async function onDeleteSubmit(event) {
  event.preventDefault();
  const value = (el('delete-confirm')?.value || '').trim();
  if (value !== 'DELETE') {
    setFormError('Type DELETE in all caps to confirm.');
    return;
  }
  const submit = event.target.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await deleteAccount();
    state.user = null;
    state.entries = {};
    state.favorites = {};
    state.game = { ...defaultGame };
    state.profile = null;
    closeAuth();
    renderAuthButton();
    renderGrid();
    renderDetail();
    toast('Your account was deleted.');
  } catch (err) {
    setFormError(err.message || 'Could not delete your account.');
    if (submit) submit.disabled = false;
  }
}

function bind() {
  el('confirm-open-app')?.addEventListener('click', (e) => {
    openMadLootApp(e);
  });
  el('confirm-card-dismiss')?.addEventListener('click', () => {
    dismissConfirmOpenApp();
    renderConfirmCard();
  });
  el('search-input')?.addEventListener('input', (e) => {
    state.query = e.target.value;
    renderGrid();
  });
  el('sort-select')?.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderGrid();
  });
  el('refresh-btn')?.addEventListener('click', () => loadCatalog(true));
  state.localPlace = readLocalPlace();
  el('local-near-btn')?.addEventListener('click', () => {
    if (!localProfile()) { openLocalModal(); return; }
    state.localNear = !state.localNear;
    if (state.localNear) { state.cat = 'all'; state.chip = 'all'; state.view = 'browse'; }
    renderNav();
    renderGrid();
  });
  el('local-near-change')?.addEventListener('click', () => openLocalModal());
  el('local-near-all')?.addEventListener('click', () => { state.localNear = false; renderGrid(); });
  el('local-cancel')?.addEventListener('click', () => closeLocalModal());
  el('local-backdrop')?.addEventListener('click', () => closeLocalModal());
  el('local-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const st = el('local-state').value || 'all';
    const ct = String(el('local-city').value || '').trim();
    if (st === 'all' && !ct) { el('local-state').focus(); return; }
    closeLocalModal();
    setLocalPlace({ state: st, city: ct || 'all' });
  });
  el('account-btn')?.addEventListener('click', () => {
    if (state.user) {
      state.view = 'profile';
      renderNav();
      renderGrid();
    } else {
      openAuth('signin');
    }
  });

  document.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      state.view = viewBtn.getAttribute('data-view');
      renderNav();
      if (state.view === 'slots' && state.user) {
        lootCheckIn().then((status) => {
          state.slotsStatus = status;
          renderGrid();
        });
      }
      renderGrid();
      return;
    }
    const cat = e.target.closest('[data-cat]');
    if (cat) {
      state.localNear = false;
      state.cat = cat.getAttribute('data-cat');
      renderNav();
      renderGrid();
      return;
    }
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      state.chip = chip.getAttribute('data-chip');
      renderNav();
      renderGrid();
      return;
    }
    const pChip = e.target.closest('[data-premium-chip]');
    if (pChip) {
      state.premiumChip = pChip.getAttribute('data-premium-chip');
      renderGrid();
      return;
    }
    if (e.target.closest('[data-open-paywall]')) {
      state.view = 'premium';
      renderNav();
      renderGrid();
      requestAnimationFrame(() => el('premium-cta')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    if (e.target.closest('[data-open-signup]')) {
      openAuth(state.user ? 'account' : 'signup');
      return;
    }
    if (e.target.closest('[data-open-signin]')) {
      openAuth(state.user ? 'account' : 'signin');
      return;
    }
    const card = e.target.closest('[data-open]');
    if (card) {
      state.selectedId = card.getAttribute('data-open');
      renderDetail();
      return;
    }
    if (e.target.closest('[data-close-drawer]')) {
      state.selectedId = null;
      renderDetail();
      return;
    }
    if (e.target.closest('[data-close-auth]')) {
      closeAuth();
      return;
    }
    const action = e.target.closest('[data-action]');
    if (action) {
      const act = action.getAttribute('data-action');
      if (act === 'daily-nudge') { void onDailyNudge(); return; }
      if (act === 'birthday-nudge') { void onBirthdayNudge(); return; }
      if (act === 'remind-daily') {
        const listing = selectedListing();
        if (listing) void onRemindDaily(listing.id);
        return;
      }
      if (el('drawer')?.contains(action)) {
        const listing = selectedListing();
        if (!listing) return;
        if (act === 'enter') onEnter(listing.id);
        if (act === 'save') onSave(listing.id);
        if (act === 'remind') onRemind(listing.id);
        return;
      }
      if (act === 'claim-tier') { void onClaimTier(action.getAttribute('data-tier')); return; }
      if (act === 'claim-profile-bonus') { void onClaimProfileBonus(); return; }
      if (act === 'redeem-loot-drop') { void onRedeemLootDrop(); return; }
      if (act === 'share-slots-win') { void onShareSlotsWin(); return; }
      if (act === 'buy-item') { void onBuyItem(action.getAttribute('data-item')); return; }
      if (act === 'equip-theme') { void onEquipTheme(action.getAttribute('data-item')); return; }
      if (act === 'record-amoe') { void onRecordAmoe(); return; }
      if (act === 'slots-pull') { void onSlotsPull(); return; }
    }
    const authAct = e.target.closest('[data-auth-act]');
    if (authAct) {
      const act = authAct.getAttribute('data-auth-act');
      if (act === 'to-signin') openAuth('signin');
      if (act === 'to-signup') openAuth('signup');
      if (act === 'to-forgot') openAuth('forgot');
      if (act === 'to-account') openAuth('account');
      if (act === 'to-delete') openAuth('delete');
      if (act === 'signout') {
        signOut().then(() => {
          closeAuth();
          toast('Signed out');
        });
      }
    }
  });

  document.addEventListener('change', (e) => {
    const form = e.target.closest('#profile-form');
    if (!form) return;
    form.querySelectorAll('label.chip').forEach((lab) => {
      const input = lab.querySelector('input');
      lab.classList.toggle('is-active', Boolean(input?.checked));
    });
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'auth-form') onAuthSubmit(e);
    if (e.target.id === 'profile-form') onSaveProfile(e);
    if (e.target.id === 'delete-form') onDeleteSubmit(e);
  });

  el('drawer-backdrop')?.addEventListener('click', () => {
    state.selectedId = null;
    renderDetail();
  });
  el('auth-backdrop')?.addEventListener('click', () => closeAuth());

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (state.authOpen) {
      closeAuth();
      return;
    }
    if (state.selectedId) {
      state.selectedId = null;
      renderDetail();
    }
  });
}

async function boot() {
  bind();
  renderNav();
  renderAuthButton();
  renderGrid();

  const recovery = isRecoveryRedirect();
  const confirmed = isSignupConfirmationRedirect();
  if (confirmed) {
    rememberSignupConfirmation();
    renderConfirmCard();
  }

  const user = await getSessionUser();
  state.user = user;
  if (recovery && user) {
    openAuth('recovery');
    clearAuthParamsFromUrl();
  } else if (
    confirmed ||
    window.location.search.includes('code=') ||
    window.location.hash.includes('access_token')
  ) {
    clearAuthParamsFromUrl();
    if (user && !shouldShowConfirmOpenApp()) toast('You are signed in');
  }
  renderConfirmCard();
  renderAuthButton();

  onAuthChange(async (next, event) => {
    state.user = next;
    renderAuthButton();
    if (event === 'PASSWORD_RECOVERY') {
      openAuth('recovery');
      return;
    }
    await loadUserData();
    if (next && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
      await runPendingAction();
    }
  });

  await Promise.all([loadCatalog(false), loadUserData()]);
}

boot().catch((err) => {
  console.error(err);
  state.loading = false;
  state.error = err.message || 'Something went wrong.';
  renderGrid();
});

// Expose a tiny debug hook for local verification only.
window.__madloot = {
  getState: () => ({
    open: openCount(),
    total: state.listings.length,
    error: state.error,
    updatedAt: state.updatedAt,
    user: state.user?.email || null,
    premium: isPremiumUser(),
    premiumCount: state.premiumSummary.live_count,
    premiumLoaded: !state.premiumLoading,
  }),
};
