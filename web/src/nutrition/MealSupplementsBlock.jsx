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
import { CardHead, NutritionFrame } from './NutritionUI.jsx';

export function SupplementList({ items, onRemove }) {
  if (items.length === 0) return <p className="nutri-empty-note">БАДы не добавлены.</p>;
  return (
    <div className="nutri-entry-list">
      {items.map((item) => (
        <div className="nutri-entry-row" key={item.id}>
          <span className="nutri-entry-name">{item.name}</span>
          <span className="nutri-entry-grams">{item.dose || ''}</span>
          <button type="button" className="nutri-icon-x" aria-label={`Удалить ${item.name}`} onClick={() => onRemove(item.id)}>×</button>
        </div>
      ))}
    </div>
  );
}

export function SupplementForm({ onAdd }) {
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) { setError('Укажите название БАДа.'); return; }
    onAdd(cleanName, dose.trim());
    setName('');
    setDose('');
    setError('');
  };
  return (
    <form className="nutri-food-form nutri-supplement-form" onSubmit={submit}>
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
      <button type="submit" className="nutri-btn nutri-small">Добавить БАД</button>
    </form>
  );
}

export default function NutritionMealSupplementsBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const selectedMeal = selectedMealOf(state, protocol);
  const date = state.ui.currentDate;
  const supplements = getDay(state, date).supplements?.[selectedMeal] || [];

  const add = (name, dose) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[selectedMeal] = d.supplements[selectedMeal] || [];
      d.supplements[selectedMeal].push({ id: uid(), name, dose });
    });
  };

  const remove = (id) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.supplements[selectedMeal] = (d.supplements[selectedMeal] || []).filter((item) => item.id !== id);
    });
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || `БАДы к приёму «${mealName(selectedMeal)}»`} badge={mealName(selectedMeal)} badgeSoft />
        <SupplementList items={supplements} onRemove={remove} />
        <SupplementForm onAdd={add} />
        {meals.length === 0 ? <p className="nutri-hint">В протоколе нет доступных приёмов пищи.</p> : null}
      </section>
    </NutritionFrame>
  );
}
