// Черновые данные протокола для демонстрации приложения.
// Списки продуктов — из схемы «Алгоритм противовоспалительной тарелки».
// Доли секторов (пока по 25%) и список запрещённых продуктов утверждает врач.

export const MEALS = [
  { id: 'breakfast', name: 'Завтрак' },
  { id: 'lunch', name: 'Обед' },
  { id: 'dinner', name: 'Ужин' },
  { id: 'snack', name: 'Перекусы' },
];

export const SECTORS = [
  { id: 'protein', name: 'Белок', color: '#6E2233' },
  { id: 'vegetables', name: 'Овощи', color: '#2F6F4F' },
  { id: 'carbs', name: 'Углеводы', color: '#5B8E71' },
  { id: 'fats', name: 'Жиры', color: '#9A6B45' },
];

export const SEX_OPTIONS = [
  { id: 'female', name: 'Женский' },
  { id: 'male', name: 'Мужской' },
  { id: 'unspecified', name: 'Не указывать' },
];

export const DISEASES = [
  { id: 'hashimoto', name: 'Аутоиммунный тиреоидит (Хашимото)', protocol: 'aip' },
  { id: 'rheumatoid', name: 'Ревматоидный артрит', protocol: 'aip' },
  { id: 'psoriasis', name: 'Псориаз', protocol: 'aip' },
  { id: 'crohn', name: 'Болезнь Крона', protocol: 'aip' },
  { id: 'uc', name: 'Язвенный колит', protocol: 'aip' },
  { id: 'sle', name: 'Системная красная волчанка', protocol: 'aip' },
  { id: 'vitiligo', name: 'Витилиго', protocol: 'aip' },
  { id: 'other', name: 'Другое аутоиммунное заболевание', protocol: 'aip' },
];

export const PROTOCOLS = {
  aip: {
    id: 'aip',
    name: 'Противовоспалительный протокол',
    status: 'draft',
    note: 'Списки продуктов — из схемы «Алгоритм противовоспалительной тарелки». Бобовые кладём как белок и как источник углеводов. Доли секторов (пока по 25%) и список запрещённых продуктов черновые — их утверждает врач.',
    allowedMeals: ['breakfast', 'lunch', 'dinner', 'snack'],
    mealShares: { breakfast: 0.25, lunch: 0.35, dinner: 0.30, snack: 0.10 },
    plateShares: { protein: 0.25, vegetables: 0.25, carbs: 0.25, fats: 0.25 },
    norm: { gramsPerKg: 30, minGrams: 1200 },
    foods: [
      // Белок
      { id: 'beef', name: 'Говядина', category: 'protein' },
      { id: 'pork', name: 'Свинина', category: 'protein' },
      { id: 'minced_meat', name: 'Фарш', category: 'protein' },
      { id: 'chopped_sausages', name: 'Рубленые колбаски', category: 'protein' },
      { id: 'chicken', name: 'Курица', category: 'protein' },
      { id: 'turkey', name: 'Индейка', category: 'protein' },
      { id: 'goose', name: 'Гусь', category: 'protein' },
      { id: 'duck', name: 'Утка', category: 'protein' },
      { id: 'fish', name: 'Рыба', category: 'protein' },
      { id: 'seafood', name: 'Морепродукты', category: 'protein' },
      { id: 'tongue', name: 'Язык', category: 'protein' },
      { id: 'liver', name: 'Печень', category: 'protein' },
      { id: 'lights', name: 'Ливер', category: 'protein' },
      { id: 'kidneys', name: 'Почки', category: 'protein' },
      { id: 'tripe', name: 'Рубец', category: 'protein' },
      { id: 'hearts', name: 'Сердечки', category: 'protein' },
      { id: 'peas', name: 'Горох', category: 'protein' },
      { id: 'beans', name: 'Фасоль', category: 'protein' },
      { id: 'lentils', name: 'Чечевица', category: 'protein' },
      { id: 'chickpeas', name: 'Нут', category: 'protein' },
      { id: 'mung', name: 'Маш', category: 'protein' },
      { id: 'green_beans', name: 'Стручковая фасоль', category: 'protein' },
      { id: 'green_peas', name: 'Стручковый горох', category: 'protein' },
      { id: 'chicken_eggs', name: 'Яйца куриные', category: 'protein' },
      { id: 'quail_eggs', name: 'Яйца перепелиные', category: 'protein' },
      { id: 'mushrooms', name: 'Грибы', category: 'protein' },
      { id: 'nuts', name: 'Орехи', category: 'protein' },
      { id: 'pumpkin_seeds', name: 'Семечки тыквы', category: 'protein' },
      { id: 'sunflower_seeds', name: 'Семечки подсолнуха', category: 'protein' },
      { id: 'hemp_seeds', name: 'Семечки конопли', category: 'protein' },
      { id: 'sesame', name: 'Кунжут', category: 'protein' },
      { id: 'urbech', name: 'Урбеч', category: 'protein' },
      { id: 'hummus', name: 'Хумус', category: 'protein' },

      // Овощи
      { id: 'greens', name: 'Зелень', category: 'vegetables' },
      { id: 'arugula', name: 'Руккола', category: 'vegetables' },
      { id: 'spinach', name: 'Шпинат', category: 'vegetables' },
      { id: 'dill', name: 'Укроп', category: 'vegetables' },
      { id: 'parsley', name: 'Петрушка', category: 'vegetables' },
      { id: 'celery', name: 'Сельдерей', category: 'vegetables' },
      { id: 'cabbage', name: 'Капуста белокочанная', category: 'vegetables' },
      { id: 'red_cabbage', name: 'Капуста краснокочанная', category: 'vegetables' },
      { id: 'napa_cabbage', name: 'Капуста пекинская', category: 'vegetables' },
      { id: 'broccoli', name: 'Брокколи', category: 'vegetables' },
      { id: 'cauliflower', name: 'Цветная капуста', category: 'vegetables' },
      { id: 'kale', name: 'Кале', category: 'vegetables' },
      { id: 'brussels_sprouts', name: 'Брюссельская капуста', category: 'vegetables' },
      { id: 'daikon', name: 'Дайкон', category: 'vegetables' },
      { id: 'radish', name: 'Редька', category: 'vegetables' },
      { id: 'radishes', name: 'Редис', category: 'vegetables' },
      { id: 'carrot', name: 'Морковь', category: 'vegetables' },
      { id: 'beet', name: 'Свёкла', category: 'vegetables' },
      { id: 'celeriac', name: 'Корневой сельдерей', category: 'vegetables' },
      { id: 'pumpkin', name: 'Тыква', category: 'vegetables' },
      { id: 'zucchini', name: 'Кабачки', category: 'vegetables' },
      { id: 'cucumber', name: 'Огурцы', category: 'vegetables' },

      // Углеводы
      { id: 'buckwheat', name: 'Гречка', category: 'carbs' },
      { id: 'green_buckwheat', name: 'Зелёная гречка', category: 'carbs' },
      { id: 'oats', name: 'Овёс', category: 'carbs' },
      { id: 'long_porridge_flakes', name: 'Хлопья долгой варки', category: 'carbs' },
      { id: 'millet', name: 'Пшено', category: 'carbs' },
      { id: 'quinoa', name: 'Киноа', category: 'carbs' },
      { id: 'brown_rice', name: 'Бурый рис', category: 'carbs' },
      { id: 'legume_pasta', name: 'Макароны из бобовых', category: 'carbs' },
      { id: 'flax_bread', name: 'Льняной хлеб', category: 'carbs' },
      { id: 'coconut_bread', name: 'Кокосовый хлеб', category: 'carbs' },
      { id: 'buckwheat_bread', name: 'Хлеб из гречки', category: 'carbs' },
      { id: 'buckwheat_crisps', name: 'Хлебцы гречневые', category: 'carbs' },
      { id: 'amaranth_crisps', name: 'Хлебцы амарантовые', category: 'carbs' },
      { id: 'fruit', name: 'Фрукты', category: 'carbs' },
      { id: 'berries', name: 'Ягоды', category: 'carbs' },
      { id: 'dried_fruit', name: 'Сухофрукты', category: 'carbs' },

      // Жиры
      { id: 'avocado', name: 'Авокадо', category: 'fats' },
      { id: 'green_olives', name: 'Оливки зелёные', category: 'fats' },
      { id: 'butter', name: 'Масло сливочное', category: 'fats' },
      { id: 'ghee', name: 'Топлёное масло', category: 'fats' },
      { id: 'mct_oil', name: 'Масло MCT', category: 'fats' },
      { id: 'lard', name: 'Сало', category: 'fats' },
      { id: 'chicken_fat', name: 'Куриный жир', category: 'fats' },
      { id: 'duck_fat', name: 'Утиный жир', category: 'fats' },
      { id: 'visceral_fat', name: 'Нутряной жир', category: 'fats' },
      { id: 'sour_cream', name: 'Сметана 20–25%', category: 'fats' },
      { id: 'coconut_milk', name: 'Кокосовое молоко', category: 'fats' },
      { id: 'coconut_cream', name: 'Кокосовые сливки', category: 'fats' },
      { id: 'almond_milk', name: 'Миндальное молоко', category: 'fats' },
      { id: 'almond_cream', name: 'Миндальные сливки', category: 'fats' },
      { id: 'tofu', name: 'Сыр тофу', category: 'fats' },
    ],
    excluded: [],
  },
};

export function getProtocol(id) {
  return PROTOCOLS[id] || PROTOCOLS.aip;
}

export function diseaseById(id) {
  return DISEASES.find((item) => item.id === id) || null;
}

export function protocolForProfile(profile) {
  const disease = profile ? diseaseById(profile.disease) : null;
  return getProtocol(disease ? disease.protocol : 'aip');
}

export function allowedMeals(protocol) {
  return MEALS.filter((meal) => protocol.allowedMeals.includes(meal.id));
}

export function mealName(id) {
  return (MEALS.find((meal) => meal.id === id) || { name: id }).name;
}

export function sexName(id) {
  return (SEX_OPTIONS.find((item) => item.id === id) || { name: '—' }).name;
}

/**
 * Черновая формула суточной нормы в граммах:
 * вес × г/кг протокола, поправки на пол, возраст и ИМТ.
 * Заменяется формулой врача в этом же файле.
 */
export function getDailyTargets(profile, protocol = protocolForProfile(profile)) {
  if (!profile) return null;
  const weight = Number(profile.weightKg);
  const height = Number(profile.heightCm);
  const age = Number(profile.age);
  if (!weight || !height || !age || !profile.disease) return null;
  const sexK = profile.sex === 'male' ? 1.05 : profile.sex === 'female' ? 0.95 : 1;
  const ageK = age >= 60 ? 0.9 : age >= 18 ? 1 : 0.85;
  const bmi = weight / ((height / 100) ** 2);
  const bmiK = bmi > 30 ? 0.85 : bmi < 18.5 ? 1.1 : 1;
  const rawTotal = weight * protocol.norm.gramsPerKg * sexK * ageK * bmiK;
  const total = Math.max(protocol.norm.minGrams, Math.round(rawTotal / 10) * 10);
  const sectors = {};
  for (const sector of SECTORS) {
    sectors[sector.id] = Math.round(total * (protocol.plateShares[sector.id] || 0));
  }
  const perMeal = {};
  for (const meal of protocol.allowedMeals) {
    const share = protocol.mealShares[meal] ?? 0;
    perMeal[meal] = {
      total: Math.round(total * share),
      sectors: Object.fromEntries(SECTORS.map((sector) => [sector.id, Math.round(sectors[sector.id] * share)])),
    };
  }
  return { total, sectors, perMeal, bmi: Math.round(bmi * 10) / 10 };
}
