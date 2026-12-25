// Черновые данные протокола для демонстрации приложения.
// Списки продуктов, доли тарелки и формулу нормы должен утвердить врач.
// После получения данных врача меняется только этот файл.

export const MEALS = [
  { id: 'breakfast', name: 'Завтрак' },
  { id: 'lunch', name: 'Обед' },
  { id: 'dinner', name: 'Ужин' },
  { id: 'snack', name: 'Перекусы' },
];

export const SECTORS = [
  { id: 'salad', name: 'Салат и овощи', color: '#5f9d6f' },
  { id: 'grains', name: 'Каши и крупы', color: '#d49a4b' },
  { id: 'other', name: 'Остальное', color: '#5f8da8' },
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
    name: 'Аутоиммунный протокол',
    status: 'draft',
    note: 'Черновой набор продуктов, долей тарелки и нормы для демонстрации. Утверждает врач.',
    allowedMeals: ['breakfast', 'lunch', 'dinner', 'snack'],
    mealShares: { breakfast: 0.25, lunch: 0.35, dinner: 0.30, snack: 0.10 },
    plateShares: { salad: 0.5, grains: 0.25, other: 0.25 },
    norm: { gramsPerKg: 30, minGrams: 1200 },
    foods: [
      { id: 'zucchini', name: 'Кабачок', category: 'salad' },
      { id: 'broccoli', name: 'Брокколи', category: 'salad' },
      { id: 'cauliflower', name: 'Цветная капуста', category: 'salad' },
      { id: 'carrot', name: 'Морковь', category: 'salad' },
      { id: 'beet', name: 'Свёкла', category: 'salad' },
      { id: 'spinach', name: 'Шпинат', category: 'salad' },
      { id: 'cucumber', name: 'Огурец', category: 'salad' },
      { id: 'arugula', name: 'Руккола', category: 'salad' },
      { id: 'lettuce', name: 'Листовой салат', category: 'salad' },
      { id: 'celery', name: 'Сельдерей', category: 'salad' },
      { id: 'cabbage', name: 'Белокочанная капуста', category: 'salad' },
      { id: 'asparagus', name: 'Спаржа', category: 'salad' },

      { id: 'buckwheat', name: 'Гречка', category: 'grains' },
      { id: 'rice', name: 'Рис', category: 'grains' },
      { id: 'quinoa', name: 'Киноа', category: 'grains' },
      { id: 'millet', name: 'Пшено', category: 'grains' },

      { id: 'chicken', name: 'Курица', category: 'other' },
      { id: 'turkey', name: 'Индейка', category: 'other' },
      { id: 'beef', name: 'Говядина', category: 'other' },
      { id: 'fish', name: 'Рыба (треска)', category: 'other' },
      { id: 'liver', name: 'Печень', category: 'other' },
      { id: 'avocado', name: 'Авокадо', category: 'other' },
      { id: 'olive_oil', name: 'Оливковое масло', category: 'other' },
      { id: 'apple', name: 'Яблоко', category: 'other' },
      { id: 'pear', name: 'Груша', category: 'other' },
      { id: 'blueberry', name: 'Черника', category: 'other' },
    ],
    excluded: [
      'Пшеница, рожь, ячмень и другие глютеновые злаки',
      'Молоко и молочные продукты',
      'Яйца',
      'Соя и продукты из неё',
      'Сахар и сладости',
      'Паслёновые: томаты, баклажаны, перец, картофель',
      'Орехи и семечки',
      'Кофе и алкоголь',
    ],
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
