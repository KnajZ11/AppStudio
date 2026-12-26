import { useState } from 'react';
import { SECTORS, getDailyTargets, mealName } from './protocols.js';
import {
  currentProtocol,
  ensureDay,
  getDay,
  selectedMealOf,
  sumEntries,
  uid,
  updateNutrition,
  useNutrition,
} from './store.js';
import { CardHead, NutritionFrame } from './NutritionUI.jsx';

export default function NutritionFoodLogBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const selectedMeal = selectedMealOf(state, protocol);
  const target = getDailyTargets(state.profile, protocol)?.perMeal?.[selectedMeal] || null;
  const date = state.ui.currentDate;
  const entries = getDay(state, date).meals?.[selectedMeal] || [];
  const mealSum = sumEntries(entries);
  const [quickFood, setQuickFood] = useState('');
  const [quickGrams, setQuickGrams] = useState('');
  const [quickError, setQuickError] = useState('');
  const [gapText, setGapText] = useState('');

  const addFood = (event) => {
    event.preventDefault();
    const food = protocol.foods.find((item) => item.id === quickFood);
    const grams = Math.round(Number(quickGrams) || 0);
    if (!food) { setQuickError('Выберите продукт из разрешённых протоколом.'); return; }
    if (grams <= 0 || grams > 3000) { setQuickError('Укажите граммы от 1 до 3000.'); return; }
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[selectedMeal] = d.meals[selectedMeal] || [];
      d.meals[selectedMeal].push({ id: uid(), foodId: food.id, name: food.name, category: food.category, grams });
    });
    setQuickFood('');
    setQuickGrams('');
    setQuickError('');
  };

  const removeFood = (entryId) => {
    updateNutrition((st) => {
      const d = ensureDay(st, date);
      d.meals[selectedMeal] = (d.meals[selectedMeal] || []).filter((entry) => entry.id !== entryId);
    });
  };

  const fillGap = () => {
    if (!target) {
      setGapText('Норма пока не рассчитана — заполните личную карточку.');
      return;
    }
    const parts = SECTORS.map((sector) => {
      const left = Math.max(0, (target.sectors?.[sector.id] || 0) - (mealSum.sectors?.[sector.id] || 0));
      return `${sector.name}: ${left} г`;
    });
    setGapText(`Остаток по секторам (${mealName(selectedMeal)}): ${parts.join(' · ')}`);
  };

  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Добавить еду'} badge={protocol.name} />
        <form className="nutri-food-form" onSubmit={addFood}>
          <label className="nutri-field">
            <span>Продукт (только разрешённые)</span>
            <select className="nutri-input" name="foodId" value={quickFood} onChange={(event) => setQuickFood(event.target.value)}>
              <option value="">— выберите продукт —</option>
              {SECTORS.map((sector) => (
                <optgroup key={sector.id} label={sector.name}>
                  {protocol.foods.filter((food) => food.category === sector.id).map((food) => (
                    <option key={food.id} value={food.id}>{food.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="nutri-food-form-row">
            <label className="nutri-field nutri-grams-field">
              <span>Граммы</span>
              <input className="nutri-input" name="grams" type="number" min="1" max="3000" step="1" placeholder="150" value={quickGrams} onChange={(event) => setQuickGrams(event.target.value)} />
            </label>
            <button type="submit" className="nutri-btn nutri-primary">Добавить</button>
          </div>
          {quickError ? <div className="nutri-form-error">{quickError}</div> : null}
        </form>
        <div className="nutri-food-actions">
          <button type="button" className="nutri-link-btn" onClick={fillGap} disabled={entries.length === 0}>Рассчитать остаток по секторам</button>
        </div>
        {gapText ? <p className="nutri-gap-note">{gapText}</p> : null}
        {entries.length > 0 ? (
          <div className="nutri-entry-list">
            {entries.map((entry) => (
              <div className="nutri-entry-row" key={entry.id}>
                <span className="nutri-entry-dot" style={{ background: SECTORS.find((sector) => sector.id === entry.category)?.color || '#999' }} />
                <span className="nutri-entry-name">{entry.name}</span>
                <span className="nutri-entry-grams">{entry.grams} г</span>
                <button type="button" className="nutri-icon-x" aria-label={`Удалить ${entry.name}`} onClick={() => removeFood(entry.id)}>×</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="nutri-empty-note">В приём «{mealName(selectedMeal)}» пока ничего не добавлено.</p>
        )}
        <details className="nutri-excluded">
          <summary>Что исключено протоколом (черновой список)</summary>
          {protocol.excluded.length > 0 ? (
            <ul>
              {protocol.excluded.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : (
            <p className="nutri-empty-note">Список запрещённых продуктов пока не передан — уточняется у врача.</p>
          )}
          <p className="nutri-hint">{protocol.note}</p>
        </details>
      </section>
    </NutritionFrame>
  );
}
