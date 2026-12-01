/**
 * Neon Blitz theme family for the web app.
 * "default" is Neon Blitz (free). The other three are bought with credits
 * and re-skin the whole site via CSS variables.
 */
export const THEME_IDS = ['default', 'theme_cyber_lime', 'theme_ultraviolet', 'theme_gold_rush_neon'];

export const LEGACY_THEME_MAP = {
  theme_forest: 'theme_cyber_lime',
  theme_midnight: 'theme_ultraviolet',
  theme_gold: 'theme_gold_rush_neon',
};

export function migrateThemeId(id) {
  if (!id) return 'default';
  return LEGACY_THEME_MAP[id] ?? id;
}

const DEFAULT_VARS = {
  '--bg': '#071552',
  '--bg-soft': '#0b2380',
  '--bg-card': '#0d247c',
  '--bg-hover': '#173aae',
  '--text': '#ffffff',
  '--muted': '#a9bcff',
  '--muted-2': '#7f95e6',
  '--line': 'rgba(45, 91, 255, 0.4)',
  '--line-strong': 'rgba(61, 245, 255, 0.55)',
  '--gold': '#ffd23f',
  '--gold-deep': '#ffaa00',
  '--green': '#b6ff3b',
  '--green-btn': '#b6ff3b',
  '--green-btn-hover': '#d9ff7a',
  '--green-soft': 'rgba(182, 255, 59, 0.16)',
  '--focus': '#3df5ff',
  '--on-primary': '#06210a',
  '--primary-shadow': '#3e8a00',
  '--accent': '#3df5ff',
  '--cabinet-1': '#2f6bff',
  '--cabinet-2': '#1236b8',
  '--cabinet-3': '#07196b',
  '--theme-color': '#071552',
  '--bg-glow': '#1546d6',
};

const VARIANTS = {
  default: { name: 'Neon Blitz', vars: {} },
  theme_ultraviolet: {
    name: 'Ultraviolet',
    vars: {
      '--bg': '#13093F',
      '--bg-soft': '#1F0E66',
      '--bg-card': '#22106B',
      '--bg-hover': '#34199A',
      '--muted': '#C7B8FF',
      '--muted-2': '#9A86E6',
      '--line': 'rgba(123, 77, 255, 0.45)',
      '--line-strong': 'rgba(61, 245, 255, 0.55)',
      '--gold': '#FF5FD7',
      '--gold-deep': '#C04DFF',
      '--green': '#3DF5FF',
      '--green-btn': '#3DF5FF',
      '--green-btn-hover': '#9BF6FF',
      '--green-soft': 'rgba(61, 245, 255, 0.14)',
      '--focus': '#FF5FD7',
      '--on-primary': '#03222B',
      '--primary-shadow': '#0A7C99',
      '--accent': '#FF5FD7',
      '--cabinet-1': '#6B2BFF',
      '--cabinet-2': '#3A12B8',
      '--cabinet-3': '#1A076B',
      '--theme-color': '#13093F',
      '--bg-glow': '#4A1CFF',
    },
  },
  theme_gold_rush_neon: {
    name: 'Gold Rush Neon',
    vars: {
      '--bg': '#0B0E2E',
      '--bg-soft': '#151A47',
      '--bg-card': '#171C4F',
      '--bg-hover': '#232A6E',
      '--muted': '#D8D2B0',
      '--muted-2': '#9AA0D6',
      '--line': 'rgba(224, 165, 38, 0.4)',
      '--line-strong': 'rgba(255, 210, 63, 0.55)',
      '--gold': '#FFD23F',
      '--gold-deep': '#FFAA00',
      '--green': '#FFD23F',
      '--green-btn': '#FFD23F',
      '--green-btn-hover': '#FFF0A0',
      '--green-soft': 'rgba(255, 210, 63, 0.14)',
      '--focus': '#B6FF3B',
      '--on-primary': '#2A1A00',
      '--primary-shadow': '#9A5E00',
      '--accent': '#B6FF3B',
      '--cabinet-1': '#3A2A8F',
      '--cabinet-2': '#1E1A66',
      '--cabinet-3': '#0B0E2E',
      '--theme-color': '#0B0E2E',
      '--bg-glow': '#E0A526',
    },
  },
  theme_cyber_lime: {
    name: 'Cyber Lime',
    vars: {
      '--bg': '#062433',
      '--bg-soft': '#0A3447',
      '--bg-card': '#0B3A4F',
      '--bg-hover': '#0F5068',
      '--muted': '#A6E3D6',
      '--muted-2': '#6FB3A6',
      '--line': 'rgba(31, 209, 165, 0.4)',
      '--line-strong': 'rgba(0, 255, 194, 0.55)',
      '--gold': '#00FFC2',
      '--gold-deep': '#10A57A',
      '--green': '#B6FF3B',
      '--green-btn': '#B6FF3B',
      '--green-btn-hover': '#D9FF7A',
      '--green-soft': 'rgba(182, 255, 59, 0.16)',
      '--focus': '#00FFC2',
      '--on-primary': '#06210A',
      '--primary-shadow': '#3E8A00',
      '--accent': '#00FFC2',
      '--cabinet-1': '#0F7F8F',
      '--cabinet-2': '#0A4F66',
      '--cabinet-3': '#052A3A',
      '--theme-color': '#062433',
      '--bg-glow': '#1FD1A5',
    },
  },
};

export function themeName(id) {
  const key = migrateThemeId(id);
  return VARIANTS[key]?.name || 'Neon Blitz';
}

export function applyTheme(id) {
  const key = THEME_IDS.includes(migrateThemeId(id)) ? migrateThemeId(id) : 'default';
  const root = document.documentElement;
  const merged = { ...DEFAULT_VARS, ...(VARIANTS[key]?.vars || {}) };
  for (const [prop, value] of Object.entries(merged)) {
    root.style.setProperty(prop, value);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', merged['--theme-color']);
  document.body.dataset.theme = key;
  return key;
}
