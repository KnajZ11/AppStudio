export const SCOPES = [
  { id: 'project', label: 'Проект', hint: 'Мои программы, шаблоны и эксперименты' },
  { id: 'order', label: 'Заказ', hint: 'Работа для клиента по его ТЗ' },
];

export const SCOPE_MAP = Object.fromEntries(SCOPES.map((item) => [item.id, item]));

export function scopeInfo(scope) {
  return SCOPE_MAP[scope] || SCOPES[0];
}
