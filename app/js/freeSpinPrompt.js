/**
 * Daily "Free slot pull ready" prompt + Slots tab badge.
 * Availability comes from the server (play_cost === 0 and a play left today).
 * The prompt is shown at most once per Eastern Time calendar day (midnight ET).
 */

const KEY_PREFIX = 'madloot.freeSpinPrompt.seenDay.';

export function etDateKey(at = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const pick = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

export function hasFreeSpin(status) {
  return Boolean(status && status.play_cost === 0 && status.plays_left_today > 0);
}

function seenKey(userId) {
  return `${KEY_PREFIX}${userId}`;
}

function alreadySeenToday(userId) {
  try {
    return localStorage.getItem(seenKey(userId)) === etDateKey();
  } catch {
    return false;
  }
}

export function markFreeSpinPromptSeen(userId) {
  try {
    localStorage.setItem(seenKey(userId), etDateKey());
  } catch { /* ignore */ }
}

export function updateSlotsTabBadges(status) {
  const on = hasFreeSpin(status);
  document.querySelectorAll('[data-view="slots"]').forEach((btn) => {
    let badge = btn.querySelector('.slots-tab-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'slots-tab-badge';
      badge.setAttribute('aria-hidden', 'true');
      btn.appendChild(badge);
    }
    badge.hidden = !on;
    if (on) {
      btn.setAttribute('aria-label', 'Slots, free slot pull ready');
    } else if (btn.getAttribute('aria-label') === 'Slots, free slot pull ready') {
      btn.removeAttribute('aria-label');
    }
  });
}

let queuedThisLoad = false;

export function maybeShowFreeSpinPrompt({ user, status, view, onSpinNow }) {
  const card = document.getElementById('free-spin-prompt');
  const backdrop = document.getElementById('free-spin-backdrop');
  if (!card || !backdrop || queuedThisLoad) return;
  if (!user?.id || !hasFreeSpin(status) || view === 'slots' || alreadySeenToday(user.id)) {
    return;
  }
  queuedThisLoad = true;
  markFreeSpinPromptSeen(user.id);

  const close = () => {
    card.hidden = true;
    backdrop.hidden = true;
    document.body.classList.remove('modal-open');
  };
  const spin = () => {
    close();
    onSpinNow?.();
  };

  const dismissBtn = document.getElementById('free-spin-dismiss');
  const spinBtn = document.getElementById('free-spin-now');
  backdrop.onclick = close;
  if (dismissBtn) dismissBtn.onclick = close;
  if (spinBtn) spinBtn.onclick = spin;

  window.setTimeout(() => {
    // If they navigated to Slots in the meantime, skip.
    if (document.querySelector('[data-view="slots"].is-active')) return;
    backdrop.hidden = false;
    card.hidden = false;
    document.body.classList.add('modal-open');
  }, 400);
}

export function hideFreeSpinPrompt() {
  const card = document.getElementById('free-spin-prompt');
  const backdrop = document.getElementById('free-spin-backdrop');
  if (card) card.hidden = true;
  if (backdrop) backdrop.hidden = true;
  document.body.classList.remove('modal-open');
}
