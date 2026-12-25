import {
  AlignLeft,
  AppWindow,
  CircleHelp,
  Grid2x2,
  Heading,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  List,
  MessageSquare,
  Minus,
  MousePointerClick,
  Phone,
  ShoppingCart,
  Timer,
} from 'lucide-react';

export const EMPTY_TARGET = { kind: '', pageId: '', url: '' };

export const BLOCK_LIST = [
  {
    type: 'hero',
    label: 'Обложка',
    hint: 'Первый экран: заголовок, подзаголовок, кнопка, фон',
    Icon: LayoutTemplate,
    styleDefaults: { background: 'surface', size: 'm', width: 'full', align: 'left' },
    defaults: {
      eyebrow: '',
      title: 'Заголовок обложки',
      subtitle: 'Коротко опишите, что вы предлагаете и для кого.',
      image: '',
      buttonLabel: '',
      buttonTarget: { ...EMPTY_TARGET },
    },
    fields: [
      { key: 'eyebrow', label: 'Надзаголовок', type: 'text', placeholder: 'Необязательно', max: 80 },
      { key: 'title', label: 'Заголовок', type: 'textarea', rows: 2, max: 140 },
      { key: 'subtitle', label: 'Подзаголовок', type: 'textarea', rows: 2, max: 400 },
      { key: 'image', label: 'Фоновое фото', type: 'image' },
      { key: 'buttonLabel', label: 'Текст кнопки', type: 'text', placeholder: 'Например, «Оставить заявку»', max: 60 },
      { key: 'buttonTarget', label: 'Кнопка ведёт на', type: 'target' },
    ],
  },
  {
    type: 'heading',
    label: 'Заголовок',
    hint: 'Крупный заголовок раздела',
    Icon: Heading,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: { text: 'Новый раздел' },
    fields: [{ key: 'text', label: 'Текст заголовка', type: 'textarea', rows: 2, max: 160 }],
  },
  {
    type: 'text',
    label: 'Текст',
    hint: 'Абзац или несколько абзацев',
    Icon: AlignLeft,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: { text: 'Напишите здесь пару предложений: что важно знать читателю.' },
    fields: [{ key: 'text', label: 'Текст', type: 'textarea', rows: 5, max: 4000 }],
  },
  {
    type: 'image',
    label: 'Картинка',
    hint: 'Фото или иллюстрация с подписью',
    Icon: ImageIcon,
    styleDefaults: { size: 'm', width: 'full', align: 'center' },
    defaults: { src: '', alt: '', caption: '' },
    fields: [
      { key: 'src', label: 'Файл', type: 'image' },
      { key: 'caption', label: 'Подпись', type: 'text', placeholder: 'Необязательно', max: 200 },
      { key: 'alt', label: 'Описание для незрячих', type: 'text', placeholder: 'Что на картинке', max: 200 },
    ],
  },
  {
    type: 'button',
    label: 'Кнопка',
    hint: 'Отдельная кнопка или ссылка',
    Icon: MousePointerClick,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: { label: 'Кнопка', target: { ...EMPTY_TARGET } },
    fields: [
      { key: 'label', label: 'Надпись', type: 'text', max: 60 },
      { key: 'target', label: 'Кнопка ведёт на', type: 'target' },
    ],
  },
  {
    type: 'cards',
    label: 'Карточки',
    hint: 'Сетка из 2–3 колонок: услуги, товары, преимущества; можно задать фон раздела и карточек',
    Icon: LayoutGrid,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: '',
      columns: '3',
      image: '',
      items: [
        { title: 'Карточка 1', text: 'Короткое описание', meta: '', image: '' },
        { title: 'Карточка 2', text: 'Короткое описание', meta: '', image: '' },
        { title: 'Карточка 3', text: 'Короткое описание', meta: '', image: '' },
      ],
    },
    fields: [
      { key: 'title', label: 'Заголовок раздела', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'columns', label: 'Колонок на компьютере', type: 'select', options: [
        { value: '2', label: '2 колонки' },
        { value: '3', label: '3 колонки' },
      ] },
      { key: 'image', label: 'Фон раздела', type: 'image' },
      { key: 'items', label: 'Карточки', type: 'cards' },
    ],
  },
  {
    type: 'list',
    label: 'Список',
    hint: 'Пункты с галочками',
    Icon: List,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: { title: '', items: ['Первый пункт', 'Второй пункт', 'Третий пункт'] },
    fields: [
      { key: 'title', label: 'Заголовок списка', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'items', label: 'Пункты', type: 'list' },
    ],
  },
  {
    type: 'contacts',
    label: 'Контакты',
    hint: 'Телефон, Telegram, почта, адрес — одной карточкой',
    Icon: Phone,
    styleDefaults: { background: 'surface', size: 'm', width: 'full', align: 'left' },
    defaults: { title: 'Контакты', text: '', phone: '', telegram: '', email: '', address: '' },
    fields: [
      { key: 'title', label: 'Заголовок', type: 'text', max: 80 },
      { key: 'text', label: 'Текст', type: 'textarea', rows: 2, max: 400, placeholder: 'Необязательно' },
      { key: 'phone', label: 'Телефон', type: 'text', placeholder: '+375 …', max: 40 },
      { key: 'telegram', label: 'Telegram', type: 'text', placeholder: '@имя или ссылка', max: 100 },
      { key: 'email', label: 'Почта', type: 'text', placeholder: 'name@example.com', max: 120 },
      { key: 'address', label: 'Адрес', type: 'text', placeholder: 'Город, улица, дом', max: 200 },
    ],
  },
  {
    type: 'embed',
    label: 'Приложение',
    hint: 'Живое локальное приложение или страница внутри приложения',
    Icon: AppWindow,
    styleDefaults: { size: 'm', width: 'full', align: 'center' },
    defaults: { title: 'Приложение', url: '', baseId: '', frame: 'wide' },
    fields: [
      { key: 'title', label: 'Название', type: 'text', max: 120 },
      { key: 'url', label: 'Адрес приложения', type: 'text', placeholder: 'http://127.0.0.1:4318/', max: 500 },
      { key: 'frame', label: 'Рамка', type: 'select', options: [
        { value: 'wide', label: 'На всю ширину' },
        { value: 'phone', label: 'Рамка телефона' },
      ] },
    ],
    note: 'В режиме «Смотреть» здесь открывается приложение. Для основы из «Моих приложений» адрес и запуск подставляются сами.',
  },
  {
    type: 'shortcuts',
    label: 'Ярлыки',
    hint: 'Плитки-ссылки: разделы, сервисы, быстрые переходы',
    Icon: Grid2x2,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: '',
      columns: '3',
      items: [
        { label: 'Ярлык 1', hint: 'Куда ведёт', target: { ...EMPTY_TARGET } },
        { label: 'Ярлык 2', hint: 'Куда ведёт', target: { ...EMPTY_TARGET } },
        { label: 'Ярлык 3', hint: 'Куда ведёт', target: { ...EMPTY_TARGET } },
      ],
    },
    fields: [
      { key: 'title', label: 'Заголовок раздела', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'columns', label: 'Колонок на компьютере', type: 'select', options: [
        { value: '2', label: '2 колонки' },
        { value: '3', label: '3 колонки' },
        { value: '4', label: '4 колонки' },
      ] },
      { key: 'items', label: 'Ярлыки', type: 'shortcuts' },
    ],
  },
  {
    type: 'chat',
    label: 'Чат-бот',
    hint: 'Окно чата: имя бота, приветствие, быстрые ответы, кнопка',
    Icon: MessageSquare,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: '',
      botName: 'Чат-бот',
      greeting: 'Здравствуйте! Чем могу помочь?',
      replies: ['Записаться', 'Узнать подробнее'],
      buttonLabel: '',
      buttonTarget: { ...EMPTY_TARGET },
    },
    fields: [
      { key: 'title', label: 'Заголовок раздела', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'botName', label: 'Имя бота', type: 'text', max: 60 },
      { key: 'greeting', label: 'Приветствие', type: 'textarea', rows: 3, max: 400 },
      { key: 'replies', label: 'Быстрые ответы', type: 'list' },
      { key: 'buttonLabel', label: 'Текст кнопки', type: 'text', placeholder: 'Например, «Записаться»', max: 60 },
      { key: 'buttonTarget', label: 'Кнопка ведёт на', type: 'target' },
    ],
  },
  {
    type: 'cart',
    label: 'Корзина',
    hint: 'Товары с ценами, кнопка «В корзину», счётчик и сумма',
    Icon: ShoppingCart,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: 'Корзина',
      currency: 'BYN',
      items: [
        { title: 'Товар 1', price: '20', note: '' },
        { title: 'Товар 2', price: '35', note: '' },
      ],
      buttonLabel: 'Оформить заказ',
      buttonTarget: { ...EMPTY_TARGET },
      emptyText: 'Корзина пока пуста',
    },
    fields: [
      { key: 'title', label: 'Заголовок раздела', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'currency', label: 'Валюта', type: 'text', placeholder: 'BYN', max: 10 },
      { key: 'items', label: 'Товары', type: 'cartItems' },
      { key: 'buttonLabel', label: 'Текст кнопки', type: 'text', placeholder: 'Например, «Оформить заказ»', max: 60 },
      { key: 'buttonTarget', label: 'Кнопка ведёт на', type: 'target' },
      { key: 'emptyText', label: 'Текст пустой корзины', type: 'text', max: 120 },
    ],
    note: 'В режиме «Смотреть» корзина считает количество и сумму на устройстве посетителя; заказ уходит по ссылке кнопки.',
  },
  {
    type: 'timer',
    label: 'Таймер',
    hint: 'Обратный отсчёт до даты: дней, часов, минут, секунд',
    Icon: Timer,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: 'До конца акции',
      subtitle: 'Успейте оформить заказ до окончания предложения.',
      deadline: '',
      endedText: 'Время вышло',
      buttonLabel: '',
      buttonTarget: { ...EMPTY_TARGET },
    },
    fields: [
      { key: 'title', label: 'Заголовок', type: 'text', max: 120 },
      { key: 'subtitle', label: 'Подпись', type: 'textarea', rows: 2, max: 300 },
      { key: 'deadline', label: 'Дата и время окончания', type: 'datetime' },
      { key: 'endedText', label: 'Текст после окончания', type: 'text', max: 120 },
      { key: 'buttonLabel', label: 'Текст кнопки', type: 'text', placeholder: 'Необязательно', max: 60 },
      { key: 'buttonTarget', label: 'Кнопка ведёт на', type: 'target' },
    ],
  },
  {
    type: 'faq',
    label: 'Вопросы и ответы',
    hint: 'Раскрывающийся список частых вопросов',
    Icon: CircleHelp,
    styleDefaults: { size: 'm', width: 'full', align: 'left' },
    defaults: {
      title: 'Частые вопросы',
      items: [
        { question: 'Сколько ждать заказ?', answer: 'Обычно 2–3 дня после подтверждения.' },
        { question: 'Можно ли вернуть товар?', answer: 'Да, в течение 14 дней, если вещь не использовалась.' },
      ],
    },
    fields: [
      { key: 'title', label: 'Заголовок раздела', type: 'text', placeholder: 'Необязательно', max: 120 },
      { key: 'items', label: 'Вопросы', type: 'faqItems' },
    ],
    note: 'В режиме «Смотреть» вопросы раскрываются по клику.',
  },
  {
    type: 'divider',
    label: 'Разделитель',
    hint: 'Тонкая линия с отступами',
    Icon: Minus,
    styleDefaults: { size: 's', width: 'full' },
    defaults: {},
    fields: [],
    note: 'У блока нет текста. Меняйте отступ и цвет в разделе «Оформление».',
  },
];

export const BLOCKS = Object.fromEntries(BLOCK_LIST.map((item) => [item.type, item]));

export function newId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createBlock(type) {
  const def = BLOCKS[type];
  if (!def) throw new Error(`Неизвестный блок: ${type}`);
  return { id: newId('b_'), type, props: structuredClone(def.defaults), style: {} };
}

export function effectiveStyle(block) {
  const def = BLOCKS[block.type];
  return { ...(def?.styleDefaults || {}), ...(block.style || {}) };
}
