import { AppWindow, Bot, Globe, Send } from 'lucide-react';

export const KINDS = [
  {
    id: 'site',
    label: 'Сайт',
    short: 'Сайт',
    hint: 'Лендинг, визитка, каталог — страницы для чтения и связи',
    Icon: Globe,
  },
  {
    id: 'app',
    label: 'Программа',
    short: 'Программа',
    hint: 'Приложение для телефона и ПК: формы, заявки, личный кабинет, учёт',
    Icon: AppWindow,
  },
  {
    id: 'miniapp',
    label: 'Мини-приложение',
    short: 'Мини-апп',
    hint: 'Небольшое приложение для Telegram',
    Icon: Send,
  },
  {
    id: 'bot',
    label: 'Чат-бот',
    short: 'Чат-бот',
    hint: 'Telegram-бот: сценарий, кнопки, запись, ответы',
    Icon: Bot,
  },
];

export const KIND_MAP = Object.fromEntries(KINDS.map((item) => [item.id, item]));

export function kindInfo(kind) {
  return KIND_MAP[kind] || KINDS[0];
}
