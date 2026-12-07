import { levelProgress, levelBonusCredits, levelLabel, LEVELS } from '../config/rewards.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


/**
 * Badge image. level > 0: that level's badge. level 0 (no level yet): the Rookie badge, dimmed and locked.
 * locked = dimmed badge of a level not reached yet. Falls back to a gold number circle with no icon.
 */
export function levelBadgeHtml(level, { size = 'md', locked = false } = {}) {
  const shown = level > 0 ? level : 1;
  const dim = level <= 0 || locked;
  const def = LEVELS.find((l) => l.level === shown);
  const src = def && (dim ? def.iconLocked : def.icon);
  if (!src) return `<div class="level-badge level-badge-${size} ${dim ? '' : 'is-on'}" data-testid="level-badge">${level > 0 ? level : '–'}</div>`;
  return `<span class="level-img level-img-${size} ${dim ? 'is-locked' : ''}" data-testid="level-badge"><img src="${escapeHtml(src)}" alt="${dim ? 'Locked level badge' : `Level ${shown} badge`}" width="96" height="96">${dim ? '<i class="level-lock" aria-hidden="true">🔒</i>' : ''}</span>`;
}

/** Small header-style pill: badge + "LV 2" (locked Rookie + "LV –" before Level 1). */
export function levelPillHtml(entryCount) {
  const info = levelProgress(entryCount);
  return `<span class="level-pill" data-testid="header-level">${levelBadgeHtml(info.level, { size: 'xs' })}<b>${info.level > 0 ? `LV ${info.level}` : 'LV –'}</b></span>`;
}

/** All six levels: badge, title, entries needed, bonus, and locked/unlocked state. */
export function levelsListHtml(entryCount, premium) {
  const info = levelProgress(entryCount);
  return `
    <section class="card levels-list" data-testid="levels-list">
      <h3>Levels</h3>
      <p class="fine-print">Every entry you log counts. Each level pays a one-time bonus${premium ? ' (2x Premium)' : ''}.</p>
      ${LEVELS.map((l) => {
        const reached = info.level >= l.level;
        const isNext = info.level + 1 === l.level;
        return `<div class="level-row ${reached ? '' : 'is-dim'} ${isNext ? 'is-next' : ''}" data-testid="level-row-${l.level}">
          ${levelBadgeHtml(l.level, { size: 'md', locked: !reached })}
          <div><strong>${escapeHtml(levelLabel(l.level))}</strong><span>${l.entries.toLocaleString('en-US')} entries</span></div>
          <div class="level-row-right"><strong>+${levelBonusCredits(l.level, premium)}</strong><span>${reached ? 'Unlocked' : isNext ? 'Next' : 'Locked'}</span></div>
        </div>`;
      }).join('')}
    </section>`;
}

/** Current level + progress bar, e.g. "38 / 50 entries to Level 2". Level = lifetime entries. */
export function levelCardHtml(entryCount, premium) {
  const info = levelProgress(entryCount);
  const pct = Math.round(info.fraction * 100);
  const bonus = info.next ? levelBonusCredits(info.next.level, premium) : 0;
  return `
    <section class="card level-card" data-testid="level-card">
      <div class="level-top">
        ${levelBadgeHtml(info.level, { size: 'lg' })}
        <div>
          <p class="level-label" data-testid="level-label">${escapeHtml(info.label)}</p>
          <p class="level-sub" data-testid="level-progress-text">${escapeHtml(info.text)}</p>
        </div>
      </div>
      <progress class="level-track" max="100" value="${pct}" aria-label="Progress to next level" data-testid="level-progress-bar">${pct}%</progress>
      <p class="level-bonus">${info.next ? `Level ${info.next.level} pays +${bonus} credits${premium ? ' (2x Premium)' : ''}` : 'Top level reached. Respect.'}</p>
      <div class="level-dots">${LEVELS.map((l) => `<span class="${info.level >= l.level ? 'is-on' : ''}"></span>`).join('')}</div>
    </section>`;
}

/** Celebration modal when an entry reaches a new level. levelUp = { level, credits, baseCredits, multiplier }. */
export function showLevelUp(levelUp) {
  if (!levelUp || typeof document === 'undefined') return;
  const old = document.getElementById('levelup-overlay');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'levelup-overlay';
  wrap.className = 'levelup-overlay';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('data-testid', 'level-up-modal');
  wrap.innerHTML = `
    <div class="levelup-card">
      <p class="levelup-kicker">LEVEL UP</p>
      <div class="levelup-badge">${levelBadgeHtml(levelUp.level, { size: 'xl' })}</div>
      <h2 data-testid="level-up-title">${escapeHtml(levelLabel(levelUp.level))}</h2>
      <p class="levelup-credits" data-testid="level-up-credits">+${levelUp.credits} credits</p>
      ${levelUp.multiplier > 1 ? `<p class="level-sub">Premium 2x: base was +${levelUp.baseCredits}.</p>` : ''}
      <button type="button" class="btn" data-testid="level-up-close">Nice</button>
    </div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-testid="level-up-close"]')) close();
  });
  document.body.appendChild(wrap);
}
