import { effectiveStyle } from './blocks';

export const THEME_COLORS = [
  { key: 'bg', label: 'Фон страницы' },
  { key: 'text', label: 'Текст' },
  { key: 'surface', label: 'Поверхность' },
  { key: 'accent', label: 'Акцент' },
];

export const FONT_OPTIONS = [
  { value: 'sans', label: 'Без засечек' },
  { value: 'serif', label: 'С засечками' },
  { value: 'mono', label: 'Моно' },
];

export const THEME_PRESETS = [
  {
    id: 'clean',
    title: 'Чистая',
    theme: { bg: '#FFFFFF', text: '#1C1B19', surface: '#F3F0E9', accent: '#1D5C4A', font: 'sans' },
  },
  {
    id: 'warm',
    title: 'Тёплая',
    theme: { bg: '#FBF6EE', text: '#2A211A', surface: '#F1E5D3', accent: '#A9512C', font: 'serif' },
  },
  {
    id: 'forest',
    title: 'Хвойная',
    theme: { bg: '#F5F8F3', text: '#17251D', surface: '#E3EDE4', accent: '#1F6B52', font: 'sans' },
  },
  {
    id: 'graphite',
    title: 'Графит',
    theme: { bg: '#FFFFFF', text: '#161616', surface: '#EFEFEC', accent: '#1E1E1C', font: 'sans' },
  },
  {
    id: 'cocoa',
    title: 'Какао',
    theme: { bg: '#F5EEE6', text: '#2B1D14', surface: '#EADAC6', accent: '#7A4A2B', font: 'serif' },
  },
  {
    id: 'night',
    title: 'Ночь',
    theme: { bg: '#121411', text: '#F2F0E8', surface: '#1E231E', accent: '#8FD3B0', font: 'sans' },
  },
];

const FONT_STACKS = {
  sans: '"Segoe UI Variable Text", "Segoe UI", Inter, system-ui, -apple-system, Arial, sans-serif',
  serif: 'Georgia, "PT Serif", "Times New Roman", serif',
  mono: '"Cascadia Mono", Consolas, "Courier New", monospace',
};

const BG_TOKENS = {
  bg: (theme) => theme.bg,
  surface: (theme) => theme.surface,
  ink: (theme) => theme.text,
  accent: (theme) => theme.accent,
};

const FG_TOKENS = {
  white: () => '#FFFFFF',
  ink: (theme) => theme.text,
  muted: (theme) => mixHex(theme.text, theme.bg, 0.58),
  accent: (theme) => theme.accent,
};

export const BG_OPTIONS = [
  { value: 'bg', label: 'Фон страницы' },
  { value: 'surface', label: 'Поверхность' },
  { value: 'ink', label: 'Тёмный' },
  { value: 'accent', label: 'Акцент' },
];

export const FG_OPTIONS = [
  { value: 'white', label: 'Белый' },
  { value: 'ink', label: 'Основной' },
  { value: 'muted', label: 'Серый' },
  { value: 'accent', label: 'Акцент' },
];

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return [28, 27, 25];
  const value = parseInt(clean, 16);
  if (Number.isNaN(value)) return [28, 27, 25];
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function isHex(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function isDark(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 < 142;
}

export function contrastText(hex) {
  return isDark(hex) ? '#FFFFFF' : '#1C1B19';
}

export function mixHex(a, b, weightA) {
  if (!isHex(a) || !isHex(b)) return a || b;
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const mixed = ca.map((v, i) => Math.round(v * weightA + cb[i] * (1 - weightA)));
  return '#' + mixed.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function bgHex(value, theme) {
  if (!value) return null;
  if (isHex(value)) return value.toUpperCase();
  const fn = BG_TOKENS[value];
  return fn ? fn(theme).toUpperCase() : null;
}

export function fgHex(value, theme) {
  if (!value) return null;
  if (isHex(value)) return value.toUpperCase();
  const fn = FG_TOKENS[value];
  return fn ? fn(theme).toUpperCase() : null;
}

export function resolveBlockColors(block, theme) {
  const style = effectiveStyle(block);
  const explicitBg = style.background ? bgHex(style.background, theme) : null;
  const heroHasImage = block.type === 'hero' && Boolean(block.props?.image);
  const contrastBg = heroHasImage ? '#111111' : explicitBg || theme.bg;
  let color = isDark(contrastBg) ? '#FFFFFF' : theme.text;
  if (style.color) {
    const chosen = fgHex(style.color, theme);
    if (chosen) color = chosen;
  }
  return { style, background: explicitBg, color };
}

export function themeVars(theme) {
  const vars = {
    '--bg': theme.bg,
    '--ink': theme.text,
    '--surface': theme.surface,
    '--accent': theme.accent,
    '--accent-ink': contrastText(theme.accent),
    '--muted': mixHex(theme.text, theme.bg, 0.58),
    '--font-site': FONT_STACKS[theme.font] || FONT_STACKS.sans,
  };
  if (theme.backgroundImage) vars['--site-bg-image'] = `url("${theme.backgroundImage}")`;
  return vars;
}
