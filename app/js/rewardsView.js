import {
  STORE_ITEMS,
  CREDITS_HOW_IT_WORKS,
  PROFILE_COMPLETE_CREDITS,
  maxStreakFreezes,
  DRAWING_ENTRY_COST,
  DRAWING_MAX_CREDIT_ENTRIES,
  profileCompleteness,
} from '../config/rewards.js';
import { allTierProgress, hasPremium } from './sync.js';
import { themeName, migrateThemeId } from './theme.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function guestPrompt(title, body) {
  return `
    <div class="empty feature-empty" data-testid="guest-prompt">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(body)}</p>
      <button type="button" class="btn" data-open-signup="1">Create a free account</button>
    </div>`;
}

export function subscribeInAppCard() {
  return `
    <section class="card subscribe-card" data-testid="subscribe-in-app">
      <h3>Subscribe in the Mad Loot app</h3>
      <p>Premium is $4.99 a month, billed through the App Store or Google Play. It is not sold on this website.</p>
      <div class="stack-actions">
        <a class="btn btn-ghost" href="https://apps.apple.com/app/expo-go/id982107779">iPhone — Expo Go beta</a>
        <a class="btn btn-ghost" href="https://play.google.com/store/apps/details?id=host.exp.exponent">Android — Expo Go beta</a>
      </div>
      <p class="fine-print">The iPhone and Android store listings are not live yet. You can beta test Mad Loot on your phone with the free Expo Go app. Or redeem 100 credits below for one free month.</p>
    </section>`;
}

export function renderRewards({ user, game, profile, email }) {
  if (!user) {
    return guestPrompt(
      'Sign in to see Rewards',
      'Create a free account to track credits, streaks, and prizes. The same account works in the Mad Loot app.',
    );
  }
  const premium = hasPremium(game);
  const freezeCap = maxStreakFreezes(premium);
  const tiers = allTierProgress(game);
  const completeness = profileCompleteness(profile);
  const canBonus = completeness.percent === 100 && !profile.profileBonusGranted;
  const badges = (game.purchasedCosmetics || []).filter((id) => id.startsWith('badge_'));
  const badgeLabel = { badge_lucky: '🍀 Lucky Charm', badge_hunter: '🧭 Treasure Hunter', badge_ticket: '🎫 Golden Ticket' };

  return `
    <section class="feature-page" data-testid="rewards-page">
      <header class="feature-hero">
        <p class="eyebrow">Loot the free stuff.</p>
        <h1>Rewards</h1>
        <p>Credits, streaks and prizes live on your Mad Loot account, the same one you use in the app.</p>
      </header>
      <div class="stat-grid">
        <div class="stat-card">
          <p class="stat-label">Credits</p>
          <p class="stat-value" data-testid="credit-balance">${game.credits || 0}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">Streak</p>
          <p class="stat-value">🔥 ${game.streak || 0}</p>
          <p class="fine-print">Best: ${game.longestStreak || 0} days</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">Freezes</p>
          <p class="stat-value">❄️ ${game.streakFreezes || 0}/${freezeCap}</p>
          <p class="fine-print">${premium ? 'Premium cap is 4' : 'Free plan cap is 2 · Premium holds 4'}</p>
        </div>
        <div class="stat-card">
          <p class="stat-label">Theme</p>
          <p class="stat-value stat-value-sm">${escapeHtml(themeName(game.activeTheme))}</p>
        </div>
      </div>
      ${premium ? '<p class="pill-ok">Premium is on</p>' : subscribeInAppCard()}
      <div class="card-row">
        <button type="button" class="card cta-card" data-view="slots" data-testid="open-slots">
          <strong>Loot Slots</strong>
          <span>Pull the lever for daily loot. Same game as the app.</span>
        </button>
        <button type="button" class="card cta-card" data-view="shop" data-testid="open-shop">
          <strong>Spend credits</strong>
          <span>Freezes, badges, themes, drawing entries, and a Premium month.</span>
        </button>
      </div>
      <section>
        <h2>Streak rewards</h2>
        <p class="fine-print">Free for everyone. Premium multiplies the payout by 2.</p>
        <div class="tier-list">
          ${tiers.map((t) => `
            <article class="card tier-card ${t.claimable ? 'is-ready' : ''} ${t.claimed ? 'is-claimed' : ''}">
              <div>
                <h3>${t.emoji} ${escapeHtml(t.name)}</h3>
                <p>${escapeHtml(t.description)}</p>
                <p class="fine-print">+${t.credits} credits${t.multiplier > 1 ? ` (${t.multiplier}x)` : ''} · ${t.current}/${t.threshold} days · ${escapeHtml(t.periodLabel)}</p>
              </div>
              <button type="button" class="btn ${t.claimable ? '' : 'btn-ghost'}" data-action="claim-tier" data-tier="${t.tierId}" ${t.claimable ? '' : 'disabled'} data-testid="claim-${t.tierId}">
                ${t.claimed ? 'Claimed' : t.claimable ? `Claim · +${t.credits}` : `${t.current}/${t.threshold} days`}
              </button>
            </article>`).join('')}
        </div>
      </section>
      <section class="card">
        <h2>Profile bonus</h2>
        <p>Finish your profile (100%) to earn ${PROFILE_COMPLETE_CREDITS} bonus credits, one time.</p>
        <p><strong data-testid="profile-completeness">${completeness.percent}% complete</strong> · ${completeness.filled} of ${completeness.total} items</p>
        <div class="progress-bar" aria-hidden="true"><span style="width:${completeness.percent}%"></span></div>
        ${canBonus
          ? `<button type="button" class="btn" data-action="claim-profile-bonus" data-testid="claim-profile-bonus">Claim ${PROFILE_COMPLETE_CREDITS} bonus credits</button>`
          : profile.profileBonusGranted
            ? '<p class="pill-ok">Profile bonus already claimed</p>'
            : '<button type="button" class="btn btn-ghost" data-view="profile">Finish your profile</button>'}
      </section>
      ${badges.length ? `<p class="fine-print">Badges: ${badges.map((id) => badgeLabel[id] || id).join(' · ')}</p>` : ''}
      <details class="how-credits">
        <summary>How credits work</summary>
        <p>${escapeHtml(CREDITS_HOW_IT_WORKS)}</p>
      </details>
    </section>`;
}

export function renderShop({ user, game, profile }) {
  if (!user) {
    return guestPrompt(
      'Sign in to spend credits',
      'Create a free account to buy streak freezes, themes and more. Purchases are saved to the same account you use in the app.',
    );
  }
  const premium = hasPremium(game);
  const owned = new Set(game.purchasedCosmetics || []);
  const active = migrateThemeId(game.activeTheme || 'default');
  const period = new Date().toISOString().slice(0, 7);
  const drawingHave = Number((game.drawingEntries || {})[period] || 0);
  const amoe = Boolean((game.amoeEntries || {})[period]);

  const items = STORE_ITEMS.map((item) => {
    const has = owned.has(item.id);
    const isTheme = item.kind === 'theme';
    const equipped = isTheme && active === item.id;
    const swatch = item.theme
      ? `<span class="theme-swatch" style="background:${item.theme.background};box-shadow:inset 0 0 0 2px ${item.theme.primary}, 0 0 0 2px ${item.theme.accent}"></span>`
      : '';
    let action = `<button type="button" class="btn" data-action="buy-item" data-item="${item.id}">Spend ${item.cost} credits</button>`;
    if (item.id === 'premium_month') {
      action = `<button type="button" class="btn" data-action="buy-item" data-item="premium_month">Redeem ${item.cost} credits</button>`;
    }
    if (has && isTheme) {
      action = equipped
        ? `<button type="button" class="btn btn-ghost" disabled>Equipped</button>`
        : `<button type="button" class="btn" data-action="equip-theme" data-item="${item.id}">Equip</button>`;
    } else if (has) {
      action = `<button type="button" class="btn btn-ghost" disabled>Owned</button>`;
    }
    return `
      <article class="card shop-card ${equipped ? 'is-equipped' : ''}" data-testid="shop-${item.id}">
        <div class="shop-card-head">${swatch}<h3>${item.emoji} ${escapeHtml(item.name)}</h3></div>
        <p>${escapeHtml(item.description)}</p>
        <p class="fine-print">${item.cost} credits</p>
        ${action}
      </article>`;
  }).join('');

  return `
    <section class="feature-page" data-testid="shop-page">
      <header class="feature-hero">
        <p class="eyebrow">Spend credits</p>
        <h1>Credit shop</h1>
        <p>You have <strong data-testid="credit-balance">${game.credits || 0}</strong> credits · ❄️ ${game.streakFreezes || 0} freezes</p>
      </header>
      ${subscribeInAppCard()}
      <article class="card shop-card">
        <h3>🎨 Neon Blitz theme</h3>
        <p>The default look is always free. Switch back anytime.</p>
        <button type="button" class="btn ${active === 'default' ? 'btn-ghost' : ''}" data-action="equip-theme" data-item="default" ${active === 'default' ? 'disabled' : ''}>
          ${active === 'default' ? 'Equipped' : 'Equip Neon Blitz'}
        </button>
      </article>
      <div class="shop-grid">${items}</div>
      <section class="card">
        <h2>Monthly drawing (AMOE)</h2>
        <p>You have ${drawingHave} of ${DRAWING_MAX_CREDIT_ENTRIES} credit entries this month (${DRAWING_ENTRY_COST} credits each). No purchase necessary.</p>
        <p>${amoe ? 'A free AMOE entry is already recorded this month.' : 'You can record one free AMOE entry this month without spending credits.'}</p>
        ${amoe ? '' : '<button type="button" class="btn btn-ghost" data-action="record-amoe">Record a free AMOE entry</button>'}
        <p class="fine-print">Official rules are a placeholder pending legal review. This drawing is not live.</p>
      </section>
    </section>`;
}
