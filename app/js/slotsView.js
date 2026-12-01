import {
  LOOT_ASSET,
  REEL_SYMBOLS,
  prizeCopy,
  MEGA_BANKED_BLURB,
  FREEZE_CONVERTED_BLURB,
  SLOTS_COPY,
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
          <h1>${SLOTS_COPY.title}</h1>
        </header>
        ${guestPrompt(SLOTS_COPY.signIn, '')}
        <p class="fine-print slots-fine">${escapeHtml(SLOTS_COPY.finePrint)} <a href="/terms#loot-slots">Rules</a></p>
      </section>`;
  }

  const streak = status?.streak_days ?? game.streak ?? 0;
  const outOfPlays = Boolean(status && status.plays_left_today <= 0);
  const needCredits = Boolean(status && !outOfPlays && status.play_cost > 0 && status.credits < status.play_cost);
  const canPull = Boolean(status && !spinning && status.plays_left_today > 0 && !needCredits);
  const banked = status?.banked_premium_days || 0;
  const nextAt = status?.next_play_at ? formatCountdown(status.next_play_at, now) : '';

  let hint = '…';
  if (spinning) hint = '';
  else if (!status) hint = '…';
  else if (outOfPlays) hint = nextAt ? `Next pull in ${nextAt}` : SLOTS_COPY.comeBack;
  else if (needCredits) hint = SLOTS_COPY.needCredits;
  else hint = SLOTS_COPY.tapLever;
  const cost = !status ? '' : status.play_cost === 0
    ? `${status.free_plays_left} free left`
    : `${status.play_cost} credits a pull`;

  const lastHtml = last ? renderLastResult(last) : '';
  const stops = last?.prize ? reelStopsForPrize(last.prize) : ['coin', 'gem', 'star'];

  return `
    <section class="feature-page slots-page" data-testid="slots-page">
      <header class="feature-hero slots-hero">
        <h1>${SLOTS_COPY.title}</h1>
        <div class="slots-pills">
          <span>🔥 ${streak}</span>
          <span data-testid="credit-balance">🪙 ${status?.credits ?? game.credits ?? 0}</span>
        </div>
      </header>

      <div class="slot-cabinet ${spinning ? 'is-spinning' : ''} ${canPull ? 'is-ready' : ''}" data-testid="slot-machine">
        <div class="slot-marquee">${SLOTS_COPY.title}</div>
        <div class="slot-window">
          ${[0, 1, 2].map((i) => reelHtml(i, stops[i], spinning)).join('')}
        </div>
        <div class="slot-strip"><span>${escapeHtml(cost)}</span><span>${status ? `${status.plays_left_today}/${status.daily_limit} today` : ''}</span></div>
        <button type="button" class="slot-lever" data-action="slots-pull" ${canPull ? '' : 'disabled'} data-testid="slots-pull" aria-label="Pull the lever" title="Pull the lever">
          <span class="lever-mount"></span>
          <span class="lever-arm"></span>
          <span class="lever-knob"></span>
        </button>
      </div>

      <div class="pull-row">
        <button type="button" class="pull-hint ${canPull ? 'is-live' : ''}" data-action="slots-pull" ${canPull ? '' : 'disabled'} data-testid="slots-pull-btn">${escapeHtml(hint)}</button>
      </div>
      ${lastHtml}
      <div class="confetti" id="slots-confetti" hidden aria-hidden="true"></div>
      ${status && status.plays_today >= 1 && !status.premium ? `<p class="fine-print slots-fine"><button type="button" class="link-btn" data-view="premium">${escapeHtml(SLOTS_COPY.premiumLocked)} ›</button></p>` : ''}
      ${banked > 0 ? `<p class="pill-ok" data-testid="banked-days">🏦 ${banked} Premium days saved</p>` : ''}
      <p class="fine-print slots-fine" data-testid="slots-fine-print">${escapeHtml(SLOTS_COPY.finePrint)} <a href="/terms#loot-slots">Rules</a></p>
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
        <button type="button" class="btn" data-action="share-slots-win" data-testid="slots-share-win">Share</button>
      </div>
    </section>`;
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

export async function shareSlotsWin(last) {
  const prize = prizeCopy(last?.prize);
  const text = `I just pulled ${prize.label} on Mad Loot! Contests, sweepstakes, and giveaways: https://getmadloot.com`;
  try {
    const file = await winCardFile(prize);
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: 'Mad Loot', text, files: [file] });
      return { ok: true };
    }
    if (navigator.share) {
      await navigator.share({ title: 'Mad Loot', text, url: 'https://getmadloot.com' });
      return { ok: true };
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${text} https://getmadloot.com`);
      return { ok: true, copied: true };
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return { ok: true };
    return { ok: false, message: err?.message || 'Could not share.' };
  }
  return { ok: false, message: `${text} https://getmadloot.com` };
}

async function winCardFile(prize) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const bg = ctx.createLinearGradient(0, 0, 0, 1080);
    bg.addColorStop(0, '#1546D6');
    bg.addColorStop(1, '#061247');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#B6FF3B';
    ctx.font = '700 48px Russo One, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAD LOOT', 540, 220);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 72px Russo One, Impact, sans-serif';
    ctx.fillText(prize.headline || 'Nice!', 540, 520);
    ctx.fillStyle = '#B6FF3B';
    ctx.font = '600 42px sans-serif';
    ctx.fillText(prize.label || '', 540, 620);
    ctx.fillStyle = '#A9BCFF';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('getmadloot.com', 540, 900);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    return new File([blob], 'madloot-win.png', { type: 'image/png' });
  } catch {
    return null;
  }
}
