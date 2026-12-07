import {
  US_STATES,
  ALL_CATEGORIES,
  PRIZE_INTERESTS,
  TRAVEL_RADIUS_OPTIONS,
  profileCompleteness,
  defaultAlerts,
} from '../config/rewards.js';
import { guestPrompt, subscribeInAppCard } from './rewardsView.js';
import { hasPremium } from './sync.js';
import { levelCardHtml, levelsListHtml } from './levelView.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function selected(cond) { return cond ? 'selected' : ''; }
function checked(cond) { return cond ? 'checked' : ''; }
function chipOn(cond) { return cond ? 'is-active' : ''; }

export function renderProfile({ user, game, profile, email }) {
  if (!user) {
    return guestPrompt(
      'Sign in to edit your profile',
      'Save your profile and alerts.',
    );
  }
  const p = profile || {};
  const alerts = { ...defaultAlerts(), ...(p.alerts || {}) };
  const completeness = profileCompleteness(p);
  const premium = hasPremium(game);
  const categories = new Set(p.categories || []);
  const interests = new Set(p.prizeInterests || []);

  return `
    <section class="feature-page" data-testid="profile-page">
      <header class="feature-hero">
        <p class="eyebrow">Your account</p>
        <h1>Profile &amp; alerts</h1>
        <p>${escapeHtml(user.email || email || '')}</p>
        <p><strong>Profile: ${completeness.filled} of ${completeness.total}</strong> · 🔥 ${game.streak || 0}-day streak · ${game.credits || 0} credits</p>
      </header>
      ${levelCardHtml(Object.keys(game.entries || {}).length, premium)}
      ${levelsListHtml(Object.keys(game.entries || {}).length, premium)}
      ${premium ? '<p class="pill-ok">Premium is on</p>' : subscribeInAppCard()}

      <form id="profile-form" class="profile-form" data-testid="profile-form">
        <fieldset>
          <legend>Personal</legend>
          <label>Full name
            <input name="fullName" type="text" value="${escapeHtml(p.fullName || '')}" autocomplete="name">
          </label>
          <label>Display name
            <input name="displayName" type="text" value="${escapeHtml(p.displayName || '')}" autocomplete="nickname">
          </label>
          <label>Date of birth
            <input name="birthdate" type="date" value="${escapeHtml(p.birthdate || '')}">
          </label>
          <label>Phone
            <input name="phone" type="tel" value="${escapeHtml(p.phone || '')}" autocomplete="tel">
          </label>
        </fieldset>

        <fieldset>
          <legend>Location</legend>
          <label>Street address
            <input name="street" type="text" value="${escapeHtml(p.street || '')}" autocomplete="street-address">
          </label>
          <label>City
            <input name="city" type="text" value="${escapeHtml(p.city && p.city !== 'all' ? p.city : '')}" autocomplete="address-level2">
          </label>
          <label>State
            <select name="state">
              <option value="all">Select a state</option>
              ${US_STATES.map((s) => `<option value="${s}" ${selected(p.state === s)}>${s}</option>`).join('')}
            </select>
          </label>
          <label>ZIP
            <input name="zip" type="text" inputmode="numeric" value="${escapeHtml(p.zip || '')}" autocomplete="postal-code">
          </label>
          <label>Travel radius
            <select name="travelRadiusMiles">
              <option value="">Not set</option>
              ${TRAVEL_RADIUS_OPTIONS.map((n) => `<option value="${n}" ${selected(Number(p.travelRadiusMiles) === n)}>${n} miles</option>`).join('')}
            </select>
          </label>
          <label class="check-row">
            <input type="checkbox" name="includeNationwide" ${checked(p.includeNationwide !== false)}>
            Include nationwide giveaways
          </label>
          <label class="check-row">
            <input type="checkbox" name="hideIneligible" ${checked(p.hideIneligible !== false)}>
            Hide contests I cannot enter
          </label>
        </fieldset>

        <fieldset>
          <legend>Favorite categories</legend>
          <div class="chips">
            ${ALL_CATEGORIES.map((c) => `
              <label class="chip ${chipOn(categories.has(c.id))}">
                <input type="checkbox" name="categories" value="${c.id}" ${checked(categories.has(c.id))}>
                ${escapeHtml(c.label)}
              </label>`).join('')}
          </div>
        </fieldset>

        <fieldset>
          <legend>Prize types</legend>
          <div class="chips">
            ${PRIZE_INTERESTS.map((c) => `
              <label class="chip ${chipOn(interests.has(c.id))}">
                <input type="checkbox" name="prizeInterests" value="${c.id}" ${checked(interests.has(c.id))}>
                ${c.emoji} ${escapeHtml(c.label)}
              </label>`).join('')}
          </div>
        </fieldset>

        <fieldset>
          <legend>Alerts</legend>
          <p class="fine-print">New giveaways land every morning at 8 AM ET. Daily frequency sends an 8:00 AM reminder to check the fresh list. Tap Remind me on any listing for an ending-soon reminder. These settings sync with the app.</p>
          <label class="check-row"><input type="checkbox" name="alertsEnabled" ${checked(alerts.enabled)}> Turn on alerts</label>
          <label class="check-row"><input type="checkbox" name="endingSoon" ${checked(alerts.endingSoon)}> Ending soon reminders</label>
          <label class="check-row"><input type="checkbox" name="newInArea" ${checked(alerts.newInArea)}> New in my area</label>
          <label class="check-row"><input type="checkbox" name="bigPrizes" ${checked(alerts.bigPrizes)}> Big prizes</label>
          <p>Frequency</p>
          <div class="chips">
            ${['realtime', 'daily', 'weekly'].map((f) => `
              <label class="chip ${chipOn(alerts.frequency === f)}">
                <input type="radio" name="frequency" value="${f}" ${checked(alerts.frequency === f)}>
                ${f}
              </label>`).join('')}
          </div>
          <label class="check-row"><input type="checkbox" name="quietHoursEnabled" ${checked(alerts.quietHoursEnabled)}> Quiet hours</label>
          <div class="quiet-row">
            <label>From <input type="time" name="quietHoursStart" value="${escapeHtml(alerts.quietHoursStart || '22:00')}"></label>
            <label>To <input type="time" name="quietHoursEnd" value="${escapeHtml(alerts.quietHoursEnd || '07:00')}"></label>
          </div>
        </fieldset>

        <p class="form-error" id="profile-error" hidden></p>
        <button type="submit" class="btn btn-lg" data-testid="save-profile">Save profile</button>
      </form>

      <div class="stack-actions">
        <button type="button" class="btn btn-ghost" data-auth-act="signout">Sign out</button>
        <button type="button" class="btn btn-danger-ghost" data-auth-act="to-delete">Delete account</button>
      </div>
    </section>`;
}

export function readProfileForm(form, current) {
  const fd = new FormData(form);
  const categories = fd.getAll('categories');
  const prizeInterests = fd.getAll('prizeInterests');
  const radiusRaw = fd.get('travelRadiusMiles');
  const city = String(fd.get('city') || '').trim();
  const state = String(fd.get('state') || 'all');
  return {
    ...current,
    fullName: String(fd.get('fullName') || '').trim(),
    displayName: String(fd.get('displayName') || '').trim(),
    birthdate: String(fd.get('birthdate') || '').trim() || null,
    phone: String(fd.get('phone') || '').trim(),
    street: String(fd.get('street') || '').trim(),
    city: city || 'all',
    state: state || 'all',
    zip: String(fd.get('zip') || '').trim(),
    travelRadiusMiles: radiusRaw ? Number(radiusRaw) : null,
    includeNationwide: form.includeNationwide?.checked !== false,
    hideIneligible: form.hideIneligible?.checked !== false,
    categories,
    prizeInterests,
    alerts: {
      ...defaultAlerts(),
      ...(current?.alerts || {}),
      enabled: Boolean(form.alertsEnabled?.checked),
      endingSoon: Boolean(form.endingSoon?.checked),
      newInArea: Boolean(form.newInArea?.checked),
      bigPrizes: Boolean(form.bigPrizes?.checked),
      frequency: String(fd.get('frequency') || 'daily'),
      quietHoursEnabled: Boolean(form.quietHoursEnabled?.checked),
      quietHoursStart: String(fd.get('quietHoursStart') || '22:00'),
      quietHoursEnd: String(fd.get('quietHoursEnd') || '07:00'),
    },
  };
}
