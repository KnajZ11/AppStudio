import { useState } from 'react';
import { DISEASES, SECTORS, SEX_OPTIONS } from './protocols.js';
import { formatDate } from './report.js';
import { shiftDate } from './store.js';

export const SECTOR_SHORT = { salad: 'Салат', grains: 'Каши', other: 'Остальное' };

const NAV_ITEMS = [
  { type: 'nutritionPlate', label: 'Тарелка' },
  { type: 'nutritionDiary', label: 'Дневник' },
  { type: 'nutritionSupplements', label: 'БАДы' },
  { type: 'nutritionReminders', label: 'Напоминания' },
  { type: 'nutritionReport', label: 'Отчёт' },
  { type: 'nutritionProfile', label: 'Настройки' },
];

export function NutritionFrame({ title, edit, state, app, onNavigate, activeType, children }) {
  const doctor = state.doctor || {};
  const hasDoctor = Boolean(doctor.name || doctor.contacts);
  const navPages = app && onNavigate
    ? NAV_ITEMS.map((item) => ({ ...item, page: app.pages?.find((page) => (page.blocks || []).some((block) => block.type === item.type)) })).filter((item) => item.page)
    : [];
  return (
    <div className={`nutri${edit ? ' is-edit' : ''}`}>
      {title ? <h2 className="section-title nutri-title">{title}</h2> : null}
      {navPages.length > 1 ? (
        <nav className="nutri-nav" aria-label="Разделы дневника питания">
          {navPages.map((item) => (
            <button
              key={item.type}
              type="button"
              className={`nutri-nav-btn${item.type === activeType ? ' is-active' : ''}`}
              aria-current={item.type === activeType ? 'page' : undefined}
              onClick={() => { if (item.type !== activeType && onNavigate) onNavigate(item.page.id); }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      ) : null}
      <div className="nutri-stack">{children}</div>
      <div className="nutri-doctor-footer">
        {hasDoctor ? (
          <>
            <span>Врач:</span> <strong>{doctor.name || '—'}</strong>
            {doctor.contacts ? ` · ${doctor.contacts}` : ''}
          </>
        ) : (
          'Врач: контакты появятся позже'
        )}
      </div>
    </div>
  );
}

export function emptyProfileValues(profile) {
  return {
    name: profile?.name || '',
    sex: profile?.sex || 'unspecified',
    age: profile?.age ? String(profile.age) : '',
    heightCm: profile?.heightCm ? String(profile.heightCm) : '',
    weightKg: profile?.weightKg ? String(profile.weightKg) : '',
    disease: profile?.disease || '',
  };
}

export function validateProfile(values) {
  const name = String(values.name || '').trim();
  const age = Number(values.age);
  const height = Number(values.heightCm);
  const weight = Number(values.weightKg);
  if (!name || !age || !height || !weight || !values.disease) {
    return 'Заполните ФИО, возраст, рост, вес и заболевание.';
  }
  if (age < 1 || age > 120) return 'Возраст — от 1 до 120 лет.';
  if (height < 80 || height > 250) return 'Рост — от 80 до 250 см.';
  if (weight < 20 || weight > 350) return 'Вес — от 20 до 350 кг.';
  return '';
}

export function profileFromValues(values, existingLabs) {
  return {
    name: String(values.name || '').trim(),
    sex: values.sex || 'unspecified',
    age: Number(values.age) || 0,
    heightCm: Number(values.heightCm) || 0,
    weightKg: Number(values.weightKg) || 0,
    disease: String(values.disease || ''),
    labs: existingLabs || [],
  };
}

export function ProfileFields({ values, onChange, idPrefix = 'nutri-prof' }) {
  const set = (field) => (event) => onChange(field, event.target.value);
  return (
    <>
      <label className="nutri-field" htmlFor={`${idPrefix}-name`}>
        <span>ФИО</span>
        <input id={`${idPrefix}-name`} className="nutri-input" name="name" maxLength={120} value={values.name} onChange={set('name')} placeholder="Иванова Анна Ивановна" />
      </label>
      <div className="nutri-form-row">
        <label className="nutri-field" htmlFor={`${idPrefix}-sex`}>
          <span>Пол</span>
          <select id={`${idPrefix}-sex`} className="nutri-input" name="sex" value={values.sex} onChange={set('sex')}>
            {SEX_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="nutri-field" htmlFor={`${idPrefix}-age`}>
          <span>Возраст</span>
          <input id={`${idPrefix}-age`} className="nutri-input" name="age" type="number" min="1" max="120" value={values.age} onChange={set('age')} placeholder="34" />
        </label>
      </div>
      <div className="nutri-form-row">
        <label className="nutri-field" htmlFor={`${idPrefix}-height`}>
          <span>Рост, см</span>
          <input id={`${idPrefix}-height`} className="nutri-input" name="heightCm" type="number" min="80" max="250" value={values.heightCm} onChange={set('heightCm')} placeholder="168" />
        </label>
        <label className="nutri-field" htmlFor={`${idPrefix}-weight`}>
          <span>Вес, кг</span>
          <input id={`${idPrefix}-weight`} className="nutri-input" name="weightKg" type="number" min="20" max="350" step="0.1" value={values.weightKg} onChange={set('weightKg')} placeholder="64" />
        </label>
      </div>
      <label className="nutri-field" htmlFor={`${idPrefix}-disease`}>
        <span>Заболевание</span>
        <select id={`${idPrefix}-disease`} className="nutri-input" name="disease" value={values.disease} onChange={set('disease')}>
          <option value="">— выберите заболевание —</option>
          {DISEASES.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </label>
      <p className="nutri-hint">По заболеванию автоматически выбирается протокол. Норма еды считается от показателей и протокола; формула черновая и будет уточнена врачом.</p>
    </>
  );
}

export function ProfileModal({ profile, firstRun, onSave, onSkip }) {
  const [values, setValues] = useState(() => emptyProfileValues(profile));
  const [error, setError] = useState('');
  const change = (field, value) => setValues((prev) => ({ ...prev, [field]: value }));
  const submit = (event) => {
    event.preventDefault();
    const message = validateProfile(values);
    if (message) {
      setError(message);
      return;
    }
    onSave(profileFromValues(values, profile?.labs || []));
  };
  return (
    <div className="nutri-modal-backdrop">
      <div className="nutri-modal-card" role="dialog" aria-modal="true" aria-label="Личная карточка">
        <div className="nutri-modal-head">
          <div>
            <div className="nutri-eyebrow">{firstRun ? 'ПЕРВЫЙ ЗАПУСК' : 'ЛИЧНАЯ КАРТОЧКА'}</div>
            <h2>Личная карточка</h2>
          </div>
        </div>
        <p className="nutri-modal-lead">
          Заполните данные — подберём протокол и рассчитаем количество еды. Можно пропустить и заполнить позже в настройках.
        </p>
        <form className="nutri-form-stack" onSubmit={submit} data-form="nutrition-profile-modal">
          <ProfileFields values={values} onChange={change} idPrefix="nutri-modal" />
          {error ? <div className="nutri-form-error">{error}</div> : null}
          <div className="nutri-modal-actions">
            <button type="submit" className="nutri-btn nutri-primary">Сохранить</button>
            <button type="button" className="nutri-btn nutri-ghost" onClick={onSkip}>Пропустить</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DateNav({ date, onChange }) {
  return (
    <div className="nutri-date-row">
      <button type="button" className="nutri-date-btn" aria-label="Предыдущий день" onClick={() => onChange(shiftDate(date, -1))}>‹</button>
      <label className="nutri-date-center">
        <span>{formatDate(date)}</span>
        <input type="date" value={date} onChange={(event) => { if (event.target.value) onChange(event.target.value); }} aria-label="Выбрать дату" />
      </label>
      <button type="button" className="nutri-date-btn" aria-label="Следующий день" onClick={() => onChange(shiftDate(date, 1))}>›</button>
    </div>
  );
}

export function MealChips({ meals, value, onChange }) {
  return (
    <div className="nutri-meal-tabs" role="tablist" aria-label="Приём пищи">
      {meals.map((meal) => (
        <button
          key={meal.id}
          type="button"
          role="tab"
          aria-selected={meal.id === value}
          className={`nutri-meal-chip${meal.id === value ? ' is-active' : ''}`}
          onClick={() => onChange(meal.id)}
        >
          {meal.name}
        </button>
      ))}
    </div>
  );
}

function polar(cx, r, deg) {
  return [cx + r * Math.cos((deg * Math.PI) / 180), cx + r * Math.sin((deg * Math.PI) / 180)];
}

export function PlateSvg({ protocol, mealSum, mealTargets, onSelect, interactive }) {
  const C = 130;
  const R = 108;
  const GAP = 3.2;
  const groups = [];
  let angle = -90;
  for (const sector of SECTORS) {
    const share = protocol.plateShares[sector.id] || 0;
    const start = angle + GAP / 2;
    const end = angle + share * 360 - GAP / 2;
    angle += share * 360;
    const [x1, y1] = polar(C, R, start);
    const [x2, y2] = polar(C, R, end);
    const large = end - start > 180 ? 1 : 0;
    const d = `M ${C} ${C} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
    const [lx, ly] = polar(C, R * 0.64, (start + end) / 2);
    const current = mealSum.sectors?.[sector.id] || 0;
    const target = mealTargets?.sectors?.[sector.id] ?? null;
    const handle = interactive ? () => onSelect(sector.id) : undefined;
    groups.push(
      <g
        key={sector.id}
        className="nutri-plate-sector"
        data-sector={sector.id}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={`${sector.name}: ${current}${target ? ` из ${target}` : ''} г. Нажмите, чтобы изменить еду`}
        onClick={handle}
        onKeyDown={interactive ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(sector.id); } } : undefined}
      >
        <title>{sector.name} — нажмите, чтобы добавить или изменить еду</title>
        <path d={d} fill={sector.color} />
        <text x={lx.toFixed(1)} y={ly.toFixed(1)} textAnchor="middle" className="nutri-plate-label">
          <tspan x={lx.toFixed(1)} dy="-3">{SECTOR_SHORT[sector.id] || sector.name}</tspan>
          <tspan x={lx.toFixed(1)} dy="14">{current}{target ? ` / ${target}` : ''} г</tspan>
        </text>
      </g>,
    );
  }
  return (
    <svg className="nutri-plate-svg" viewBox="0 0 260 260" role="group" aria-label="Тарелка: три раздельных сектора">
      <circle cx="130" cy="130" r="124" fill="#fffdf8" stroke="#ded9cd" strokeWidth="2" />
      <circle cx="130" cy="130" r="112" fill="#f7f3ea" />
      {groups}
    </svg>
  );
}
