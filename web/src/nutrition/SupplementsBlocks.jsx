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
import { CardHead, MealChips, NutritionFrame } from './NutritionUI.jsx';
import { SupplementForm, SupplementList } from './MealSupplementsBlock.jsx';

export function NutritionSupplementsBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const selectedMeal = selectedMealOf(state, protocol);
  const date = state.ui.currentDate;
  const supplements = getDay(state, date).supplements?.[selectedMeal] || [];

  const setMeal = (id) => {
    if (edit) return;
    updateNutrition((st) => { st.ui.selectedMeal = id; });
  };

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
        <CardHead title={props.title || `БАДы к приёму «${mealName(selectedMeal)}»`} badge="по назначению врача" badgeSoft />
        <MealChips meals={meals} value={selectedMeal} onChange={setMeal} />
        <SupplementList items={supplements} onRemove={remove} />
        <SupplementForm onAdd={add} />
      </section>
    </NutritionFrame>
  );
}

export function NutritionSupplementsDayBlock({ block, mode }) {
  const props = block.props || {};
  const edit = mode !== 'view';
  const state = useNutrition();
  const protocol = currentProtocol(state);
  const meals = allowedMeals(protocol);
  const date = state.ui.currentDate;
  const day = getDay(state, date);
  const byMeal = meals.filter((meal) => (day.supplements?.[meal.id] || []).length > 0);
  const total = byMeal.reduce((sum, meal) => sum + (day.supplements?.[meal.id] || []).length, 0);
  return (
    <NutritionFrame edit={edit}>
      <section className="nutri-card">
        <CardHead title={props.title || 'Все БАДы за день'} badge={String(total)} badgeSoft />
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
