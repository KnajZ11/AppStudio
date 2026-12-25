// Категории инструментов для правой панели. Один инструмент может быть в нескольких категориях.
export const TOOL_CATEGORIES = [
  { id: 'all', label: 'Все' },
  { id: 'apps', label: 'Приложения' },
  { id: 'nutrition', label: 'Питание' },
  { id: 'bots', label: 'Боты' },
  { id: 'sites', label: 'Сайты и лендинги' },
  { id: 'shop', label: 'Магазин' },
];

export const TOOL_CATS = {
  hero: ['sites'],
  heading: ['sites', 'apps', 'bots'],
  text: ['sites', 'apps', 'bots'],
  image: ['sites', 'apps', 'bots'],
  button: ['sites', 'apps', 'bots'],
  cards: ['sites', 'apps'],
  list: ['sites', 'apps', 'bots'],
  contacts: ['sites', 'apps', 'bots'],
  divider: ['sites', 'apps', 'bots'],
  embed: ['sites', 'apps'],
  shortcuts: ['sites', 'apps', 'bots'],
  chat: ['bots', 'sites'],
  cart: ['sites', 'apps', 'shop'],
  timer: ['sites', 'apps', 'shop'],
  faq: ['sites', 'apps', 'bots'],
  form: ['sites', 'apps', 'bots', 'shop'],
  booking: ['sites', 'apps', 'bots', 'shop'],
  calculator: ['sites', 'apps', 'shop'],
  checklist: ['sites', 'apps', 'bots'],
  poll: ['sites', 'apps', 'bots'],
  counter: ['sites', 'apps', 'bots'],
  notes: ['apps', 'bots'],
  steps: ['sites', 'apps', 'bots'],
  reviews: ['sites', 'apps'],
  botCommands: ['bots', 'sites'],
  nutritionPlate: ['nutrition', 'sites', 'apps', 'bots'],
  nutritionDiary: ['nutrition', 'sites', 'apps', 'bots'],
  nutritionSupplements: ['nutrition', 'sites', 'apps', 'bots'],
  nutritionReminders: ['nutrition', 'sites', 'apps', 'bots'],
  nutritionReport: ['nutrition', 'sites', 'apps', 'bots'],
  nutritionProfile: ['nutrition', 'sites', 'apps', 'bots'],
};

export function isUniversal(type) {
  const cats = TOOL_CATS[type] || [];
  return ['sites', 'apps', 'bots'].every((item) => cats.includes(item));
}
