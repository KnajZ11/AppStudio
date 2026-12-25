import { Globe, Monitor, Puzzle, Send, Smartphone } from 'lucide-react';

export const CATEGORY_META = {
  web: { label: 'Веб', Icon: Globe },
  mobile: { label: 'Телефон', Icon: Smartphone },
  bot: { label: 'Боты', Icon: Send },
  desktop: { label: 'Windows', Icon: Monitor },
  plugin: { label: 'Плагины', Icon: Puzzle },
};

export const LIBRARY_FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'web', label: 'Веб' },
  { id: 'mobile', label: 'Телефон' },
  { id: 'bot', label: 'Боты' },
  { id: 'desktop', label: 'Windows' },
  { id: 'plugin', label: 'Плагины' },
];

export function categoryMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META.desktop;
}
