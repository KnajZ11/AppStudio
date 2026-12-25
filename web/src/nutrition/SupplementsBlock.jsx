import { useState } from 'react';
import { allowedMeals, mealName } from './protocols.js';
import {
  currentProtocol,
  ensureDay,
  getDay,
  selectedMealOf,
  uid,
  updateNutrition,
  useNutrition,
} from './store.js';
import { DateNav, MealChips, NutritionFrame } from './NutritionUI.jsx';

export default function NutritionSupplementsBlock({ block, app, mode, onNavigate }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const selectedMeal = selectedMealOf(state, protocol);
  const date = state.ui.currentDate;
  const day = getDay(state, date);
  const supplements = day.supplements?.[selectedMeal] || [];
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [error, setError] = useState('');

  const setMeal = (id) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.selectedMeal = id; });
    setError('');
  };

  const setDate = (next) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.currentDate = next; });
  };

  const add = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanDose = dose.trim();
    if (!cleanName) { setError('Укажите название БАДа.'); return; }
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[selectedMeal] = d.supplements[selectedMeal] || [];
      d.supplements[selectedMeal].push({ id: uid(), name: cleanName, dose: cleanDose });
    });
    setName('');
    setDose('');
    setError('');
  };

  const remove = (id) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[selectedMeal] = (d.supplements[selectedMeal] || []).filter((item) => item.id !== id);
    });
  };

  const byMeal = meals.filter((meal) => (day.supplements?.[meal.id] || []).length > 0);

  return (
    <NutritionFrame title={props.title} edit={edit} state={state} app={app} onNavigate={onNavigate} activeType="nutritionSupplements">
      <DateNav date={date} onChange={setDate} />
      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>БАДы к приёму «{mealName(selectedMeal)}»</h3>
          <span className="nutri-badge nutri-badge-soft">по назначению врача</span>
        </div>
        <MealChips meals={meals} value={selectedMeal} onChange={setMeal} />
        {supplements.length > 0 ? (
          <div className="nutri-entry-list">
            {supplements.map((item) => (
              <div className="nutri-entry-row" key={item.id}>
                <span className="nutri-entry-name">{item.name}</span>
                <span className="nutri-entry-grams">{item.dose || ''}</span>
                <button type="button" className="nutri-icon-x" aria-label={`Удалить ${item.name}`} onClick={() => remove(item.id)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">В этот приём БАДы не добавлены.</p>
        )}
        <form className="nutri-food-form" onSubmit={add}>
          <div className="nutri-form-row">
            <label className="nutri-field">
              <span>Название БАДа</span>
              <input className="nutri-input" name="name" maxLength={80} placeholder="Витамин D" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="nutri-field">
              <span>Дозировка</span>
              <input className="nutri-input" name="dose" maxLength={40} placeholder="2000 МЕ" value={dose} onChange={(event) => setDose(event.target.value)} />
            </label>
          </div>
          {error ? <div className="nutri-form-error">{error}</div> : null}
          <button type="submit" className="nutri-btn nutri-primary">Добавить БАД</button>
        </form>
      </section>
      <section className="nutri-card">
        <div className="nutri-card-head">
          <h3>Все БАДы за день</h3>
          <span className="nutri-badge nutri-badge-soft">{byMeal.reduce((total, meal) => total + (day.supplements?.[meal.id] || []).length, 0)}</span>
        </div>
        {byMeal.length > 0 ? byMeal.map((meal) => (
          <div className="nutri-diary-meal" key={meal.id}>
            <h4>{meal.name}</h4>
            {(day.supplements?.[meal.id] || []).map((item) => (
              <div className="nutri-entry-row nutri-supplement-row" key={item.id}>
                <span className="nutri-entry-name">{item.name} {item.dose || ''}</span>
              </div>
            ))}
          </div>
        )) : (
          <p className="nutri-empty-note">За день БАДы не добавлены.</p>
        )}
      </section>
    </NutritionFrame>
  );
}
