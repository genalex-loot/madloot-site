import {
  LOOT_PRIZES,
  LOOT_ASSET,
  REEL_SYMBOLS,
  prizeCopy,
  MEGA_BANKED_BLURB,
  FREEZE_CONVERTED_BLURB,
  STREAK_TIERS_COPY,
  STREAK_MILESTONES,
  SLOTS_COPY,
  chanceOf,
} from '../config/lootSlotsCopy.js';
import { guestPrompt } from './rewardsView.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function symbolImg(symbol, alt) {
  return `<img src="${LOOT_ASSET(symbol)}" alt="${escapeHtml(alt || symbol)}" width="72" height="72" decoding="async">`;
}

export function reelStopsForPrize(prizeId) {
  const prize = prizeCopy(prizeId);
  if (prizeId === 'consolation' || !prize) {
    // Three different symbols so it reads as a no-match.
    return ['bag', 'coin', 'star'];
  }
  return [prize.symbol, prize.symbol, prize.symbol];
}

export function renderSlots({ user, game, status, spinning, last, now = Date.now() }) {
  if (!user) {
    return `
      <section class="feature-page slots-page" data-testid="slots-page">
        <header class="feature-hero">
          <p class="eyebrow">Daily loot</p>
          <h1>${SLOTS_COPY.title}</h1>
        </header>
        ${guestPrompt('Sign in to play Loot Slots', SLOTS_COPY.signIn)}
        ${legendHtml(null)}
        <p class="fine-print">${escapeHtml(SLOTS_COPY.finePrint)}</p>
      </section>`;
  }

  const streak = status?.streak_days ?? game.streak ?? 0;
  const tierId = status?.tier?.id || 'base';
  const tierCopy = STREAK_TIERS_COPY[tierId] || STREAK_TIERS_COPY.base;
  const outOfPlays = Boolean(status && status.plays_left_today <= 0);
  const needCredits = Boolean(status && !outOfPlays && status.play_cost > 0 && status.credits < status.play_cost);
  const canPull = Boolean(status && !spinning && status.plays_left_today > 0 && !needCredits);
  const banked = status?.banked_premium_days || 0;

  let pullLabel = SLOTS_COPY.pullFree;
  let pullSub = '';
  if (!status) {
    pullLabel = '…';
  } else if (outOfPlays) {
    pullLabel = SLOTS_COPY.comeBack;
  } else if (needCredits) {
    pullLabel = SLOTS_COPY.needCredits;
  } else if (status.play_cost === 0) {
    pullLabel = SLOTS_COPY.pullFree;
    pullSub = status.free_plays_left === 1 ? '1 free left' : `${status.free_plays_left} free left`;
  } else {
    pullLabel = SLOTS_COPY.pullPaid;
    pullSub = SLOTS_COPY.pullPaidSub;
  }

  const nextAt = status?.next_play_at ? formatCountdown(status.next_play_at, now) : '';
  const oddsHint = oddsHintFor(status);

  const lastHtml = last ? renderLastResult(last) : '';

  const stops = last?.prize ? reelStopsForPrize(last.prize) : ['coin', 'gem', 'star'];

  return `
    <section class="feature-page slots-page" data-testid="slots-page">
      <header class="feature-hero slots-hero">
        <p class="eyebrow">Daily loot</p>
        <h1>${SLOTS_COPY.title}</h1>
        <div class="slots-pills">
          <span>🔥 ${streak}</span>
          <span data-testid="credit-balance">🪙 ${status?.credits ?? game.credits ?? 0}</span>
          <span>❄️ ${status?.streak_freezes ?? game.streakFreezes ?? 0}</span>
          <span>${status ? `${status.plays_left_today}/${status.daily_limit} today` : ''}</span>
        </div>
      </header>

      <section class="card slots-streak-card">
        <h2>${escapeHtml(tierCopy.name)}${streak ? ` · day ${streak}` : ''}</h2>
        <p>${escapeHtml(tierCopy.tagline)}</p>
        <div class="streak-track" aria-hidden="true">
          ${STREAK_MILESTONES.map((m) => `
            <div class="milestone ${streak >= m.day ? 'is-on' : ''}">
              ${symbolImg(m.symbol, m.label)}
              <span>${escapeHtml(m.label)}</span>
            </div>`).join('')}
        </div>
        ${oddsHint ? `<p class="fine-print">${escapeHtml(oddsHint)}</p>` : ''}
        ${status?.first_month && status.free_plays_left > 0
          ? `<p class="fine-print">${status.free_plays_left} free pull${status.free_plays_left === 1 ? '' : 's'} left in your first month · then 5 credits a pull.</p>`
          : ''}
        ${status && status.daily_limit > 1 ? `<p class="fine-print">${SLOTS_COPY.secondPlayNote}</p>` : `<p class="fine-print">${SLOTS_COPY.premiumLocked}</p>`}
        ${banked > 0 ? `<p class="pill-ok" data-testid="banked-days">🏦 ${banked} Premium days saved. They start only if your paid Premium ends.</p>` : ''}
      </section>

      <div class="slot-cabinet ${spinning ? 'is-spinning' : ''}" data-testid="slot-machine">
        <div class="slot-marquee">${SLOTS_COPY.title}</div>
        <div class="slot-window">
          ${[0, 1, 2].map((i) => reelHtml(i, stops[i], spinning)).join('')}
        </div>
        <button type="button" class="slot-lever" data-action="slots-pull" ${canPull ? '' : 'disabled'} data-testid="slots-pull" aria-label="${escapeHtml(pullLabel)} ${escapeHtml(pullSub)}">
          <span class="lever-knob"></span>
          <span class="lever-arm"></span>
        </button>
      </div>

      <div class="pull-row">
        <button type="button" class="btn btn-lg pull-btn" data-action="slots-pull" ${canPull ? '' : 'disabled'} data-testid="slots-pull-btn">
          ${escapeHtml(pullLabel)}${pullSub ? `<span class="pull-sub">${escapeHtml(pullSub)}</span>` : ''}
        </button>
      </div>
      ${outOfPlays && nextAt ? `<p class="fine-print">Next pull in ${escapeHtml(nextAt)}</p>` : ''}
      ${lastHtml}
      <div class="confetti" id="slots-confetti" hidden aria-hidden="true"></div>
      ${legendHtml(status?.next_weights)}
      <p class="fine-print">${escapeHtml(SLOTS_COPY.finePrint)}</p>
      <p class="fine-print">${escapeHtml(SLOTS_COPY.oneJackpotNote)}</p>
    </section>`;
}

function reelHtml(index, stopSymbol, spinning) {
  const loop = [...REEL_SYMBOLS, ...REEL_SYMBOLS, ...REEL_SYMBOLS];
  return `
    <div class="reel" data-reel="${index}" data-stop="${stopSymbol}">
      <div class="reel-strip ${spinning ? 'is-spinning' : ''}">
        ${loop.map((sym) => `<div class="reel-cell">${symbolImg(sym, sym)}</div>`).join('')}
      </div>
    </div>`;
}

function legendHtml(weights) {
  return `
    <section class="card legend-card">
      <h2>${SLOTS_COPY.legendTitle}</h2>
      <ul class="prize-legend">
        ${LOOT_PRIZES.map((p) => {
          const chance = weights ? chanceOf(weights, p.id) : null;
          return `<li class="rarity-${p.rarity}">
            ${symbolImg(p.symbol, p.label)}
            <div>
              <strong>${escapeHtml(p.label)}</strong>
              <span>${escapeHtml(p.legend)}</span>
              ${chance != null ? `<em>${chance}%</em>` : ''}
            </div>
          </li>`;
        }).join('')}
      </ul>
    </section>`;
}

function renderLastResult(last) {
  const prize = prizeCopy(last.prize);
  let blurb = prize.blurb;
  if (last.prize === 'mega' && last.mega_outcome === 'banked') blurb = MEGA_BANKED_BLURB;
  if (last.freeze_converted) blurb = FREEZE_CONVERTED_BLURB;
  return `
    <section class="card win-card rarity-${prize.rarity}" data-testid="slots-result">
      ${symbolImg(prize.symbol, prize.label)}
      <div>
        <h2>${escapeHtml(prize.headline)}</h2>
        <p>${escapeHtml(blurb)}</p>
      </div>
    </section>`;
}

function oddsHintFor(status) {
  if (!status?.next_weights) return '';
  const better = Math.round((100 - chanceOf(status.next_weights, 'consolation')) * 10) / 10;
  const bits = [`${better}% chance of better than +1 on your next pull`];
  if (!status.jackpot_eligible && status.plays_left_today > 0) bits.push('Super Loot and Mega are not in play on a 2nd pull');
  return bits.join('. ');
}

function formatCountdown(iso, now) {
  const t = new Date(iso).getTime() - now;
  if (!Number.isFinite(t) || t <= 0) return 'soon';
  const h = Math.floor(t / 3_600_000);
  const m = Math.floor((t % 3_600_000) / 60_000);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function burstConfetti(root) {
  const host = root?.querySelector('#slots-confetti') || document.getElementById('slots-confetti');
  if (!host) return;
  host.hidden = false;
  host.innerHTML = '';
  const colors = ['#B6FF3B', '#3DF5FF', '#FFD23F', '#FF5FD7', '#FFFFFF'];
  for (let i = 0; i < 48; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti-bit';
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.animationDelay = `${Math.random() * 0.2}s`;
    bit.style.transform = `rotate(${Math.random() * 360}deg)`;
    host.appendChild(bit);
  }
  setTimeout(() => { host.hidden = true; host.innerHTML = ''; }, 1800);
}


const REEL_CELL_PX = 88;

export function settleReels(root) {
  const host = root || document;
  host.querySelectorAll('.reel[data-stop]').forEach((reel, i) => {
    const symbol = reel.getAttribute('data-stop');
    const idx = REEL_SYMBOLS.indexOf(symbol);
    const stop = (idx < 0 ? 0 : REEL_SYMBOLS.length + idx);
    const strip = reel.querySelector('.reel-strip');
    if (!strip) return;
    strip.style.transition = `transform ${1.05 + i * 0.22}s cubic-bezier(0.15, 0.85, 0.25, 1)`;
    strip.style.transform = `translateY(${-stop * REEL_CELL_PX}px)`;
  });
}
